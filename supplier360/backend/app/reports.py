"""Builds report tables. Exporters turn the same table into PDF, Excel and CSV."""
from collections import defaultdict
from collections.abc import Callable
from dataclasses import dataclass, field
from datetime import date
from typing import Any

from sqlalchemy import select
from sqlalchemy.orm import Session, joinedload

from . import insights
from .analytics import (
    Filters, averages, by_period, compliance_rate, delivery_stats, results, supplier_table, value_for_money,
)
from .evidence import days_late, is_late, pct
from .models import (
    Breach, ComplianceAssessment, Contract, Delivery, EvaluationPeriod, ProcuringEntity, QualityAssessment, Supplier,
)
from .scoring import classify
from .settings_store import get_setting

BANDS_NOTE = "Classifications are configurable system thresholds, not official government classifications."


@dataclass
class Report:
    title: str
    columns: list[tuple[str, str, str, float]]  # key, label, kind (text/number/score/percent/money/date), relative width
    rows: list[dict[str, Any]]
    summary: list[tuple[str, Any]] = field(default_factory=list)
    notes: list[str] = field(default_factory=list)

    @property
    def has_demo(self) -> bool:
        return any(r.get("is_demo") for r in self.rows)


def _grouped(db: Session, f: Filters, model, column) -> dict[int, list]:
    out: dict[int, list] = defaultdict(list)
    stmt = f.dates(f.contracts(select(model, Contract.supplier_id).join(Contract, model.contract_id == Contract.id)), column)
    for row, sid in db.execute(stmt):
        out[sid].append(row)
    return out


def _suppliers(db: Session, ids) -> list[Supplier]:
    return list(db.scalars(select(Supplier).where(Supplier.id.in_(ids)).order_by(Supplier.name)))


def _due(rows: list[Delivery]) -> list[Delivery]:
    return [d for d in rows if d.delivered_date or d.due_date < date.today()]


def evaluations(db: Session, f: Filters) -> Report:
    rows = [{"supplier": r.supplier.name, "contract": r.contract.reference, "period": r.period.name, "evaluator": e.evaluator.full_name,
             "delivery": float(e.delivery_score), "quality": float(e.quality_score), "compliance": float(e.compliance_score),
             "overall": float(e.overall_score), "classification": e.classification, "version": e.version,
             "approved": e.reviewed_at.date(), "is_demo": r.supplier.is_demo}
            for r in results(db, f) for e in r.evaluations]
    return Report("Supplier evaluation report", [
        ("supplier", "Supplier", "text", 2.4), ("contract", "Contract", "text", 1.8), ("period", "Period", "text", 1.3),
        ("evaluator", "Evaluator", "text", 1.6), ("delivery", "Delivery", "score", .9), ("quality", "Quality", "score", .9),
        ("compliance", "Compliance", "score", 1.1), ("overall", "Overall", "score", .9), ("classification", "Classification", "text", 1.5),
        ("version", "Version", "number", .8), ("approved", "Approved", "date", 1.1)], rows,
        [("Approved evaluations", len(rows))], ["Only approved evaluations are included.", BANDS_NOTE])


def supplier(db: Session, f: Filters) -> Report:
    report = evaluations(db, f)
    name = db.get(Supplier, f.supplier_id).name if f.supplier_id else "All suppliers"
    report.title = f"Supplier performance report: {name}"
    average = averages(results(db, f))
    report.summary = [("Approved evaluations", len(report.rows)), ("Average overall score", average["overall"]),
                      ("Delivery", average["delivery"]), ("Quality", average["quality"]), ("Compliance", average["compliance"])]
    return report


def delivery(db: Session, f: Filters) -> Report:
    data, today, rows = _grouped(db, f, Delivery, Delivery.due_date), date.today(), []
    for s in _suppliers(db, data):
        due = _due(data[s.id])
        if not due:
            continue
        late = [d for d in due if is_late(d, today)]
        rows.append({"supplier": s.name, "category": s.category, "due": len(due), "on_time": len(due) - len(late), "late": len(late),
                     "undelivered": sum(d.delivered_date is None for d in due), "late_rate": pct(len(late), len(due)),
                     "average_delay": round(sum(days_late(d, today) for d in late) / len(late), 1) if late else 0,
                     "completeness": round(sum(min(100, pct(d.quantity_delivered, d.quantity_ordered)) for d in due) / len(due), 1),
                     "is_demo": s.is_demo})
    stats = delivery_stats(db, f)
    return Report("Delivery performance report", [
        ("supplier", "Supplier", "text", 2.6), ("category", "Category", "text", 2.2), ("due", "Deliveries due", "number", 1),
        ("on_time", "On time", "number", .8), ("late", "Late", "number", .7), ("undelivered", "Not yet delivered", "number", 1),
        ("late_rate", "Late rate", "percent", .9), ("average_delay", "Average delay when late (days)", "number", 1.3),
        ("completeness", "Quantity completeness", "percent", 1.2)], rows,
        [("Deliveries due", stats["deliveries_due"]), ("Late", stats["late"]), ("Late rate", _p(stats["late_rate"]))],
        ["A delivery is late when it arrives after its due date, or has not arrived and the due date has passed."])


