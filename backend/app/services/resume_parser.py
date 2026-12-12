"""Resume text extraction and structured parsing.

Supported formats: PDF (pypdf), DOCX (python-docx), TXT/MD.
Parsing is heuristic but deterministic; it is designed to be useful without
any external AI service and to degrade gracefully on unusual layouts.
"""

from __future__ import annotations

import logging
import re
import zipfile
from pathlib import Path
from typing import Any

from docx import Document
from pypdf import PdfReader

logger = logging.getLogger(__name__)

ALLOWED_EXTENSIONS = {".pdf", ".docx", ".txt", ".md"}
MAX_PDF_PAGES = 20
MAX_EXTRACTED_CHARS = 200_000
MAX_DOCX_ENTRIES = 2_000
MAX_DOCX_ENTRY_BYTES = 10 * 1024 * 1024
MAX_DOCX_UNCOMPRESSED_BYTES = 30 * 1024 * 1024
MAX_DOCX_COMPRESSION_RATIO = 100
REQUIRED_DOCX_ENTRIES = {"[Content_Types].xml", "word/document.xml"}
EXTENSION_MIME = {
    ".pdf": "application/pdf",
    ".docx": "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    ".txt": "text/plain",
    ".md": "text/markdown",
}

EMAIL_RE = re.compile(r"[\w.+-]+@[\w-]+\.[\w.-]+")
PHONE_RE = re.compile(r"(?:\+?\d{1,3}[\s.\-]?)?(?:\(?\d{2,4}\)?[\s.\-]?){2,4}\d{2,4}")
URL_RE = re.compile(r"https?://[^\s<>()]+", re.IGNORECASE)
BARE_PROFILE_URL_RE = re.compile(r"(?<![\w@])((?:www\.)?(?:linkedin|github)\.com/[^\s<>()|]+)", re.IGNORECASE)
DATE_RANGE_RE = re.compile(
    r"((?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.?\s+\d{4}|\d{4})"
    r"\s*(?:-|–|—|to|through)\s*"
    r"((?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.?\s+\d{4}|\d{4}|present|current)",
    re.IGNORECASE,
)

SECTION_ALIASES: dict[str, set[str]] = {
    "summary": {"summary", "professional summary", "profile", "objective", "about me", "about"},
    "skills": {
        "skills",
        "technical skills",
        "core skills",
        "core competencies",
        "technologies",
        "tech stack",
        "technical proficiencies",
    },
    "experience": {
        "experience",
        "work experience",
        "professional experience",
        "employment history",
        "employment",
        "work history",
    },
    "education": {"education", "academic background", "academics", "education and training"},
    "projects": {"projects", "personal projects", "selected projects", "key projects"},
    "certifications": {"certifications", "certificates", "licenses", "certifications and licenses"},
    "languages": {"languages", "language skills"},
    "awards": {"awards", "honors", "achievements", "awards and honors"},
}

COMMON_SKILLS = {
    "Python",
    "Java",
    "JavaScript",
    "TypeScript",
    "C",
    "C++",
    "C#",
    "Go",
    "Rust",
    "Ruby",
    "PHP",
    "Kotlin",
    "Swift",
    "Scala",
    "R",
    "MATLAB",
    "SQL",
    "NoSQL",
    "PostgreSQL",
    "MySQL",
    "SQLite",
    "MongoDB",
    "Redis",
    "Elasticsearch",
    "Oracle",
    "Snowflake",
    "BigQuery",
    "DynamoDB",
    "React",
    "Angular",
    "Vue",
    "Next.js",
    "Node.js",
    "Express",
    "Django",
    "Flask",
    "FastAPI",
    "Spring Boot",
    "Rails",
    "Laravel",
    "HTML",
    "CSS",
    "Sass",
    "Tailwind CSS",
    "Redux",
    "GraphQL",
    "REST",
    "gRPC",
    "WebSockets",
    "Microservices",
    "Docker",
    "Kubernetes",
    "AWS",
    "Azure",
    "GCP",
    "Google Cloud",
    "Terraform",
    "Ansible",
    "CI/CD",
    "Jenkins",
    "GitHub Actions",
    "Git",
    "Linux",
    "Bash",
    "Nginx",
    "Kafka",
    "RabbitMQ",
    "Celery",
    "Machine Learning",
    "Deep Learning",
    "NLP",
    "Computer Vision",
    "TensorFlow",
    "PyTorch",
    "scikit-learn",
    "Pandas",
    "NumPy",
    "Spark",
    "Hadoop",
    "Airflow",
    "dbt",
    "Tableau",
    "Power BI",
    "Looker",
    "Excel",
    "Statistics",
    "A/B Testing",
    "Data Analysis",
    "Data Visualization",
    "ETL",
    "Data Warehousing",
    "Product Management",
    "Agile",
    "Scrum",
    "Jira",
    "Figma",
    "UI Design",
    "UX Design",
    "UX Research",
    "Prototyping",
    "Wireframing",
    "SEO",
    "SEM",
    "Content Marketing",
    "Email Marketing",
    "Google Analytics",
    "Salesforce",
    "HubSpot",
    "Copywriting",
    "Project Management",
    "Leadership",
    "Communication",
    "Problem Solving",
    "Teamwork",
    "Critical Thinking",
    "Time Management",
    "Negotiation",
    "Financial Analysis",
    "Accounting",
    "Budgeting",
    "Forecasting",
    "Risk Management",
    "Cybersecurity",
    "Penetration Testing",
    "SIEM",
    "OWASP",
    "OAuth",
    "JWT",
}

