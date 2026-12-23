from datetime import date, timedelta
from decimal import Decimal
from typing import Literal

from fastapi import APIRouter, Depends, HTTPException, Query, Request
from pydantic import Field
from sqlalchemy import or_, select
from sqlalchemy.orm import Session, joinedload

from ..audit import apply, record
from ..common import Body, LongText, Name, Reason, Short, found, like, paginate, pick
from ..db import get_db
from ..evidence import days_late, is_late
from ..models import (
    AdditionalCost, Amendment, Breach, ComplianceAssessment, Contract, Delivery, Evaluation, Inspection, Milestone, ProcuringEntity,
    PurchaseOrder, QualityAssessment, Role, Supplier, User,
)
from ..reference import CATEGORIES
from ..security import check_contract_scope, require
from ..settings_store import get_setting

router = APIRouter(prefix="/api", tags=["Contracts and deliveries"])
Amount = Field(gt=0, le=Decimal("9999999999999.99"), decimal_places=2)
Quantity = Field(gt=0, le=Decimal("99999999999.99"), decimal_places=2)
QuantityOrZero = Field(ge=0, le=Decimal("99999999999.99"), decimal_places=2)


class ContractIn(Body):
    reference: Short
    title: Name
    description: LongText = ""
    supplier_id: int
    entity_id: int
    procurement_type: Literal["goods", "works", "services"]
    category: str
    amount: Decimal = Amount
    award_date: date
    start_date: date
    expected_end_date: date
    manager_id: int | None = None
    status: Literal["draft", "active"] = "active"


class ContractPatch(Body):
    title: Name | None = None
    description: LongText | None = None
    manager_id: int | None = None
    status: Literal["draft", "active", "on_hold", "completed", "terminated"] | None = None
    actual_end_date: date | None = None
    reason: str = ""


def load(db: Session, user: User, contract_id: int, *, editable: bool = False) -> Contract:
    c = found(db.get(Contract, contract_id), "Contract")
    check_contract_scope(user, c)
    if editable and c.status in ("completed", "terminated"):
        raise HTTPException(409, "This contract is closed. Reopen it before adding records.")
    return c


def past(value: date | None, label: str) -> None:
    if value and value > date.today():
        raise HTTPException(422, f"The {label} cannot be in the future.")


def row(c: Contract, alert_days: int) -> dict:
    today, live = date.today(), c.status in ("active", "on_hold")
    flag = None
    if live and c.expected_end_date < today:
        flag = "overdue"
    elif live and c.expected_end_date <= today + timedelta(days=alert_days):
        flag = "ending_soon"
    return pick(c, "id", "reference", "title", "description", "supplier_id", "entity_id", "procurement_type", "category", "original_amount",
                "amount", "award_date", "start_date", "original_end_date", "expected_end_date", "actual_end_date", "status", "is_demo",
                "manager_id", "officer_id", supplier=c.supplier.name, entity=c.entity.name, officer=c.officer.full_name,
                manager=c.manager.full_name if c.manager else None, flag=flag)


def manager(db: Session, manager_id: int | None, entity_id: int) -> None:
    if manager_id is None:
        return
    m = db.get(User, manager_id)
    if not m or not m.is_active or not m.can("contracts.monitor") or m.entity_id not in (None, entity_id):
        raise HTTPException(422, "Choose an active contract manager from the same institution.")


@router.get("/contracts")
def list_contracts(q: str = "", status: str = "", category: str = "", supplier_id: int | None = None, entity_id: int | None = None,
                   flag: str = "", page: int = Query(1, ge=1), size: int = Query(20, ge=1, le=500),
                   user: User = Depends(require("contracts.view")), db: Session = Depends(get_db)):
    stmt = select(Contract).join(Supplier).options(joinedload(Contract.supplier), joinedload(Contract.entity), joinedload(
        Contract.officer), joinedload(Contract.manager)).order_by(Contract.start_date.desc(), Contract.id.desc())
    days, today = get_setting(db, "alert_rules")["deadline_days"], date.today()
    if q:
        stmt = stmt.where(or_(Contract.reference.ilike(like(q)), Contract.title.ilike(like(q)), Supplier.name.ilike(like(q))))
    for column, value in ((Contract.status, status), (Contract.category, category), (Contract.supplier_id, supplier_id),
                          (Contract.entity_id, user.entity_id or entity_id)):
        if value:
            stmt = stmt.where(column == value)
    if flag:
        stmt = stmt.where(Contract.status.in_(("active", "on_hold")))
        stmt = stmt.where(Contract.expected_end_date < today) if flag == "overdue" else stmt.where(
            Contract.expected_end_date.between(today, today + timedelta(days=days)))
    items, total = paginate(db, stmt, page, size)
    return {"total": total, "items": [row(c, days) for c in items]}


