"""Authentication: registration, login, refresh rotation, logout and account."""

from __future__ import annotations

import uuid
from datetime import UTC, datetime

from fastapi import APIRouter, Depends, Request, Response, status
from fastapi.security import OAuth2PasswordRequestForm
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.api.deps import (
    CurrentUser,
    DBSession,
    enforce_auth_rate_limit,
    require_xhr_header,
)
from app.core.config import settings
from app.core.errors import AuthenticationError, ConflictError
from app.core.security import (
    TokenError,
    create_access_token,
    create_refresh_token,
    decode_token,
    hash_password,
    validate_password_strength,
    verify_password,
)
from app.models.enums import UserRole
from app.models.user import RefreshToken, User
from app.schemas.auth import (
    ChangePasswordRequest,
    LoginRequest,
    RegisterRequest,
    TokenResponse,
    UpdateAccountRequest,
    UserResponse,
)
from app.schemas.common import MessageResponse
from app.services.audit import record_audit
from app.services.profiles import get_or_create_profile

router = APIRouter(prefix="/auth", tags=["Authentication"])


def _user_response(user: User) -> UserResponse:
    return UserResponse.model_validate(user)


def _set_refresh_cookie(response: Response, token: str, expires_at: datetime) -> None:
    max_age = max(0, int((expires_at - datetime.now(UTC)).total_seconds()))
    response.set_cookie(
        key=settings.refresh_cookie_name,
        value=token,
        max_age=max_age,
        expires=expires_at,
        path=f"{settings.api_v1_prefix}/auth",
        httponly=True,
        secure=settings.cookie_secure,
        samesite="lax",
        domain=settings.cookie_domain,
    )


def _clear_refresh_cookie(response: Response) -> None:
    response.delete_cookie(
        key=settings.refresh_cookie_name,
        path=f"{settings.api_v1_prefix}/auth",
        domain=settings.cookie_domain,
    )


def _issue_tokens(
    db: Session,
    user: User,
    response: Response,
    *,
    family_id: str | None = None,
    replaces: RefreshToken | None = None,
) -> TokenResponse:
    access_token = create_access_token(str(user.id), user.role.value)
    refresh_token, jti, expires_at = create_refresh_token(str(user.id), user.role.value)
    stored = RefreshToken(
        user_id=user.id,
        jti=jti,
        family_id=family_id or uuid.uuid4().hex,
        expires_at=expires_at,
    )
    if replaces is not None:
        replaces.replaced_by_jti = jti
    db.add(stored)
    _set_refresh_cookie(response, refresh_token, expires_at)
    return TokenResponse(
        access_token=access_token,
        expires_in=settings.access_token_expire_minutes * 60,
        user=_user_response(user),
    )


@router.post(
    "/register",
    response_model=TokenResponse,
    status_code=status.HTTP_201_CREATED,
    dependencies=[Depends(enforce_auth_rate_limit)],
)
def register(payload: RegisterRequest, response: Response, db: DBSession) -> TokenResponse:
    email = payload.email.lower()
    if db.scalar(select(User.id).where(User.email == email)):
        raise ConflictError("An account with this email already exists")

    user = User(
        email=email,
        full_name=payload.full_name,
        hashed_password=hash_password(payload.password),
        role=UserRole(payload.role),
        is_active=True,
        last_login_at=datetime.now(UTC),
    )
    db.add(user)
    db.flush()

    if user.role == UserRole.STUDENT:
        get_or_create_profile(db, user)

    response_data = _issue_tokens(db, user, response)
    db.commit()
    return response_data


@router.post("/login", response_model=TokenResponse, dependencies=[Depends(enforce_auth_rate_limit)])
def login(payload: LoginRequest, response: Response, db: DBSession) -> TokenResponse:
    user = db.scalar(select(User).where(User.email == payload.email.lower()))
    if user is None or not verify_password(payload.password, user.hashed_password):
        raise AuthenticationError("Invalid email or password")
    if not user.is_active:
        raise AuthenticationError("This account is disabled")

    user.last_login_at = datetime.now(UTC)
    response_data = _issue_tokens(db, user, response)
    db.commit()
    return response_data


