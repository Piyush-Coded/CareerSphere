"""Idempotent demo data for CareerSphere.

Usage:
    python -m app.seed

Requires `SEED_DEMO_PASSWORD` in the environment (or .env). Run migrations first.
"""

from __future__ import annotations

from datetime import UTC, date, datetime, timedelta

from sqlalchemy import select

from app.core.config import settings
from app.core.security import hash_password
from app.db.session import SessionLocal
from app.models.application import Application, ApplicationEvent
from app.models.company import Company
from app.models.enums import (
    ApplicationStatus,
    EmploymentType,
    ExperienceLevel,
    InterviewMode,
    InterviewStatus,
    JobStatus,
    NotificationType,
    ResumeStatus,
    ScheduledInterviewStatus,
    UserRole,
)
from app.models.interview import InterviewSession
from app.models.job import Job, JobSkill, SavedJob
from app.models.notification import Notification
from app.models.profile import Education, Experience, StudentProfile, StudentSkill
from app.models.resume import Resume
from app.models.scheduled_interview import ScheduledInterview
from app.models.user import User
from app.services.interview import generate_questions
from app.services.profiles import get_or_create_skill
from app.services.resume_parser import parse_resume_text

DEMO_PASSWORD_FALLBACK_MESSAGE = "Set SEED_DEMO_PASSWORD before running the seed script."

SKILL_CATEGORIES = {
    "Python": "Programming",
    "TypeScript": "Programming",
    "JavaScript": "Programming",
    "SQL": "Data",
    "React": "Frontend",
    "FastAPI": "Backend",
    "PostgreSQL": "Database",
    "Docker": "DevOps",
    "AWS": "Cloud",
    "Git": "Tools",
    "Tableau": "Data",
    "Statistics": "Data",
    "A/B Testing": "Data",
    "Figma": "Design",
    "UX Research": "Design",
    "Prototyping": "Design",
    "SEO": "Marketing",
    "Content Marketing": "Marketing",
    "Google Analytics": "Marketing",
    "Communication": "Soft skills",
    "Problem Solving": "Soft skills",
}

ALEX_RESUME = """ALEX MORGAN
Full-Stack Developer
Berlin, Germany | alex.morgan@example.com | +49 30 1234567
linkedin.com/in/alexmorgan | github.com/alexmorgan

SUMMARY
Full-stack developer with 2 years of experience building accessible, responsive web applications.
Comfortable across React, TypeScript, Python, FastAPI and PostgreSQL, with a focus on clean APIs and
measurable performance improvements.

SKILLS
Python, TypeScript, JavaScript, React, FastAPI, SQL, PostgreSQL, Docker, Git, REST, Tailwind CSS

EXPERIENCE
Junior Full-Stack Developer | BrightLabs | Jan 2024 - Present
- Built and shipped 12 customer-facing features in React and TypeScript, reducing page load time by 32%.
- Designed FastAPI endpoints backed by PostgreSQL, improving API p95 latency from 420ms to 180ms.
- Automated deployment checks with Docker and GitHub Actions, cutting release time by 45%.

EDUCATION
B.Sc. Computer Science | Technical University of Berlin | 2019 - 2023
Grade: 1.7

PROJECTS
CareerSphere skill-matching prototype: hybrid TF-IDF and skill-coverage recommender used by 120 beta users.
Accessible design system: 30 components with WCAG AA contrast and keyboard navigation.

CERTIFICATIONS
AWS Cloud Practitioner (2024)
"""

JAMIE_RESUME = """JAMIE RIVERA
Data Analyst
Remote, United States | jamie.rivera@example.com | +1 415 555 0134
linkedin.com/in/jamierivera | github.com/jamierivera

SUMMARY
Data analyst with 3 years of experience translating product and growth questions into measurable
experiments. Strong SQL, Python, Tableau and A/B testing background.

SKILLS
SQL, Python, Tableau, Statistics, A/B Testing, Excel, Communication, Data Visualization

EXPERIENCE
Data Analyst | Cloudline | Mar 2023 - Present
- Built 18 Tableau dashboards used by 9 teams, reducing weekly reporting time by 6 hours.
- Designed and analyzed 24 A/B tests, identifying a checkout change that increased conversion by 4.8%.
- Automated data quality checks in Python, catching 15 upstream issues before customer impact.

EDUCATION
B.A. Economics | University of California, Davis | 2018 - 2022

CERTIFICATIONS
Google Data Analytics Professional Certificate
"""


