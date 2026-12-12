"""Authentication and RBAC integration tests."""

from __future__ import annotations

from concurrent.futures import ThreadPoolExecutor

from fastapi.testclient import TestClient
from sqlalchemy import select

from app.core.config import settings
from app.db.session import SessionLocal
from app.main import app
from app.models.user import RefreshToken, User
from tests.helpers import API, DEFAULT_PASSWORD, login, register


class TestRegistration:
    def test_student_registration_returns_tokens_and_profile(self, client):
        data, _ = register(client, "New.Student@Example.com", role="student", full_name="New Student")
        assert data["token_type"] == "bearer"
        assert data["access_token"]
        assert data["user"]["email"] == "new.student@example.com"
        assert data["user"]["role"] == "student"
        assert data["user"]["has_profile"] is True
        assert client.cookies.get(settings.refresh_cookie_name)

    def test_recruiter_registration_has_no_student_profile(self, client):
        data, _ = register(client, "recruiter@example.com", role="recruiter", full_name="Riley Recruiter")
        assert data["user"]["role"] == "recruiter"
        assert data["user"]["has_profile"] is False

    def test_duplicate_email_is_conflict_case_insensitive(self, client):
        register(client, "dup@example.com")
        response = client.post(
            f"{API}/auth/register",
            json={
                "email": "DUP@example.com",
                "password": DEFAULT_PASSWORD,
                "full_name": "Duplicate User",
                "role": "student",
            },
        )
        assert response.status_code == 409

    def test_admin_role_cannot_self_register(self, client):
        response = client.post(
            f"{API}/auth/register",
            json={
                "email": "fake-admin@example.com",
                "password": DEFAULT_PASSWORD,
                "full_name": "Fake Admin",
                "role": "admin",
            },
        )
        assert response.status_code == 422

    def test_weak_password_rejected(self, client):
        response = client.post(
            f"{API}/auth/register",
            json={
                "email": "weak@example.com",
                "password": "password",
                "full_name": "Weak Password",
                "role": "student",
            },
        )
        assert response.status_code == 422


class TestLogin:
    def test_login_success(self, client):
        register(client, "login@example.com", full_name="Login User")
        data = login(client, "login@example.com")
        assert data["user"]["full_name"] == "Login User"

    def test_wrong_password_rejected(self, client):
        register(client, "login2@example.com")
        response = client.post(
            f"{API}/auth/login", json={"email": "login2@example.com", "password": "WrongPass123"}
        )
        assert response.status_code == 401
        assert response.json()["detail"] == "Invalid email or password"

    def test_unknown_email_rejected(self, client):
        response = client.post(
            f"{API}/auth/login", json={"email": "missing@example.com", "password": DEFAULT_PASSWORD}
        )
        assert response.status_code == 401

    def test_inactive_user_cannot_login(self, client):
        register(client, "inactive@example.com")
        with SessionLocal() as db:
            user = db.scalar(select(User).where(User.email == "inactive@example.com"))
            user.is_active = False
            db.commit()
        response = client.post(
            f"{API}/auth/login", json={"email": "inactive@example.com", "password": DEFAULT_PASSWORD}
        )
        assert response.status_code == 401

    def test_oauth2_form_token_endpoint(self, client):
        register(client, "form@example.com")
        response = client.post(
            f"{API}/auth/token",
            data={"username": "form@example.com", "password": DEFAULT_PASSWORD},
        )
        assert response.status_code == 200
        assert response.json()["access_token"]