DEGREE_KEYWORDS = re.compile(
    r"bachelor|master|b\.?sc|m\.?sc|b\.?tech|m\.?tech|mba|ph\.?d|doctorate|associate|diploma|degree",
    re.IGNORECASE,
)
INSTITUTION_KEYWORDS = re.compile(r"university|college|institute|school|academy", re.IGNORECASE)
ACTION_VERBS = {
    "achieved",
    "accelerated",
    "architected",
    "automated",
    "built",
    "created",
    "delivered",
    "designed",
    "developed",
    "directed",
    "drove",
    "engineered",
    "established",
    "expanded",
    "generated",
    "grew",
    "implemented",
    "improved",
    "increased",
    "initiated",
    "launched",
    "led",
    "managed",
    "mentored",
    "migrated",
    "optimized",
    "orchestrated",
    "owned",
    "reduced",
    "redesigned",
    "resolved",
    "scaled",
    "shipped",
    "streamlined",
    "transformed",
}

BULLET_CHARS = "•●▪◦·-–—*"


class ResumeParseError(Exception):
    """Raised when a file cannot be read as a supported resume."""


def _extract_pdf(path: Path) -> str:
    try:
        reader = PdfReader(str(path))
        if reader.is_encrypted:
            try:
                reader.decrypt("")
            except Exception as exc:
                raise ResumeParseError("The PDF is password protected") from exc
        page_count = len(reader.pages)
        if page_count > MAX_PDF_PAGES:
            raise ResumeParseError(f"The PDF has too many pages (maximum {MAX_PDF_PAGES})")
        pages: list[str] = []
        total_chars = 0
        for page in reader.pages:
            text = page.extract_text() or ""
            pages.append(text)
            total_chars += len(text)
            if total_chars >= MAX_EXTRACTED_CHARS:
                break
    except ResumeParseError:
        raise
    except Exception as exc:
        raise ResumeParseError("Could not read the PDF file") from exc
    return "\n".join(pages)


def _validate_docx_archive(path: Path) -> None:
    """Reject ZIP bombs and files that are not actually DOCX packages."""
    try:
        with zipfile.ZipFile(path) as archive:
            infos = archive.infolist()
            if len(infos) > MAX_DOCX_ENTRIES:
                raise ResumeParseError("The DOCX contains too many archive entries")
            names = set()
            total_uncompressed = 0
            for info in infos:
                names.add(info.filename)
                if info.flag_bits & 0x1:
                    raise ResumeParseError("Encrypted DOCX files are not supported")
                if info.file_size > MAX_DOCX_ENTRY_BYTES:
                    raise ResumeParseError("The DOCX contains an oversized entry")
                total_uncompressed += info.file_size
                if total_uncompressed > MAX_DOCX_UNCOMPRESSED_BYTES:
                    raise ResumeParseError("The DOCX expands beyond the allowed size")
                if (
                    info.file_size > 1024 * 1024
                    and info.compress_size > 0
                    and info.file_size / info.compress_size > MAX_DOCX_COMPRESSION_RATIO
                ):
                    raise ResumeParseError("The DOCX has a suspicious compression ratio")
            if not REQUIRED_DOCX_ENTRIES.issubset(names):
                raise ResumeParseError("The file is not a valid DOCX document")
    except zipfile.BadZipFile as exc:
        raise ResumeParseError("Could not read the DOCX file") from exc


