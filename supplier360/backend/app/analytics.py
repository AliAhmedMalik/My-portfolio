"""Aggregation of approved evaluations and delivery records. One definition of each figure, used everywhere."""
from collections import defaultdict
from dataclasses import dataclass, field
from datetime import date
from decimal import Decimal
from typing import Any

from fastapi import Depends, HTTPException
from sqlalchemy import Select, func, or_, select
from sqlalchemy.orm import Session, joinedload

from .db import get_db
from .evidence import is_late, pct
from .models import (
    AdditionalCost, Amendment, ComplianceAssessment, Contract, Delivery, Evaluation, EvaluationPeriod, Inspection, Supplier,
    User,
)
from .scoring import DIMENSIONS, classify
from .security import current_user
from .settings_store import get_setting

SCORES = (*DIMENSIONS, "overall")
_RESULT_VALUE = {"compliant": 100, "partial": 50, "non_compliant": 0}


@dataclass
class Filters:
    entity_id: int | None = None
    supplier_id: int | None = None
    category: str | None = None
    contract_id: int | None = None
    financial_year: str | None = None
    period_id: int | None = None
    date_from: date | None = None
    date_to: date | None = None

    def contracts(self, stmt: Select) -> Select:
        """Restrict a statement that already involves Contract."""
        for column, value in ((Contract.entity_id, self.entity_id), (Contract.supplier_id, self.supplier_id),
                              (Contract.category, self.category), (Contract.id, self.contract_id)):
            if value is not None:
                stmt = stmt.where(column == value)
        return stmt

    def dates(self, stmt: Select, column: Any) -> Select:
        if self.date_from:
            stmt = stmt.where(column >= self.date_from)
        if self.date_to:
            stmt = stmt.where(column <= self.date_to)
        return stmt


def filters(entity_id: int | None = None, supplier_id: int | None = None, category: str | None = None,
            contract_id: int | None = None, financial_year: str | None = None, period_id: int | None = None,
            date_from: date | None = None, date_to: date | None = None,
            user: User = Depends(current_user), db: Session = Depends(get_db)) -> Filters:
    """Query-string filters. Staff attached to an institution always see that institution only."""
    if user.entity_id is not None:
        entity_id = user.entity_id
    f = Filters(entity_id, supplier_id, category or None, contract_id, financial_year or None, period_id, date_from, date_to)
    if date_from and date_to and date_from > date_to:
        raise HTTPException(422, "The start date must be before the end date.")
    resolve_dates(db, f)
    return f


def resolve_dates(db: Session, f: Filters) -> None:
    """Turn a period or financial year into the date range used for deliveries, inspections and checks."""
    stmt = select(func.min(EvaluationPeriod.start_date), func.max(EvaluationPeriod.end_date))
    if f.period_id:
        stmt = stmt.where(EvaluationPeriod.id == f.period_id)
    elif f.financial_year:
        stmt = stmt.where(EvaluationPeriod.financial_year == f.financial_year)
    else:
        return
    start, end = db.execute(stmt).one()
    if start:
        f.date_from = max(filter(None, (f.date_from, start)))
        f.date_to = min(filter(None, (f.date_to, end)))


@dataclass
class Result:
    """The agreed outcome for one contract in one period: the mean of its approved evaluations."""
    supplier: Supplier
    contract: Contract
    period: EvaluationPeriod
    evaluations: list[Evaluation] = field(default_factory=list)

    def score(self, name: str) -> float:
        values = [getattr(e, f"{name}_score") for e in self.evaluations]
        return float(sum(values) / len(values))


def results(db: Session, f: Filters) -> list[Result]:
    stmt = f.contracts(
        select(Evaluation).join(Contract, Evaluation.contract_id == Contract.id)
        .join(EvaluationPeriod, Evaluation.period_id == EvaluationPeriod.id)
        .where(Evaluation.status == "approved")
        .options(joinedload(Evaluation.supplier), joinedload(Evaluation.contract), joinedload(Evaluation.period))
        .order_by(EvaluationPeriod.start_date, Evaluation.id))
    if f.period_id:
        stmt = stmt.where(Evaluation.period_id == f.period_id)
    if f.financial_year:
        stmt = stmt.where(EvaluationPeriod.financial_year == f.financial_year)
    if f.date_from:
        stmt = stmt.where(EvaluationPeriod.end_date >= f.date_from)
    if f.date_to:
        stmt = stmt.where(EvaluationPeriod.start_date <= f.date_to)
    grouped: dict[tuple[int, int], Result] = {}
    for e in db.scalars(stmt):
        grouped.setdefault((e.contract_id, e.period_id), Result(e.supplier, e.contract, e.period)).evaluations.append(e)
    return list(grouped.values())