def quality(db: Session, f: Filters) -> Report:
    data = _grouped(db, f, Delivery, Delivery.due_date)
    rated, rows = _grouped(db, f, QualityAssessment, QualityAssessment.assessed_on), []
    for s in _suppliers(db, {*data, *rated}):
        found = [i for d in data[s.id] for i in d.inspections]
        checked, marks = sum(i.quantity_inspected for i in found), [q.rating for q in rated[s.id]]
        if not found and not marks:
            continue
        rows.append({"supplier": s.name, "category": s.category, "inspections": len(found),
                     "specification": pct(sum(i.meets_specification for i in found), len(found)) if found else None,
                     "defects": pct(sum(i.quantity_defective for i in found), checked) if found else None,
                     "rejected": pct(sum(i.quantity_rejected for i in found), checked) if found else None,
                     "assessments": len(marks), "rating": round(sum(marks) / len(marks), 2) if marks else None, "is_demo": s.is_demo})
    stats = delivery_stats(db, f)
    return Report("Quality assessment report", [
        ("supplier", "Supplier", "text", 2.6), ("category", "Category", "text", 2.2), ("inspections", "Inspections", "number", 1),
        ("specification", "Met specification", "percent", 1.1), ("defects", "Defect rate", "percent", .9),
        ("rejected", "Rejection rate", "percent", 1), ("assessments", "Quality assessments", "number", 1.1),
        ("rating", "Average rating (of 5)", "number", 1.1)], rows,
        [("Inspections", stats["inspections"]), ("Met specification", _p(stats["quality_rate"])),
         ("Rejection rate", _p(stats["rejection_rate"]))])


def compliance(db: Session, f: Filters) -> Report:
    checks = _grouped(db, f, ComplianceAssessment, ComplianceAssessment.assessed_on)
    breaches, rows = _grouped(db, f, Breach, Breach.occurred_on), []
    for s in _suppliers(db, {*checks, *breaches}):
        c, b = checks[s.id], breaches[s.id]
        count = {r: sum(x.result == r for x in c) for r in ("compliant", "partial", "non_compliant")}
        rows.append({"supplier": s.name, "category": s.category, "checks": len(c), **count,
                     "rate": round((count["compliant"] + count["partial"] / 2) / len(c) * 100, 1) if c else None,
                     "breaches": len(b), "open": sum(x.resolved_on is None for x in b), "is_demo": s.is_demo})
    rate, n = compliance_rate(db, f)
    return Report("Contract compliance report", [
        ("supplier", "Supplier", "text", 2.6), ("category", "Category", "text", 2.2), ("checks", "Checks", "number", .8),
        ("compliant", "Compliant", "number", 1), ("partial", "Partial", "number", .8), ("non_compliant", "Not compliant", "number", 1),
        ("rate", "Compliance rate", "percent", 1.1), ("breaches", "Breaches", "number", .9), ("open", "Unresolved", "number", 1)], rows,
        [("Checks", n), ("Compliance rate", _p(rate))], ["A partly met requirement counts as half in the compliance rate."])


def ranking(db: Session, f: Filters) -> Report:
    rules = get_setting(db, "comparison_rules")
    rows = [{**r, "rank": r["rank"] or "Not ranked"} for r in supplier_table(db, f)]
    return Report("Supplier ranking report", [
        ("rank", "Rank", "number", .8), ("supplier", "Supplier", "text", 2.6), ("category", "Category", "text", 2.2),
        ("delivery", "Delivery", "score", .9), ("quality", "Quality", "score", .9), ("compliance", "Compliance", "score", 1.1),
        ("overall", "Overall", "score", .9), ("classification", "Classification", "text", 1.5), ("change", "Latest change", "number", 1),
        ("results", "Results", "number", .8)], rows, [("Suppliers with results", len(rows)), ("Ranked", sum(r["comparable"] for r in rows))],
        [f"Suppliers are ranked by average overall score. At least {rules['minimum_results']} contract-period results are needed. "
         "Suppliers with equal scores share a rank.", BANDS_NOTE])