def _skill(db, name: str):
    return get_or_create_skill(db, name, SKILL_CATEGORIES.get(name, "General"))


def _add_skills(db, profile: StudentProfile, skills: list[tuple[str, int, float]]) -> None:
    for name, proficiency, years in skills:
        skill = _skill(db, name)
        profile.student_skills.append(
            StudentSkill(skill=skill, proficiency=proficiency, years_experience=years)
        )


def _job_skills(db, job: Job, skills: list[tuple[str, bool, float]]) -> None:
    # Attach the job before skill lookups flush the session, otherwise SQLAlchemy
    # warns about transient Job/JobSkill objects behind persistent relationships.
    db.add(job)
    for name, required, weight in skills:
        job.job_skills.append(JobSkill(skill=_skill(db, name), is_required=required, weight=weight))


def seed() -> None:
    if not settings.seed_demo_password:
        raise SystemExit(DEMO_PASSWORD_FALLBACK_MESSAGE)

    password_hash = hash_password(settings.seed_demo_password)
    db = SessionLocal()
    try:
        if db.scalar(select(User.id).where(User.email == "admin@careersphere.dev")):
            print("Seed data already present — nothing to do.")
            return

        admin = User(
            email="admin@careersphere.dev",
            full_name="Sam Admin",
            hashed_password=password_hash,
            role=UserRole.ADMIN,
            is_verified=True,
        )
        recruiter = User(
            email="recruiter@careersphere.dev",
            full_name="Jordan Lee",
            hashed_password=password_hash,
            role=UserRole.RECRUITER,
            is_verified=True,
        )
        alex = User(
            email="student@careersphere.dev",
            full_name="Alex Morgan",
            hashed_password=password_hash,
            role=UserRole.STUDENT,
            is_verified=True,
        )
        jamie = User(
            email="jamie@careersphere.dev",
            full_name="Jamie Rivera",
            hashed_password=password_hash,
            role=UserRole.STUDENT,
            is_verified=True,
        )
        db.add_all([admin, recruiter, alex, jamie])
        db.flush()

        alex_profile = StudentProfile(
            user=alex,
            headline="Full-stack developer building accessible web products",
            bio=(
                "I build responsive React interfaces and pragmatic FastAPI services. I care about "
                "accessibility, clean data models and shipping measurable improvements."
            ),
            location="Berlin, Germany",
            phone="+49 30 1234567",
            linkedin_url="https://linkedin.com/in/alexmorgan",
            github_url="https://github.com/alexmorgan",
            portfolio_url="https://alexmorgan.dev",
            current_title="Junior Full-Stack Developer",
            years_experience=2.0,
            education_level="Bachelor's degree",
        )
        jamie_profile = StudentProfile(
            user=jamie,
            headline="Data analyst focused on product and growth metrics",
            bio=(
                "I turn messy product data into clear decisions. Experienced in SQL, Python, "
                "experimentation and dashboarding for cross-functional teams."
            ),
            location="Remote, United States",
            linkedin_url="https://linkedin.com/in/jamierivera",
            github_url="https://github.com/jamierivera",
            current_title="Data Analyst",
            years_experience=3.0,
            education_level="Bachelor's degree",
        )
        db.add_all([alex_profile, jamie_profile])
        db.flush()

        _add_skills(
            db,
            alex_profile,
            [
                ("Python", 3, 2.0),
                ("React", 4, 2.0),
                ("TypeScript", 3, 2.0),
                ("SQL", 3, 2.0),
                ("FastAPI", 3, 1.5),
                ("PostgreSQL", 3, 1.5),
                ("Docker", 2, 1.0),
                ("Git", 4, 3.0),
            ],
        )
        _add_skills(
            db,
            jamie_profile,
            [
                ("SQL", 5, 3.0),
                ("Python", 4, 2.5),
                ("Tableau", 4, 3.0),
                ("Statistics", 3, 2.0),
                ("A/B Testing", 4, 2.0),
                ("Communication", 4, 3.0),
            ],
        )
        alex_profile.education.append(
            Education(
                institution="Technical University of Berlin",
                degree="B.Sc. Computer Science",
                field_of_study="Computer Science",
                start_year=2019,
                end_year=2023,
                grade="1.7",
            )
        )
        alex_profile.experience.append(
            Experience(
                company="BrightLabs",
                title="Junior Full-Stack Developer",
                start_date=date(2024, 1, 1),
                is_current=True,
                description=(
                    "Ship React/TypeScript features and FastAPI services; cut page load time 32% "
                    "and API p95 latency from 420ms to 180ms."
                ),
            )
        )
        jamie_profile.education.append(
            Education(
                institution="University of California, Davis",
                degree="B.A. Economics",
                field_of_study="Economics",
                start_year=2018,
                end_year=2022,
            )
        )
        jamie_profile.experience.append(
            Experience(
                company="Cloudline",
                title="Data Analyst",
                start_date=date(2023, 3, 1),
                is_current=True,
                description=(
                    "Built 18 Tableau dashboards, designed 24 A/B tests and automated data-quality "
                    "checks in Python."
                ),
            )
        )

        novatech = Company(
            owner_id=recruiter.id,
            name="NovaTech Labs",
            slug="novatech-labs",
            tagline="Product engineering for modern teams",
            description=(
                "NovaTech Labs is a 120-person product engineering company building data-rich web "
                "platforms for European customers. We value craft, accessibility and sustainable pace."
            ),
            industry="Software",
            company_size="51-200",
            website="https://novatech.example.com",
            location="Berlin, Germany",
            is_verified=True,
        )
        greengrid = Company(
            owner_id=recruiter.id,
            name="GreenGrid Energy",
            slug="greengrid-energy",
            tagline="Data-driven clean energy",
            description=(
                "GreenGrid Energy builds analytics and operations software for renewable energy "
                "providers. Remote-first with teams across the US and Europe."
            ),
            industry="Climate Tech",
            company_size="201-1000",
            website="https://greengrid.example.com",
            location="Remote",
            is_verified=True,
        )
        pixelforge = Company(
            owner_id=recruiter.id,
            name="PixelForge Studio",
            slug="pixelforge-studio",
            tagline="Design systems that ship",
            description=(
                "PixelForge is a compact product design studio partnering with early-stage startups "
                "on research, interaction design and design systems."
            ),
            industry="Design",
            company_size="11-50",
            website="https://pixelforge.example.com",
            location="Amsterdam, Netherlands",
            is_verified=False,
        )
        db.add_all([novatech, greengrid, pixelforge])
        db.flush()

        now = datetime.now(UTC)
        frontend_job = Job(
            company=novatech,
            recruiter_id=recruiter.id,
            title="Frontend Engineer",
            description=(
                "Join our product engineering team to build accessible, performant interfaces for "
                "our customer analytics platform. You will collaborate with design and backend "
                "teams and own features end to end."
            ),
            responsibilities=(
                "Build React and TypeScript features; maintain our design system; improve Core Web "
                "Vitals; partner with product and design; review code and mentor peers."
            ),
            requirements=(
                "2+ years of professional frontend experience; strong React and TypeScript; "
                "experience with REST APIs and testing; understanding of accessibility."
            ),
            location="Berlin, Germany",
            is_remote=True,
            employment_type=EmploymentType.FULL_TIME,
            experience_level=ExperienceLevel.MID,
            salary_min=70000,
            salary_max=95000,
            currency="EUR",
            status=JobStatus.PUBLISHED,
            expires_at=now + timedelta(days=45),
        )
        _job_skills(
            db,
            frontend_job,
            [
                ("React", True, 1.5),
                ("TypeScript", True, 1.5),
                ("JavaScript", True, 1.0),
                ("Accessibility", True, 0.8),
                ("Tailwind CSS", False, 0.5),
                ("Git", False, 0.5),
            ],
        )
        backend_job = Job(
            company=novatech,
            recruiter_id=recruiter.id,
            title="Backend Python Engineer",
            description=(
                "Own core APIs and data workflows behind our analytics products. You will design "
                "PostgreSQL schemas, build FastAPI services and improve reliability with observability "
                "and automated testing."
            ),
            responsibilities=(
                "Design and ship FastAPI services; optimize PostgreSQL queries; build background "
                "jobs; improve CI/CD and observability; review architecture decisions."
            ),
            requirements=(
                "3+ years of Python experience; FastAPI or Django; strong SQL and PostgreSQL; "
                "Docker; cloud deployment experience; testing discipline."
            ),
            location="Berlin, Germany",
            is_remote=False,
            employment_type=EmploymentType.FULL_TIME,
            experience_level=ExperienceLevel.MID,
            salary_min=75000,
            salary_max=100000,
            currency="EUR",
            status=JobStatus.PUBLISHED,
            expires_at=now + timedelta(days=30),
        )
        _job_skills(
            db,
            backend_job,
            [
                ("Python", True, 1.5),
                ("FastAPI", True, 1.2),
                ("PostgreSQL", True, 1.2),
                ("SQL", True, 1.0),
                ("Docker", True, 0.8),
                ("AWS", False, 0.6),
            ],
        )
        junior_job = Job(
            company=novatech,
            recruiter_id=recruiter.id,
            title="Junior Full-Stack Developer",
            description=(
                "A supportive first role for a developer who enjoys both interfaces and APIs. "
                "You will pair with senior engineers, ship small features frequently and learn our "
                "product stack: React, TypeScript, FastAPI and PostgreSQL."
            ),
            responsibilities=(
                "Build UI components and API endpoints; write tests; participate in code reviews; "
                "troubleshoot production issues with mentor support."
            ),
            requirements=(
                "0-2 years of experience; familiarity with React, Python or similar; curiosity and "
                "communication; a portfolio project you can discuss."
            ),
            location="Berlin, Germany",
            is_remote=True,
            employment_type=EmploymentType.FULL_TIME,
            experience_level=ExperienceLevel.ENTRY,
            salary_min=52000,
            salary_max=68000,
            currency="EUR",
            status=JobStatus.PUBLISHED,
            expires_at=now + timedelta(days=60),
        )
        _job_skills(
            db,
            junior_job,
            [
                ("React", True, 1.2),
                ("Python", True, 1.2),
                ("TypeScript", False, 0.8),
                ("SQL", False, 0.8),
                ("Git", False, 0.5),
            ],
        )
        data_job = Job(
            company=greengrid,
            recruiter_id=recruiter.id,
            title="Data Analyst",
            description=(
                "Help renewable energy teams make better decisions with trustworthy dashboards and "
                "rigorous experiments. You will partner with product and operations and own metrics "
                "from definition through analysis."
            ),
            responsibilities=(
                "Write SQL and Python analyses; build Tableau dashboards; design and evaluate A/B "
                "tests; improve data quality; communicate insights to non-technical partners."
            ),
            requirements=(
                "2+ years in analytics; advanced SQL; Python (pandas); visualization tools; "
                "statistics fundamentals; clear communication."
            ),
            location="Remote, United States",
            is_remote=True,
            employment_type=EmploymentType.FULL_TIME,
            experience_level=ExperienceLevel.MID,
            salary_min=85000,
            salary_max=110000,
            currency="USD",
            status=JobStatus.PUBLISHED,
            expires_at=now + timedelta(days=50),
        )
        _job_skills(
            db,
            data_job,
            [
                ("SQL", True, 1.5),
                ("Python", True, 1.2),
                ("Tableau", True, 1.0),
                ("A/B Testing", True, 0.9),
                ("Statistics", True, 0.8),
                ("Communication", False, 0.5),
            ],
        )
        growth_job = Job(
            company=greengrid,
            recruiter_id=recruiter.id,
            title="Growth Marketing Manager",
            description=(
                "Own acquisition experiments and content strategy for our B2B clean-energy products. "
                "You will work with sales and product marketing to build a measurable growth engine."
            ),
            responsibilities=(
                "Plan SEO and content programs; run paid and organic experiments; build attribution "
                "reporting; partner with sales on pipeline quality."
            ),
            requirements=(
                "3+ years in growth marketing; SEO and content experience; analytics fluency; "
                "experimentation mindset; excellent writing."
            ),
            location="Remote",
            is_remote=True,
            employment_type=EmploymentType.FULL_TIME,
            experience_level=ExperienceLevel.MID,
            salary_min=80000,
            salary_max=105000,
            currency="USD",
            status=JobStatus.PUBLISHED,
            expires_at=now + timedelta(days=35),
        )
        _job_skills(
            db,
            growth_job,
            [
                ("SEO", True, 1.3),
                ("Content Marketing", True, 1.3),
                ("Google Analytics", True, 1.0),
                ("HubSpot", False, 0.7),
                ("Communication", False, 0.5),
            ],
        )
        design_job = Job(
            company=pixelforge,
            recruiter_id=recruiter.id,
            title="Product Designer",
            description=(
                "Shape early-stage products from discovery through polished UI. You will run "
                "research, prototype in Figma and collaborate closely with founders and engineers."
            ),
            responsibilities=(
                "Lead discovery interviews; create flows and prototypes; maintain design systems; "
                "test with users; hand off production-ready designs."
            ),
            requirements=(
                "3+ years in product design; strong Figma; UX research experience; portfolio "
                "showing shipped work; collaboration and communication."
            ),
            location="Amsterdam, Netherlands",
            is_remote=False,
            employment_type=EmploymentType.CONTRACT,
            experience_level=ExperienceLevel.MID,
            salary_min=60000,
            salary_max=80000,
            currency="EUR",
            status=JobStatus.PUBLISHED,
            expires_at=now + timedelta(days=25),
        )
        _job_skills(
            db,
            design_job,
            [
                ("Figma", True, 1.5),
                ("UX Research", True, 1.2),
                ("Prototyping", True, 1.0),
                ("UI Design", True, 1.0),
                ("Communication", False, 0.5),
            ],
        )
        draft_job = Job(
            company=novatech,
            recruiter_id=recruiter.id,
            title="Senior DevOps Engineer",
            description=(
                "Draft role: lead our platform reliability work, infrastructure as code and developer "
                "experience improvements."
            ),
            responsibilities="Own Kubernetes platform, Terraform, CI/CD and observability.",
            requirements="5+ years of DevOps/SRE experience with AWS and Kubernetes.",
            location="Berlin, Germany",
            is_remote=True,
            employment_type=EmploymentType.FULL_TIME,
            experience_level=ExperienceLevel.SENIOR,
            salary_min=100000,
            salary_max=130000,
            currency="EUR",
            status=JobStatus.DRAFT,
        )
        _job_skills(
            db,
            draft_job,
            [("Kubernetes", True, 1.5), ("AWS", True, 1.3), ("Terraform", True, 1.0), ("Docker", True, 0.8)],
        )
        db.add_all([frontend_job, backend_job, junior_job, data_job, growth_job, design_job, draft_job])
        db.flush()

        # Demo resumes stored as real files so upload/parse/download flows are demonstrable.
        resume_dir = settings.upload_path / "resumes"
        resume_dir.mkdir(parents=True, exist_ok=True)
        alex_resume_path = resume_dir / "seed-alex-morgan.txt"
        alex_resume_path.write_text(ALEX_RESUME, encoding="utf-8")
        alex_resume = Resume(
            student_id=alex.id,
            filename="Alex_Morgan_Resume.txt",
            stored_filename="seed-alex-morgan.txt",
            file_path="resumes/seed-alex-morgan.txt",
            mime_type="text/plain",
            size_bytes=len(ALEX_RESUME.encode("utf-8")),
            raw_text=ALEX_RESUME,
            parsed_data=parse_resume_text(ALEX_RESUME),
            status=ResumeStatus.PARSED,
            is_primary=True,
        )
        jamie_resume_path = resume_dir / "seed-jamie-rivera.txt"
        jamie_resume_path.write_text(JAMIE_RESUME, encoding="utf-8")
        jamie_resume = Resume(
            student_id=jamie.id,
            filename="Jamie_Rivera_Resume.txt",
            stored_filename="seed-jamie-rivera.txt",
            file_path="resumes/seed-jamie-rivera.txt",
            mime_type="text/plain",
            size_bytes=len(JAMIE_RESUME.encode("utf-8")),
            raw_text=JAMIE_RESUME,
            parsed_data=parse_resume_text(JAMIE_RESUME),
            status=ResumeStatus.PARSED,
            is_primary=True,
        )
        db.add_all([alex_resume, jamie_resume])
        db.flush()

        def application(student, job, resume, status, days_ago, note, events):
            created = now - timedelta(days=days_ago)
            app = Application(
                job=job,
                student_id=student.id,
                resume_id=resume.id,
                status=status,
                match_score=round(70 + len(events) * 4.5, 1),
                cover_letter=note,
                created_at=created,
                updated_at=created + timedelta(days=len(events)),
            )
            app.events.append(
                ApplicationEvent(
                    from_status=None,
                    to_status=ApplicationStatus.APPLIED,
                    actor_id=student.id,
                    note="Application submitted",
                    created_at=created,
                )
            )
            for index, (from_status, to_status, event_note) in enumerate(events, start=1):
                app.events.append(
                    ApplicationEvent(
                        from_status=from_status,
                        to_status=to_status,
                        actor_id=recruiter.id,
                        note=event_note,
                        created_at=created + timedelta(days=index),
                    )
                )
            db.add(app)
            return app

        alex_frontend_app = application(
            alex,
            frontend_job,
            alex_resume,
            ApplicationStatus.SCREENING,
            9,
            "I would love to bring my React and accessibility experience to NovaTech.",
            [
                (
                    ApplicationStatus.APPLIED,
                    ApplicationStatus.SCREENING,
                    "Portfolio reviewed — moving to screening.",
                )
            ],
        )
        application(
            alex,
            junior_job,
            alex_resume,
            ApplicationStatus.APPLIED,
            2,
            "Excited about the mentorship-focused full-stack role.",
            [],
        )
        jamie_data_app = application(
            jamie,
            data_job,
            jamie_resume,
            ApplicationStatus.INTERVIEW,
            12,
            "My experimentation and dashboard work maps closely to this role.",
            [
                (ApplicationStatus.APPLIED, ApplicationStatus.SCREENING, "Strong SQL background."),
                (ApplicationStatus.SCREENING, ApplicationStatus.INTERVIEW, "Scheduled technical interview."),
            ],
        )
        application(
            jamie,
            growth_job,
            jamie_resume,
            ApplicationStatus.REJECTED,
            18,
            "Interested in moving from analytics into growth.",
            [
                (ApplicationStatus.APPLIED, ApplicationStatus.SCREENING, "Reviewed."),
                (
                    ApplicationStatus.SCREENING,
                    ApplicationStatus.REJECTED,
                    "Looking for deeper paid-acquisition experience.",
                ),
            ],
        )
        application(
            jamie,
            frontend_job,
            jamie_resume,
            ApplicationStatus.APPLIED,
            1,
            "Exploring a product-facing role.",
            [],
        )
        db.add(SavedJob(student_id=alex.id, job_id=backend_job.id))
        db.add(SavedJob(student_id=jamie.id, job_id=junior_job.id))
        db.flush()
        db.add_all(
            [
                ScheduledInterview(
                    application_id=alex_frontend_app.id,
                    recruiter_id=recruiter.id,
                    student_id=alex.id,
                    scheduled_at=(now + timedelta(days=2)).replace(
                        hour=10, minute=30, second=0, microsecond=0
                    ),
                    duration_minutes=45,
                    mode=InterviewMode.VIDEO,
                    location="https://meet.example.com/novatech-frontend",
                    notes="Portfolio walkthrough followed by a React pairing exercise.",
                    status=ScheduledInterviewStatus.SCHEDULED,
                ),
                ScheduledInterview(
                    application_id=jamie_data_app.id,
                    recruiter_id=recruiter.id,
                    student_id=jamie.id,
                    scheduled_at=(now + timedelta(days=1)).replace(
                        hour=14, minute=0, second=0, microsecond=0
                    ),
                    duration_minutes=60,
                    mode=InterviewMode.VIDEO,
                    location="https://meet.example.com/novatech-data",
                    notes="SQL and experimentation case study.",
                    status=ScheduledInterviewStatus.SCHEDULED,
                ),
            ]
        )

        interview = InterviewSession(
            student_id=jamie.id,
            job_id=data_job.id,
            role_title="Data Analyst",
            difficulty="mid",
            questions=generate_questions("Data Analyst", "mid"),
            answers=[],
            status=InterviewStatus.IN_PROGRESS,
        )
        # Unfinished session so the demo can be continued interactively.
        db.add(interview)

        db.add_all(
            [
                Notification(
                    user_id=alex.id,
                    type=NotificationType.STATUS,
                    title="Application update: Screening",
                    message="Your application for Frontend Engineer at NovaTech Labs is now screening.",
                    link="/applications",
                ),
                Notification(
                    user_id=alex.id,
                    type=NotificationType.INTERVIEW,
                    title="Interview scheduled: Frontend Engineer",
                    message=(
                        "NovaTech Labs scheduled a video call for your Frontend Engineer application."
                    ),
                    link="/student/interviews",
                ),
                Notification(
                    user_id=recruiter.id,
                    type=NotificationType.APPLICATION,
                    title="New application: Frontend Engineer",
                    message="Jamie Rivera applied for Frontend Engineer.",
                    link="/recruiter/applicants",
                ),
                Notification(
                    user_id=admin.id,
                    type=NotificationType.SYSTEM,
                    title="Welcome to the admin console",
                    message="Demo data is ready. Review companies, jobs and platform analytics.",
                    link="/admin",
                ),
            ]
        )

        db.commit()
        print("Seed complete.")
        print("Demo accounts (password = SEED_DEMO_PASSWORD):")
        print("  admin@careersphere.dev")
        print("  recruiter@careersphere.dev")
        print("  student@careersphere.dev")
        print("  jamie@careersphere.dev")
    except Exception:
        db.rollback()
        raise
    finally:
        db.close()


if __name__ == "__main__":
    seed()
