"""Dashboards, ranking, comparison, value for money, insights, reports, notifications and audit."""
from datetime import UTC, date, datetime, timedelta
from typing import Any, Literal

from fastapi import APIRouter, Depends, HTTPException, Query, Request, Response
from sqlalchemy import func, or_, select, update
from sqlalchemy.orm import Session

from .. import analytics, demo, exporters, insights, llm
from ..analytics import Filters, filters
from ..audit import jsonable, record, verify
from ..common import Body, LongText, found, like, paginate, pick
from ..config import config
from ..db import get_db
from ..models import AuditLog, Contract, EvaluationPeriod, Insight, Notification, ProcuringEntity, Supplier, User
from ..permissions import ROLES
from ..reference import CATEGORIES, DOCUMENT_TYPES, PROVINCES
from ..reports import REPORTS
from ..security import current_user, require
from ..settings_store import get_setting

router = APIRouter(prefix="/api")
analytics_user = require("analytics.view")


@router.get("/meta", tags=["Reference data"])
def meta(user: User = Depends(current_user), db: Session = Depends(get_db)):
    return {"provinces": PROVINCES, "categories": CATEGORIES, "document_types": DOCUMENT_TYPES, "bands": get_setting(db, "performance_bands"),
            "flags": get_setting(db, "performance_flags"), "demo_data": get_setting(db, "system")["demo_data"], "ai_connected": llm.connected()}


@router.get("/public-info", tags=["Reference data"], summary="Shown on the sign-in page")
def public_info(db: Session = Depends(get_db)):
    demo_on = get_setting(db, "system")["demo_data"]
    show = demo_on and config.environment != "production"
    return {"demo_data": demo_on, "demo_password": demo.PASSWORD if show else None,
            "demo_accounts": [{"email": e, "role": ROLES[r][0]} for e, _, r, _ in demo.ACCOUNTS[:6]] if show else []}


# ---------------------------------------------------------------- analytics
@router.get("/dashboard", tags=["Analytics"])
def dashboard(f: Filters = Depends(filters), user: User = Depends(analytics_user), db: Session = Depends(get_db)):
    return analytics.dashboard(db, f)


@router.get("/ranking", tags=["Analytics"], summary="Ranked suppliers with the rule used")
def ranking(sort: Literal["overall", "delivery", "quality", "compliance"] = "overall", f: Filters = Depends(filters),
            user: User = Depends(analytics_user), db: Session = Depends(get_db)):
    rows = analytics.supplier_table(db, f)
    if sort != "overall":
        rows.sort(key=lambda r: (not r["comparable"], -r[sort], r["supplier"]))
        previous, rank = None, 0
        for i, r in enumerate((x for x in rows if x["comparable"]), 1):
            rank, previous = (i, r[sort]) if r[sort] != previous else (rank, previous)
            r["rank"] = rank
    return {"items": rows, "minimum_results": get_setting(db, "comparison_rules")["minimum_results"], "weights": get_setting(db, "dimension_weights")}


@router.get("/compare", tags=["Analytics"], summary="Compare two to four suppliers over periods they share")
def compare(supplier_ids: list[int] = Query(min_length=2, max_length=4), f: Filters = Depends(filters), user: User = Depends(analytics_user),
            db: Session = Depends(get_db)):
    ids = list(dict.fromkeys(supplier_ids))
    if len(ids) < 2:
        raise HTTPException(422, "Choose at least two different suppliers.")
    rows = analytics.results(db, f)
    groups = {i: [r for r in rows if r.supplier.id == i] for i in ids}
    shared = set.intersection(*({r.period.id for r in g} for g in groups.values()))
    minimum, items, warnings = get_setting(db, "comparison_rules")["minimum_results"], [], []
    for i in ids:
        s, group = found(db.get(Supplier, i), "Supplier"), groups[i]
        common = [r for r in group if r.period.id in shared]
        items.append({"supplier_id": i, "supplier": s.name, "category": s.category, "results": len(group), "shared_results": len(common),
                      "scores": analytics.averages(common), "trend": analytics.by_period(group),
                      "deliveries": {k: v for k, v in analytics.delivery_stats(db, Filters(**{**f.__dict__, "supplier_id": i})).items() if k != "monthly"}})
        if len(common) < minimum:
            warnings.append(f"{s.name} has {len(common)} results in the shared periods. At least {minimum} are needed for a fair comparison.")
    if len({x["category"] for x in items}) > 1:
        warnings.append("These suppliers work in different categories, so their contracts may not be alike.")
    names = [p.name for p in db.scalars(select(EvaluationPeriod).where(EvaluationPeriod.id.in_(shared)).order_by(EvaluationPeriod.start_date))]
    return {"items": items, "shared_periods": names, "comparable": all(x["shared_results"] >= minimum for x in items), "warnings": warnings}