def institution(db: Session, f: Filters) -> Report:
    stmt = select(ProcuringEntity).order_by(ProcuringEntity.name)
    if f.entity_id:
        stmt = stmt.where(ProcuringEntity.id == f.entity_id)
    rows = []
    for e in db.scalars(stmt):
        g = Filters(**{**f.__dict__, "entity_id": e.id})
        contracts = list(db.scalars(g.contracts(select(Contract).where(Contract.status != "draft"))))
        if not contracts:
            continue
        stats, scored = delivery_stats(db, g), results(db, g)
        rows.append({"entity": e.name, "contracts": len(contracts), "value": float(sum(c.amount for c in contracts)),
                     "suppliers": len({c.supplier_id for c in contracts}), "results": len(scored), "average": averages(scored)["overall"],
                     "late_rate": stats["late_rate"], "quality": stats["quality_rate"], "compliance": compliance_rate(db, g)[0],
                     "is_demo": e.is_demo})
    return Report("Institutional performance report", [
        ("entity", "Institution", "text", 3), ("contracts", "Contracts", "number", .9), ("value", "Contract value (RWF)", "money", 1.6),
        ("suppliers", "Suppliers", "number", .9), ("results", "Results", "number", .8), ("average", "Average score", "score", 1),
        ("late_rate", "Late rate", "percent", .9), ("quality", "Met specification", "percent", 1.1), ("compliance", "Compliance rate", "percent", 1.1)],
        rows, [("Institutions", len(rows))], ["Contract count and value cover all contracts. The other columns follow the selected dates."])


def monthly(db: Session, f: Filters) -> Report:
    buckets: dict[str, dict[str, Any]] = defaultdict(lambda: {"due": [], "checks": [], "demo": False})
    for d, demo in db.execute(f.dates(f.contracts(select(Delivery, Contract.is_demo).join(Contract)), Delivery.due_date)):
        if _due([d]):
            b = buckets[d.due_date.strftime("%Y-%m")]
            b["due"].append(d)
            b["demo"] |= demo
    for c in db.scalars(f.dates(f.contracts(select(ComplianceAssessment).join(Contract)), ComplianceAssessment.assessed_on)):
        buckets[c.assessed_on.strftime("%Y-%m")]["checks"].append(c)
    rows = []
    for month, b in sorted(buckets.items()):
        found, late = [i for d in b["due"] for i in d.inspections], sum(is_late(d, date.today()) for d in b["due"])
        rows.append({"month": month, "due": len(b["due"]), "late": late, "late_rate": pct(late, len(b["due"])) if b["due"] else None,
                     "inspections": len(found), "specification": pct(sum(i.meets_specification for i in found), len(found)) if found else None,
                     "checks": len(b["checks"]), "compliant": pct(sum(c.result == "compliant" for c in b["checks"]), len(b["checks"]))
                     if b["checks"] else None, "is_demo": b["demo"]})
    return Report("Monthly performance report", [
        ("month", "Month", "text", 1), ("due", "Deliveries due", "number", 1), ("late", "Late", "number", 1), ("late_rate", "Late rate", "percent", 1),
        ("inspections", "Inspections", "number", 1), ("specification", "Met specification", "percent", 1.1),
        ("checks", "Compliance checks", "number", 1.1), ("compliant", "Fully compliant", "percent", 1.1)], rows, [("Months", len(rows))])


def annual(db: Session, f: Filters) -> Report:
    bands, rows, years = get_setting(db, "performance_bands"), [], defaultdict(list)
    for r in results(db, f):
        years[r.period.financial_year].append(r)
    for year, group in sorted(years.items()):
        start, end = db.execute(select(EvaluationPeriod.start_date, EvaluationPeriod.end_date)
                                .where(EvaluationPeriod.financial_year == year).order_by(EvaluationPeriod.start_date)).all()[0][0], max(
            r.period.end_date for r in group)
        g = Filters(**{**f.__dict__, "date_from": start, "date_to": end, "period_id": None, "financial_year": year})
        average = averages(group)
        rows.append({"year": year, "results": len(group), "suppliers": len({r.supplier.id for r in group}), **average,
                     "classification": classify(average["overall"], bands), "late_rate": delivery_stats(db, g)["late_rate"],
                     "is_demo": any(r.supplier.is_demo for r in group)})
    return Report("Annual performance report", [
        ("year", "Financial year", "text", 1.2), ("suppliers", "Suppliers", "number", 1), ("results", "Results", "number", 1),
        ("delivery", "Delivery", "score", 1), ("quality", "Quality", "score", 1), ("compliance", "Compliance", "score", 1.1),
        ("overall", "Overall", "score", 1), ("classification", "Classification", "text", 1.5), ("late_rate", "Late rate", "percent", 1)],
        rows, [("Financial years", len(rows))], ["Financial years run from July to June.", BANDS_NOTE])


