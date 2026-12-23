from datetime import UTC, date, datetime
from typing import Literal

from fastapi import APIRouter, Depends, HTTPException, Request
from sqlalchemy import or_, select
from sqlalchemy.orm import Session, joinedload

from .. import alerts
from ..audit import record
from ..common import Body, Name, Reason, found, pick
from ..db import get_db
from ..models import Contract, CorrectiveAction, Dispute, Evaluation, Supplier, User
from ..security import require

router = APIRouter(prefix="/api", tags=["Corrective actions and supplier messages"])


class ActionIn(Body):
    supplier_id: int
    contract_id: int | None = None
    evaluation_id: int | None = None
    title: Name
    description: Reason
    due_date: date


class ReplyIn(Body):
    status: Literal["answered", "upheld", "rejected"]
    response: Reason


def action_out(a: CorrectiveAction) -> dict:
    return pick(a, "id", "supplier_id", "contract_id", "evaluation_id", "title", "description", "due_date", "status", "supplier_response",
                "responded_at", "closed_on", "created_at", supplier=a.supplier.name, contract=a.contract.reference if a.contract else None,
                created_by=a.created_by.full_name, overdue=a.status != "closed" and a.due_date < date.today())


def dispute_out(d: Dispute) -> dict:
    return pick(d, "id", "supplier_id", "evaluation_id", "kind", "subject", "message", "status", "response", "responded_at", "created_at",
                supplier=d.supplier.name, responded_by=d.responded_by.full_name if d.responded_by else None,
                contract=d.evaluation.contract.reference if d.evaluation else None, period=d.evaluation.period.name if d.evaluation else None)


@router.get("/corrective-actions")
def actions(status: str = "", supplier_id: int | None = None, user: User = Depends(require("evaluations.view")), db: Session = Depends(get_db)):
    stmt = select(CorrectiveAction).outerjoin(Contract, CorrectiveAction.contract_id == Contract.id).options(
        joinedload(CorrectiveAction.supplier), joinedload(CorrectiveAction.contract), joinedload(CorrectiveAction.created_by)).order_by(
        CorrectiveAction.closed_on.is_not(None), CorrectiveAction.due_date)
    if user.entity_id is not None:
        stmt = stmt.where(or_(Contract.id.is_(None), Contract.entity_id == user.entity_id))
    if status:
        stmt = stmt.where(CorrectiveAction.status == status)
    if supplier_id:
        stmt = stmt.where(CorrectiveAction.supplier_id == supplier_id)
    return [action_out(a) for a in db.scalars(stmt)]


@router.post("/corrective-actions", status_code=201)
def create_action(body: ActionIn, request: Request, user: User = Depends(require("actions.manage")), db: Session = Depends(get_db)):
    found(db.get(Supplier, body.supplier_id), "Supplier")
    if body.evaluation_id:
        e = found(db.get(Evaluation, body.evaluation_id), "Evaluation")
        body.contract_id = body.contract_id or e.contract_id
        if e.supplier_id != body.supplier_id or e.contract_id != body.contract_id:
            raise HTTPException(422, "The evaluation belongs to another supplier or contract.")
    if body.contract_id:
        c = found(db.get(Contract, body.contract_id), "Contract")
        if c.supplier_id != body.supplier_id or user.entity_id not in (None, c.entity_id):
            raise HTTPException(422, "Choose a contract between this supplier and your institution.")
    if body.due_date < date.today():
        raise HTTPException(422, "The due date cannot be in the past.")
    a = CorrectiveAction(**body.model_dump(), created_by_id=user.id)
    db.add(a)
    db.flush()
    record(db, user, "corrective_action_created", "corrective_action", a.id, summary=a.title, new=body.model_dump(), request=request)
    alerts.notify(db, alerts.supplier_users(db, a.supplier_id), "corrective_action", f"Corrective action requested: {a.title}",
                  f"Due {a.due_date:%d %b %Y}.", link="/portal", key=f"action-new:{a.id}", severity="moderate")
    db.commit()
    return {"id": a.id}


@router.post("/corrective-actions/{action_id}/close")
def close_action(action_id: int, request: Request, user: User = Depends(require("actions.manage")), db: Session = Depends(get_db)):
    a = found(db.get(CorrectiveAction, action_id), "Corrective action")
    if a.contract and user.entity_id not in (None, a.contract.entity_id):
        raise HTTPException(404, "Corrective action not found.")
    if a.status == "closed":
        raise HTTPException(409, "This action is already closed.")
    old, a.status, a.closed_on = a.status, "closed", date.today()
    record(db, user, "corrective_action_closed", "corrective_action", a.id, summary=a.title, old={"status": old},
           new={"status": "closed", "closed_on": a.closed_on}, request=request)
    alerts.notify(db, alerts.supplier_users(db, a.supplier_id), "corrective_action", f"Corrective action closed: {a.title}", link="/portal", key=f"action-closed:{a.id}")
    db.commit()
    return {"id": a.id}


@router.get("/disputes")
def disputes(status: str = "", user: User = Depends(require("evaluations.view")), db: Session = Depends(get_db)):
    stmt = select(Dispute).outerjoin(Evaluation, Dispute.evaluation_id == Evaluation.id).outerjoin(Contract, Evaluation.contract_id == Contract.id).order_by(
        Dispute.status != "open", Dispute.id.desc())
    if user.entity_id is not None:
        stmt = stmt.where(or_(Dispute.evaluation_id.is_(None), Contract.entity_id == user.entity_id))
    if status:
        stmt = stmt.where(Dispute.status == status)
    return [dispute_out(d) for d in db.scalars(stmt)]


@router.post("/disputes/{dispute_id}/reply")
def reply(dispute_id: int, body: ReplyIn, request: Request, user: User = Depends(require("disputes.respond")), db: Session = Depends(get_db)):
    """An upheld dispute does not change a score by itself. Open a correction on the evaluation to do that."""
    d = found(db.get(Dispute, dispute_id, with_for_update={"of": Dispute}), "Message")
    if d.evaluation and user.entity_id not in (None, d.evaluation.contract.entity_id):
        raise HTTPException(404, "Message not found.")
    if d.status != "open":
        raise HTTPException(409, "This message already has a reply.")
    if body.status in ("upheld", "rejected") and d.kind != "dispute":
        raise HTTPException(422, "Only disputes can be upheld or rejected.")
    if d.kind == "dispute" and body.status == "answered":
        raise HTTPException(422, "Decide whether the dispute is upheld or rejected.")
    d.status, d.response, d.responded_by_id, d.responded_at = body.status, body.response, user.id, datetime.now(UTC)
    record(db, user, "dispute_answered", "dispute", d.id, summary=d.subject, old={"status": "open"}, new=body.model_dump(), request=request)
    alerts.notify(db, alerts.supplier_users(db, d.supplier_id), "complaint", f"Reply to your message: {d.subject}", link="/portal", key=f"dispute-reply:{d.id}")
    db.commit()
    return dispute_out(d)