def _extract_docx(path: Path) -> str:
    _validate_docx_archive(path)
    try:
        document = Document(str(path))
        parts: list[str] = []
        total_chars = 0
        for paragraph in document.paragraphs:
            parts.append(paragraph.text)
            total_chars += len(paragraph.text)
            if total_chars >= MAX_EXTRACTED_CHARS:
                break
        if total_chars < MAX_EXTRACTED_CHARS:
            for table in document.tables:
                for row in table.rows:
                    line = " | ".join(cell.text for cell in row.cells)
                    parts.append(line)
                    total_chars += len(line)
                    if total_chars >= MAX_EXTRACTED_CHARS:
                        break
                if total_chars >= MAX_EXTRACTED_CHARS:
                    break
    except Exception as exc:
        raise ResumeParseError("Could not read the DOCX file") from exc
    return "\n".join(parts)


def _extract_plain(path: Path) -> str:
    try:
        return path.read_text(encoding="utf-8")
    except UnicodeDecodeError:
        try:
            return path.read_text(encoding="latin-1")
        except Exception as exc:
            raise ResumeParseError("Could not read the text file") from exc
    except Exception as exc:
        raise ResumeParseError("Could not read the text file") from exc


def extract_text(path: Path) -> str:
    extension = path.suffix.lower()
    if extension == ".pdf":
        text = _extract_pdf(path)
    elif extension == ".docx":
        text = _extract_docx(path)
    elif extension in {".txt", ".md"}:
        text = _extract_plain(path)
    else:
        raise ResumeParseError(f"Unsupported file type: {extension}")

    text = text.replace("\x00", " ").replace("\r\n", "\n").replace("\r", "\n")
    text = text[:MAX_EXTRACTED_CHARS]
    if len(text.strip()) < 40:
        raise ResumeParseError("The resume contains too little readable text")
    return text


def _clean_line(line: str) -> str:
    return re.sub(r"\s+", " ", line.replace("\t", " ")).strip()


def _canonical_heading(line: str) -> str | None:
    raw = line.strip().strip(":").strip()
    if not raw or len(raw) > 60 or len(raw.split()) > 5:
        return None
    normalized = re.sub(r"[^a-z ]", "", raw.lower()).strip()
    if not normalized:
        return None
    for section, aliases in SECTION_ALIASES.items():
        if normalized in aliases:
            return section
    return None


def _split_sections(lines: list[str]) -> tuple[dict[str, list[str]], list[str]]:
    sections: dict[str, list[str]] = {}
    header: list[str] = []
    current = "header"
    for line in lines:
        heading = _canonical_heading(line)
        if heading:
            current = heading
            sections.setdefault(current, [])
            continue
        sections.setdefault(current, []).append(line)
    return sections, header


def extract_skills(text: str, skills_section: str = "") -> list[str]:
    found: dict[str, str] = {}
    haystack = f"{text}\n{skills_section}"
    for skill in sorted(COMMON_SKILLS, key=len, reverse=True):
        pattern = r"(?<![\w+#.])" + re.escape(skill) + r"(?![\w+#])"
        if re.search(pattern, haystack, re.IGNORECASE):
            found.setdefault(skill.lower(), skill)

    if skills_section:
        tokens = re.split(r"[,|;•●▪◦·/\n]|\s{3,}", skills_section)
        for token in tokens:
            candidate = _clean_line(token).strip(BULLET_CHARS).strip()
            candidate = re.sub(r"^(and|with|including)\s+", "", candidate, flags=re.IGNORECASE)
            if 1 < len(candidate) <= 40 and not candidate.lower().startswith(("proficient", "familiar")):
                found.setdefault(candidate.lower(), candidate)

    return list(found.values())[:60]


def _parse_links(text: str) -> dict[str, str | None]:
    links: dict[str, str | None] = {"linkedin": None, "github": None, "portfolio": None}
    candidates = [url.rstrip(".,);]") for url in URL_RE.findall(text)] + [
        f"https://{match.rstrip('.,);]')}" for match in BARE_PROFILE_URL_RE.findall(text)
    ]
    for cleaned in candidates:
        lower = cleaned.lower()
        if "linkedin.com" in lower and not links["linkedin"]:
            links["linkedin"] = cleaned
        elif "github.com" in lower and not links["github"]:
            links["github"] = cleaned
        elif not links["portfolio"] and "linkedin.com" not in lower and "github.com" not in lower:
            links["portfolio"] = cleaned
    return links


def _split_blocks(lines: list[str]) -> list[list[str]]:
    blocks: list[list[str]] = []
    current: list[str] = []
    for line in lines:
        cleaned = _clean_line(line)
        if not cleaned:
            if current:
                blocks.append(current)
                current = []
            continue
        if cleaned[0] in BULLET_CHARS and current:
            current.append(cleaned)
            continue
        current.append(cleaned)
    if current:
        blocks.append(current)
    return blocks


