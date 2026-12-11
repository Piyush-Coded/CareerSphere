"""In-app notifications."""

from __future__ import annotations

import uuid

from fastapi import APIRouter, Query
from sqlalchemy import func, select

from app.api.deps import CurrentUser, DBSession
from app.api.pagination import build_page
from app.core.errors import NotFoundError
from app.models.notification import Notification
from app.schemas.common import MessageResponse, Page
from app.schemas.notification import NotificationOut, UnreadCount

router = APIRouter(prefix="/notifications", tags=["Notifications"])


@router.get("", response_model=Page[NotificationOut])
def list_notifications(
    user: CurrentUser,
    db: DBSession,
    unread_only: bool = False,
    page: int = Query(default=1, ge=1),
    size: int = Query(default=20, ge=1, le=100),
) -> Page[NotificationOut]:
    conditions = [Notification.user_id == user.id]
    if unread_only:
        conditions.append(Notification.is_read.is_(False))
    total = db.scalar(select(func.count(Notification.id)).where(*conditions)) or 0
    notifications = db.scalars(
        select(Notification)
        .where(*conditions)
        .order_by(Notification.created_at.desc())
        .offset((page - 1) * size)
        .limit(size)
    ).all()
    return build_page([NotificationOut.model_validate(item) for item in notifications], total, page, size)


@router.get("/unread-count", response_model=UnreadCount)
def unread_count(user: CurrentUser, db: DBSession) -> UnreadCount:
    count = (
        db.scalar(
            select(func.count(Notification.id)).where(
                Notification.user_id == user.id, Notification.is_read.is_(False)
            )
        )
        or 0
    )
    return UnreadCount(count=int(count))


@router.post("/read-all", response_model=MessageResponse)
def mark_all_read(user: CurrentUser, db: DBSession) -> MessageResponse:
    db.query(Notification).filter(Notification.user_id == user.id, Notification.is_read.is_(False)).update(
        {"is_read": True}
    )
    db.commit()
    return MessageResponse(message="All notifications marked as read")


@router.post("/{notification_id}/read", response_model=NotificationOut)
def mark_read(notification_id: uuid.UUID, user: CurrentUser, db: DBSession) -> NotificationOut:
    notification = db.get(Notification, notification_id)
    if notification is None or notification.user_id != user.id:
        raise NotFoundError("Notification not found")
    notification.is_read = True
    db.commit()
    db.refresh(notification)
    return NotificationOut.model_validate(notification)


@router.delete("/{notification_id}", response_model=MessageResponse)
def delete_notification(notification_id: uuid.UUID, user: CurrentUser, db: DBSession) -> MessageResponse:
    notification = db.get(Notification, notification_id)
    if notification is None or notification.user_id != user.id:
        raise NotFoundError("Notification not found")
    db.delete(notification)
    db.commit()
    return MessageResponse(message="Notification deleted")
