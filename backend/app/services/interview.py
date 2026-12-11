"""AI interview preparation: question generation and rubric-based feedback."""

from __future__ import annotations

import re
from datetime import UTC, datetime
from typing import Any

from app.ai.provider import get_ai_provider

CATEGORY_KEYWORDS: dict[str, tuple[str, ...]] = {
    "software": (
        "software",
        "engineer",
        "developer",
        "frontend",
        "backend",
        "full stack",
        "fullstack",
        "devops",
        "mobile",
        "android",
        "ios",
        "qa",
        "site reliability",
        "sre",
    ),
    # Finance is checked before data so "Financial Analyst" is not classified as data.
    "finance": ("finance", "financial", "account", "audit", "investment", "banking", "tax"),
    "product": ("product", "program manager", "project manager", "scrum", "owner"),
    "design": ("design", "ux", "ui", "figma", "graphic", "visual"),
    "marketing": ("marketing", "growth", "seo", "content", "brand", "social media"),
    "data": ("data", "analyst", "analytics", "scientist", "machine learning", "ml", "ai", "bi"),
    "general": (),
}

BEHAVIORAL_BANK: dict[str, list[dict[str, Any]]] = {
    "entry": [
        {
            "question": "Tell me about a project you are proud of. What was your role and what impact did you have?",
            "focus": ["project", "role", "action", "impact", "result"],
            "guidance": "Use STAR: Situation, Task, Action, Result. End with a measurable outcome.",
        },
        {
            "question": "Describe a time you had to learn something quickly to meet a deadline.",
            "focus": ["learning", "deadline", "approach", "result", "time"],
            "guidance": "Show your learning process, the trade-offs you made and the concrete outcome.",
        },
        {
            "question": "Tell me about a time you worked with others to overcome a challenge.",
            "focus": ["team", "challenge", "communication", "action", "outcome"],
            "guidance": "Highlight collaboration, your specific contribution and what the team achieved.",
        },
    ],
    "mid": [
        {
            "question": "Describe a situation where you took ownership beyond your assigned responsibilities.",
            "focus": ["ownership", "initiative", "impact", "stakeholders", "result"],
            "guidance": "Explain the gap you noticed, the action you took and the measured result.",
        },
        {
            "question": "Tell me about a time you disagreed with a teammate or stakeholder. How did you resolve it?",
            "focus": ["disagreement", "communication", "resolution", "listening", "outcome"],
            "guidance": "Focus on listening, data-driven reasoning and preserving the relationship.",
        },
        {
            "question": "Describe a time you had competing priorities. How did you decide what to do first?",
            "focus": ["priorities", "trade-off", "decision", "stakeholders", "result"],
            "guidance": "Show a transparent prioritization framework and the impact of your decision.",
        },
    ],
    "senior": [
        {
            "question": "Tell me about a time you influenced a decision without direct authority.",
            "focus": ["influence", "stakeholders", "evidence", "persuasion", "result"],
            "guidance": "Emphasize how you built alignment with evidence and stakeholder empathy.",
        },
        {
            "question": "Describe a difficult trade-off you made on a project. What did you optimize for?",
            "focus": ["trade-off", "decision", "risk", "impact", "learning"],
            "guidance": "Explain the constraints, options considered and how you measured success.",
        },
        {
            "question": "How have you mentored or developed other people? Give a concrete example.",
            "focus": ["mentoring", "growth", "feedback", "team", "result"],
            "guidance": "Describe the person's starting point, your interventions and their progress.",
        },
    ],
}