def _parse_education(lines: list[str]) -> list[dict[str, Any]]:
    entries: list[dict[str, Any]] = []
    for block in _split_blocks(lines):
        joined = " ".join(block)
        if len(joined) < 4:
            continue
        date_match = DATE_RANGE_RE.search(joined)
        institution = next((line for line in block if INSTITUTION_KEYWORDS.search(line)), block[0])
        degree = next((line for line in block if DEGREE_KEYWORDS.search(line)), None)
        entries.append(
            {
                "institution": institution[:200],
                "degree": degree[:160] if degree else None,
                "dates": date_match.group(0) if date_match else None,
                "raw": " ".join(block)[:600],
            }
        )
    return entries[:8]


def _parse_experience(lines: list[str]) -> list[dict[str, Any]]:
    entries: list[dict[str, Any]] = []
    for block in _split_blocks(lines):
        joined = " ".join(block)
        if len(joined) < 5:
            continue
        date_match = DATE_RANGE_RE.search(joined)
        first = block[0][:200]
        title, company = first, None
        splitter = re.split(r"\s+(?:at|@|\||-|–|—)\s+", first, maxsplit=1)
        if len(splitter) == 2:
            title, company = splitter[0], splitter[1]
        elif len(block) > 1 and not DATE_RANGE_RE.search(block[1]):
            company = block[1][:200]
        entries.append(
            {
                "title": title[:160],
                "company": company[:200] if company else None,
                "dates": date_match.group(0) if date_match else None,
                "highlights": [line for line in block[1:] if line and line[0] in BULLET_CHARS][:6],
                "raw": " ".join(block)[:900],
            }
        )
    return entries[:10]


def _parse_list_section(lines: list[str], limit: int = 12) -> list[str]:
    items: list[str] = []
    for line in lines:
        cleaned = _clean_line(line).strip(BULLET_CHARS).strip()
        if not cleaned:
            continue
        parts = [cleaned] if len(cleaned) <= 160 else re.split(r";", cleaned)
        for part in parts:
            part = part.strip()
            if part and part.lower() not in {item.lower() for item in items}:
                items.append(part[:200])
    return items[:limit]


def parse_resume_text(text: str) -> dict[str, Any]:
    lines = text.split("\n")
    sections, _ = _split_sections(lines)

    header_text = "\n".join(sections.get("header", []))
    email_match = EMAIL_RE.search(header_text) or EMAIL_RE.search(text)
    phone_match = PHONE_RE.search(header_text)
    links = _parse_links(text)

    name: str | None = None
    for line in sections.get("header", [])[:8]:
        cleaned = _clean_line(line).strip(BULLET_CHARS).strip()
        if not cleaned or EMAIL_RE.search(cleaned) or URL_RE.search(cleaned):
            continue
        if any(char.isdigit() for char in cleaned):
            continue
        words = cleaned.split()
        if 1 < len(words) <= 5 and len(cleaned) <= 60:
            name = cleaned if not cleaned.isupper() else cleaned.title()
            break
    if not name and email_match:
        name = email_match.group(0).split("@")[0].replace(".", " ").title()

    skills_section = "\n".join(sections.get("skills", []))
    skills = extract_skills(text, skills_section)
    summary = " ".join(_clean_line(line) for line in sections.get("summary", [])).strip()

    projects = []
    for block in _split_blocks(sections.get("projects", [])):
        joined = " ".join(block)
        if len(joined) > 5:
            projects.append(joined[:500])

    return {
        "name": name,
        "email": email_match.group(0) if email_match else None,
        "phone": phone_match.group(0).strip() if phone_match else None,
        "links": links,
        "summary": summary[:1500],
        "skills": skills,
        "education": _parse_education(sections.get("education", [])),
        "experience": _parse_experience(sections.get("experience", [])),
        "projects": projects[:8],
        "certifications": _parse_list_section(sections.get("certifications", [])),
        "languages": _parse_list_section(sections.get("languages", []), 8),
        "awards": _parse_list_section(sections.get("awards", []), 10),
        "sections_found": [section for section in sections if section != "header"],
        "word_count": len(re.findall(r"\b\w+\b", text)),
    }


def action_verb_counts(text: str) -> tuple[int, int]:
    """Return (distinct action verbs, quantified achievement count)."""
    words = set(re.findall(r"[a-zA-Z]+", text.lower()))
    verbs = len(words & ACTION_VERBS)
    metrics = len(
        re.findall(
            r"(?:\d+(?:\.\d+)?\s?%|\$\s?\d[\d,.]*|\d+(?:\.\d+)?\s?(?:x|times|million|thousand|users|clients|projects))",
            text,
            re.IGNORECASE,
        )
    )
    return verbs, metrics