@router.get("/value-for-money", tags=["Analytics"])
def vfm(f: Filters = Depends(filters), user: User = Depends(analytics_user), db: Session = Depends(get_db)):
    return analytics.value_for_money(db, f)


# ---------------------------------------------------------------- insights
class Review(Body):
    status: Literal["accepted", "dismissed"]
    note: LongText = ""


def insight_out(i: Insight) -> dict:
    return pick(i, "id", "supplier_id", "kind", "severity", "title", "explanation", "recommendation", "basis", "is_prediction", "status",
                "reviewed_at", "review_note", "created_at", evidence=i.evidence, supplier=i.supplier.name if i.supplier else None,
                reviewed_by=i.reviewed_by.full_name if i.reviewed_by else None)


@router.get("/insights", tags=["Insights"])
def list_insights(status: str = "", supplier_id: int | None = None, user: User = Depends(require("insights.view")), db: Session = Depends(get_db)):
    stmt = select(Insight).where(Insight.kind != "scoring_pattern", Insight.basis == "statistical").order_by(
        Insight.severity == "info", Insight.severity == "moderate", Insight.id.desc())
    stmt = stmt.where(Insight.status == status) if status else stmt.where(Insight.status != "outdated")
    if supplier_id:
        stmt = stmt.where(Insight.supplier_id == supplier_id)
    return [insight_out(i) for i in db.scalars(stmt)]


@router.get("/insights/overview", tags=["Insights"], summary="Risk level and delay probability for every supplier, with a check of past predictions")
def risk_overview(user: User = Depends(require("insights.view")), db: Session = Depends(get_db)):
    rules, facts = get_setting(db, "risk_rules"), insights.load_facts(db)
    base, rows = insights.base_late_rate(facts), []
    for sid, f in facts.items():
        if f.all_deliveries or f.results:
            rows.append({"supplier_id": sid, "supplier": f.supplier.name, "category": f.supplier.category, "is_demo": f.supplier.is_demo,
                         "risk": insights.risk(f, rules), "prediction": insights.predict(f, base)})
    order = {"high": 0, "moderate": 1, "low": 2, "not_rated": 3}
    rows.sort(key=lambda r: (order[r["risk"]["level"]], -r["risk"]["score"]))
    return {"items": rows, "prediction_check": insights.backtest(facts), "rules": rules, "ai_connected": llm.connected()}


@router.get("/insights/scoring-consistency", tags=["Insights"])
def consistency(user: User = Depends(require("consistency.view")), db: Session = Depends(get_db)):
    return [insight_out(i) for i in db.scalars(select(Insight).where(Insight.kind == "scoring_pattern", Insight.status != "outdated").order_by(Insight.id.desc()))]