def mean(values: list[float]) -> float | None:
    return round(sum(values) / len(values), 2) if values else None


def averages(rows: list[Result]) -> dict[str, float | None]:
    return {s: mean([r.score(s) for r in rows]) for s in SCORES}


def by_period(rows: list[Result]) -> list[dict[str, Any]]:
    groups: dict[int, list[Result]] = defaultdict(list)
    for r in rows:
        groups[r.period.id].append(r)
    ordered = sorted(groups.values(), key=lambda g: g[0].period.start_date)
    return [{"period_id": g[0].period.id, "period": g[0].period.name, "financial_year": g[0].period.financial_year,
             "results": len(g), **averages(g)} for g in ordered]


def supplier_table(db: Session, f: Filters) -> list[dict[str, Any]]:
    """Per-supplier averages with the latest change, ranked. Suppliers with too few results stay unranked."""
    bands, rules = get_setting(db, "performance_bands"), get_setting(db, "comparison_rules")
    groups: dict[int, list[Result]] = defaultdict(list)
    for r in results(db, f):
        groups[r.supplier.id].append(r)
    table = []
    for group in groups.values():
        s, history = group[0].supplier, by_period(group)
        scores = averages(group)
        change = round(history[-1]["overall"] - history[-2]["overall"], 2) if len(history) > 1 else None
        table.append({
            "supplier_id": s.id, "supplier_no": s.supplier_no, "supplier": s.name, "category": s.category,
            "is_demo": s.is_demo, **scores, "classification": classify(scores["overall"], bands), "change": change,
            "latest_period": history[-1]["period"], "latest_overall": history[-1]["overall"], "results": len(group),
            "contracts": len({r.contract.id for r in group}), "periods": len(history),
            "comparable": len(group) >= rules["minimum_results"], "rank": None,
        })
    table.sort(key=lambda r: (not r["comparable"], -r["overall"], r["supplier"]))
    previous, rank = None, 0
    for position, row in enumerate((r for r in table if r["comparable"]), 1):
        if row["overall"] != previous:  # equal scores share a rank
            rank, previous = position, row["overall"]
        row["rank"] = rank
    return table


def delivery_stats(db: Session, f: Filters, today: date | None = None) -> dict[str, Any]:
    today = today or date.today()
    stmt = f.dates(f.contracts(select(Delivery).join(Contract, Delivery.contract_id == Contract.id)), Delivery.due_date)
    due = [d for d in db.scalars(stmt.order_by(Delivery.due_date)) if d.delivered_date or d.due_date < today]
    late = [d for d in due if is_late(d, today)]
    inspections: list[Inspection] = [i for d in due for i in d.inspections]
    checked = sum((i.quantity_inspected for i in inspections), Decimal(0))
    months: dict[str, dict[str, int]] = {}
    for d in due:
        bucket = months.setdefault(d.due_date.strftime("%Y-%m"), {"on_time": 0, "late": 0})
        bucket["late" if is_late(d, today) else "on_time"] += 1
    return {
        "deliveries_due": len(due), "late": len(late), "late_rate": pct(len(late), len(due)) if due else None,
        "inspections": len(inspections),
        "quality_rate": pct(sum(i.meets_specification for i in inspections), len(inspections)) if inspections else None,
        "rejection_rate": pct(sum(i.quantity_rejected for i in inspections), checked) if checked else None,
        "defect_rate": pct(sum(i.quantity_defective for i in inspections), checked) if checked else None,
        "monthly": [{"month": m, **v} for m, v in sorted(months.items())],
    }


def compliance_rate(db: Session, f: Filters) -> tuple[float | None, int]:
    stmt = f.dates(f.contracts(select(ComplianceAssessment.result).join(
        Contract, ComplianceAssessment.contract_id == Contract.id)), ComplianceAssessment.assessed_on)
    values = [_RESULT_VALUE[r] for r in db.scalars(stmt)]
    return mean(values), len(values)


