import secrets
from datetime import date
from decimal import Decimal
from typing import Any

from fastapi import APIRouter, Depends, HTTPException, Request
from pydantic import EmailStr, Field, TypeAdapter, ValidationError, create_model
from sqlalchemy import func, or_, select
from sqlalchemy.orm import Session

from .. import alerts, llm
from ..audit import apply, record
from ..common import Body, LongText, Name, Short, found, like, pick
from ..config import config
from ..db import get_db
from ..models import Criterion, EvaluationPeriod, Permission, ProcuringEntity, Role, Supplier, User
from ..scoring import DIMENSIONS, ScoringError, check_bands, check_weights
from ..security import current_user, hash_password, require
from ..settings_store import DEFAULTS, get_setting, put_setting

router = APIRouter(prefix="/api", tags=["Administration"])


# ---------------------------------------------------------------- users
class UserIn(Body):
    email: EmailStr
    full_name: Name
    role: str
    entity_id: int | None = None
    supplier_id: int | None = None


class UserPatch(Body):
    full_name: Name | None = None
    role: str | None = None
    entity_id: int | None = None
    supplier_id: int | None = None
    is_active: bool | None = None


def user_out(u: User) -> dict:
    return pick(u, "id", "email", "full_name", "is_active", "must_change_password", "last_login_at", "locked_until", "is_demo",
                "entity_id", "supplier_id", role=u.role.code, role_name=u.role.name,
                entity=u.entity.name if u.entity else None, supplier=u.supplier.name if u.supplier else None)


def _role(db: Session, code: str) -> Role:
    role = db.scalar(select(Role).where(Role.code == code))
    if not role:
        raise HTTPException(422, "Choose a valid role.")
    return role


def _check_links(db: Session, u: User) -> None:
    if u.role.code == "supplier":
        if not u.supplier_id or not db.get(Supplier, u.supplier_id):
            raise HTTPException(422, "Link a supplier account to a registered supplier.")
        if u.entity_id:
            raise HTTPException(422, "A supplier account cannot belong to an institution.")
    elif u.supplier_id:
        raise HTTPException(422, "Only supplier accounts can be linked to a supplier.")
    if u.entity_id and not db.get(ProcuringEntity, u.entity_id):
        raise HTTPException(422, "Choose a valid institution.")


def _keep_an_admin(db: Session) -> None:
    db.flush()
    db.expire_all()
    if not any(u.can("users.manage") for u in db.scalars(select(User).where(User.is_active))):
        db.rollback()
        raise HTTPException(409, "At least one active user must be able to manage users.")


@router.get("/users")
def list_users(q: str = "", role: str = "", user: User = Depends(require("users.manage")), db: Session = Depends(get_db)):
    stmt = select(User).join(Role).order_by(User.full_name)
    if q:
        stmt = stmt.where(or_(User.full_name.ilike(like(q)), User.email.ilike(like(q))))
    if role:
        stmt = stmt.where(Role.code == role)
    return [user_out(u) for u in db.scalars(stmt)]


@router.post("/users", status_code=201, summary="Create an account and return its one-time temporary password")
def create_user(body: UserIn, request: Request, user: User = Depends(require("users.manage")), db: Session = Depends(get_db)):
    if db.scalar(select(User.id).where(func.lower(User.email) == body.email.lower())):
        raise HTTPException(409, "An account with this email already exists.")
    password = secrets.token_urlsafe(12) + "7"
    new = User(email=body.email.lower(), full_name=body.full_name, role=_role(db, body.role), entity_id=body.entity_id,
               supplier_id=body.supplier_id, password_hash=hash_password(password))
    _check_links(db, new)
    db.add(new)
    db.flush()
    record(db, user, "user_created", "user", new.id, summary=f"{new.full_name} as {new.role.name}",
           new=body.model_dump(), request=request)
    db.commit()
    return {**user_out(new), "temporary_password": password}


@router.patch("/users/{user_id}")
def update_user(user_id: int, body: UserPatch, request: Request, user: User = Depends(require("users.manage")),
                db: Session = Depends(get_db)):
    target = found(db.get(User, user_id), "User")
    data = body.model_dump(exclude_unset=True)
    if data.get("is_active") is False and target.id == user.id:
        raise HTTPException(409, "You cannot deactivate your own account.")
    before_role = target.role.code
    if code := data.pop("role", None):
        target.role = _role(db, code)
    old, new = apply(target, data)
    if target.role.code != before_role:
        old["role"], new["role"] = before_role, target.role.code
    _check_links(db, target)
    if new:
        target.token_version += 1  # access changes apply at once
        record(db, user, "user_updated", "user", target.id, summary=target.full_name, old=old, new=new, request=request)
        _keep_an_admin(db)
        db.commit()
    return user_out(db.get(User, user_id))


