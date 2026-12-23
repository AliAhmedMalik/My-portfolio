from datetime import UTC, date, datetime
from typing import Any

from fastapi import APIRouter, Depends, HTTPException, Query, Request
from pydantic import Field
from sqlalchemy import or_, select
from sqlalchemy.orm import Session, joinedload

from .. import alerts, evidence, insights
from ..audit import apply, record
from ..common import Body, LongText, Reason, found, like, paginate, pick
from ..db import get_db
from ..models import (
    Contract, Criterion, Document, Evaluation, EvaluationPeriod, EvaluationScore, Supplier, User,
)
from ..scoring import DIMENSIONS, Item, ScoringError, calculate, classify
from ..security import check_contract_scope, require
from ..settings_store import get_setting

router = APIRouter(prefix="/api/evaluations", tags=["Evaluations"])
EDITABLE = ("draft", "returned")


class Initiate(Body):
    contract_id: int
    period_id: int
    evaluator_ids: list[int] = Field(min_length=1, max_length=10)
    due_date: date


class ScoreIn(Body):
    criterion_id: int
    rating: int | None = Field(default=None, ge=1, le=5)
    not_applicable: bool = False
    comment: LongText = ""


class Draft(Body):
    scores: list[ScoreIn]
    comments: LongText = ""
    supplier_feedback: LongText = ""


class Approve(Body):
    comment: LongText = ""
    publish: bool = False


class Comment(Body):
    comment: Reason


def visible(user: User, e: Evaluation) -> bool:
    """Approved results are shared history. Work in progress stays inside the institution, and evaluators see only their own."""
    if e.status in ("approved", "superseded"):
        return True
    if user.entity_id is not None and e.contract.entity_id != user.entity_id:
        return False
    if user.can("evaluations.score") and not user.can("evaluations.approve"):
        return e.evaluator_id == user.id
    return True


def load(db: Session, user: User, evaluation_id: int, *, lock: bool = False) -> Evaluation:
    e = db.get(Evaluation, evaluation_id, with_for_update={"of": Evaluation} if lock else None)
    if not e or not visible(user, e):
        raise HTTPException(404, "Evaluation not found.")
    return e


def summary(e: Evaluation) -> dict:
    return pick(e, "id", "status", "due_date", "delivery_score", "quality_score", "compliance_score", "overall_score", "classification",
                "submitted_at", "reviewed_at", "published_at", "version", "supersedes_id", "supplier_id", "contract_id", "period_id",
                "evaluator_id", supplier=e.supplier.name, contract=e.contract.reference, period=e.period.name,
                evaluator=e.evaluator.full_name, is_demo=e.contract.is_demo,
                overdue=e.status in EDITABLE and e.due_date is not None and e.due_date < date.today())


@router.get("")
def list_evaluations(status: str = "", period_id: int | None = None, supplier_id: int | None = None, contract_id: int | None = None,
                     mine: bool = False, q: str = "", page: int = Query(1, ge=1), size: int = Query(20, ge=1, le=200),
                     user: User = Depends(require("evaluations.view")), db: Session = Depends(get_db)):
    stmt = select(Evaluation).join(Contract, Evaluation.contract_id == Contract.id).join(Supplier, Evaluation.supplier_id == Supplier.id).options(
        joinedload(Evaluation.supplier), joinedload(Evaluation.contract), joinedload(Evaluation.period), joinedload(Evaluation.evaluator)
    ).order_by(Evaluation.id.desc())
    shared = Evaluation.status.in_(("approved", "superseded"))
    if user.entity_id is not None:
        stmt = stmt.where(or_(shared, Contract.entity_id == user.entity_id))
    if user.can("evaluations.score") and not user.can("evaluations.approve"):
        stmt = stmt.where(or_(shared, Evaluation.evaluator_id == user.id))
    for column, value in ((Evaluation.status, status), (Evaluation.period_id, period_id), (Evaluation.supplier_id, supplier_id),
                          (Evaluation.contract_id, contract_id), (Evaluation.evaluator_id, user.id if mine else None)):
        if value:
            stmt = stmt.where(column == value)
    if q:
        stmt = stmt.where(or_(Supplier.name.ilike(like(q)), Contract.reference.ilike(like(q))))
    items, total = paginate(db, stmt, page, size)
    return {"total": total, "items": [summary(e) for e in items]}


