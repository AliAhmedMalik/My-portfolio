"""In-app notifications, optional email delivery and the scheduled alert scan."""
import logging
import smtplib
from collections.abc import Iterable
from datetime import date, timedelta
from email.message import EmailMessage

from sqlalchemy import or_, select, text
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.orm import Session, joinedload

from . import insights
from .analytics import Filters, by_period, outstanding, results
from .config import config
from .db import SessionLocal
from .models import (
    Contract, CorrectiveAction, Delivery, Dispute, Document, Evaluation, Milestone, Notification, Supplier, User,
)
from .settings_store import get_setting

log = logging.getLogger(__name__)
_SCAN_LOCK = 360_002

KINDS = {
    "evaluation_due": "Upcoming and missing evaluations",
    "late_delivery": "Late deliveries",
    "contract_deadline": "Contract and milestone deadlines",
    "poor_performance": "Poor supplier performance",
    "performance_change": "Changes in supplier performance",
    "missing_document": "Missing documents",
    "complaint": "Unresolved supplier messages",
    "corrective_action": "Required corrective actions",
    "evaluation": "Evaluation workflow updates",
}


def notify(db: Session, users: Iterable[User | None], kind: str, title: str, body: str = "", *, link: str = "",
           key: str, severity: str = "info") -> int:
    """Create one notification per user. The key makes repeats of the same event a no-op."""
    email = get_setting(db, "email")
    wants_email = email["enabled"] and kind in email["kinds"]
    rows = [{"user_id": u.id, "kind": kind, "severity": severity, "title": title[:200], "body": body, "link": link,
             "dedupe_key": key, "email_status": "queued" if wants_email and u.email_notifications else "none"}
            for u in {u.id: u for u in users if u and u.is_active}.values()]
    if not rows:
        return 0
    return len(db.execute(insert(Notification).values(rows).on_conflict_do_nothing().returning(Notification.id)).all())


def staff(db: Session, permission: str, entity_id: int | None = None) -> list[User]:
    """Active staff holding a permission, limited to one institution when given (plus central staff)."""
    stmt = select(User).where(User.is_active)
    if entity_id is not None:
        stmt = stmt.where(or_(User.entity_id == entity_id, User.entity_id.is_(None)))
    return [u for u in db.scalars(stmt) if u.can(permission)]


def supplier_users(db: Session, supplier_id: int) -> list[User]:
    return list(db.scalars(select(User).where(User.supplier_id == supplier_id, User.is_active)))


def scan(db: Session, today: date | None = None) -> int:
    today = today or date.today()
    rules, made = get_setting(db, "alert_rules"), 0
    horizon = today + timedelta(days=rules["deadline_days"])
    open_contract = Contract.status.in_(("active", "on_hold"))

    for d in db.scalars(select(Delivery).join(Contract).where(
            Delivery.delivered_date.is_(None), Delivery.due_date < today, open_contract)):
        c = db.get(Contract, d.contract_id)
        made += notify(db, [c.officer, c.manager], "late_delivery", f"Delivery overdue on {c.reference}",
                       f"{d.description} was due on {d.due_date:%d %b %Y}.", link=f"/contracts/{c.id}",
                       key=f"late:{d.id}:{d.due_date}", severity="high")
    for c in db.scalars(select(Contract).where(open_contract, Contract.expected_end_date <= horizon)):
        passed = c.expected_end_date < today
        made += notify(db, [c.officer, c.manager], "contract_deadline",
                       f"{c.reference} {'is past its end date' if passed else 'is close to its end date'}",
                       f"Expected completion: {c.expected_end_date:%d %b %Y}.", link=f"/contracts/{c.id}",
                       key=f"end:{c.id}:{c.expected_end_date}:{passed}", severity="high" if passed else "moderate")
    for m in db.scalars(select(Milestone).join(Contract).where(
            Milestone.completed_date.is_(None), Milestone.due_date <= horizon, open_contract)):
        c, passed = db.get(Contract, m.contract_id), m.due_date < today
        noun = "Obligation" if m.kind == "obligation" else "Milestone"
        made += notify(db, [c.manager or c.officer], "contract_deadline",
                       f"{noun} {'overdue' if passed else 'due soon'} on {c.reference}",
                       f"{m.title}, due {m.due_date:%d %b %Y}.", link=f"/contracts/{c.id}",
                       key=f"milestone:{m.id}:{m.due_date}:{passed}", severity="high" if passed else "moderate")
    for row in outstanding(db, Filters(), today):
        c = db.get(Contract, row["contract_id"])
        made += notify(db, [c.officer], "evaluation_due", f"No evaluation of {c.reference} for {row['period']}",
                       f"{row['supplier']} has not been evaluated for this period.", link=f"/contracts/{c.id}",
                       key=f"missing-eval:{c.id}:{row['period_id']}", severity="moderate")
    soon = today + timedelta(days=rules["evaluation_due_days"])
    for e in db.scalars(select(Evaluation).where(
            Evaluation.status.in_(("draft", "returned")), Evaluation.due_date <= soon)):
        made += notify(db, [e.evaluator], "evaluation_due", f"Evaluation of {e.contract.reference} is due",
                       f"Submit it by {e.due_date:%d %b %Y}.", link=f"/evaluations/{e.id}",
                       key=f"eval-due:{e.id}:{e.version}:{e.due_date}", severity="moderate")
    held: dict[int, set[str]] = {}
    for sid, kind in db.execute(select(Document.supplier_id, Document.document_type).where(Document.supplier_id.is_not(None))):
        held.setdefault(sid, set()).add(kind)
    active = set(db.scalars(select(Contract.supplier_id).where(open_contract)))
    for s in db.scalars(select(Supplier).where(Supplier.status == "active", Supplier.id.in_(active))):
        for missing in set(get_setting(db, "required_documents")) - held.get(s.id, set()):
            officers = db.scalars(select(Contract).where(Contract.supplier_id == s.id, open_contract)).all()
            made += notify(db, [c.officer for c in officers], "missing_document", f"{missing} missing for {s.name}",
                           "Ask the supplier to provide it.", link=f"/suppliers/{s.id}", key=f"doc:{s.id}:{missing}")
            made += notify(db, supplier_users(db, s.id), "missing_document", f"{missing} is missing from your profile",
                           "Upload it in the supplier portal.", link="/portal", key=f"doc:{s.id}:{missing}")
    for a in db.scalars(select(CorrectiveAction).where(
            CorrectiveAction.status == "open", CorrectiveAction.due_date <= horizon)):
        passed = a.due_date < today
        made += notify(db, [a.created_by, *supplier_users(db, a.supplier_id)], "corrective_action",
                       f"Corrective action {'overdue' if passed else 'due soon'}: {a.title}", f"Due {a.due_date:%d %b %Y}.",
                       link="/follow-up", key=f"action:{a.id}:{a.due_date}:{passed}", severity="high" if passed else "moderate")
    for x in db.scalars(select(Dispute).where(Dispute.status == "open", Dispute.created_at < today - timedelta(days=7))):
        made += notify(db, dispute_staff(db, x), "complaint", f"Supplier message waiting for a reply: {x.subject}",
                       f"Sent by {x.supplier.name} on {x.created_at:%d %b %Y}.", link="/follow-up",
                       key=f"dispute-wait:{x.id}", severity="moderate")
    db.flush()
    return made