TECHNICAL_BANK: dict[str, dict[str, list[dict[str, Any]]]] = {
    "software": {
        "entry": [
            {
                "question": "Walk me through how you would build a small REST API from scratch. Which layers and tools would you choose?",
                "focus": ["rest", "api", "database", "validation", "authentication"],
                "guidance": "Cover routing, validation, persistence, auth and error handling.",
            },
            {
                "question": "Explain the difference between SQL and NoSQL databases and when you would use each.",
                "focus": ["sql", "nosql", "schema", "consistency", "scale"],
                "guidance": "Give concrete use cases and trade-offs rather than definitions only.",
            },
        ],
        "mid": [
            {
                "question": "How would you diagnose and fix a slow database-backed API endpoint?",
                "focus": ["profiling", "index", "query", "caching", "measurement"],
                "guidance": "Start with measurement, then indexes, query shape, caching and load testing.",
            },
            {
                "question": "Describe how you would design authentication and authorization for a multi-role web application.",
                "focus": ["jwt", "oauth", "rbac", "session", "security"],
                "guidance": "Distinguish authentication from authorization and discuss token storage and rotation.",
            },
        ],
        "senior": [
            {
                "question": "How would you migrate a monolith to services without breaking users? What would you sequence first?",
                "focus": ["migration", "strangler", "risk", "data", "rollback"],
                "guidance": "Discuss boundaries, incremental delivery, observability and rollback strategies.",
            },
            {
                "question": "How do you design for reliability when a critical dependency can fail?",
                "focus": ["reliability", "timeout", "retry", "circuit breaker", "fallback"],
                "guidance": "Cover timeouts, retries with jitter, idempotency, circuit breakers and SLOs.",
            },
        ],
    },
    "data": {
        "entry": [
            {
                "question": "How would you investigate a sudden drop in a key business metric?",
                "focus": ["metric", "hypothesis", "segmentation", "data quality", "validation"],
                "guidance": "Structure your answer: clarify the metric, check data quality, then segment.",
            },
            {
                "question": "Explain the difference between supervised and unsupervised learning with examples.",
                "focus": ["supervised", "unsupervised", "labels", "clustering", "examples"],
                "guidance": "Use concrete examples and mention evaluation approaches.",
            },
        ],
        "mid": [
            {
                "question": "How would you build a recommendation system for a job platform? What signals matter?",
                "focus": ["recommendation", "features", "ranking", "feedback", "evaluation"],
                "guidance": "Discuss candidates, ranking signals, cold start, evaluation and feedback loops.",
            },
            {
                "question": "Walk me through how you would design an A/B test and decide when to stop it.",
                "focus": ["hypothesis", "sample size", "metric", "significance", "guardrail"],
                "guidance": "Mention power analysis, primary/guardrail metrics and common pitfalls.",
            },
        ],
        "senior": [
            {
                "question": "How would you productionize a machine learning model and monitor it over time?",
                "focus": ["deployment", "monitoring", "drift", "retraining", "pipeline"],
                "guidance": "Cover data/feature pipelines, serving, drift detection and retraining triggers.",
            },
            {
                "question": "How do you balance model performance against explainability and fairness?",
                "focus": ["performance", "explainability", "fairness", "bias", "governance"],
                "guidance": "Discuss stakeholder needs, bias testing, documentation and trade-offs.",
            },
        ],
    },
    "product": {
        "entry": [
            {
                "question": "How would you decide which features to build first for a new product?",
                "focus": ["users", "problem", "impact", "effort", "prioritization"],
                "guidance": "Use a framework such as RICE and connect it to user evidence.",
            },
            {
                "question": "How do you write a clear user story and acceptance criteria?",
                "focus": ["user story", "acceptance criteria", "user", "outcome", "testable"],
                "guidance": "Use a concrete example with testable acceptance criteria.",
            },
        ],
        "mid": [
            {
                "question": "A key feature has low adoption. How would you diagnose and respond?",
                "focus": ["adoption", "funnel", "research", "hypothesis", "experiment"],
                "guidance": "Analyze funnel data, interview users, form hypotheses and test the highest-leverage fix.",
            },
            {
                "question": "How do you align engineering, design and business stakeholders on a roadmap?",
                "focus": ["roadmap", "alignment", "trade-off", "communication", "priorities"],
                "guidance": "Show how you make trade-offs explicit and communicate decisions.",
            },
        ],
        "senior": [
            {
                "question": "How would you set a product strategy for a mature product with slowing growth?",
                "focus": ["strategy", "growth", "market", "retention", "differentiation"],
                "guidance": "Discuss diagnosis, market context, strategic bets and success metrics.",
            },
            {
                "question": "Tell me how you would make a build/buy/partner decision with incomplete information.",
                "focus": ["decision", "risk", "cost", "capability", "time"],
                "guidance": "Lay out criteria, risks, reversibility and the decision process.",
            },
        ],
    },
    "design": {
        "entry": [
            {
                "question": "Walk me through your process for turning a user problem into a design solution.",
                "focus": ["research", "problem", "wireframe", "prototype", "test"],
                "guidance": "Cover discovery, ideation, prototyping and validation with user feedback.",
            },
            {
                "question": "How do you use accessibility principles in your designs?",
                "focus": ["accessibility", "contrast", "keyboard", "screen reader", "wcag"],
                "guidance": "Mention WCAG basics, inclusive research and testing with assistive tech.",
            },
        ],
        "mid": [
            {
                "question": "How do you evaluate whether a design is successful after launch?",
                "focus": ["metrics", "usability", "feedback", "iteration", "outcome"],
                "guidance": "Combine quantitative product metrics with qualitative usability evidence.",
            },
            {
                "question": "Describe how you collaborate with engineers during implementation.",
                "focus": ["handoff", "collaboration", "spec", "review", "quality"],
                "guidance": "Show iterative collaboration, design tokens/specs and QA of the built experience.",
            },
        ],
        "senior": [
            {
                "question": "How would you build and scale a design system across multiple teams?",
                "focus": ["design system", "governance", "adoption", "components", "documentation"],
                "guidance": "Discuss component governance, contribution models and measurable adoption.",
            },
            {
                "question": "How do you handle conflicting feedback from users and executives?",
                "focus": ["feedback", "evidence", "alignment", "trade-off", "decision"],
                "guidance": "Explain how you weigh evidence, frame trade-offs and communicate the decision.",
            },
        ],
    },
    "marketing": {
        "entry": [
            {
                "question": "How would you plan a launch campaign for a new product on a limited budget?",
                "focus": ["audience", "channels", "budget", "message", "measurement"],
                "guidance": "Define the audience, channels, message and success metrics.",
            },
            {
                "question": "Which metrics would you use to judge content marketing performance and why?",
                "focus": ["traffic", "engagement", "conversion", "retention", "attribution"],
                "guidance": "Connect leading indicators to business outcomes and discuss attribution limits.",
            },
        ],
        "mid": [
            {
                "question": "Organic traffic is flat for three months. How would you diagnose the issue?",
                "focus": ["seo", "content", "technical", "competition", "conversion"],
                "guidance": "Check technical SEO, content decay, intent, competitors and conversion paths.",
            },
            {
                "question": "How do you design and evaluate a paid acquisition experiment?",
                "focus": ["budget", "audience", "creative", "cac", "experiment"],
                "guidance": "Define hypothesis, audience, creative, CAC/LTV guardrails and iteration plan.",
            },
        ],
        "senior": [
            {
                "question": "How would you allocate a marketing budget across channels when data is noisy?",
                "focus": ["allocation", "incrementality", "risk", "measurement", "experiment"],
                "guidance": "Discuss incrementality testing, confidence intervals and portfolio thinking.",
            },
            {
                "question": "How do you build a brand strategy that supports long-term growth?",
                "focus": ["brand", "positioning", "audience", "differentiation", "growth"],
                "guidance": "Show how positioning and consistency compound into measurable brand equity.",
            },
        ],
    },
    "finance": {
        "entry": [
            {
                "question": "Walk me through the three financial statements and how they connect.",
                "focus": ["income statement", "balance sheet", "cash flow", "linkage", "accounting"],
                "guidance": "Explain net income → retained earnings → cash flow connections with examples.",
            },
            {
                "question": "How would you build a simple monthly budget for a department?",
                "focus": ["budget", "assumptions", "forecast", "variance", "controls"],
                "guidance": "Cover drivers, assumptions, variance review and corrective actions.",
            },
        ],
        "mid": [
            {
                "question": "How would you evaluate whether a company should invest in a new project?",
                "focus": ["npv", "cash flow", "risk", "payback", "sensitivity"],
                "guidance": "Use NPV/IRR plus scenario and sensitivity analysis; discuss qualitative risks.",
            },
            {
                "question": "A business unit is missing its margin targets. How would you investigate?",
                "focus": ["variance", "cost", "price", "mix", "root cause"],
                "guidance": "Break variance into price, volume, mix and cost drivers; validate with data.",
            },
        ],
        "senior": [
            {
                "question": "How would you design a forecasting process that leadership can trust?",
                "focus": ["forecast", "assumptions", "scenarios", "governance", "accuracy"],
                "guidance": "Discuss driver-based models, scenario ranges, accountability and accuracy tracking.",
            },
            {
                "question": "How do you balance financial controls with business agility?",
                "focus": ["controls", "risk", "agility", "policy", "automation"],
                "guidance": "Show risk-based controls, clear thresholds and automated monitoring.",
            },
        ],
    },
    "general": {
        "entry": [
            {
                "question": "What interests you about this role and how do your strengths fit it?",
                "focus": ["motivation", "strengths", "role", "examples", "fit"],
                "guidance": "Connect your evidence to the role requirements, not generic adjectives.",
            },
            {
                "question": "How do you organize your work when you have several deadlines?",
                "focus": ["prioritization", "planning", "communication", "tools", "delivery"],
                "guidance": "Describe a concrete system and how you handle changes.",
            },
        ],
        "mid": [
            {
                "question": "Tell me about a process you improved and how you measured the result.",
                "focus": ["process", "improvement", "measurement", "stakeholders", "result"],
                "guidance": "Quantify the baseline, your change and its impact.",
            },
            {
                "question": "How do you handle a stakeholder whose expectations cannot be met?",
                "focus": ["stakeholder", "expectations", "communication", "trade-off", "resolution"],
                "guidance": "Show early transparency, options, and a documented resolution.",
            },
        ],
        "senior": [
            {
                "question": "How do you set priorities for a team when resources are constrained?",
                "focus": ["priorities", "resources", "trade-off", "alignment", "delivery"],
                "guidance": "Explain your framework, stakeholder alignment and how you protect focus.",
            },
            {
                "question": "Describe a failure in your career and what changed in how you work.",
                "focus": ["failure", "accountability", "learning", "change", "result"],
                "guidance": "Take ownership, explain the lesson and show the durable behavior change.",
            },
        ],
    },
}