@router.post("", status_code=201, summary="Open one evaluation per evaluator for a contract and period")
def initiate(body: Initiate, request: Request, user: User = Depends(require("evaluations.initiate")), db: Session = Depends(get_db)):
    c = found(db.get(Contract, body.contract_id), "Contract")
    check_contract_scope(user, c)
    p = found(db.get(EvaluationPeriod, body.period_id), "Period")
    if c.status == "draft" or c.start_date > p.end_date or (c.actual_end_date and c.actual_end_date < p.start_date):
        raise HTTPException(422, "The contract was not running during this period.")
    if p.start_date > date.today():
        raise HTTPException(422, "This period has not started.")
    if body.due_date < date.today():
        raise HTTPException(422, "The due date cannot be in the past.")
    made = []
    for uid in dict.fromkeys(body.evaluator_ids):
        u = db.get(User, uid)
        if not u or not u.is_active or not u.can("evaluations.score") or u.entity_id not in (None, c.entity_id):
            raise HTTPException(422, "Choose active evaluation committee members from the same institution.")
        if db.scalar(select(Evaluation.id).where(Evaluation.contract_id == c.id, Evaluation.period_id == p.id, Evaluation.evaluator_id == uid)):
            raise HTTPException(409, f"{u.full_name} already has an evaluation of this contract for {p.name}.")
        e = Evaluation(supplier_id=c.supplier_id, contract_id=c.id, period_id=p.id, evaluator_id=uid, initiated_by_id=user.id, due_date=body.due_date)
        db.add(e)
        db.flush()
        record(db, user, "evaluation_opened", "evaluation", e.id, summary=f"{c.reference}, {p.name}, assigned to {u.full_name}",
               new={"contract_id": c.id, "period_id": p.id, "evaluator_id": uid, "due_date": body.due_date}, request=request)
        alerts.notify(db, [u], "evaluation", f"New evaluation: {c.reference}", f"{c.supplier.name}, {p.name}. Due {body.due_date:%d %b %Y}.",
                      link=f"/evaluations/{e.id}", key=f"assigned:{e.id}")
        made.append(e.id)
    db.commit()
    return {"ids": made}


def _criteria(db: Session, e: Evaluation) -> list[Criterion]:
    if e.status in EDITABLE:
        return list(db.scalars(select(Criterion).where(Criterion.is_active).order_by(Criterion.position, Criterion.id)))
    return sorted((s.criterion for s in e.scores), key=lambda c: (c.position, c.id))


def _score(db: Session, criteria: list[Criterion], scores: dict[int, Any]) -> dict[str, Any]:
    weights = get_setting(db, "dimension_weights")
    result = calculate([Item(c.dimension, c.weight, None if scores[c.id].not_applicable else scores[c.id].rating)
                        for c in criteria if c.id in scores and (scores[c.id].rating or scores[c.id].not_applicable)], weights)
    return {**result, "classification": classify(result["overall"], get_setting(db, "performance_bands")), "weights": weights}


@router.get("/{evaluation_id}")
def get_evaluation(evaluation_id: int, user: User = Depends(require("evaluations.view")), db: Session = Depends(get_db)):
    e = load(db, user, evaluation_id)
    editable, saved = e.status in EDITABLE, {s.criterion_id: s for s in e.scores}
    hints = evidence.collect(db, e.contract, e.period) if editable else {}
    rows = []
    for c in _criteria(db, e):
        s = saved.get(c.id)
        found_evidence = hints.get(c.code) if editable else (s.evidence if s else None)
        rows.append({**pick(c, "id", "code", "dimension", "name", "guidance"),
                     "weight": float(c.weight) if editable else (e.method_snapshot or {}).get("criteria", {}).get(c.code, float(c.weight)),
                     "rating": s.rating if s else None, "not_applicable": s.not_applicable if s else False, "comment": s.comment if s else "",
                     "evidence": found_evidence})
    previous = db.scalars(select(Evaluation).join(EvaluationPeriod).where(
        Evaluation.contract_id == e.contract_id, Evaluation.status == "approved", EvaluationPeriod.end_date < e.period.start_date
    ).order_by(EvaluationPeriod.end_date.desc())).all()
    prior = [x for x in previous if x.period_id == previous[0].period_id] if previous else []
    replaced_by = db.scalar(select(Evaluation.id).where(Evaluation.supersedes_id == e.id))
    documents = db.scalars(select(Document).where(Document.evaluation_id == e.id).order_by(Document.id))
    return {
        **summary(e), "criteria": rows, "comments": e.comments, "supplier_feedback": e.supplier_feedback, "review_comment": e.review_comment,
        "correction_reason": e.correction_reason, "replaced_by_id": replaced_by,
        "period_start": e.period.start_date, "period_end": e.period.end_date, "period_open": e.period.end_date >= date.today(),
        "initiated_by": e.initiated_by.full_name, "reviewed_by": e.reviewed_by.full_name if e.reviewed_by else None,
        "weights": (e.method_snapshot or {}).get("weights") if not editable else get_setting(db, "dimension_weights"),
        "justify_difference": get_setting(db, "rating_rules")["justify_difference"],
        "previous": {"period": prior[0].period.name, **{d: round(float(sum(getattr(x, f"{d}_score") for x in prior) / len(prior)), 2)
                                                        for d in (*DIMENSIONS, "overall")}} if prior else None,
        "documents": [pick(d, "id", "filename", "document_type", "size", "created_at", uploaded_by=d.uploaded_by.full_name) for d in documents],
        "can": {"edit": editable and e.evaluator_id == user.id and user.can("evaluations.score"),
                "review": e.status == "submitted" and user.can("evaluations.approve") and e.evaluator_id != user.id
                and user.entity_id in (None, e.contract.entity_id),
                "publish": e.status == "approved" and not e.published_at and user.can("evaluations.approve") and user.entity_id in (None, e.contract.entity_id),
                "correct": e.status == "approved" and not replaced_by and user.can("evaluations.approve") and user.entity_id in (None, e.contract.entity_id)},
    }