@router.post("/users/{user_id}/reset-password", summary="Issue a new one-time temporary password and unlock the account")
def reset_password(user_id: int, request: Request, user: User = Depends(require("users.manage")), db: Session = Depends(get_db)):
    target = found(db.get(User, user_id), "User")
    password = secrets.token_urlsafe(12) + "7"
    target.password_hash, target.must_change_password = hash_password(password), True
    target.failed_attempts, target.locked_until = 0, None
    target.token_version += 1
    record(db, user, "password_reset", "user", target.id, summary=target.full_name, request=request)
    db.commit()
    return {"temporary_password": password}


class RolePermissions(Body):
    permissions: list[str]


@router.get("/roles")
def roles(user: User = Depends(require("users.manage")), db: Session = Depends(get_db)):
    return {"roles": [pick(r, "id", "code", "name", "description", permissions=sorted(p.code for p in r.permissions))
                      for r in db.scalars(select(Role).order_by(Role.id))],
            "permissions": [pick(p, "code", "description") for p in db.scalars(select(Permission).order_by(Permission.id))]}


@router.put("/roles/{code}/permissions")
def set_permissions(code: str, body: RolePermissions, request: Request, user: User = Depends(require("users.manage")),
                    db: Session = Depends(get_db)):
    role = found(db.scalar(select(Role).where(Role.code == code)), "Role")
    wanted = set(body.permissions)
    if (code == "supplier") != ("portal.access" in wanted) or (code == "supplier" and wanted != {"portal.access"}):
        raise HTTPException(422, "Supplier accounts use the portal only, and staff roles cannot use the supplier portal.")
    chosen = list(db.scalars(select(Permission).where(Permission.code.in_(wanted))))
    if len(chosen) != len(wanted):
        raise HTTPException(422, "One of the permissions does not exist.")
    old = sorted(p.code for p in role.permissions)
    role.permissions = chosen
    record(db, user, "role_permissions_changed", "role", role.id, summary=role.name, old={"permissions": old},
           new={"permissions": sorted(wanted)}, request=request)
    _keep_an_admin(db)
    db.commit()
    return {"code": code, "permissions": sorted(wanted)}


# ---------------------------------------------------------------- institutions and periods
class EntityIn(Body):
    code: Short
    name: Name
    entity_type: Short = "Public institution"
    district: str | None = None
    is_active: bool = True


@router.get("/entities")
def entities(user: User = Depends(current_user), db: Session = Depends(get_db)):
    stmt = select(ProcuringEntity).order_by(ProcuringEntity.name)
    if user.entity_id:
        stmt = stmt.where(ProcuringEntity.id == user.entity_id)
    if user.supplier_id:
        return []
    return [pick(e, "id", "code", "name", "entity_type", "district", "is_active", "is_demo") for e in db.scalars(stmt)]


@router.post("/entities", status_code=201)
def create_entity(body: EntityIn, request: Request, user: User = Depends(require("settings.manage")), db: Session = Depends(get_db)):
    if db.scalar(select(ProcuringEntity.id).where(ProcuringEntity.code == body.code)):
        raise HTTPException(409, "An institution with this code already exists.")
    e = ProcuringEntity(**body.model_dump())
    db.add(e)
    db.flush()
    record(db, user, "institution_created", "procuring_entity", e.id, summary=e.name, new=body.model_dump(), request=request)
    db.commit()
    return {"id": e.id}


@router.put("/entities/{entity_id}")
def update_entity(entity_id: int, body: EntityIn, request: Request, user: User = Depends(require("settings.manage")),
                  db: Session = Depends(get_db)):
    e = found(db.get(ProcuringEntity, entity_id), "Institution")
    if db.scalar(select(ProcuringEntity.id).where(ProcuringEntity.code == body.code, ProcuringEntity.id != e.id)):
        raise HTTPException(409, "An institution with this code already exists.")
    old, new = apply(e, body.model_dump())
    if new:
        record(db, user, "institution_updated", "procuring_entity", e.id, summary=e.name, old=old, new=new, request=request)
        db.commit()
    return {"id": e.id}