STAR_MARKERS = {
    "situation",
    "context",
    "task",
    "responsibility",
    "action",
    "approach",
    "result",
    "outcome",
    "impact",
    "learned",
    "because",
    "so that",
    "led to",
    "measured",
}
EXAMPLE_MARKERS = {"for example", "for instance", "specifically", "concretely"}

STOPWORDS = {
    "the",
    "and",
    "for",
    "you",
    "your",
    "with",
    "that",
    "this",
    "have",
    "what",
    "how",
    "would",
    "could",
    "should",
    "about",
    "tell",
    "me",
    "a",
    "an",
    "to",
    "of",
    "in",
    "on",
    "is",
    "are",
    "was",
    "were",
    "be",
    "been",
    "it",
    "as",
    "at",
    "by",
    "or",
    "from",
    "we",
    "they",
    "i",
    "do",
    "does",
    "did",
    "can",
    "will",
    "when",
    "which",
    "why",
    "who",
    "their",
    "our",
    "not",
    "no",
    "yes",
    "if",
    "then",
    "than",
    "also",
}


def detect_category(role_title: str) -> str:
    lowered = role_title.lower()
    for category, keywords in CATEGORY_KEYWORDS.items():
        if any(keyword in lowered for keyword in keywords):
            return category
    return "general"


