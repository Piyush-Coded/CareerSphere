"""Shared FastAPI dependencies: auth, RBAC, rate limiting and pagination."""

from __future__ import annotations

import uuid
from typing import Annotated

from fastapi import Depends, Header, Query, Request
from fastapi.security import OAuth2PasswordBearer
from sqlalchemy.orm import Session

from app.core.config import settings
from app.core.errors import AuthenticationError, PermissionDeniedError
from app.core.rate_limit import rate_limiter
from app.core.security import TokenError, decode_token
from app.db.session import get_db
from app.models.enums import UserRole
from app.models.user import User

oauth2_scheme = OAuth2PasswordBearer(
    tokenUrl=f"{settings.api_v1_prefix}/auth/token",
    auto_error=False,
)

DBSession = Annotated[Session, Depends(get_db)]


def get_current_user(
    db: DBSession,
    token: Annotated[str | None, Depends(oauth2_scheme)] = None,
) -> User:
    if not token:
        raise AuthenticationError("Not authenticated")
    try:
        payload = decode_token(token, "access")
    except TokenError as exc:
        raise AuthenticationError(str(exc)) from exc
    try:
        user_id = uuid.UUID(payload["sub"])
    except (ValueError, KeyError) as exc:
        raise AuthenticationError("Invalid token payload") from exc
    user = db.get(User, user_id)
    if user is None or not user.is_active:
        raise AuthenticationError("Account is inactive or does not exist")
    return user


def get_optional_user(
    db: DBSession,
    token: Annotated[str | None, Depends(oauth2_scheme)] = None,
) -> User | None:
    if not token:
        return None
    try:
        payload = decode_token(token, "access")
        user = db.get(User, uuid.UUID(payload["sub"]))
        return user if user and user.is_active else None
    except (TokenError, ValueError, KeyError):
        return None


CurrentUser = Annotated[User, Depends(get_current_user)]
OptionalUser = Annotated[User | None, Depends(get_optional_user)]


def _role_guard(*allowed_roles: UserRole):
    def guard(user: CurrentUser) -> User:
        if user.role not in allowed_roles:
            raise PermissionDeniedError("This action is not available for your account role")
        return user

    return guard


StudentUser = Annotated[User, Depends(_role_guard(UserRole.STUDENT))]
RecruiterUser = Annotated[User, Depends(_role_guard(UserRole.RECRUITER))]
AdminUser = Annotated[User, Depends(_role_guard(UserRole.ADMIN))]


def enforce_auth_rate_limit(request: Request) -> None:
    client = request.client.host if request.client else "unknown"
    rate_limiter.check(f"auth:{client}:{request.url.path}", settings.rate_limit_per_minute)


def require_xhr_header(
    x_requested_with: Annotated[str | None, Header(alias="X-Requested-With")] = None,
) -> None:
    """Mitigate CSRF on cookie-authenticated endpoints (forces a CORS preflight)."""
    if x_requested_with != "XMLHttpRequest":
        raise PermissionDeniedError("Missing required request header")


class Pagination:
    def __init__(
        self,
        page: Annotated[int, Query(ge=1, le=10_000)] = 1,
        size: Annotated[int, Query(ge=1, le=100)] = 20,
    ):
        self.page = page
        self.size = size
        self.offset = (page - 1) * size


PaginationDep = Annotated[Pagination, Depends()]