@router.post("/insights/{insight_id}/review", tags=["Insights"], summary="Record the human decision on a finding")
def review(insight_id: int, body: Review, request: Request, user: User = Depends(require("insights.review", "consistency.view")), db: Session = Depends(get_db)):
    i = found(db.get(Insight, insight_id), "Insight")
    if not user.can("consistency.view" if i.kind == "scoring_pattern" else "insights.review"):
        raise HTTPException(403, "Your role does not allow reviewing this finding.")
    if body.status == "dismissed" and len(body.note.strip()) < 5:
        raise HTTPException(422, "Give a reason for dismissing this finding.")
    old = i.status
    i.status, i.review_note, i.reviewed_by_id, i.reviewed_at = body.status, body.note, user.id, datetime.now(UTC)
    record(db, user, "insight_reviewed", "insight", i.id, summary=i.title, old={"status": old}, new=body.model_dump(), request=request)
    db.commit()
    return insight_out(i)


@router.post("/insights/narrative/{supplier_id}", tags=["Insights"], summary="Language-model narrative; needs an API key on the server")
def narrative(supplier_id: int, request: Request, user: User = Depends(require("insights.review")), db: Session = Depends(get_db)):
    if not llm.connected():
        raise HTTPException(503, "The AI writing service is not connected. The statistical summary is still available.")
    s = found(db.get(Supplier, supplier_id), "Supplier")
    f = insights.load_facts(db, s.id)[s.id]
    risk = insights.risk(f, get_setting(db, "risk_rules"))
    if not f.results:
        raise HTTPException(409, "This supplier has no approved evaluation to summarise.")
    # Numbers only: no names, references, contact details or free text leave the system.
    figures = {"scores_by_period": [{k: v for k, v in h.items() if k != "period_id"} for h in f.history],
               "risk": {"level": risk["level"], "factors": risk["factors"]}, "deliveries_last_12_months": len(f.deliveries),
               "late_last_12_months": len(f.late), "criteria_latest_period": insights.criterion_averages(f.results)}
    try:
        text = llm.narrative(figures)
    except llm.NarrativeError as e:
        raise HTTPException(502, str(e)) from None
    i = Insight(supplier_id=s.id, kind="narrative", severity="info", title="AI-written summary", explanation=text, evidence=jsonable(figures),
                basis="language_model", fingerprint=f"narrative-{s.id}")
    db.add(i)
    db.flush()
    record(db, user, "ai_narrative_generated", "insight", i.id, summary=s.name, new={"model": config.ai_model}, request=request)
    db.commit()
    return insight_out(i)


# ---------------------------------------------------------------- reports
@router.get("/reports", tags=["Reports"])
def report_list(user: User = Depends(require("reports.generate"))):
    return [{"key": k, "name": n, "description": d} for k, (n, d, _) in REPORTS.items()]


def _describe(db: Session, f: Filters, user: User) -> list[str]:
    parts = [f"{label}: {value}" for label, value in (
        ("Institution", db.get(ProcuringEntity, f.entity_id).name if f.entity_id and db.get(ProcuringEntity, f.entity_id) else None),
        ("Supplier", db.get(Supplier, f.supplier_id).name if f.supplier_id and db.get(Supplier, f.supplier_id) else None),
        ("Category", f.category), ("Contract", db.get(Contract, f.contract_id).reference if f.contract_id and db.get(Contract, f.contract_id) else None),
        ("Financial year", f.financial_year), ("From", f.date_from and f"{f.date_from:%d %b %Y}"), ("To", f.date_to and f"{f.date_to:%d %b %Y}")) if value]
    return [f"Generated on {date.today():%d %b %Y} by {user.full_name}", "Filters: " + ("; ".join(parts) or "none")]