def risk(db: Session, f: Filters) -> Report:
    rules, facts, rows = get_setting(db, "risk_rules"), insights.load_facts(db, f.supplier_id), []
    allowed = set(db.scalars(f.contracts(select(Contract.supplier_id))))
    base = insights.base_late_rate(insights.load_facts(db) if f.supplier_id else facts)
    order = {"high": 0, "moderate": 1, "low": 2, "not_rated": 3}
    for sid, x in facts.items():
        if sid not in allowed:
            continue
        r, p = insights.risk(x, rules), insights.predict(x, base)
        top = sorted((i for i in r["factors"] if i["points"]), key=lambda i: -i["points"])[:3]
        rows.append({"supplier": x.supplier.name, "category": x.supplier.category, "level": r["level"].replace("_", " ").capitalize(),
                     "points": r["score"], "factors": "; ".join(f"{i['label']} ({i['points']:g} points)" for i in top) or "None",
                     "prediction": p["probability"] if p else None, "is_demo": x.supplier.is_demo, "_o": (order[r["level"]], -r["score"])})
    rows.sort(key=lambda r: r.pop("_o"))
    return Report("Supplier risk report", [
        ("supplier", "Supplier", "text", 2.4), ("category", "Category", "text", 2), ("level", "Risk level", "text", 1),
        ("points", "Risk points (of 100)", "number", 1), ("factors", "Main factors", "text", 4),
        ("prediction", "Predicted chance next delivery is late", "percent", 1.4)], rows,
        [(level, sum(r["level"] == level for r in rows)) for level in ("High", "Moderate", "Low", "Not rated")],
        [f"Risk uses records from the last {rules['window_months']} months across all institutions, whatever dates are selected.",
         "The last column is a statistical prediction, not a recorded fact. An authorised officer must review it before acting.",
         "The system does not blacklist suppliers, decide eligibility, award contracts or impose sanctions."])


def vfm(db: Session, f: Filters) -> Report:
    data = value_for_money(db, f)
    s = data["summary"]
    return Report("Value-for-money monitoring report", [
        ("reference", "Contract", "text", 1.7), ("supplier", "Supplier", "text", 2.2), ("amount", "Contract value (RWF)", "money", 1.6),
        ("cost_growth", "Cost growth", "percent", .9), ("delay_cost", "Delay costs (RWF)", "money", 1.3),
        ("rework_cost", "Rework and replacement (RWF)", "money", 1.4), ("additional_cost_rate", "Added cost share", "percent", 1),
        ("schedule_slip_days", "Schedule slip (days)", "number", 1), ("on_time_rate", "On-time deliveries", "percent", 1),
        ("rejection_rate", "Rejection rate", "percent", 1), ("overall", "Average score", "score", .9)], data["contracts"],
        [("Contracts", s["contracts"]), ("Contract value (RWF)", f"{s['contract_value']:,.0f}"),
         ("Documented additional costs (RWF)", f"{s['additional_cost']:,.0f}")],
        [data["note"], "Additional costs include only amounts recorded with an evidence reference."])


def _p(value: float | None) -> str:
    return "No records" if value is None else f"{value:g}%"


REPORTS: dict[str, tuple[str, str, Callable[[Session, Filters], Report]]] = {
    "supplier": ("Individual supplier performance", "Every approved evaluation of one supplier, with averages", supplier),
    "evaluations": ("Supplier evaluations", "All approved evaluations with dimension scores and evaluators", evaluations),
    "delivery": ("Delivery performance", "On-time rate, delays and quantity completeness by supplier", delivery),
    "quality": ("Quality assessment", "Inspection results, defects and rejections by supplier", quality),
    "compliance": ("Contract compliance", "Compliance checks and breaches by supplier", compliance),
    "ranking": ("Supplier ranking", "Suppliers ordered by average score, with the comparison rule", ranking),
    "institution": ("Institutional performance", "Contracts, scores and rates by institution", institution),
    "monthly": ("Monthly performance", "Deliveries, inspections and checks by month", monthly),
    "annual": ("Annual performance", "Average scores by financial year", annual),
    "risk": ("Supplier risk", "Risk level, points and main factors by supplier", risk),
    "vfm": ("Value-for-money monitoring", "Cost, schedule and quality indicators by contract", vfm),
}
