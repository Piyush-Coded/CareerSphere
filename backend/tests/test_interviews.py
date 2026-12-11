"""AI interview preparation integration tests."""

from __future__ import annotations

from tests.helpers import API, create_company, create_job, register


def start(client, headers, **overrides):
    payload = {"role_title": "Backend Software Engineer", "difficulty": "mid"}
    payload.update(overrides)
    response = client.post(f"{API}/interviews", json=payload, headers=headers)
    assert response.status_code == 201, response.text
    return response.json()


STRONG_ANSWER = (
    "In my last role I owned the checkout API when latency doubled. I profiled the slow "
    "endpoint, found a missing composite index and added caching for the product catalogue. "
    "I coordinated with two teammates, shipped the fix in two weeks and reduced p95 latency "
    "by 45%, which improved conversion by 3%. I documented the approach so the team could "
    "reuse it and presented the result at our engineering review."
)


class TestInterviewSessions:
    def test_start_interview_generates_questions(self, client):
        _, headers = register(client, "interview@example.com")
        session = start(client, headers)
        assert session["status"] == "in_progress"
        assert session["role_title"] == "Backend Software Engineer"
        assert session["difficulty"] == "mid"
        assert len(session["questions"]) >= 4
        assert [question["id"] for question in session["questions"]] == list(
            range(1, len(session["questions"]) + 1)
        )
        assert all(len(question["question"]) > 15 for question in session["questions"])
        assert {question["category"] for question in session["questions"]} == {
            "behavioral",
            "technical",
        }
        assert session["answers"] == []
        assert session["feedback"] is None

    def test_difficulty_and_role_shape_questions(self, client):
        _, headers = register(client, "interview-levels@example.com")
        senior = start(client, headers, role_title="Senior Data Scientist", difficulty="senior")
        entry = start(client, headers, role_title="Junior Software Engineer", difficulty="entry")
        assert senior["difficulty"] == "senior"
        senior_questions = " ".join(item["question"] for item in senior["questions"]).lower()
        assert "productionize a machine learning model" in senior_questions
        entry_questions = " ".join(item["question"] for item in entry["questions"]).lower()
        assert "rest api" in entry_questions or "project you are proud of" in entry_questions

    def test_invalid_difficulty_and_job(self, client):
        _, headers = register(client, "interview-invalid@example.com")
        assert (
            client.post(
                f"{API}/interviews",
                json={"role_title": "Engineer", "difficulty": "expert"},
                headers=headers,
            ).status_code
            == 422
        )
        assert (
            client.post(
                f"{API}/interviews",
                json={"role_title": "x"},
                headers=headers,
            ).status_code
            == 422
        )
        missing_job = client.post(
            f"{API}/interviews",
            json={
                "role_title": "Engineer",
                "job_id": "00000000-0000-0000-0000-000000000000",
            },
            headers=headers,
        )
        assert missing_job.status_code == 404

    def test_start_with_published_job(self, client):
        _, recruiter_headers = register(client, "interview-rec@example.com", role="recruiter")
        company = create_company(client, recruiter_headers, name="Interview Co")
        job = create_job(client, recruiter_headers, company["id"], title="Platform Engineer")
        _, headers = register(client, "interview-job@example.com")
        session = start(client, headers, job_id=job["id"], role_title="Platform Engineer")
        assert session["job_id"] == job["id"]

    def test_list_and_get_sessions(self, client):
        _, headers = register(client, "interview-list@example.com")
        first = start(client, headers)
        second = start(client, headers, role_title="Product Manager")
        listing = client.get(f"{API}/interviews", headers=headers)
        assert listing.status_code == 200
        assert listing.json()["total"] == 2
        assert {item["id"] for item in listing.json()["items"]} == {first["id"], second["id"]}

        detail = client.get(f"{API}/interviews/{first['id']}", headers=headers)
        assert detail.status_code == 200
        assert detail.json()["role_title"] == first["role_title"]

    def test_other_student_cannot_access(self, client):
        _, owner_headers = register(client, "interview-owner@example.com")
        session = start(client, owner_headers)
        _, other_headers = register(client, "interview-other@example.com")
        assert client.get(f"{API}/interviews/{session['id']}", headers=other_headers).status_code == 403
        assert (
            client.post(
                f"{API}/interviews/{session['id']}/answers",
                json={"question_id": 1, "answer": "Answer"},
                headers=other_headers,
            ).status_code
            == 403
        )
        assert (
            client.post(f"{API}/interviews/{session['id']}/complete", headers=other_headers).status_code
            == 403
        )

    def test_recruiter_cannot_start_interview(self, client):
        _, headers = register(client, "interview-rec-role@example.com", role="recruiter")
        response = client.post(f"{API}/interviews", json={"role_title": "Engineer"}, headers=headers)
        assert response.status_code == 403


