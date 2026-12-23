"""Supplier portal. Every query is limited to the supplier linked to the signed-in account."""
from datetime import UTC, date, datetime
from typing import Literal

from fastapi import APIRouter, Depends, HTTPException, Request
from pydantic import EmailStr
from sqlalchemy import select
from sqlalchemy.orm import Session

from .. import alerts
from ..audit import apply, record
from ..common import Body, LongText, Name, Reason, found, pick
from ..db import get_db
from ..models import CorrectiveAction, Dispute, Document, Evaluation, EvaluationPeriod, User
from ..scoring import DIMENSIONS
from ..security import require
from ..settings_store import get_setting
from .followup import action_out, dispute_out
from .suppliers import Phone, out as supplier_out

router = APIRouter(prefix="/api/portal", tags=["Supplier portal"])
portal_user = require("portal.access")


class ProfileIn(Body):
    contact_person: Name
    email: EmailStr
    phone: Phone
    address: Name
    goods_services: LongText


class ResponseIn(Body):
    response: Reason


class MessageIn(Body):
    kind: Literal["feedback", "clarification", "dispute", "complaint"]
    evaluation_id: int | None = None
    subject: Name
    message: Reason


def published(db: Session, user: User) -> list[Evaluation]:
    return list(db.scalars(select(Evaluation).join(EvaluationPeriod).where(
        Evaluation.supplier_id == user.supplier_id, Evaluation.status == "approved", Evaluation.published_at.is_not(None)
    ).order_by(EvaluationPeriod.start_date.desc(), Evaluation.id.desc())))


def evaluation_out(e: Evaluation) -> dict:
    return pick(e, "id", "delivery_score", "quality_score", "compliance_score", "overall_score", "classification", "published_at", "version",
                contract=e.contract.reference, contract_title=e.contract.title, period=e.period.name)


@router.get("/overview")
def overview(user: User = Depends(portal_user), db: Session = Depends(get_db)):
    evaluations = published(db, user)
    periods: dict[str, list[Evaluation]] = {}
    for e in reversed(evaluations):
        periods.setdefault(e.period.name, []).append(e)
    trend = [{"period": p, **{d: round(float(sum(getattr(e, f"{d}_score") for e in g) / len(g)), 2) for d in (*DIMENSIONS, "overall")}}
             for p, g in periods.items()]
    held = set(db.scalars(select(Document.document_type).where(Document.supplier_id == user.supplier_id)))
    own = user.supplier_id
    return {
        "supplier": supplier_out(user.supplier, True), "evaluations": [evaluation_out(e) for e in evaluations], "trend": trend,
        "missing_documents": [d for d in get_setting(db, "required_documents") if d not in held],
        "actions": [{k: v for k, v in action_out(a).items() if k != "created_by"} for a in db.scalars(
            select(CorrectiveAction).where(CorrectiveAction.supplier_id == own).order_by(CorrectiveAction.closed_on.is_not(None), CorrectiveAction.due_date))],
        "messages": [{k: v for k, v in dispute_out(d).items() if k != "responded_by"} for d in db.scalars(
            select(Dispute).where(Dispute.supplier_id == own).order_by(Dispute.id.desc()))],
    }


@router.get("/evaluations/{evaluation_id}", summary="A published evaluation, without evaluator identity or internal comments")
def evaluation(evaluation_id: int, user: User = Depends(portal_user), db: Session = Depends(get_db)):
    e = next((x for x in published(db, user) if x.id == evaluation_id), None)
    found(e, "Evaluation")
    return {**evaluation_out(e), "feedback": e.supplier_feedback, "weights": e.method_snapshot["weights"], "criteria": [
        {"name": s.criterion.name, "dimension": s.criterion.dimension, "rating": s.rating, "not_applicable": s.not_applicable,
         "finding": s.evidence["finding"] if s.evidence else None} for s in sorted(e.scores, key=lambda s: s.criterion.position)]}


@router.put("/profile")
def update_profile(body: ProfileIn, request: Request, user: User = Depends(portal_user), db: Session = Depends(get_db)):
    old, new = apply(user.supplier, body.model_dump())
    if new:
        record(db, user, "supplier_self_updated", "supplier", user.supplier_id, summary=user.supplier.name, old=old, new=new, request=request)
        db.commit()
    return supplier_out(user.supplier, True)


@router.post("/actions/{action_id}/respond")
def respond(action_id: int, body: ResponseIn, request: Request, user: User = Depends(portal_user), db: Session = Depends(get_db)):
    a = db.get(CorrectiveAction, action_id)
    if not a or a.supplier_id != user.supplier_id:
        raise HTTPException(404, "Corrective action not found.")
    if a.status == "closed":
        raise HTTPException(409, "This action is closed.")
    old = {"status": a.status, "response": a.supplier_response}
    a.supplier_response, a.responded_at, a.status = body.response, datetime.now(UTC), "responded"
    record(db, user, "corrective_action_response", "corrective_action", a.id, summary=a.title, old=old, new={"status": a.status, **body.model_dump()}, request=request)
    alerts.notify(db, [a.created_by], "corrective_action", f"{user.supplier.name} responded: {a.title}", link="/follow-up", key=f"action-reply:{a.id}:{a.responded_at.isoformat()}")
    db.commit()
    return {"id": a.id}


@router.post("/messages", status_code=201, summary="Send feedback, a clarification request, a dispute or a complaint")
def send(body: MessageIn, request: Request, user: User = Depends(portal_user), db: Session = Depends(get_db)):
    if body.evaluation_id and body.evaluation_id not in {e.id for e in published(db, user)}:
        raise HTTPException(404, "Evaluation not found.")
    if body.kind == "dispute":
        if not body.evaluation_id:
            raise HTTPException(422, "Choose the evaluation you dispute.")
        if db.scalar(select(Dispute.id).where(Dispute.evaluation_id == body.evaluation_id, Dispute.kind == "dispute", Dispute.status == "open")):
            raise HTTPException(409, "You already have an open dispute on this evaluation.")
    d = Dispute(supplier_id=user.supplier_id, raised_by_id=user.id, **body.model_dump())
    db.add(d)
    db.flush()
    db.refresh(d)
    record(db, user, "supplier_message_sent", "dispute", d.id, summary=f"{d.kind}: {d.subject}", new=body.model_dump(), request=request)
    alerts.notify(db, alerts.dispute_staff(db, d), "complaint", f"New {d.kind} from {user.supplier.name}", d.subject, link="/follow-up", key=f"dispute-new:{d.id}",
                  severity="moderate" if d.kind in ("dispute", "complaint") else "info")
    db.commit()
    return {"id": d.id}
