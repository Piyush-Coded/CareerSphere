"""Explainable resume evaluation.

The rubric is deterministic so results are reproducible and testable. If an
external AI provider is configured, only aggregate, non-personal signals are
sent to generate a friendlier summary; scores always stay local.
"""

from __future__ import annotations

import re
from typing import TYPE_CHECKING, Any

from app.ai.provider import get_ai_provider
from app.services.resume_parser import (
    action_verb_counts,
    parse_resume_text,
)
from app.services.similarity import similarity_score

if TYPE_CHECKING:
    from app.models.job import Job
    from app.models.profile import StudentProfile
    from app.models.resume import Resume

RESULT_WORDS = {
    "achieved",
    "improved",
    "reduced",
    "increased",
    "launched",
    "delivered",
    "saved",
    "grew",
    "optimized",
    "accelerated",
    "generated",
    "streamlined",
    "resolved",
}


def _skill_names(raw_skills: list[Any]) -> set[str]:
    names: set[str] = set()
    for item in raw_skills:
        name = item if isinstance(item, str) else getattr(item, "name", None)
        if name:
            names.add(name.strip().lower())
    return names


def _job_text(job: Job) -> str:
    parts = [
        job.title,
        job.description,
        job.requirements or "",
        job.responsibilities or "",
        " ".join(link.skill.name for link in job.job_skills if link.skill),
    ]
    return "\n".join(part for part in parts if part)


def _score_keyword_match(
    resume_text: str,
    resume_skills: set[str],
    job: Job | None,
    profile: StudentProfile | None,
) -> tuple[float, list[str], list[str]]:
    if job is not None:
        required: list[str] = []
        preferred: list[str] = []
        for link in job.job_skills:
            if not link.skill:
                continue
            (required if link.is_required else preferred).append(link.skill.name)
        matched_required = [name for name in required if name.lower() in resume_skills]
        matched_preferred = [name for name in preferred if name.lower() in resume_skills]
        required_cov = len(matched_required) / len(required) if required else 1.0
        preferred_cov = len(matched_preferred) / len(preferred) if preferred else required_cov
        text_sim = similarity_score(resume_text, _job_text(job))
        keyword_score = 70 * required_cov + 15 * preferred_cov + 15 * text_sim
        matched = [*matched_required, *matched_preferred]
        missing = [name for name in required if name.lower() not in resume_skills]
        return min(100.0, keyword_score), matched, missing

    target_skills = _skill_names([link.skill for link in profile.student_skills]) if profile else set()
    coverage = len(resume_skills & target_skills) / len(target_skills) if target_skills else 0.0
    breadth = min(1.0, len(resume_skills) / 8)
    keyword_score = 55 * coverage + 35 * breadth + 10 * (1.0 if resume_skills else 0.0)
    matched = sorted(resume_skills & target_skills)
    return min(100.0, keyword_score), matched[:10], []


