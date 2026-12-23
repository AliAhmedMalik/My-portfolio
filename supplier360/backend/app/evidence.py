"""Turns recorded facts into a suggested rating for each criterion, with the figures behind it."""
from datetime import date
from statistics import pstdev
from typing import Any

from sqlalchemy import select
from sqlalchemy.orm import Session

from .models import (
    Breach, ComplianceAssessment, Contract, CorrectiveAction, Delivery, EvaluationPeriod, Milestone, QualityAssessment,
)
from .settings_store import get_setting

_RESULT_VALUE = {"compliant": 100, "partial": 50, "non_compliant": 0}


def is_late(d: Delivery, today: date) -> bool:
    return (d.delivered_date or today) > d.due_date


def days_late(d: Delivery, today: date) -> int:
    return max(0, ((d.delivered_date or today) - d.due_date).days)


def _at_least(value: float, limits: list[float]) -> int:
    return next((5 - i for i, limit in enumerate(limits) if value >= limit), 1)


def _at_most(value: float, limits: list[float]) -> int:
    return next((5 - i for i, limit in enumerate(limits) if value <= limit), 1)


def pct(part: float, whole: float) -> float:
    return round(100 * float(part) / float(whole), 1) if whole else 0.0


def collect(db: Session, contract: Contract, period: EvaluationPeriod, today: date | None = None) -> dict[str, dict]:
    """Suggested rating and evidence per criterion code. A missing code means no records exist for it."""
    today = today or date.today()
    end = min(period.end_date, today)
    rules = get_setting(db, "rating_rules")

    def dated(model, column):
        return list(db.scalars(select(model).where(
            model.contract_id == contract.id, column.between(period.start_date, end))))

    # A delivery due today that has not arrived is not late yet, so it is not counted yet.
    deliveries = [d for d in dated(Delivery, Delivery.due_date) if d.delivered_date or d.due_date < today]
    milestones = [m for m in dated(Milestone, Milestone.due_date) if m.completed_date or m.due_date < today]
    quality = dated(QualityAssessment, QualityAssessment.assessed_on)
    compliance = dated(ComplianceAssessment, ComplianceAssessment.assessed_on)
    breaches = dated(Breach, Breach.occurred_on)
    actions = [a for a in dated(CorrectiveAction, CorrectiveAction.due_date) if a.closed_on or a.due_date < today]
    inspections = [i for d in deliveries for i in d.inspections]

    out: dict[str, dict[str, Any]] = {}

    def add(code: str, rating: int, finding: str, records: int, value: float, unit: str) -> None:
        out[code] = {"rating": rating, "finding": finding, "records": records, "value": value, "unit": unit}

    if n := len(deliveries):
        late = [d for d in deliveries if is_late(d, today)]
        full = [d for d in deliveries if d.quantity_delivered >= d.quantity_ordered]
        rate = pct(n - len(late), n)
        add("on_time_delivery", _at_least(rate, rules["rate"]), f"{n - len(late)} of {n} deliveries on or before the due date",
            n, rate, "%")
        # Capped per delivery so an over-supply cannot hide a shortfall elsewhere.
        fill = round(sum(min(100.0, pct(d.quantity_delivered, d.quantity_ordered)) for d in deliveries) / n, 1)
        add("delivery_completeness", _at_least(fill, rules["rate"]), f"{fill}% of ordered quantity delivered on average",
            n, fill, "%")
        otif = sum(1 for d in full if not is_late(d, today))
        add("delivery_reliability", _at_least(pct(otif, n), rules["rate"]), f"{otif} of {n} deliveries both on time and in full",
            n, pct(otif, n), "%")
        average = round(sum(days_late(d, today) for d in deliveries) / n, 1)
        add("delay_frequency", _at_most(average, rules["average_days_late"]),
            f"{len(late)} late, {average} days late on average across all deliveries", n, average, "days")

    planned = [m for m in milestones if m.kind == "milestone"]
    if n := len(planned):
        met = sum(1 for m in planned if m.completed_date and m.completed_date <= m.due_date)
        add("schedule_compliance", _at_least(pct(met, n), rules["rate"]), f"{met} of {n} milestones completed by the due date",
            n, pct(met, n), "%")

    if n := len(inspections):
        checked = sum(i.quantity_inspected for i in inspections)
        rejected = pct(sum(i.quantity_rejected for i in inspections), checked)
        defective = pct(sum(i.quantity_defective for i in inspections), checked)
        meets = sum(1 for i in inspections if i.meets_specification)
        accepted = round(100 - rejected, 1)
        add("goods_quality", _at_least(accepted, rules["rate"]), f"{accepted}% of inspected quantity accepted", n, accepted, "%")
        add("technical_specification", _at_least(pct(meets, n), rules["rate"]), f"{meets} of {n} inspections met the specification",
            n, pct(meets, n), "%")
        add("defect_rate", _at_most(defective, rules["adverse_rate"]), f"{defective}% of inspected quantity defective", n, defective, "%")
        add("rejection_rate", _at_most(rejected, rules["adverse_rate"]), f"{rejected}% of inspected quantity rejected", n, rejected, "%")
        if n >= 3:
            spread = round(pstdev(100 - pct(i.quantity_rejected, i.quantity_inspected) for i in inspections), 1)
            add("quality_consistency", _at_most(spread, rules["variation"]),
                f"Acceptance rate varied by {spread} percentage points (standard deviation) over {n} inspections", n, spread, "points")

    if n := len(quality):
        mean = sum(q.rating for q in quality) / n
        add("service_works_quality", max(1, min(5, int(mean + 0.5))), f"Average assessed quality {mean:.1f} out of 5 from {n} assessments",
            n, round(mean, 2), "of 5")

    for code, area in (("contract_terms", "terms"), ("required_documentation", "documentation"),
                       ("agreed_specifications", "specification"), ("legal_requirements", "legal")):
        checks = [c for c in compliance if c.area == area]
        if not checks and not (area == "terms" and breaches):
            continue
        met = sum(1 for c in checks if c.result == "compliant")
        value = sum(_RESULT_VALUE[c.result] for c in checks) / len(checks) if checks else 100.0
        finding = f"{met} of {len(checks)} checks fully compliant"
        if area == "terms" and breaches:
            value = max(0.0, value - sum(rules["breach_penalty"][b.severity] for b in breaches))
            finding += f"; {len(breaches)} recorded breach{'es' if len(breaches) > 1 else ''}"
        add(code, _at_least(value, rules["rate"]), finding, len(checks) + (len(breaches) if area == "terms" else 0), round(value, 1), "%")

    duties = [m for m in milestones if m.kind == "obligation"]
    if n := len(duties):
        met = sum(1 for m in duties if m.completed_date and m.completed_date <= m.due_date)
        add("contractual_obligations", _at_least(pct(met, n), rules["rate"]), f"{met} of {n} obligations fulfilled by the due date",
            n, pct(met, n), "%")
    if n := len(actions):
        done = sum(1 for a in actions if a.closed_on and a.closed_on <= a.due_date)
        add("corrective_responsiveness", _at_least(pct(done, n), rules["rate"]), f"{done} of {n} corrective actions closed by the due date",
            n, pct(done, n), "%")
    return out
