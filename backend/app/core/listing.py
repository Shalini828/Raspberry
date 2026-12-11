"""Shared helpers for list endpoints: pagination envelope and safe text search."""
from typing import Generic, TypeVar

from fastapi import Query
from pydantic import BaseModel
from sqlalchemy import func, select
from sqlalchemy.orm import Session
from sqlalchemy.sql import Select

T = TypeVar("T")


class Page(BaseModel, Generic[T]):
    """Standard list envelope used across the API: {items, total, page, page_size}."""
    items: list[T]
    total: int
    page: int
    page_size: int


class ItemList(BaseModel, Generic[T]):
    """Unpaginated list envelope: {items}."""
    items: list[T]


class PageParams:
    """Use as `page: PageParams = Depends()` to accept ?page=&page_size=."""

    def __init__(
        self,
        page: int = Query(1, ge=1),
        page_size: int = Query(20, ge=1, le=100),
    ):
        self.page = page
        self.page_size = page_size

    @property
    def offset(self) -> int:
        return (self.page - 1) * self.page_size


def count_rows(db: Session, stmt: Select) -> int:
    """Total rows a SELECT would return, ignoring LIMIT/ORDER BY."""
    return db.scalar(select(func.count()).select_from(stmt.order_by(None).subquery())) or 0


def like_pattern(term: str) -> str:
    """'50%_off' -> '%50\\%\\_off%' so user input can't inject LIKE wildcards. Use with escape='\\\\'."""
    escaped = term.strip().replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_")
    return f"%{escaped}%"