def _own_draft(db: Session, user: User, evaluation_id: int) -> Evaluation:
    e = load(db, user, evaluation_id, lock=True)
    if e.evaluator_id != user.id:
        raise HTTPException(403, "Only the assigned evaluator can score this evaluation.")
    if e.status not in EDITABLE:
        raise HTTPException(409, "This evaluation is submitted and can no longer be edited.")
    return e


@router.post("/{evaluation_id}/preview", summary="Calculate the score of unsaved ratings")
def preview(evaluation_id: int, body: Draft, user: User = Depends(require("evaluations.score")), db: Session = Depends(get_db)):
    e = load(db, user, evaluation_id)
    criteria, scores = _criteria(db, e), {s.criterion_id: s for s in body.scores}
    done = sum(1 for c in criteria if c.id in scores and (scores[c.id].rating or scores[c.id].not_applicable))
    try:
        return {"scored": done, "total": len(criteria), "result": _score(db, criteria, scores)}
    except ScoringError:
        return {"scored": done, "total": len(criteria), "result": None}


def _save(db: Session, e: Evaluation, body: Draft) -> tuple[dict, dict]:
    allowed = {c.id: c for c in _criteria(db, e)}
    saved = {s.criterion_id: s for s in e.scores}
    old, new = apply(e, {"comments": body.comments, "supplier_feedback": body.supplier_feedback})
    for s in body.scores:
        if s.criterion_id not in allowed:
            raise HTTPException(422, "One of the criteria is no longer active. Reload the page.")
        if s.not_applicable and s.rating:
            raise HTTPException(422, "A criterion that does not apply cannot have a rating.")
        current = saved.get(s.criterion_id)
        if not current:
            current = EvaluationScore(criterion_id=s.criterion_id, not_applicable=False, comment="")
            e.scores.append(current)
        o, n = apply(current, s.model_dump(exclude={"criterion_id"}))
        if n:
            old[allowed[s.criterion_id].code], new[allowed[s.criterion_id].code] = o, n
    db.flush()
    return old, new


@router.put("/{evaluation_id}", summary="Save a draft")
def save(evaluation_id: int, body: Draft, request: Request, user: User = Depends(require("evaluations.score")), db: Session = Depends(get_db)):
    e = _own_draft(db, user, evaluation_id)
    old, new = _save(db, e, body)
    if new:
        record(db, user, "evaluation_draft_saved", "evaluation", e.id, summary=e.contract.reference, old=old, new=new, request=request)
    db.commit()
    return {"id": e.id}