class TestInterviewAnswers:
    def test_submit_and_replace_answer(self, client):
        _, headers = register(client, "interview-answer@example.com")
        session = start(client, headers)
        question_id = session["questions"][0]["id"]

        first = client.post(
            f"{API}/interviews/{session['id']}/answers",
            json={"question_id": question_id, "answer": "First draft answer."},
            headers=headers,
        )
        assert first.status_code == 200
        assert len(first.json()["answers"]) == 1

        second = client.post(
            f"{API}/interviews/{session['id']}/answers",
            json={"question_id": question_id, "answer": STRONG_ANSWER},
            headers=headers,
        )
        assert second.status_code == 200
        answers = second.json()["answers"]
        assert len(answers) == 1
        assert answers[0]["question_id"] == question_id
        assert answers[0]["answer"] == STRONG_ANSWER
        assert answers[0]["submitted_at"]

    def test_unknown_question_rejected(self, client):
        _, headers = register(client, "interview-unknown@example.com")
        session = start(client, headers)
        response = client.post(
            f"{API}/interviews/{session['id']}/answers",
            json={"question_id": 999, "answer": "Hmm"},
            headers=headers,
        )
        assert response.status_code == 422

    def test_empty_answer_rejected(self, client):
        _, headers = register(client, "interview-empty@example.com")
        session = start(client, headers)
        response = client.post(
            f"{API}/interviews/{session['id']}/answers",
            json={"question_id": session["questions"][0]["id"], "answer": ""},
            headers=headers,
        )
        assert response.status_code == 422

    def test_complete_requires_answer(self, client):
        _, headers = register(client, "interview-noanswer@example.com")
        session = start(client, headers)
        response = client.post(f"{API}/interviews/{session['id']}/complete", headers=headers)
        assert response.status_code == 422

    def test_complete_produces_rubric_feedback(self, client):
        _, headers = register(client, "interview-complete@example.com")
        session = start(client, headers)
        for question in session["questions"]:
            client.post(
                f"{API}/interviews/{session['id']}/answers",
                json={"question_id": question["id"], "answer": STRONG_ANSWER},
                headers=headers,
            )
        response = client.post(f"{API}/interviews/{session['id']}/complete", headers=headers)
        assert response.status_code == 200, response.text
        data = response.json()
        assert data["status"] == "completed"
        assert data["overall_score"] is not None
        assert data["overall_score"] > 0
        feedback = data["feedback"]
        assert feedback["overall_score"] == data["overall_score"]
        assert len(feedback["per_question"]) == len(session["questions"])
        assert feedback["summary"]
        assert feedback["next_steps"]
        assert feedback["provider"] == "local"

    def test_completed_session_is_idempotent_and_locked(self, client):
        _, headers = register(client, "interview-locked@example.com")
        session = start(client, headers)
        client.post(
            f"{API}/interviews/{session['id']}/answers",
            json={"question_id": 1, "answer": STRONG_ANSWER},
            headers=headers,
        )
        completed = client.post(f"{API}/interviews/{session['id']}/complete", headers=headers)
        assert completed.status_code == 200

        again = client.post(f"{API}/interviews/{session['id']}/complete", headers=headers)
        assert again.status_code == 200
        assert again.json()["overall_score"] == completed.json()["overall_score"]

        locked = client.post(
            f"{API}/interviews/{session['id']}/answers",
            json={"question_id": 2, "answer": STRONG_ANSWER},
            headers=headers,
        )
        assert locked.status_code == 409

    def test_delete_session(self, client):
        _, headers = register(client, "interview-delete@example.com")
        session = start(client, headers)
        response = client.delete(f"{API}/interviews/{session['id']}", headers=headers)
        assert response.status_code == 200
        assert client.get(f"{API}/interviews/{session['id']}", headers=headers).status_code == 404

    def test_interview_feed_into_student_analytics(self, client):
        _, headers = register(client, "interview-analytics@example.com")
        session = start(client, headers)
        client.post(
            f"{API}/interviews/{session['id']}/answers",
            json={"question_id": 1, "answer": STRONG_ANSWER},
            headers=headers,
        )
        client.post(f"{API}/interviews/{session['id']}/complete", headers=headers)
        analytics = client.get(f"{API}/analytics/student", headers=headers).json()
        assert analytics["interview_sessions"] == 1
        assert analytics["average_interview_score"] is not None