def outstanding(db: Session, f: Filters, today: date | None = None) -> list[dict[str, Any]]:
    """Contracts that ran during the last closed period and have no submitted or approved evaluation for it."""
    today = today or date.today()
    stmt = select(EvaluationPeriod).where(EvaluationPeriod.end_date < today)
    if f.period_id:
        stmt = stmt.where(EvaluationPeriod.id == f.period_id)
    elif f.financial_year:
        stmt = stmt.where(EvaluationPeriod.financial_year == f.financial_year)
    period = db.scalar(stmt.order_by(EvaluationPeriod.end_date.desc()).limit(1))
    if not period:
        return []
    done = select(Evaluation.contract_id).where(
        Evaluation.period_id == period.id, Evaluation.status.in_(("submitted", "approved")))
    contracts = db.scalars(f.contracts(select(Contract)).where(
        Contract.status != "draft", Contract.start_date <= period.end_date,
        or_(Contract.actual_end_date.is_(None), Contract.actual_end_date >= period.start_date),
        Contract.id.not_in(done)).options(joinedload(Contract.supplier)).order_by(Contract.reference))
    return [{"contract_id": c.id, "reference": c.reference, "supplier": c.supplier.name, "period_id": period.id,
             "period": period.name} for c in contracts]


def dashboard(db: Session, f: Filters) -> dict[str, Any]:
    bands, flags = get_setting(db, "performance_bands"), get_setting(db, "performance_flags")
    suppliers = select(func.count(Supplier.id))
    if f.supplier_id:
        suppliers = suppliers.where(Supplier.id == f.supplier_id)
    if f.category:
        suppliers = suppliers.where(Supplier.category == f.category)
    if f.entity_id or f.contract_id:  # suppliers holding a contract inside the filter
        suppliers = suppliers.where(Supplier.id.in_(f.contracts(select(Contract.supplier_id))))
    rows = results(db, f)
    table = supplier_table(db, f)
    contracts = f.contracts(select(Contract.status, func.count()).where(Contract.status != "draft").group_by(Contract.status))
    if f.date_from:
        contracts = contracts.where(or_(Contract.actual_end_date.is_(None), Contract.actual_end_date >= f.date_from))
    if f.date_to:
        contracts = contracts.where(Contract.start_date <= f.date_to)
    statuses = {status: count for status, count in db.execute(contracts)}
    deliveries, (compliance, checks) = delivery_stats(db, f), compliance_rate(db, f)
    pending = outstanding(db, f)
    years: dict[str, list[Result]] = defaultdict(list)
    for r in rows:
        years[r.period.financial_year].append(r)
    return {
        "totals": {
            "suppliers": db.scalar(suppliers), "active_suppliers": db.scalar(suppliers.where(Supplier.status == "active")),
            "evaluated": len(table), "average_score": mean([t["overall"] for t in table]),
            "average_by_dimension": {d: mean([t[d] for t in table]) for d in ("delivery", "quality", "compliance")},
            "high_performing": sum(t["overall"] >= flags["high_performer_min"] for t in table),
            "needs_improvement": sum(t["overall"] < flags["needs_improvement_below"] for t in table),
            "contracts": sum(statuses.values()), "active_contracts": statuses.get("active", 0),
            "outstanding_evaluations": len(pending), "late_rate": deliveries["late_rate"],
            "quality_rate": deliveries["quality_rate"], "compliance_rate": compliance,
            "deliveries_due": deliveries["deliveries_due"], "late_deliveries": deliveries["late"],
            "inspections": deliveries["inspections"], "compliance_checks": checks,
        },
        "flags": flags, "trend": by_period(rows), "monthly_deliveries": deliveries["monthly"],
        "annual": [{"financial_year": y, "results": len(g), **averages(g)} for y, g in sorted(years.items())],
        "distribution": [{"label": b["label"], "count": sum(t["classification"] == b["label"] for t in table)} for b in bands],
        "ranking": table[:8], "outstanding": pending[:8],
    }