@router.post("/{evaluation_id}/submit")
def submit(evaluation_id: int, body: Draft, request: Request, user: User = Depends(require("evaluations.score")), db: Session = Depends(get_db)):
    """Checks completeness and evidence, freezes the evidence and the method, and calculates the score."""
    e = _own_draft(db, user, evaluation_id)
    _save(db, e, body)
    criteria = _criteria(db, e)
    active = {c.id for c in criteria}
    for stale in [s for s in e.scores if s.criterion_id not in active]:  # deactivated while the draft was open
        e.scores.remove(stale)
        db.delete(stale)
    scores = {s.criterion_id: s for s in e.scores}
    hints, gap, problems = evidence.collect(db, e.contract, e.period), get_setting(db, "rating_rules")["justify_difference"], []
    has_document = db.scalar(select(Document.id).where(Document.evaluation_id == e.id).limit(1)) is not None
    for c in criteria:
        s, hint = scores.get(c.id), hints.get(c.code)
        if not s or (s.rating is None and not s.not_applicable):
            problems.append(f"{c.name}: choose a rating or mark it as not applicable.")
            continue
        s.suggested_rating, s.evidence = (hint["rating"], hint) if hint else (None, None)
        explained = len(s.comment.strip()) >= 10
        if s.not_applicable and hint:
            problems.append(f"{c.name}: records exist for this criterion, so it needs a rating.")
        elif s.not_applicable and not explained:
            problems.append(f"{c.name}: explain why it does not apply.")
        elif not s.not_applicable and not hint and not explained:
            problems.append(f"{c.name}: no records support this rating, so describe your evidence.")
        elif hint and s.rating and abs(s.rating - hint["rating"]) >= gap and not explained:
            problems.append(f"{c.name}: the records suggest {hint['rating']} and you chose {s.rating}, so explain the difference.")
    if not hints and not has_document:
        problems.append("No delivery or contract records exist for this period. Attach at least one supporting document.")
    if len(e.comments.strip()) < 10:
        problems.append("Write an overall comment of at least 10 characters.")
    if not problems:
        try:
            result = _score(db, criteria, scores)
        except ScoringError as x:
            problems.append(str(x))
    if problems:
        db.rollback()
        raise HTTPException(422, {"message": "The evaluation is not ready to submit.", "problems": problems})
    for d in (*DIMENSIONS, "overall"):
        setattr(e, f"{d}_score", result[d])
    e.classification, e.submitted_at = result["classification"], datetime.now(UTC)
    e.method_snapshot = {"weights": result["weights"], "criteria": {c.code: float(c.weight) for c in criteria},
                         "bands": get_setting(db, "performance_bands"), "rating_rules": get_setting(db, "rating_rules")}
    db.flush()
    e.status = "submitted"  # database triggers lock the scores from here on
    record(db, user, "evaluation_submitted", "evaluation", e.id, summary=f"{e.contract.reference}, {e.period.name}: {e.overall_score}", new={
        "overall": result["overall"], **{d: result[d] for d in DIMENSIONS}, "classification": e.classification, "comments": e.comments,
        "ratings": {c.code: "n/a" if scores[c.id].not_applicable else scores[c.id].rating for c in criteria}}, request=request)
    alerts.notify(db, [u for u in alerts.staff(db, "evaluations.approve", e.contract.entity_id) if u.id != user.id], "evaluation",
                  f"Evaluation of {e.contract.reference} is ready for review", f"Submitted by {user.full_name}.",
                  link=f"/evaluations/{e.id}", key=f"submitted:{e.id}:{e.submitted_at.isoformat()}")
    db.commit()
    return summary(e)


def _reviewable(db: Session, user: User, evaluation_id: int) -> Evaluation:
    e = load(db, user, evaluation_id, lock=True)
    check_contract_scope(user, e.contract)
    if e.status != "submitted":
        raise HTTPException(409, "Only submitted evaluations can be reviewed.")
    if e.evaluator_id == user.id:
        raise HTTPException(403, "You cannot review your own evaluation.")
    return e


def _publish(db: Session, e: Evaluation) -> None:
    e.published_at = datetime.now(UTC)
    alerts.notify(db, alerts.supplier_users(db, e.supplier_id), "evaluation", f"Your evaluation for {e.period.name} is available",
                  f"Contract {e.contract.reference}.", link=f"/portal/evaluations/{e.id}", key=f"published:{e.id}")


