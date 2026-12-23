import secrets
from datetime import date
from typing import Annotated, Literal

from fastapi import APIRouter, Depends, HTTPException, Query, Request, Response
from pydantic import EmailStr, StringConstraints
from sqlalchemy import func, or_, select
from sqlalchemy.orm import Session

from .. import exporters, scorecard
from ..analytics import Filters, supplier_table
from ..audit import apply, record
from ..common import Body, LongText, Name, Short, found, like, paginate, pick
from ..db import get_db
from ..models import Contract, Supplier, User
from ..reference import CATEGORIES, PROVINCES
from ..security import require

router = APIRouter(prefix="/api/suppliers", tags=["Suppliers"])
Tin = Annotated[str, StringConstraints(strip_whitespace=True, pattern=r"^\d{9}$")]
Phone = Annotated[str, StringConstraints(strip_whitespace=True, pattern=r"^\+?[\d ]{9,18}$")]


class SupplierIn(Body):
    name: Name
    registration_number: Short
    tin: Tin
    contact_person: Name
    email: EmailStr
    phone: Phone
    address: Name
    province: str
    district: str
    sector: Name
    category: str
    goods_services: LongText
    registration_date: date


class StatusIn(Body):
    status: Literal["active", "inactive", "pending"]
    reason: Name


def out(s: Supplier, sensitive: bool) -> dict:
    data = pick(s, "id", "supplier_no", "name", "registration_number", "tin", "contact_person", "email", "phone", "address", "province",
                "district", "sector", "category", "goods_services", "registration_date", "status", "is_demo")
    if not sensitive:
        data |= dict.fromkeys(("registration_number", "tin", "contact_person", "email", "phone", "address"))
    return {**data, "sensitive_hidden": not sensitive}


def check(db: Session, body: SupplierIn, own_id: int | None = None) -> None:
    if body.district not in PROVINCES.get(body.province, []):
        raise HTTPException(422, "Choose a district that belongs to the selected province.")
    if body.category not in CATEGORIES:
        raise HTTPException(422, "Choose a listed business category.")
    if body.registration_date > date.today():
        raise HTTPException(422, "The registration date cannot be in the future.")
    for column, value, label in ((Supplier.tin, body.tin, "TIN"), (Supplier.registration_number, body.registration_number, "registration number")):
        other = db.scalar(select(Supplier).where(column == value, Supplier.id != (own_id or 0)))
        if other:
            raise HTTPException(409, f"{other.name} is already registered with this {label}.")


@router.get("")
def list_suppliers(q: str = "", category: str = "", status: str = "", province: str = "", page: int = Query(1, ge=1),
                   size: int = Query(20, ge=1, le=200), user: User = Depends(require("suppliers.view")), db: Session = Depends(get_db)):
    stmt = select(Supplier).order_by(Supplier.name)
    if q:
        fields = [Supplier.name, Supplier.supplier_no, Supplier.goods_services]
        if user.can("suppliers.view_sensitive"):
            fields += [Supplier.tin, Supplier.registration_number, Supplier.contact_person]
        stmt = stmt.where(or_(*(c.ilike(like(q)) for c in fields)))
    for column, value in ((Supplier.category, category), (Supplier.status, status), (Supplier.province, province)):
        if value:
            stmt = stmt.where(column == value)
    items, total = paginate(db, stmt, page, size)
    scores = {r["supplier_id"]: r for r in supplier_table(db, Filters())}
    counts = dict(db.execute(select(Contract.supplier_id, func.count()).group_by(Contract.supplier_id)).all())
    sensitive = user.can("suppliers.view_sensitive")
    return {"total": total, "items": [{**out(s, sensitive), "contracts": counts.get(s.id, 0),
                                       **{k: scores.get(s.id, {}).get(k) for k in ("overall", "classification", "change")}} for s in items]}


@router.post("", status_code=201)
def create_supplier(body: SupplierIn, request: Request, user: User = Depends(require("suppliers.manage")), db: Session = Depends(get_db)):
    check(db, body)
    s = Supplier(supplier_no=f"tmp-{secrets.token_hex(6)}", **body.model_dump())
    db.add(s)
    db.flush()
    s.supplier_no = f"S360-{s.id:05d}"
    record(db, user, "supplier_registered", "supplier", s.id, summary=s.name, new=body.model_dump(), request=request)
    db.commit()
    return out(s, True)


@router.get("/{supplier_id}")
def get_supplier(supplier_id: int, user: User = Depends(require("suppliers.view")), db: Session = Depends(get_db)):
    s = found(db.get(Supplier, supplier_id), "Supplier")
    return out(s, user.can("suppliers.view_sensitive"))


@router.put("/{supplier_id}")
def update_supplier(supplier_id: int, body: SupplierIn, request: Request, user: User = Depends(require("suppliers.manage")),
                    db: Session = Depends(get_db)):
    s = found(db.get(Supplier, supplier_id), "Supplier")
    check(db, body, s.id)
    old, new = apply(s, body.model_dump())
    if new:
        record(db, user, "supplier_updated", "supplier", s.id, summary=s.name, old=old, new=new, request=request)
        db.commit()
    return out(s, True)


@router.post("/{supplier_id}/status", summary="Activate or deactivate a supplier record, with a reason")
def set_status(supplier_id: int, body: StatusIn, request: Request, user: User = Depends(require("suppliers.manage")),
               db: Session = Depends(get_db)):
    s = found(db.get(Supplier, supplier_id), "Supplier")
    old, new = apply(s, {"status": body.status})
    if new:
        record(db, user, "supplier_status_changed", "supplier", s.id, summary=f"{s.name}: {body.reason}", old=old,
               new={**new, "reason": body.reason}, request=request)
        db.commit()
    return out(s, True)


@router.get("/{supplier_id}/scorecard")
def get_scorecard(supplier_id: int, user: User = Depends(require("suppliers.view")), db: Session = Depends(get_db)):
    return scorecard.build(db, found(db.get(Supplier, supplier_id), "Supplier"))


@router.get("/{supplier_id}/scorecard.pdf")
def scorecard_pdf(supplier_id: int, request: Request, user: User = Depends(require("suppliers.view")), db: Session = Depends(get_db)):
    s = found(db.get(Supplier, supplier_id), "Supplier")
    data = exporters.scorecard_pdf(s, scorecard.build(db, s), [f"Generated on {date.today():%d %b %Y} by {user.full_name}"])
    record(db, user, "report_generated", "supplier", s.id, summary=f"Scorecard PDF for {s.name}", request=request)
    db.commit()
    return Response(data, media_type="application/pdf", headers={"Content-Disposition": f'attachment; filename="scorecard-{s.supplier_no}.pdf"'})
