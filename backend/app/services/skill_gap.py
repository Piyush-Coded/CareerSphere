"""Skill gap analysis with a prioritized learning plan."""

from __future__ import annotations

from typing import TYPE_CHECKING, Any

from app.models.profile import StudentProfile

if TYPE_CHECKING:
    from app.models.job import Job

TARGET_PROFICIENCY = 4

RESOURCE_LIBRARY: dict[str, list[dict[str, str]]] = {
    "python": [
        {"title": "Official Python Tutorial", "url": "https://docs.python.org/3/tutorial/", "type": "docs"},
        {"title": "Real Python", "url": "https://realpython.com/", "type": "course"},
        {
            "title": "freeCodeCamp Python Curriculum",
            "url": "https://www.freecodecamp.org/learn/scientific-computing-with-python/",
            "type": "practice",
        },
    ],
    "java": [
        {
            "title": "Java Tutorials (Oracle)",
            "url": "https://docs.oracle.com/javase/tutorial/",
            "type": "docs",
        },
        {"title": "Baeldung Java Guides", "url": "https://www.baeldung.com/", "type": "practice"},
    ],
    "javascript": [
        {
            "title": "MDN JavaScript Guide",
            "url": "https://developer.mozilla.org/en-US/docs/Web/JavaScript/Guide",
            "type": "docs",
        },
        {"title": "javascript.info", "url": "https://javascript.info/", "type": "course"},
    ],
    "typescript": [
        {
            "title": "TypeScript Handbook",
            "url": "https://www.typescriptlang.org/docs/handbook/intro.html",
            "type": "docs",
        },
        {
            "title": "Total TypeScript Beginners",
            "url": "https://www.totaltypescript.com/tutorials/beginners-typescript",
            "type": "course",
        },
    ],
    "react": [
        {"title": "React Official Learn", "url": "https://react.dev/learn", "type": "docs"},
        {
            "title": "freeCodeCamp React Course",
            "url": "https://www.freecodecamp.org/learn/front-end-development-libraries/",
            "type": "practice",
        },
    ],
    "sql": [
        {"title": "SQLBolt", "url": "https://sqlbolt.com/", "type": "practice"},
        {"title": "PostgreSQL Tutorial", "url": "https://www.postgresqltutorial.com/", "type": "docs"},
    ],
    "postgresql": [
        {"title": "PostgreSQL Documentation", "url": "https://www.postgresql.org/docs/", "type": "docs"},
        {"title": "PostgreSQL Exercises", "url": "https://pgexercises.com/", "type": "practice"},
    ],
    "docker": [
        {"title": "Docker Get Started", "url": "https://docs.docker.com/get-started/", "type": "docs"},
        {"title": "Play with Docker", "url": "https://labs.play-with-docker.com/", "type": "practice"},
    ],
    "kubernetes": [
        {"title": "Kubernetes Tutorials", "url": "https://kubernetes.io/docs/tutorials/", "type": "docs"},
        {
            "title": "Killercoda Kubernetes Labs",
            "url": "https://killercoda.com/kubernetes",
            "type": "practice",
        },
    ],
    "aws": [
        {"title": "AWS Skill Builder", "url": "https://skillbuilder.aws/", "type": "course"},
        {"title": "AWS Documentation", "url": "https://docs.aws.amazon.com/", "type": "docs"},
    ],
    "machine learning": [
        {
            "title": "scikit-learn User Guide",
            "url": "https://scikit-learn.org/stable/user_guide.html",
            "type": "docs",
        },
        {
            "title": "Kaggle Intro to Machine Learning",
            "url": "https://www.kaggle.com/learn/intro-to-machine-learning",
            "type": "practice",
        },
        {"title": "fast.ai", "url": "https://course.fast.ai/", "type": "course"},
    ],
    "data analysis": [
        {"title": "Kaggle Pandas Course", "url": "https://www.kaggle.com/learn/pandas", "type": "practice"},
        {"title": "pandas Documentation", "url": "https://pandas.pydata.org/docs/", "type": "docs"},
    ],
    "figma": [
        {"title": "Figma Learn", "url": "https://www.figma.com/resource-library/", "type": "docs"},
        {"title": "Figma YouTube", "url": "https://www.youtube.com/@Figma", "type": "course"},
    ],
    "seo": [
        {
            "title": "Google Search Central",
            "url": "https://developers.google.com/search/docs",
            "type": "docs",
        },
        {
            "title": "Ahrefs SEO Course",
            "url": "https://ahrefs.com/academy/seo-training-course",
            "type": "course",
        },
    ],
    "financial analysis": [
        {
            "title": "CFI Financial Analysis Courses",
            "url": "https://corporatefinanceinstitute.com/",
            "type": "course",
        },
        {
            "title": "Investopedia Financial Analysis",
            "url": "https://www.investopedia.com/financial-analysis-4689641",
            "type": "docs",
        },
    ],
    "communication": [
        {"title": "Toastmasters Pathways", "url": "https://www.toastmasters.org/", "type": "practice"},
        {
            "title": "Coursera Communication Skills",
            "url": "https://www.coursera.org/browse/personal-development",
            "type": "course",
        },
    ],
}