class TestSessionLifecycle:
    def test_me_requires_token(self, client):
        assert client.get(f"{API}/auth/me").status_code == 401

    def test_me_with_invalid_token(self, client):
        response = client.get(f"{API}/auth/me", headers={"Authorization": "Bearer invalid.token.here"})
        assert response.status_code == 401

    def test_me_returns_current_user(self, client):
        _, headers = register(client, "me@example.com", full_name="Me Myself")
        response = client.get(f"{API}/auth/me", headers=headers)
        assert response.status_code == 200
        assert response.json()["email"] == "me@example.com"

    def test_update_account_name(self, client):
        _, headers = register(client, "rename@example.com", full_name="Old Name")
        response = client.patch(f"{API}/auth/me", json={"full_name": "New  Name"}, headers=headers)
        assert response.status_code == 200
        assert response.json()["full_name"] == "New Name"

    def test_refresh_rotates_token_and_cookie(self, client):
        register(client, "refresh@example.com")
        old_cookie = client.cookies.get(settings.refresh_cookie_name)
        response = client.post(f"{API}/auth/refresh", headers={"X-Requested-With": "XMLHttpRequest"})
        assert response.status_code == 200, response.text
        new_cookie = client.cookies.get(settings.refresh_cookie_name)
        assert old_cookie and new_cookie and old_cookie != new_cookie

    def test_refresh_requires_csrf_header(self, client):
        register(client, "csrf@example.com")
        response = client.post(f"{API}/auth/refresh")
        assert response.status_code == 403

    def test_rotated_refresh_token_reuse_is_rejected(self, client):
        register(client, "reuse@example.com")
        old_cookie = client.cookies.get(settings.refresh_cookie_name)
        rotated = client.post(f"{API}/auth/refresh", headers={"X-Requested-With": "XMLHttpRequest"})
        assert rotated.status_code == 200
        new_cookie = client.cookies.get(settings.refresh_cookie_name)

        client.cookies.set(settings.refresh_cookie_name, old_cookie)
        reused = client.post(f"{API}/auth/refresh", headers={"X-Requested-With": "XMLHttpRequest"})
        assert reused.status_code == 401

        # Reuse detection revokes the entire family, including the replacement.
        client.cookies.set(settings.refresh_cookie_name, new_cookie)
        family_check = client.post(f"{API}/auth/refresh", headers={"X-Requested-With": "XMLHttpRequest"})
        assert family_check.status_code == 401
        with SessionLocal() as db:
            user = db.scalar(select(User).where(User.email == "reuse@example.com"))
            tokens = db.scalars(select(RefreshToken).where(RefreshToken.user_id == user.id)).all()
            assert len(tokens) == 2
            assert all(token.family_id == tokens[0].family_id for token in tokens)
            assert all(token.revoked_at is not None for token in tokens)

    def test_concurrent_refresh_has_single_winner(self, client):
        register(client, "refresh-race@example.com")
        token = client.cookies.get(settings.refresh_cookie_name)
        assert token

        def attempt() -> int:
            contender = TestClient(app)
            contender.cookies.set(settings.refresh_cookie_name, token)
            try:
                response = contender.post(
                    f"{API}/auth/refresh", headers={"X-Requested-With": "XMLHttpRequest"}
                )
                return response.status_code
            finally:
                contender.close()

        with ThreadPoolExecutor(max_workers=2) as pool:
            statuses = list(pool.map(lambda _: attempt(), range(2)))
        assert sorted(statuses) == [200, 401]

        with SessionLocal() as db:
            user = db.scalar(select(User).where(User.email == "refresh-race@example.com"))
            tokens = db.scalars(select(RefreshToken).where(RefreshToken.user_id == user.id)).all()
            assert len(tokens) == 2
            assert all(token.revoked_at is not None for token in tokens)

    def test_logout_revokes_refresh_session(self, client):
        register(client, "logout@example.com")
        response = client.post(f"{API}/auth/logout", headers={"X-Requested-With": "XMLHttpRequest"})
        assert response.status_code == 200
        assert client.cookies.get(settings.refresh_cookie_name) is None

    def test_change_password_invalidates_old_credentials(self, client):
        _, headers = register(client, "changepw@example.com")
        response = client.post(
            f"{API}/auth/change-password",
            json={"current_password": DEFAULT_PASSWORD, "new_password": "BrandNewPass123"},
            headers=headers,
        )
        assert response.status_code == 200
        old_login = client.post(
            f"{API}/auth/login", json={"email": "changepw@example.com", "password": DEFAULT_PASSWORD}
        )
        assert old_login.status_code == 401
        new_login = client.post(
            f"{API}/auth/login",
            json={"email": "changepw@example.com", "password": "BrandNewPass123"},
        )
        assert new_login.status_code == 200

    def test_change_password_requires_current_password(self, client):
        _, headers = register(client, "changepw2@example.com")
        response = client.post(
            f"{API}/auth/change-password",
            json={"current_password": "WrongPass123", "new_password": "BrandNewPass123"},
            headers=headers,
        )
        assert response.status_code == 401


class TestRoleBasedAccess:
    def test_student_cannot_access_recruiter_jobs(self, client):
        _, headers = register(client, "student-rbac@example.com", role="student")
        response = client.get(f"{API}/jobs/mine", headers=headers)
        assert response.status_code == 403

    def test_recruiter_cannot_access_student_profile(self, client):
        _, headers = register(client, "recruiter-rbac@example.com", role="recruiter")
        response = client.get(f"{API}/students/me/profile", headers=headers)
        assert response.status_code == 403

    def test_student_cannot_access_admin(self, client):
        _, headers = register(client, "student-admin@example.com", role="student")
        response = client.get(f"{API}/admin/users", headers=headers)
        assert response.status_code == 403

    def test_anonymous_access_to_protected_route(self, client):
        assert client.get(f"{API}/applications/mine").status_code == 401


class TestRateLimit:
    def test_login_rate_limit(self, client, monkeypatch):
        monkeypatch.setattr(settings, "rate_limit_per_minute", 2)
        from app.core.rate_limit import rate_limiter

        rate_limiter.reset()
        for _ in range(2):
            response = client.post(
                f"{API}/auth/login",
                json={"email": "nobody@example.com", "password": "WrongPass123"},
            )
            assert response.status_code == 401
        blocked = client.post(
            f"{API}/auth/login", json={"email": "nobody@example.com", "password": "WrongPass123"}
        )
        assert blocked.status_code == 429