@router.get("/staff", summary="Active staff that can be assigned to a contract or evaluation")
def assignable(permission: Literal["contracts.monitor", "evaluations.score"], entity_id: int | None = None,
               user: User = Depends(require("contracts.manage", "evaluations.initiate")), db: Session = Depends(get_db)):
    entity_id = user.entity_id or entity_id
    people = db.scalars(select(User).join(Role).where(User.is_active).order_by(User.full_name))
    return [pick(u, "id", "full_name", role=u.role.name) for u in people
            if u.can(permission) and (u.entity_id is None or entity_id is None or u.entity_id == entity_id)]


@router.post("/contracts", status_code=201)
def create_contract(body: ContractIn, request: Request, user: User = Depends(require("contracts.manage")), db: Session = Depends(get_db)):
    if user.entity_id and body.entity_id != user.entity_id:
        raise HTTPException(403, "You can create contracts for your own institution only.")
    entity = db.get(ProcuringEntity, body.entity_id)
    if not entity or not entity.is_active:
        raise HTTPException(422, "Choose an active institution.")
    s = db.get(Supplier, body.supplier_id)
    if not s or s.status != "active":
        raise HTTPException(422, "Choose an active supplier.")
    if body.category not in CATEGORIES:
        raise HTTPException(422, "Choose a listed procurement category.")
    if body.start_date < body.award_date:
        raise HTTPException(422, "The commencement date cannot be before the award date.")
    if body.expected_end_date < body.start_date:
        raise HTTPException(422, "The expected completion date cannot be before the commencement date.")
    if db.scalar(select(Contract.id).where(Contract.reference == body.reference)):
        raise HTTPException(409, "A contract with this reference already exists.")
    manager(db, body.manager_id, body.entity_id)
    c = Contract(**body.model_dump(), original_amount=body.amount, original_end_date=body.expected_end_date, officer_id=user.id)
    db.add(c)
    db.flush()
    record(db, user, "contract_created", "contract", c.id, summary=c.reference, new=body.model_dump(), request=request)
    db.commit()
    return {"id": c.id}


@router.get("/contracts/{contract_id}")
def get_contract(contract_id: int, user: User = Depends(require("contracts.view")), db: Session = Depends(get_db)):
    c, today = load(db, user, contract_id), date.today()

    def children(model, order):
        return db.scalars(select(model).where(model.contract_id == c.id).order_by(order))

    deliveries = []
    for d in children(Delivery, Delivery.due_date.desc()):
        due = d.delivered_date is not None or d.due_date < today
        deliveries.append(pick(d, "id", "description", "unit", "due_date", "delivered_date", "quantity_ordered", "quantity_delivered", "notes",
                               "purchase_order_id", late=due and is_late(d, today), days_late=days_late(d, today) if due else 0,
                               recorded_by=d.recorded_by.full_name, inspections=[
                                   pick(i, "id", "inspected_on", "quantity_inspected", "quantity_defective", "quantity_rejected",
                                        "meets_specification", "notes", inspector=i.inspector.full_name) for i in d.inspections]))
    evaluations = db.scalars(select(Evaluation).where(Evaluation.contract_id == c.id, Evaluation.status == "approved").order_by(Evaluation.id.desc()))
    return {
        **row(c, get_setting(db, "alert_rules")["deadline_days"]), "deliveries": deliveries,
        "purchase_orders": [pick(p, "id", "po_number", "description", "order_date", "amount") for p in children(PurchaseOrder, PurchaseOrder.order_date)],
        "milestones": [pick(m, "id", "kind", "title", "due_date", "completed_date", overdue=not m.completed_date and m.due_date < today,
                            verified_by=m.verified_by.full_name if m.verified_by else None) for m in children(Milestone, Milestone.due_date)],
        "amendments": [pick(a, "id", "number", "amended_on", "reason", "amount_change", "new_end_date", recorded_by=a.recorded_by.full_name)
                       for a in children(Amendment, Amendment.number)],
        "breaches": [pick(b, "id", "occurred_on", "severity", "description", "resolved_on", recorded_by=b.recorded_by.full_name)
                     for b in children(Breach, Breach.occurred_on.desc())],
        "quality": [pick(q, "id", "assessed_on", "subject", "rating", "findings", assessor=q.assessor.full_name)
                    for q in children(QualityAssessment, QualityAssessment.assessed_on.desc())],
        "compliance": [pick(x, "id", "area", "requirement", "result", "assessed_on", "notes", assessor=x.assessor.full_name)
                       for x in children(ComplianceAssessment, ComplianceAssessment.assessed_on.desc())],
        "costs": [pick(x, "id", "kind", "amount", "incurred_on", "evidence_reference", "description", recorded_by=x.recorded_by.full_name)
                  for x in children(AdditionalCost, AdditionalCost.incurred_on.desc())],
        "evaluations": [pick(e, "id", "overall_score", "classification", period=e.period.name) for e in evaluations],
    }


