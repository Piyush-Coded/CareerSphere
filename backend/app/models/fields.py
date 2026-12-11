"""Reusable typed enum and column helpers for models."""

from enum import Enum

from sqlalchemy import Enum as SAEnum


def enum_type(enum_cls: type[Enum], max_length: int = 32) -> SAEnum:
    """Store enums as VARCHAR with their lowercase values, portable across databases."""
    return SAEnum(
        enum_cls,
        native_enum=False,
        values_callable=lambda cls: [member.value for member in cls],
        length=max_length,
        validate_strings=True,
    )