@router.post("/{evaluation_id}/approve")
def approve(evaluation_id: int, body: Approve, request: Request, user: User = Depends(require("evaluations.approve")), db: Session = Depends(get_db)):
    e = _reviewable(db, user, evaluation_id)
    e.reviewed_by_id, e.reviewed_at, e.review_comment, e.status = user.id, datetime.now(UTC), body.comment, "approved"
    publish = body.publish
    if e.supersedes_id:
        original = db.get(Evaluation, e.supersedes_id)
        original.status = "superseded"
        publish = publish or original.published_at is not None  # the supplier always sees the corrected version
        record(db, user, "evaluation_superseded", "evaluation", original.id, summary=f"Replaced by version {e.version} (record {e.id})",
               old={"status": "approved", "overall": original.overall_score}, new={"status": "superseded", "replaced_by": e.id,
                                                                                    "new_overall": e.overall_score}, request=request)
    if publish:
        _publish(db, e)
    record(db, user, "evaluation_approved", "evaluation", e.id, summary=f"{e.contract.reference}, {e.period.name}: {e.overall_score}",
           old={"status": "submitted"}, new={"status": "approved", "comment": body.comment, "published": publish}, request=request)
    db.flush()
    alerts.notify(db, [e.evaluator], "evaluation", f"Your evaluation of {e.contract.reference} was approved", link=f"/evaluations/{e.id}", key=f"approved:{e.id}")
    alerts.after_approval(db, e)
    insights.refresh(db)
    db.commit()
    return summary(e)


@router.post("/{evaluation_id}/return", summary="Send a submitted evaluation back to the evaluator")
def send_back(evaluation_id: int, body: Comment, request: Request, user: User = Depends(require("evaluations.approve")), db: Session = Depends(get_db)):
    e = _reviewable(db, user, evaluation_id)
    before = {"status": "submitted", "overall": e.overall_score, "ratings": {s.criterion.code: s.rating for s in e.scores}}
    e.status, e.review_comment, e.reviewed_by_id, e.reviewed_at = "returned", body.comment, user.id, datetime.now(UTC)
    record(db, user, "evaluation_returned", "evaluation", e.id, summary=e.contract.reference, old=before,
           new={"status": "returned", "comment": body.comment}, request=request)
    alerts.notify(db, [e.evaluator], "evaluation", f"Evaluation of {e.contract.reference} was returned", body.comment,
                  link=f"/evaluations/{e.id}", key=f"returned:{e.id}:{e.reviewed_at.isoformat()}", severity="moderate")
    db.commit()
    return summary(e)


@router.post("/{evaluation_id}/publish", summary="Show an approved evaluation to the supplier")
def publish(evaluation_id: int, request: Request, user: User = Depends(require("evaluations.approve")), db: Session = Depends(get_db)):
    e = load(db, user, evaluation_id, lock=True)
    check_contract_scope(user, e.contract)
    if e.status != "approved":
        raise HTTPException(409, "Only approved evaluations can be published.")
    if not e.published_at:
        _publish(db, e)
        record(db, user, "evaluation_published", "evaluation", e.id, summary=e.contract.reference, new={"published_at": e.published_at}, request=request)
        db.commit()
    return summary(e)


@router.post("/{evaluation_id}/correct", status_code=201, summary="Open a new version of an approved evaluation")
def correct(evaluation_id: int, body: Comment, request: Request, user: User = Depends(require("evaluations.approve")), db: Session = Depends(get_db)):
    """The approved version stays unchanged and in force until the new version is approved."""
    e = load(db, user, evaluation_id, lock=True)
    check_contract_scope(user, e.contract)
    if e.status != "approved":
        raise HTTPException(409, "Only approved evaluations can be corrected.")
    if db.scalar(select(Evaluation.id).where(Evaluation.supersedes_id == e.id)):
        raise HTTPException(409, "A correction of this evaluation is already open.")
    if not e.evaluator.is_active:
        raise HTTPException(409, "The original evaluator's account is inactive. Reactivate it to correct this evaluation.")
    new = Evaluation(supplier_id=e.supplier_id, contract_id=e.contract_id, period_id=e.period_id, evaluator_id=e.evaluator_id,
                     initiated_by_id=user.id, due_date=max(date.today(), e.due_date or date.today()), comments=e.comments,
                     supplier_feedback=e.supplier_feedback, version=e.version + 1, supersedes_id=e.id, correction_reason=body.comment)
    new.scores = [EvaluationScore(criterion_id=s.criterion_id, rating=s.rating, not_applicable=s.not_applicable, comment=s.comment)
                  for s in e.scores if s.criterion.is_active]
    db.add(new)
    db.flush()
    record(db, user, "evaluation_correction_opened", "evaluation", new.id, summary=f"Version {new.version} of {e.contract.reference}: {body.comment}",
           old={"evaluation_id": e.id, "overall": e.overall_score}, new={"evaluation_id": new.id, "reason": body.comment}, request=request)
    alerts.notify(db, [e.evaluator], "evaluation", f"Correction needed on {e.contract.reference}", body.comment, link=f"/evaluations/{new.id}",
                  key=f"assigned:{new.id}", severity="moderate")
    db.commit()
    return {"id": new.id}