@router.patch("/contracts/{contract_id}")
def update_contract(contract_id: int, body: ContractPatch, request: Request, user: User = Depends(require("contracts.manage", "contracts.monitor")),
                    db: Session = Depends(get_db)):
    c = load(db, user, contract_id)
    data = body.model_dump(exclude_unset=True, exclude={"reason"})
    if not user.can("contracts.manage") and set(data) - {"status", "actual_end_date"}:
        raise HTTPException(403, "Only a procurement officer can edit contract details.")
    if "manager_id" in data:
        manager(db, data["manager_id"], c.entity_id)
    status = data.get("status", c.status)
    if status == "completed":
        end = data.get("actual_end_date") or c.actual_end_date
        if not end:
            raise HTTPException(422, "Enter the actual completion date.")
        if end < c.start_date:
            raise HTTPException(422, "The completion date cannot be before the commencement date.")
        past(end, "completion date")
    elif status == "terminated":
        data["actual_end_date"] = data.get("actual_end_date") or date.today()
        past(data["actual_end_date"], "termination date")
    else:
        data["actual_end_date"] = None
    if status != c.status and (status == "terminated" or c.status in ("completed", "terminated")) and len(body.reason.strip()) < 5:
        raise HTTPException(422, "Give a reason for this status change.")
    old, new = apply(c, data)
    if new:
        record(db, user, "contract_updated", "contract", c.id, summary=f"{c.reference} {body.reason}".strip(), old=old, new=new, request=request)
        db.commit()
    return {"id": c.id}


# ---------------------------------------------------------------- child records
class PurchaseOrderIn(Body):
    po_number: Short
    description: Name
    order_date: date
    amount: Decimal = Amount


class MilestoneIn(Body):
    kind: Literal["milestone", "obligation"] = "milestone"
    title: Name
    due_date: date


class MilestoneDone(Body):
    completed_date: date


class AmendmentIn(Body):
    amended_on: date
    reason: Reason
    amount_change: Decimal = Field(default=Decimal(0), decimal_places=2, max_digits=17)
    new_end_date: date | None = None


class BreachIn(Body):
    occurred_on: date
    severity: Literal["minor", "major"]
    description: Reason


class BreachResolved(Body):
    resolved_on: date


class DeliveryIn(Body):
    description: Name
    unit: Short = "units"
    due_date: date
    quantity_ordered: Decimal = Quantity
    delivered_date: date | None = None
    quantity_delivered: Decimal = Field(default=Decimal(0), ge=0, le=Decimal("99999999999.99"), decimal_places=2)
    purchase_order_id: int | None = None
    notes: LongText = ""


class DeliveryReceipt(Body):
    delivered_date: date
    quantity_delivered: Decimal = Quantity
    notes: LongText = ""


class InspectionIn(Body):
    inspected_on: date
    quantity_inspected: Decimal = Quantity
    quantity_defective: Decimal = QuantityOrZero
    quantity_rejected: Decimal = QuantityOrZero
    meets_specification: bool
    notes: LongText = ""


class QualityIn(Body):
    assessed_on: date
    subject: Name
    rating: int = Field(ge=1, le=5)
    findings: Reason


class ComplianceIn(Body):
    area: Literal["terms", "documentation", "specification", "legal"]
    requirement: Name
    result: Literal["compliant", "partial", "non_compliant"]
    assessed_on: date
    notes: LongText = ""


class CostIn(Body):
    kind: Literal["delay", "rework", "replacement", "other"]
    amount: Decimal = Amount
    incurred_on: date
    evidence_reference: Name
    description: LongText = ""


ENTITY = {PurchaseOrder: "purchase_order", Milestone: "contract_milestone", Breach: "contract_breach", Delivery: "delivery",
          Inspection: "delivery_inspection", QualityAssessment: "quality_assessment", ComplianceAssessment: "compliance_assessment",
          AdditionalCost: "additional_cost"}