def generate_questions(role_title: str, difficulty: str) -> list[dict[str, Any]]:
    category = detect_category(role_title)
    behavioral = BEHAVIORAL_BANK.get(difficulty, BEHAVIORAL_BANK["mid"])[:2]
    levels = ["entry", "mid", "senior"]
    index = levels.index(difficulty) if difficulty in levels else 1
    ordered_levels = list(
        dict.fromkeys([levels[index], levels[max(0, index - 1)], levels[min(2, index + 1)]])
    )
    technical_pool: list[dict[str, Any]] = []
    for level in ordered_levels:
        technical_pool.extend(TECHNICAL_BANK.get(category, TECHNICAL_BANK["general"]).get(level, []))
    technical = technical_pool[:4]

    questions: list[dict[str, Any]] = []
    for item in [*behavioral, *technical]:
        questions.append(
            {
                "id": len(questions) + 1,
                "category": "behavioral" if item in behavioral else "technical",
                "question": item["question"],
                "focus": item["focus"],
                "guidance": item["guidance"],
            }
        )
    return questions


def _key_terms(question: dict[str, Any]) -> set[str]:
    words = re.findall(r"[a-zA-Z]{4,}", question["question"].lower())
    terms = {word for word in words if word not in STOPWORDS}
    terms.update(term.lower() for term in question.get("focus", []))
    return terms