@router.get("/reports/{key}", tags=["Reports"], summary="Preview a report, or export it as pdf, xlsx or csv")
def report(key: str, request: Request, format: Literal["json", "pdf", "xlsx", "csv"] = "json", f: Filters = Depends(filters),
           user: User = Depends(require("reports.generate")), db: Session = Depends(get_db)):
    if key not in REPORTS:
        raise HTTPException(404, "Report not found.")
    if key == "supplier" and not f.supplier_id:
        raise HTTPException(422, "Choose a supplier for this report.")
    if f.supplier_id:
        found(db.get(Supplier, f.supplier_id), "Supplier")
    data, described = REPORTS[key][2](db, f), _describe(db, f, user)
    if format == "json":
        return {"title": data.title, "columns": [{"key": k, "label": label, "kind": kind} for k, label, kind, _ in data.columns],
                "rows": data.rows, "summary": data.summary, "notes": data.notes, "filters": described[1]}
    content, media = {
        "pdf": lambda: (exporters.to_pdf(data, described), "application/pdf"),
        "xlsx": lambda: (exporters.to_xlsx(data, described), "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"),
        "csv": lambda: (exporters.to_csv(data), "text/csv; charset=utf-8"),
    }[format]()
    record(db, user, "report_generated", "report", summary=f"{data.title} ({format.upper()})", new={"report": key, "format": format, "filters": described[1]}, request=request)
    db.commit()
    name = f"{'DEMO-' if data.has_demo else ''}{key}-report-{date.today():%Y%m%d}.{format}"
    return Response(content, media_type=media, headers={"Content-Disposition": f'attachment; filename="{name}"'})


# ---------------------------------------------------------------- notifications
@router.get("/notifications", tags=["Notifications"])
def notifications(unread: bool = False, page: int = Query(1, ge=1), size: int = Query(20, ge=1, le=100), user: User = Depends(current_user),
                  db: Session = Depends(get_db)):
    stmt = select(Notification).where(Notification.user_id == user.id).order_by(Notification.read_at.is_not(None), Notification.id.desc())
    count = db.scalar(select(func.count()).where(Notification.user_id == user.id, Notification.read_at.is_(None)))
    if unread:
        stmt = stmt.where(Notification.read_at.is_(None))
    items, total = paginate(db, stmt, page, size)
    return {"unread": count, "total": total, "items": [pick(n, "id", "kind", "severity", "title", "body", "link", "read_at", "created_at") for n in items]}


@router.post("/notifications/read", tags=["Notifications"], summary="Mark one notification, or all of them, as read", status_code=204)
def mark_read(id: int | None = None, user: User = Depends(current_user), db: Session = Depends(get_db)):
    stmt = update(Notification).where(Notification.user_id == user.id, Notification.read_at.is_(None)).values(read_at=datetime.now(UTC))
    db.execute(stmt.where(Notification.id == id) if id else stmt)
    db.commit()


# ---------------------------------------------------------------- audit
@router.get("/audit", tags=["Audit"])
def audit_log(q: str = "", action: str = "", entity_type: str = "", entity_id: int | None = None, date_from: date | None = None,
              date_to: date | None = None, page: int = Query(1, ge=1), size: int = Query(30, ge=1, le=200),
              user: User = Depends(require("audit.view")), db: Session = Depends(get_db)):
    stmt = select(AuditLog).order_by(AuditLog.id.desc())
    if q:
        stmt = stmt.where(or_(AuditLog.user_label.ilike(like(q)), AuditLog.summary.ilike(like(q))))
    for column, value in ((AuditLog.action, action), (AuditLog.entity_type, entity_type), (AuditLog.entity_id, entity_id)):
        if value:
            stmt = stmt.where(column == value)
    if date_from:
        stmt = stmt.where(AuditLog.at >= date_from)
    if date_to:
        stmt = stmt.where(AuditLog.at < date_to + timedelta(days=1))
    items, total = paginate(db, stmt, page, size)
    return {"total": total, "actions": list(db.scalars(select(AuditLog.action).distinct().order_by(AuditLog.action))),
            "items": [pick(a, "id", "at", "user_label", "action", "entity_type", "entity_id", "summary", "ip_address", "hash",
                           old_values=a.old_values, new_values=a.new_values) for a in items]}


@router.get("/audit/verify", tags=["Audit"], summary="Recalculate the hash chain and report the first break")
def verify_audit(user: User = Depends(require("audit.view")), db: Session = Depends(get_db)) -> dict[str, Any]:
    return verify(db)