DEFAULT_RESOURCES = [
    {"title": "roadmap.sh Learning Roadmaps", "url": "https://roadmap.sh/", "type": "roadmap"},
    {"title": "freeCodeCamp Curriculum", "url": "https://www.freecodecamp.org/learn/", "type": "practice"},
    {"title": "Coursera Skill Courses", "url": "https://www.coursera.org/", "type": "course"},
]


def _resources_for(skill_name: str) -> list[dict[str, str]]:
    key = skill_name.strip().lower()
    for library_key, resources in RESOURCE_LIBRARY.items():
        if library_key in key or key in library_key:
            return resources
    return DEFAULT_RESOURCES


def analyze_skill_gap(profile: StudentProfile | None, job: Job) -> dict[str, Any]:
    proficient_by_name: dict[str, int] = {}
    ids_by_name: dict[str, int] = {}
    if profile:
        for link in profile.student_skills:
            if link.skill:
                name = link.skill.name.lower()
                proficient_by_name[name] = link.proficiency
                ids_by_name[name] = link.skill.id

    matched: list[dict[str, Any]] = []
    weak: list[dict[str, Any]] = []
    missing: list[dict[str, Any]] = []
    plan_candidates: list[tuple[float, dict[str, Any]]] = []
    total_weight = 0.0
    earned_weight = 0.0

    for link in job.job_skills:
        if not link.skill:
            continue
        name = link.skill.name
        key = name.lower()
        weight = max(0.1, link.weight or 1.0) * (2.0 if link.is_required else 1.0)
        total_weight += weight
        proficiency = proficient_by_name.get(key)
        if proficiency is None:
            missing.append(
                {
                    "skill_id": link.skill.id,
                    "name": name,
                    "required": link.is_required,
                    "proficiency": None,
                    "gap": 3,
                }
            )
            plan_candidates.append(
                (weight, {"name": name, "required": link.is_required, "proficiency": 0, "gap": 3})
            )
        elif proficiency < 3:
            weak.append(
                {
                    "skill_id": link.skill.id,
                    "name": name,
                    "required": link.is_required,
                    "proficiency": proficiency,
                    "gap": 3 - proficiency,
                }
            )
            earned_weight += weight * (proficiency / 3)
            plan_candidates.append(
                (
                    weight * 0.8,
                    {
                        "name": name,
                        "required": link.is_required,
                        "proficiency": proficiency,
                        "gap": 3 - proficiency,
                    },
                )
            )
        else:
            matched.append(
                {
                    "skill_id": link.skill.id,
                    "name": name,
                    "required": link.is_required,
                    "proficiency": proficiency,
                    "gap": 0,
                }
            )
            earned_weight += weight

    readiness = round(100 * earned_weight / total_weight, 1) if total_weight else 100.0
    plan_candidates.sort(key=lambda item: item[0], reverse=True)

    learning_plan: list[dict[str, Any]] = []
    for priority, (_, candidate) in enumerate(plan_candidates[:8], start=1):
        gap = candidate["gap"]
        weeks = round(max(1.0, gap * 1.5 + (1.0 if candidate["required"] else 0.0)), 1)
        learning_plan.append(
            {
                "skill": candidate["name"],
                "priority": priority,
                "current_proficiency": candidate["proficiency"],
                "target_proficiency": TARGET_PROFICIENCY,
                "estimated_weeks": weeks,
                "resources": _resources_for(candidate["name"]),
            }
        )

    total_skills = len(matched) + len(weak) + len(missing)
    summary = (
        f"You meet {len(matched)} of {total_skills} skills for {job.title} ({readiness:.0f}% readiness). "
    )
    if missing:
        summary += f"Priority gaps: {', '.join(item['name'] for item in missing[:3])}. "
    elif weak:
        summary += f"Strengthen: {', '.join(item['name'] for item in weak[:3])}. "
    else:
        summary += "You cover every listed skill — focus on interview evidence and portfolio projects. "
    if learning_plan:
        summary += (
            f"Start with {learning_plan[0]['skill']} (about {learning_plan[0]['estimated_weeks']:.0f} weeks)."
        )

    return {
        "job_id": job.id,
        "job_title": job.title,
        "company_name": job.company.name if job.company else "",
        "readiness_score": readiness,
        "matched": matched,
        "weak": weak,
        "missing": missing,
        "learning_plan": learning_plan,
        "summary": summary,
    }