def dispute_staff(db: Session, dispute: Dispute) -> list[User]:
    entity = dispute.evaluation.contract.entity_id if dispute.evaluation else None
    return staff(db, "disputes.respond", entity)


def after_approval(db: Session, e: Evaluation) -> None:
    """Tell the responsible officers when an approved result is poor or has moved sharply."""
    rules = get_setting(db, "alert_rules")
    people = [e.contract.officer, e.contract.manager]
    if e.overall_score < rules["poor_score_below"]:
        notify(db, people, "poor_performance", f"{e.supplier.name} scored {e.overall_score}",
               f"{e.contract.reference}, {e.period.name}. Consider a corrective action.", link=f"/evaluations/{e.id}",
               key=f"poor:{e.id}", severity="high")
    history = by_period(results(db, Filters(supplier_id=e.supplier_id)))
    if len(history) > 1 and abs(change := history[-1]["overall"] - history[-2]["overall"]) >= rules["score_change"]:
        notify(db, people, "performance_change",
               f"{e.supplier.name} {'rose' if change > 0 else 'fell'} by {abs(change):.1f} points",
               f"{history[-2]['period']} to {history[-1]['period']}.", link=f"/suppliers/{e.supplier_id}",
               key=f"change:{e.supplier_id}:{history[-1]['period_id']}", severity="info" if change > 0 else "moderate")


def send_queued_email(db: Session, limit: int = 100) -> dict[str, int]:
    if not config.smtp_host:
        return {"sent": 0, "failed": 0}
    queued = list(db.scalars(select(Notification).where(Notification.email_status == "queued").limit(limit)
                             .with_for_update(skip_locked=True)))
    if not queued:
        return {"sent": 0, "failed": 0}
    counts = {"sent": 0, "failed": 0}
    try:
        with smtplib.SMTP(config.smtp_host, config.smtp_port, timeout=20) as server:
            if config.smtp_starttls:
                server.starttls()
            if config.smtp_user:
                server.login(config.smtp_user, config.smtp_password)
            for n in queued:
                message = EmailMessage()
                message["Subject"] = f"[Supplier360] {n.title}".replace("\n", " ").replace("\r", " ")
                message["From"], message["To"] = config.smtp_from, db.get(User, n.user_id).email
                message.set_content(f"{n.title}\n\n{n.body}\n\n{config.public_url}{n.link}\n")
                try:
                    server.send_message(message)
                    n.email_status = "sent"
                    counts["sent"] += 1
                except smtplib.SMTPException:
                    n.email_status = "failed"
                    counts["failed"] += 1
    except (OSError, smtplib.SMTPException):
        log.exception("Email server unavailable; notifications stay queued")
    db.commit()
    return counts


def run_cycle() -> dict[str, int] | None:
    """One background pass. An advisory lock stops several server processes from doing it at once."""
    with SessionLocal() as db:
        if not db.scalar(text("select pg_try_advisory_xact_lock(:k)"), {"k": _SCAN_LOCK}):
            return None
        made = scan(db)
        insights.refresh(db)
        db.commit()
        return {"notifications": made, **send_queued_email(db)}
