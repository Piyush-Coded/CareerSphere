"""Pagination response helpers."""

from app.schemas.common import Page


def build_page[T](items: list[T], total: int, page: int, size: int) -> Page[T]:
    pages = max(1, (total + size - 1) // size) if total else 0
    return Page(items=items, total=total, page=page, size=size, pages=pages)
