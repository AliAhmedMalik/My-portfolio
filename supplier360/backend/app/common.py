from datetime import date, datetime
from decimal import Decimal
from typing import Annotated, Any

from fastapi import HTTPException
from pydantic import BaseModel, ConfigDict, StringConstraints
from sqlalchemy import Select, func, select
from sqlalchemy.orm import Session

Name = Annotated[str, StringConstraints(strip_whitespace=True, min_length=2, max_length=200)]
Short = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=60)]
LongText = Annotated[str, StringConstraints(strip_whitespace=True, max_length=5000)]
Reason = Annotated[str, StringConstraints(strip_whitespace=True, min_length=5, max_length=5000)]


class Body(BaseModel):
    model_config = ConfigDict(extra="forbid")


def plain(value: Any) -> Any:
    if isinstance(value, Decimal):
        return float(value)
    if isinstance(value, (date, datetime)):
        return value.isoformat()
    return value


def pick(obj: Any, *names: str, **extra: Any) -> dict[str, Any]:
    return {**{n: plain(getattr(obj, n)) for n in names}, **extra}


def found(obj: Any, what: str) -> Any:
    if obj is None:
        raise HTTPException(404, f"{what} not found.")
    return obj


def paginate(db: Session, stmt: Select, page: int, size: int) -> tuple[list, int]:
    total = db.scalar(select(func.count()).select_from(stmt.order_by(None).subquery()))
    return list(db.scalars(stmt.limit(size).offset((page - 1) * size)).unique()), total


def like(term: str) -> str:
    escaped = term.strip().replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_")
    return f"%{escaped}%"