def add(db: Session, user: User, request: Request, action: str, obj, summary: str) -> dict:
    db.add(obj)
    db.flush()
    values = {c.key: getattr(obj, c.key) for c in obj.__table__.columns if c.key not in ("id", "created_at")}
    record(db, user, action, ENTITY[type(obj)], obj.id, summary=summary, new=values, request=request)
    db.commit()
    return {"id": obj.id}


@router.post("/contracts/{contract_id}/purchase-orders", status_code=201)
def add_po(contract_id: int, body: PurchaseOrderIn, request: Request, user: User = Depends(require("contracts.manage")), db: Session = Depends(get_db)):
    c = load(db, user, contract_id, editable=True)
    past(body.order_date, "order date")
    if db.scalar(select(PurchaseOrder.id).where(PurchaseOrder.po_number == body.po_number)):
        raise HTTPException(409, "A purchase order with this number already exists.")
    return add(db, user, request, "purchase_order_recorded", PurchaseOrder(contract_id=c.id, **body.model_dump()), f"{body.po_number} on {c.reference}")


@router.post("/contracts/{contract_id}/milestones", status_code=201)
def add_milestone(contract_id: int, body: MilestoneIn, request: Request, user: User = Depends(require("contracts.monitor", "contracts.manage")),
                  db: Session = Depends(get_db)):
    c = load(db, user, contract_id, editable=True)
    return add(db, user, request, f"{body.kind}_added", Milestone(contract_id=c.id, **body.model_dump()), f"{body.title} on {c.reference}")


@router.post("/milestones/{milestone_id}/complete", summary="Verify that a milestone or obligation was met")
def complete_milestone(milestone_id: int, body: MilestoneDone, request: Request, user: User = Depends(require("contracts.monitor")),
                       db: Session = Depends(get_db)):
    m = found(db.get(Milestone, milestone_id), "Milestone")
    c = load(db, user, m.contract_id)
    past(body.completed_date, "completion date")
    old, new = apply(m, {"completed_date": body.completed_date, "verified_by_id": user.id})
    record(db, user, f"{m.kind}_verified", "contract_milestone", m.id, summary=f"{m.title} on {c.reference}", old=old, new=new, request=request)
    db.commit()
    return {"id": m.id}


@router.post("/contracts/{contract_id}/amendments", status_code=201)
def add_amendment(contract_id: int, body: AmendmentIn, request: Request, user: User = Depends(require("contracts.monitor", "contracts.manage")),
                  db: Session = Depends(get_db)):
    c = load(db, user, contract_id, editable=True)
    db.refresh(c, with_for_update={"of": Contract})
    past(body.amended_on, "amendment date")
    if not body.amount_change and not body.new_end_date:
        raise HTTPException(422, "Enter a change in amount, a new completion date, or both.")
    if c.amount + body.amount_change <= 0:
        raise HTTPException(422, "The contract amount must stay above zero.")
    if body.new_end_date and body.new_end_date < c.start_date:
        raise HTTPException(422, "The new completion date cannot be before the commencement date.")
    number = len(db.scalars(select(Amendment.id).where(Amendment.contract_id == c.id)).all()) + 1
    old, new = apply(c, {"amount": c.amount + body.amount_change, "expected_end_date": body.new_end_date or c.expected_end_date})
    a = Amendment(contract_id=c.id, number=number, recorded_by_id=user.id, **body.model_dump())
    db.add(a)
    db.flush()
    record(db, user, "contract_amended", "contract", c.id, summary=f"Amendment {number} to {c.reference}: {body.reason}", old=old, new=new, request=request)
    db.commit()
    return {"id": a.id}


@router.post("/contracts/{contract_id}/breaches", status_code=201)
def add_breach(contract_id: int, body: BreachIn, request: Request, user: User = Depends(require("contracts.monitor")), db: Session = Depends(get_db)):
    c = load(db, user, contract_id)
    past(body.occurred_on, "breach date")
    return add(db, user, request, "breach_recorded", Breach(contract_id=c.id, recorded_by_id=user.id, **body.model_dump()), f"{body.severity} breach on {c.reference}")


@router.post("/breaches/{breach_id}/resolve")
def resolve_breach(breach_id: int, body: BreachResolved, request: Request, user: User = Depends(require("contracts.monitor")), db: Session = Depends(get_db)):
    b = found(db.get(Breach, breach_id), "Breach")
    c = load(db, user, b.contract_id)
    past(body.resolved_on, "resolution date")
    if body.resolved_on < b.occurred_on:
        raise HTTPException(422, "The resolution date cannot be before the breach.")
    old, new = apply(b, body.model_dump())
    record(db, user, "breach_resolved", "contract_breach", b.id, summary=c.reference, old=old, new=new, request=request)
    db.commit()
    return {"id": b.id}


