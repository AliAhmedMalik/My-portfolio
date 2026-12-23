"""Append-only audit trail. Each entry stores the hash of the one before it, so gaps and edits are detectable."""
import hashlib
import json
from datetime import UTC, date, datetime
from decimal import Decimal
from typing import Any

from fastapi import Request
from sqlalchemy import select, text
from sqlalchemy.orm import Session

from .models import AuditLog, User

_LOCK = 360_001
_SECRET_FIELDS = {"password_hash", "token_version"}
GENESIS = "0" * 64


def jsonable(value: Any) -> Any:
    if isinstance(value, Decimal):
        return str(value)
    if isinstance(value, (date, datetime)):
        return value.isoformat()
    if isinstance(value, dict):
        return {str(k): jsonable(v) for k, v in value.items() if k not in _SECRET_FIELDS}
    if isinstance(value, (list, tuple, set)):
        return [jsonable(v) for v in value]
    return value


def _digest(entry: AuditLog) -> str:
    payload = json.dumps(
        [entry.previous_hash, entry.at.astimezone(UTC).isoformat(), entry.user_id, entry.user_label, entry.action,
         entry.entity_type, entry.entity_id, entry.summary, entry.old_values, entry.new_values, entry.ip_address],
        sort_keys=True, ensure_ascii=False, separators=(",", ":"),
    )
    return hashlib.sha256(payload.encode()).hexdigest()


def record(db: Session, user: User | None, action: str, entity_type: str, entity_id: int | None = None, *,
           summary: str = "", old: dict | None = None, new: dict | None = None, request: Request | None = None,
           label: str | None = None) -> None:
    """Add an audit entry inside the caller's transaction, so the change and its record commit together."""
    db.flush()
    db.execute(text("select pg_advisory_xact_lock(:k)"), {"k": _LOCK})  # one writer at a time keeps the chain linear
    previous = db.scalar(select(AuditLog.hash).order_by(AuditLog.id.desc()).limit(1)) or GENESIS
    entry = AuditLog(
        at=datetime.now(UTC), user_id=user.id if user else None,
        user_label=label or (f"{user.full_name} <{user.email}>" if user else "System"),
        action=action, entity_type=entity_type, entity_id=entity_id, summary=summary[:300],
        old_values=jsonable(old) if old else None, new_values=jsonable(new) if new else None,
        ip_address=request.client.host if request and request.client else None, previous_hash=previous,
    )
    entry.hash = _digest(entry)
    db.add(entry)
    db.flush()


def apply(obj: Any, changes: dict[str, Any]) -> tuple[dict, dict]:
    """Set attributes and return only what really changed, as (old, new)."""
    old, new = {}, {}
    for key, value in changes.items():
        current = getattr(obj, key)
        if current != value:
            old[key], new[key] = current, value
            setattr(obj, key, value)
    return old, new


def verify(db: Session) -> dict[str, Any]:
    previous, count = GENESIS, 0
    for entry in db.scalars(select(AuditLog).order_by(AuditLog.id).execution_options(yield_per=500)):
        if entry.previous_hash != previous or entry.hash != _digest(entry):
            return {"intact": False, "checked": count, "first_problem_id": entry.id}
        previous, count = entry.hash, count + 1
    return {"intact": True, "checked": count, "first_problem_id": None}