def value_for_money(db: Session, f: Filters, today: date | None = None) -> dict[str, Any]:
    """Economy, efficiency and effectiveness indicators per contract, deliberately not merged into one index."""
    today = today or date.today()
    stmt = f.contracts(select(Contract).where(Contract.status != "draft")
                       .options(joinedload(Contract.supplier), joinedload(Contract.entity)))
    if f.date_from:
        stmt = stmt.where(or_(Contract.actual_end_date.is_(None), Contract.actual_end_date >= f.date_from))
    if f.date_to:
        stmt = stmt.where(Contract.start_date <= f.date_to)
    contracts = list(db.scalars(stmt.order_by(Contract.reference)))
    ids = [c.id for c in contracts]
    costs: dict[int, dict[str, Decimal]] = defaultdict(lambda: defaultdict(Decimal))
    for cid, kind, amount in db.execute(f.dates(
            select(AdditionalCost.contract_id, AdditionalCost.kind, func.sum(AdditionalCost.amount))
            .where(AdditionalCost.contract_id.in_(ids)), AdditionalCost.incurred_on)
            .group_by(AdditionalCost.contract_id, AdditionalCost.kind)):
        costs[cid][kind] = amount
    amendments = dict(db.execute(select(Amendment.contract_id, func.count()).where(Amendment.contract_id.in_(ids))
                                 .group_by(Amendment.contract_id)).all())
    deliveries: dict[int, list[Delivery]] = defaultdict(list)
    for d in db.scalars(f.dates(select(Delivery).where(Delivery.contract_id.in_(ids)), Delivery.due_date)):
        if d.delivered_date or d.due_date < today:
            deliveries[d.contract_id].append(d)
    scored: dict[int, list[Result]] = defaultdict(list)
    for r in results(db, f):
        scored[r.contract.id].append(r)
    rows = []
    for c in contracts:
        due, extra = deliveries[c.id], costs[c.id]
        inspections = [i for d in due for i in d.inspections]
        checked = sum((i.quantity_inspected for i in inspections), Decimal(0))
        finish = c.actual_end_date or (max(today, c.expected_end_date) if c.status in ("active", "on_hold") else None)
        added = sum(extra.values(), Decimal(0))
        rows.append({
            "contract_id": c.id, "reference": c.reference, "title": c.title, "supplier_id": c.supplier_id,
            "supplier": c.supplier.name, "entity": c.entity.name, "category": c.category, "status": c.status,
            "is_demo": c.is_demo, "original_amount": float(c.original_amount), "amount": float(c.amount),
            "cost_growth": round(float((c.amount - c.original_amount) / c.original_amount * 100), 1),
            "delay_cost": float(extra["delay"]), "rework_cost": float(extra["rework"] + extra["replacement"]),
            "other_cost": float(extra["other"]), "additional_cost": float(added),
            "additional_cost_rate": round(float(added / c.amount * 100), 2), "amendments": amendments.get(c.id, 0),
            "schedule_slip_days": max(0, (finish - c.original_end_date).days) if finish else None,
            "on_time_rate": pct(sum(not is_late(d, today) for d in due), len(due)) if due else None,
            "defect_rate": pct(sum(i.quantity_defective for i in inspections), checked) if checked else None,
            "rejection_rate": pct(sum(i.quantity_rejected for i in inspections), checked) if checked else None,
            "quality_rate": pct(sum(i.meets_specification for i in inspections), len(inspections)) if inspections else None,
            "overall": averages(scored[c.id])["overall"] if scored[c.id] else None,
            "compliance": averages(scored[c.id])["compliance"] if scored[c.id] else None,
        })
    value, extra_total = sum(r["amount"] for r in rows), sum(r["additional_cost"] for r in rows)
    original = sum(r["original_amount"] for r in rows)
    finished = [r for r in rows if r["status"] == "completed"]
    stats = delivery_stats(db, f, today)
    return {
        "summary": {
            "contracts": len(rows), "contract_value": value, "additional_cost": extra_total,
            "additional_cost_rate": round(100 * extra_total / value, 2) if value else None,
            "cost_growth": round(100 * (value - original) / original, 2) if original else None,
            "delay_cost": sum(r["delay_cost"] for r in rows), "rework_cost": sum(r["rework_cost"] for r in rows),
            "other_cost": sum(r["other_cost"] for r in rows),
            "completed": len(finished),
            "completed_on_schedule": sum(r["schedule_slip_days"] == 0 for r in finished),
            "on_time_rate": round(100 - stats["late_rate"], 1) if stats["late_rate"] is not None else None,
            "quality_rate": stats["quality_rate"], "rejection_rate": stats["rejection_rate"],
            "defect_rate": stats["defect_rate"], "compliance_rate": compliance_rate(db, f)[0],
        },
        "contracts": rows,
        "note": "A high supplier score does not prove value for money. These indicators are shown side by side "
                "and need to be read together with market prices, need and context.",
    }