class PeriodIn(Body):
    name: Short
    financial_year: Short
    start_date: date
    end_date: date


@router.get("/periods")
def periods(user: User = Depends(current_user), db: Session = Depends(get_db)):
    return [pick(p, "id", "name", "financial_year", "start_date", "end_date")
            for p in db.scalars(select(EvaluationPeriod).order_by(EvaluationPeriod.start_date.desc()))]


@router.post("/periods", status_code=201)
def create_period(body: PeriodIn, request: Request, user: User = Depends(require("settings.manage")), db: Session = Depends(get_db)):
    if body.end_date <= body.start_date:
        raise HTTPException(422, "The period must end after it starts.")
    clash = db.scalar(select(EvaluationPeriod).where(or_(EvaluationPeriod.name == body.name, (
        EvaluationPeriod.start_date <= body.end_date) & (EvaluationPeriod.end_date >= body.start_date))))
    if clash:
        raise HTTPException(409, f"This period overlaps or repeats {clash.name}.")
    p = EvaluationPeriod(**body.model_dump())
    db.add(p)
    db.flush()
    record(db, user, "period_created", "evaluation_period", p.id, summary=p.name, new=body.model_dump(), request=request)
    db.commit()
    return {"id": p.id}


# ---------------------------------------------------------------- criteria and settings
class CriterionIn(Body):
    dimension: str
    name: Name
    guidance: LongText = ""
    weight: Decimal = Field(gt=0, le=100)
    is_active: bool = True


def criterion_out(c: Criterion) -> dict:
    return pick(c, "id", "code", "dimension", "name", "guidance", "weight", "position", "is_active")


@router.get("/criteria")
def criteria(user: User = Depends(require("evaluations.view", "settings.manage")), db: Session = Depends(get_db)):
    return [criterion_out(c) for c in db.scalars(select(Criterion).order_by(Criterion.position, Criterion.id))]


@router.post("/criteria", status_code=201)
def create_criterion(body: CriterionIn, request: Request, user: User = Depends(require("settings.manage")), db: Session = Depends(get_db)):
    if body.dimension not in DIMENSIONS:
        raise HTTPException(422, "Choose delivery, quality or compliance.")
    c = Criterion(code=f"custom_{secrets.token_hex(4)}", position=(db.scalar(select(func.max(Criterion.position))) or 0) + 1,
                  **body.model_dump())
    db.add(c)
    db.flush()
    record(db, user, "criterion_created", "evaluation_criterion", c.id, summary=c.name, new=body.model_dump(), request=request)
    db.commit()
    return criterion_out(c)


@router.put("/criteria/{criterion_id}")
def update_criterion(criterion_id: int, body: CriterionIn, request: Request, user: User = Depends(require("settings.manage")),
                     db: Session = Depends(get_db)):
    c = found(db.get(Criterion, criterion_id), "Criterion")
    if body.dimension != c.dimension:
        raise HTTPException(422, "A criterion cannot move to another dimension. Deactivate it and add a new one.")
    old, new = apply(c, body.model_dump())
    db.flush()
    if not db.scalar(select(Criterion.id).where(Criterion.dimension == c.dimension, Criterion.is_active)):
        db.rollback()
        raise HTTPException(409, "Each dimension needs at least one active criterion.")
    if new:
        record(db, user, "criterion_updated", "evaluation_criterion", c.id, summary=c.name, old=old, new=new, request=request)
        db.commit()
    return criterion_out(c)