def _evaluate_answer(question: dict[str, Any], answer: str) -> dict[str, Any]:
    words = re.findall(r"[a-zA-Z0-9][\w'+#.-]*", answer)
    word_count = len(words)
    if word_count == 0:
        return {
            "question_id": question["id"],
            "score": 0.0,
            "strengths": [],
            "improvements": ["No answer was provided."],
            "guidance": question.get("guidance"),
        }

    answer_lower = answer.lower()
    terms = _key_terms(question)
    answer_tokens = {token.lower() for token in words}
    covered = {term for term in terms if term in answer_tokens or term in answer_lower}
    relevance = min(100.0, (len(covered) / max(1, len(terms))) * 130)

    markers = {marker for marker in STAR_MARKERS if marker in answer_lower}
    structure = min(100.0, len(markers) * 22)
    if word_count < 30:
        structure = min(structure, 40.0)

    metrics = len(
        re.findall(
            r"\d+(?:\.\d+)?\s?%|\$\s?\d|[\d.]+\s?(?:x|users|clients|projects|weeks|days)", answer_lower
        )
    )
    examples = sum(1 for marker in EXAMPLE_MARKERS if marker in answer_lower)
    specificity = min(100.0, 25 + metrics * 22 + examples * 15)

    if word_count < 20:
        length_score = 25.0
    elif word_count < 40:
        length_score = 60.0
    elif word_count <= 220:
        length_score = 100.0
    elif word_count <= 350:
        length_score = 80.0
    else:
        length_score = 60.0

    score = round(0.30 * relevance + 0.25 * structure + 0.25 * specificity + 0.20 * length_score, 1)

    strengths: list[str] = []
    improvements: list[str] = []
    if len(covered) / max(1, len(terms)) >= 0.5:
        strengths.append("Directly addresses the core parts of the question.")
    if metrics:
        strengths.append("Includes concrete metrics or numbers.")
    if len(markers) >= 3:
        strengths.append("Follows a clear STAR-style structure.")
    if 60 <= word_count <= 250:
        strengths.append("Answer length is focused and easy to follow.")
    if not metrics:
        improvements.append("Add a measurable result or concrete number (time saved, %, users, revenue).")
    if len(markers) < 3:
        improvements.append("Use STAR to structure the story: Situation, Task, Action, Result.")
    if relevance < 50:
        improvements.append("Tie the answer back to the question's focus and the target role.")
    if word_count < 40:
        improvements.append("Provide more context and detail — aim for 60–150 words per answer.")
    if word_count > 350:
        improvements.append("Tighten the answer; lead with the result and keep the context brief.")
    if not strengths:
        strengths.append("You made a start — build the answer around one concrete example.")
    if not improvements:
        improvements.append("Strengthen the answer with a reflection on what you would do differently.")

    return {
        "question_id": question["id"],
        "question": question["question"],
        "score": score,
        "strengths": strengths,
        "improvements": improvements,
        "guidance": question.get("guidance"),
    }


def evaluate_interview(
    role_title: str,
    difficulty: str,
    questions: list[dict[str, Any]],
    answers: list[dict[str, Any]],
) -> dict[str, Any]:
    answer_map = {int(item.get("question_id", 0)): item.get("answer", "") for item in answers}
    per_question: list[dict[str, Any]] = []
    scores: list[float] = []

    for question in questions:
        feedback = _evaluate_answer(question, answer_map.get(int(question["id"]), ""))
        feedback["question"] = question["question"]
        feedback["category"] = question.get("category", "general")
        per_question.append(feedback)
        scores.append(float(feedback["score"]))

    overall = round(sum(scores) / len(scores), 1) if scores else 0.0
    answered = sum(1 for score in scores if score > 0)
    best = max(per_question, key=lambda item: item["score"]) if per_question else None
    worst = min(per_question, key=lambda item: item["score"]) if per_question else None

    summary = (
        f"You answered {answered} of {len(questions)} questions with an overall score of {overall}/100. "
    )
    if best and worst and len(per_question) > 1:
        summary += (
            f"Your strongest answer was question {best['question_id']} ({best['score']}/100); "
            f"question {worst['question_id']} needs the most work ({worst['score']}/100). "
        )
    summary += "Focus on structured STAR stories, concrete metrics and concise answers to improve your score."

    ai = get_ai_provider()
    provider = "local"
    if ai.name != "local":
        generated = ai.complete(
            system=(
                "You are an interview coach. Using only these aggregate scores, write two concise, "
                "encouraging sentences of feedback. Do not invent details about the candidate."
            ),
            user=(
                f"Role: {role_title}. Difficulty: {difficulty}. Overall: {overall}/100 across "
                f"{len(questions)} questions; answered: {answered}. Per-question scores: "
                + ", ".join(f"{item['question_id']}:{item['score']}" for item in per_question)
            ),
            max_tokens=160,
        )
        if generated:
            summary = generated[:900]
            provider = ai.name

    next_steps = [
        "Rehearse two STAR stories with measurable results before your next interview.",
        "Prepare one trade-off or failure story and what you changed afterwards.",
    ]
    if difficulty == "senior":
        next_steps.append("Practice influence and mentoring stories with stakeholder outcomes.")
    else:
        next_steps.append("Research the company's product, customers and recent news; prepare two questions.")
    if worst and worst["score"] < 60:
        next_steps.append(
            f"Revisit the topic behind question {worst['question_id']} and build a stronger example."
        )

    return {
        "overall_score": overall,
        "summary": summary,
        "provider": provider,
        "per_question": per_question,
        "next_steps": next_steps,
        "completed_at": datetime.now(UTC).isoformat(),
    }