def analyze_resume(
    resume: Resume,
    job: Job | None = None,
    profile: StudentProfile | None = None,
) -> dict[str, Any]:
    raw_text = resume.raw_text or ""
    parsed: dict[str, Any] = resume.parsed_data or parse_resume_text(raw_text)
    resume_skills = {name.lower() for name in parsed.get("skills", [])}

    contact_present = bool(parsed.get("email") or parsed.get("phone"))
    summary_present = bool(parsed.get("summary"))
    skills_present = len(parsed.get("skills", [])) >= 5
    education_present = bool(parsed.get("education"))
    experience_present = bool(parsed.get("experience"))
    links_present = any((parsed.get("links") or {}).values())
    sections = set(parsed.get("sections_found", []))
    word_count = parsed.get("word_count") or len(re.findall(r"\b\w+\b", raw_text))

    completeness = (
        (15 if contact_present else 0)
        + (15 if summary_present else 0)
        + (20 if skills_present else 10 if resume_skills else 0)
        + (15 if education_present else 0)
        + (20 if experience_present else 0)
        + (15 if links_present else 0)
    )

    ats = 0.0
    ats += 7.5 * len(sections & {"summary", "skills", "experience", "education", "projects"})
    ats += 15 if contact_present else 0
    ats += 20 if 250 <= word_count <= 1200 else 10 if 150 <= word_count <= 1500 else 0
    ats += 10 if parsed.get("name") else 0
    ats += 15 if word_count > 0 and word_count / max(1, len(raw_text.splitlines())) < 25 else 5
    ats += 10 if "skills" in sections or resume_skills else 0
    ats = min(100.0, ats)

    keyword_score, matched_skills, missing_skills = _score_keyword_match(
        raw_text, resume_skills, job, profile
    )

    verbs, metrics = action_verb_counts(raw_text)
    result_hits = len({word for word in RESULT_WORDS if re.search(rf"\b{word}\b", raw_text, re.I)})
    impact = min(100.0, min(40, verbs * 8) + min(40, metrics * 10) + min(20, result_hits * 4))

    overall = round(0.25 * completeness + 0.25 * ats + 0.30 * keyword_score + 0.20 * impact, 1)

    strengths: list[str] = []
    weaknesses: list[str] = []
    suggestions: list[str] = []

    if ats >= 75:
        strengths.append("Clean, ATS-friendly structure with recognizable sections.")
    elif ats < 60:
        weaknesses.append("The structure may be hard for applicant tracking systems to parse.")
        suggestions.append(
            "Use standard headings (Summary, Skills, Experience, Education) and simple formatting."
        )

    if completeness >= 75:
        strengths.append("Most essential resume sections are present.")
    else:
        if not contact_present:
            weaknesses.append("No clear email or phone number was detected.")
            suggestions.append("Add a professional email and phone number at the top of your resume.")
        if not summary_present:
            weaknesses.append("There is no professional summary.")
            suggestions.append("Add a 2–3 line summary tailored to your target role.")
        if not experience_present:
            weaknesses.append("No work experience entries were detected.")
            suggestions.append("Add internships, freelance work or projects under an Experience section.")
        elif not education_present:
            weaknesses.append("No education details were detected.")
            suggestions.append("Add your degree, institution and graduation year.")
        if not links_present:
            suggestions.append("Add LinkedIn, GitHub or a portfolio link to strengthen your profile.")

    if skills_present:
        strengths.append(f"Skills section lists {len(parsed.get('skills', []))} recognizable skills.")
    else:
        weaknesses.append("The skills section is thin or missing.")
        suggestions.append("List at least 6–10 role-relevant skills using standard names.")

    if job is not None:
        if missing_skills:
            weaknesses.append("Missing required skills: " + ", ".join(missing_skills[:5]) + ".")
            suggestions.append(
                "Add evidence for these required skills or build a small project using them: "
                + ", ".join(missing_skills[:4])
                + "."
            )
        if keyword_score >= 70:
            strengths.append("Strong alignment with the job's required skills and language.")
        elif keyword_score < 45:
            suggestions.append("Tailor your summary and experience bullets to the target job description.")
    else:
        if keyword_score < 50:
            suggestions.append("Set a target role or job to receive keyword-specific matching feedback.")

    if impact >= 70:
        strengths.append("Achievements use strong action verbs and measurable outcomes.")
    else:
        weaknesses.append("Few achievements are quantified or result-oriented.")
        suggestions.append("Quantify at least three bullets (for example, 'reduced load time by 35%').")

    if metrics >= 3:
        strengths.append("Several achievements include measurable outcomes.")
    if not (250 <= word_count <= 1200):
        if word_count < 250:
            suggestions.append(
                "Expand your resume with specific impact, projects and outcomes (aim for 1 page)."
            )
        else:
            suggestions.append("Trim older or less relevant detail to keep the resume focused (1–2 pages).")

    if not suggestions:
        suggestions.append("Continue tailoring the resume for each target role with specific keywords.")
    suggestions = list(dict.fromkeys(suggestions))[:6]
    strengths = list(dict.fromkeys(strengths))[:5]
    weaknesses = list(dict.fromkeys(weaknesses))[:5]

    strongest = max(
        [
            ("completeness", completeness),
            ("ATS readiness", ats),
            ("keyword match", keyword_score),
            ("impact", impact),
        ],
        key=lambda item: item[1],
    )
    focus = min(
        [
            ("completeness", completeness),
            ("ATS readiness", ats),
            ("keyword match", keyword_score),
            ("impact", impact),
        ],
        key=lambda item: item[1],
    )
    summary = (
        f"Your resume scores {overall}/100. Strongest area: {strongest[0]} ({strongest[1]:.0f}/100). "
        f"Biggest opportunity: {focus[0]} ({focus[1]:.0f}/100). "
    )
    if job is not None:
        summary += f"This evaluation targets the {job.title} role"
        if job.company:
            summary += f" at {job.company.name}"
        summary += "."
    provider_name = "local"

    ai = get_ai_provider()
    if ai.name != "local":
        generated = ai.complete(
            system=(
                "You are an expert career coach. Write a concise, encouraging, specific 2-3 sentence "
                "resume feedback summary using only the aggregate scores and skill names provided. "
                "Do not invent experience or personal details."
            ),
            user=(
                f"Overall: {overall}/100. ATS: {ats:.0f}. Completeness: {completeness}. "
                f"Keyword match: {keyword_score:.0f}. Impact: {impact:.0f}. "
                f"Matched skills: {', '.join(matched_skills[:8]) or 'none'}. "
                f"Missing skills: {', '.join(missing_skills[:8]) or 'none'}. "
                f"Target role: {job.title if job else 'not specified'}."
            ),
            max_tokens=180,
        )
        if generated:
            summary = generated[:1200]
            provider_name = ai.name

    return {
        "overall_score": overall,
        "ats_score": round(ats, 1),
        "keyword_match_score": round(keyword_score, 1),
        "completeness_score": round(float(completeness), 1),
        "impact_score": round(impact, 1),
        "strengths": strengths,
        "weaknesses": weaknesses,
        "suggestions": suggestions,
        "summary": summary,
        "provider": provider_name,
        "matched_skills": matched_skills[:10],
        "missing_skills": missing_skills[:10],
    }