def _receipt_dates(c: Contract, delivered: date | None) -> None:
    past(delivered, "delivery date")
    if delivered and delivered < c.start_date:
        raise HTTPException(422, "The delivery date cannot be before the contract starts.")


@router.post("/contracts/{contract_id}/deliveries", status_code=201)
def add_delivery(contract_id: int, body: DeliveryIn, request: Request, user: User = Depends(require("deliveries.record")), db: Session = Depends(get_db)):
    c = load(db, user, contract_id, editable=True)
    _receipt_dates(c, body.delivered_date)
    if body.due_date < c.start_date:
        raise HTTPException(422, "The due date cannot be before the contract starts.")
    if bool(body.delivered_date) != (body.quantity_delivered > 0):
        raise HTTPException(422, "Enter both the delivery date and the quantity delivered, or leave both empty.")
    if body.purchase_order_id:
        po = db.get(PurchaseOrder, body.purchase_order_id)
        if not po or po.contract_id != c.id:
            raise HTTPException(422, "Choose a purchase order from this contract.")
    return add(db, user, request, "delivery_recorded", Delivery(contract_id=c.id, recorded_by_id=user.id, **body.model_dump()), f"{body.description} on {c.reference}")


@router.post("/deliveries/{delivery_id}/receive", summary="Record the arrival of a planned delivery, or correct it")
def receive(delivery_id: int, body: DeliveryReceipt, request: Request, user: User = Depends(require("deliveries.record")), db: Session = Depends(get_db)):
    d = found(db.get(Delivery, delivery_id), "Delivery")
    c = load(db, user, d.contract_id)
    _receipt_dates(c, body.delivered_date)
    data = body.model_dump()
    data["notes"] = data["notes"] or d.notes
    old, new = apply(d, data)
    if new:
        record(db, user, "delivery_updated", "delivery", d.id, summary=f"{d.description} on {c.reference}", old=old, new=new, request=request)
        db.commit()
    return {"id": d.id}


@router.post("/deliveries/{delivery_id}/inspections", status_code=201)
def inspect(delivery_id: int, body: InspectionIn, request: Request, user: User = Depends(require("inspections.record")), db: Session = Depends(get_db)):
    d = found(db.get(Delivery, delivery_id), "Delivery")
    c = load(db, user, d.contract_id)
    if not d.delivered_date:
        raise HTTPException(409, "Record the delivery before inspecting it.")
    past(body.inspected_on, "inspection date")
    if body.inspected_on < d.delivered_date:
        raise HTTPException(422, "The inspection date cannot be before the delivery date.")
    if body.quantity_inspected > d.quantity_delivered:
        raise HTTPException(422, "The inspected quantity cannot exceed the delivered quantity.")
    if max(body.quantity_defective, body.quantity_rejected) > body.quantity_inspected:
        raise HTTPException(422, "Defective and rejected quantities cannot exceed the inspected quantity.")
    return add(db, user, request, "inspection_recorded", Inspection(delivery_id=d.id, inspector_id=user.id, **body.model_dump()), f"{d.description} on {c.reference}")


@router.post("/contracts/{contract_id}/quality", status_code=201)
def add_quality(contract_id: int, body: QualityIn, request: Request, user: User = Depends(require("inspections.record")), db: Session = Depends(get_db)):
    c = load(db, user, contract_id)
    past(body.assessed_on, "assessment date")
    return add(db, user, request, "quality_assessed", QualityAssessment(contract_id=c.id, assessor_id=user.id, **body.model_dump()), f"{body.subject} on {c.reference}")


@router.post("/contracts/{contract_id}/compliance", status_code=201)
def add_compliance(contract_id: int, body: ComplianceIn, request: Request, user: User = Depends(require("contracts.monitor")), db: Session = Depends(get_db)):
    c = load(db, user, contract_id)
    past(body.assessed_on, "assessment date")
    return add(db, user, request, "compliance_assessed", ComplianceAssessment(contract_id=c.id, assessor_id=user.id, **body.model_dump()), f"{body.requirement} on {c.reference}")


@router.post("/contracts/{contract_id}/costs", status_code=201)
def add_cost(contract_id: int, body: CostIn, request: Request, user: User = Depends(require("contracts.monitor")), db: Session = Depends(get_db)):
    c = load(db, user, contract_id)
    past(body.incurred_on, "date")
    return add(db, user, request, "additional_cost_recorded", AdditionalCost(contract_id=c.id, recorded_by_id=user.id, **body.model_dump()), f"{body.kind} cost on {c.reference}")