@router.post(
    "/token",
    response_model=TokenResponse,
    include_in_schema=True,
    dependencies=[Depends(enforce_auth_rate_limit)],
)
def login_form(
    response: Response,
    db: DBSession,
    form_data: OAuth2PasswordRequestForm = Depends(),
) -> TokenResponse:
    """OAuth2 password-flow endpoint used by Swagger UI."""
    user = db.scalar(select(User).where(User.email == form_data.username.lower().strip()))
    if user is None or not verify_password(form_data.password, user.hashed_password):
        raise AuthenticationError("Invalid email or password")
    if not user.is_active:
        raise AuthenticationError("This account is disabled")
    user.last_login_at = datetime.now(UTC)
    response_data = _issue_tokens(db, user, response)
    db.commit()
    return response_data


@router.post(
    "/refresh",
    response_model=TokenResponse,
    dependencies=[Depends(require_xhr_header)],
)
def refresh_token(request: Request, response: Response, db: DBSession) -> TokenResponse:
    token = request.cookies.get(settings.refresh_cookie_name)
    if not token:
        raise AuthenticationError("No refresh session found")
    try:
        payload = decode_token(token, "refresh")
    except TokenError as exc:
        raise AuthenticationError(str(exc)) from exc

    stored = db.scalar(select(RefreshToken).where(RefreshToken.jti == payload["jti"]).with_for_update())
    if stored is None or payload.get("sub") != str(stored.user_id):
        raise AuthenticationError("Refresh session is no longer valid")
    if stored.revoked_at is not None:
        # A rotated token was presented again. Revoke its whole family so a stolen
        # token cannot keep minting sessions alongside the legitimate client.
        db.query(RefreshToken).filter(
            RefreshToken.family_id == stored.family_id,
            RefreshToken.revoked_at.is_(None),
        ).update({"revoked_at": datetime.now(UTC)})
        db.commit()
        raise AuthenticationError("Refresh session is no longer valid")
    if stored.expires_at <= datetime.now(UTC):
        raise AuthenticationError("Refresh session has expired")

    user = db.get(User, stored.user_id)
    if user is None or not user.is_active:
        raise AuthenticationError("Account is inactive or does not exist")

    response_data = _issue_tokens(db, user, response, family_id=stored.family_id, replaces=stored)
    stored.revoked_at = datetime.now(UTC)
    db.commit()
    return response_data


@router.post(
    "/logout",
    response_model=MessageResponse,
    dependencies=[Depends(require_xhr_header)],
)
def logout(request: Request, response: Response, db: DBSession) -> MessageResponse:
    token = request.cookies.get(settings.refresh_cookie_name)
    if token:
        try:
            payload = decode_token(token, "refresh")
            stored = db.scalar(select(RefreshToken).where(RefreshToken.jti == payload["jti"]))
            if stored and stored.revoked_at is None:
                stored.revoked_at = datetime.now(UTC)
                db.commit()
        except TokenError:
            pass
    _clear_refresh_cookie(response)
    return MessageResponse(message="Signed out")


@router.get("/me", response_model=UserResponse)
def me(user: CurrentUser) -> UserResponse:
    return _user_response(user)


@router.patch("/me", response_model=UserResponse)
def update_me(payload: UpdateAccountRequest, user: CurrentUser, db: DBSession) -> UserResponse:
    user.full_name = payload.full_name
    db.commit()
    return _user_response(user)


@router.post("/change-password", response_model=MessageResponse)
def change_password(
    payload: ChangePasswordRequest,
    user: CurrentUser,
    db: DBSession,
    response: Response,
) -> MessageResponse:
    if not verify_password(payload.current_password, user.hashed_password):
        raise AuthenticationError("Current password is incorrect")
    validate_password_strength(payload.new_password)
    user.hashed_password = hash_password(payload.new_password)
    db.query(RefreshToken).filter(RefreshToken.user_id == user.id, RefreshToken.revoked_at.is_(None)).update(
        {"revoked_at": datetime.now(UTC)}
    )
    db.add(record_audit(db, user, "auth.password_changed", "user", str(user.id)))
    db.commit()
    _clear_refresh_cookie(response)
    return MessageResponse(message="Password changed. Please sign in again.")