_VALIDATORS: dict[str, Any] = {
    "performance_flags": create_model("Flags", high_performer_min=(float, Field(ge=0, le=100)), needs_improvement_below=(float, Field(ge=0, le=100))),
    "comparison_rules": create_model("Comparison", minimum_results=(int, Field(ge=1, le=20))),
    "alert_rules": create_model("Alerts", deadline_days=(int, Field(ge=1, le=180)), evaluation_due_days=(int, Field(ge=1, le=60)),
                                poor_score_below=(float, Field(ge=0, le=100)), score_change=(float, Field(gt=0, le=100))),
    "email": create_model("Email", enabled=(bool, ...), kinds=(list[str], ...)),
    "required_documents": list[Name],
    "performance_bands": list[create_model("Band", label=(Short, ...), min=(float, Field(ge=0, le=100)))],
    "dimension_weights": create_model("Weights", delivery=(float, ...), quality=(float, ...), compliance=(float, ...)),
    "legal_references": create_model("Legal", last_reviewed=(date | None, None), instruments=(
        list[create_model("Instrument", title=(Name, ...), note=(LongText, ""))], ...)),
    "risk_rules": create_model("Risk", window_months=(int, Field(ge=3, le=36)), minimum_deliveries=(int, Field(ge=1, le=50)),
                               moderate_from=(float, Field(gt=0, lt=100)), high_from=(float, Field(gt=0, le=100)), factors=(
        dict[str, create_model("Factor", points=(float, Field(ge=0, le=100)), **{
            "from_": (float, Field(ge=0, alias="from")), "to": (float, Field(gt=0))})], ...)),
    "rating_rules": create_model("Rating", rate=(list[float], Field(min_length=4, max_length=4)),
                                 adverse_rate=(list[float], Field(min_length=4, max_length=4)),
                                 average_days_late=(list[float], Field(min_length=4, max_length=4)),
                                 variation=(list[float], Field(min_length=4, max_length=4)),
                                 breach_penalty=(dict[str, float], ...), justify_difference=(int, Field(ge=1, le=4))),
}


def validate_setting(key: str, value: Any) -> Any:
    try:
        parsed = TypeAdapter(_VALIDATORS[key]).validate_python(value)
        value = TypeAdapter(_VALIDATORS[key]).dump_python(parsed, mode="json", by_alias=True)
        if key == "dimension_weights":
            check_weights(value)
        elif key == "performance_bands":
            check_bands(value)
        elif key == "performance_flags" and value["needs_improvement_below"] > value["high_performer_min"]:
            raise ScoringError("The improvement threshold cannot be above the high-performer threshold.")
        elif key == "email" and set(value["kinds"]) - set(alerts.KINDS):
            raise ScoringError("One of the notification types does not exist.")
        elif key == "risk_rules":
            if value["moderate_from"] >= value["high_from"]:
                raise ScoringError("The moderate threshold must be below the high threshold.")
            if set(value["factors"]) != set(DEFAULTS["risk_rules"]["factors"]):
                raise ScoringError("All six risk factors are needed. Set a factor to 0 points to switch it off.")
            if any(f["to"] <= f["from"] for f in value["factors"].values()):
                raise ScoringError("Each factor must reach its maximum above its starting value.")
            if sum(f["points"] for f in value["factors"].values()) != 100:
                raise ScoringError("The maximum points of all factors must total 100.")
        elif key == "rating_rules":
            if value["rate"] != sorted(value["rate"], reverse=True) or any(
                    value[k] != sorted(value[k]) for k in ("adverse_rate", "average_days_late", "variation")):
                raise ScoringError("List the limits in order from rating 5 to rating 2.")
            if set(value["breach_penalty"]) != {"minor", "major"} or min(value["breach_penalty"].values()) < 0:
                raise ScoringError("Give a penalty of zero or more for minor and major breaches.")
        return value
    except ValidationError as e:
        first = e.errors()[0]
        raise HTTPException(422, f"{'.'.join(str(x) for x in first['loc']) or key}: {first['msg']}") from None
    except ScoringError as e:
        raise HTTPException(422, str(e)) from None


@router.get("/settings")
def read_settings(user: User = Depends(require("settings.manage")), db: Session = Depends(get_db)):
    return {"settings": {k: get_setting(db, k) for k in _VALIDATORS}, "notification_kinds": alerts.KINDS,
            "email_server_configured": bool(config.smtp_host), "ai_connected": llm.connected()}


@router.put("/settings/{key}")
def write_setting(key: str, body: dict[str, Any], request: Request, user: User = Depends(require("settings.manage")),
                  db: Session = Depends(get_db)):
    """Body: {"value": ...}. Changed weights apply to evaluations submitted afterwards; past scores stay as they were."""
    if key not in _VALIDATORS or "value" not in body:
        raise HTTPException(404, "Setting not found.")
    old, new = get_setting(db, key), validate_setting(key, body["value"])
    if old != new:
        put_setting(db, key, new)
        record(db, user, "setting_changed", "setting", summary=key.replace("_", " "), old={key: old}, new={key: new}, request=request)
        db.commit()
    return {"value": new}


@router.post("/settings/run-checks", summary="Run the alert scan and refresh insights now")
def run_checks(user: User = Depends(require("settings.manage"))):
    return alerts.run_cycle() or {"notifications": 0, "sent": 0, "failed": 0}
