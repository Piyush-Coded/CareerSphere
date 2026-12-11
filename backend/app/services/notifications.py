"""In-app notifications."""

from __future__ import annotations

import uuid

from sqlalchemy.orm import Session

from app.models.enums import NotificationType
from app.models.notification import Notification


def notify(
    db: Session,
    user_id: uuid.UUID,
    title: str,
    message: str,
    notification_type: NotificationType = NotificationType.SYSTEM,
    link: str | None = None,
) -> Notification:
    notification = Notification(
        user_id=user_id,
        type=notification_type,
        title=title[:160],
        message=message,
        link=link,
    )
    db.add(notification)
    return notification
