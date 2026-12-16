"""Regression tests for safe API error handling."""

from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.orm import Session

from tests.conftest import client  # noqa: F401


def test_unhandled_database_error_returns_safe_503(client, monkeypatch):
    def boom(self, *args, **kwargs):
        raise SQLAlchemyError("relation \"users\" does not exist")

    monkeypatch.setattr(Session, "scalar", boom)

    response = client.post(
        "/api/v1/auth/login",
        json={"email": "nobody@example.com", "password": "WrongPass123!"},
    )

    assert response.status_code == 503
    assert response.headers.get("content-type", "").startswith("application/json")
    assert response.json() == {"detail": "Service temporarily unavailable. Please try again later."}
    # Must not leak schema/SQL details.
    body = response.text.lower()
    assert "relation" not in body
    assert "select" not in body
    assert "users" not in body
