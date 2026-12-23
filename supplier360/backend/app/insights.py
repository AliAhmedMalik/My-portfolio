"""Explainable supplier intelligence: rules and simple statistics over recorded facts.

Nothing here changes a supplier's status, a contract or a score. Findings wait for a human review.
"""
import hashlib
import json
from collections import Counter, defaultdict
from dataclasses import dataclass, field
from datetime import date, timedelta
from statistics import mean, pstdev
from typing import Any

from sqlalchemy import select
from sqlalchemy.orm import Session, joinedload

from .analytics import Filters, Result, by_period, results
from .evidence import days_late, is_late, pct
from .models import (
    Breach, ComplianceAssessment, Contract, CorrectiveAction, Delivery, Evaluation, Insight, Supplier,
)
from .settings_store import get_setting

FACTOR_LABELS = {
    "late_deliveries": ("Late deliveries", "% of deliveries"),
    "rejected_quantity": ("Rejected quantity", "% of inspected quantity"),
    "non_compliance": ("Compliance checks not fully met", "% of checks"),
    "open_breaches": ("Unresolved contract breaches", "weighted count, a major breach counts as 2"),
    "falling_score": ("Fall in score since the previous period", "points"),
    "overdue_actions": ("Overdue corrective actions", "actions"),
}
AREA = {"terms": "contract terms", "documentation": "required documentation", "specification": "agreed specifications",
        "legal": "legal and regulatory requirements"}
MIN_HISTORY = 5  # deliveries needed before a delay probability is shown
PRIOR_STRENGTH = 4
HALF_LIFE = 6


@dataclass
class Facts:
    supplier: Supplier
    deliveries: list[Delivery] = field(default_factory=list)  # due, inside the window, oldest first
    all_deliveries: list[Delivery] = field(default_factory=list)
    checks: list[ComplianceAssessment] = field(default_factory=list)
    breaches: list[Breach] = field(default_factory=list)
    actions: list[CorrectiveAction] = field(default_factory=list)
    results: list[Result] = field(default_factory=list)
    today: date = field(default_factory=date.today)

    @property
    def late(self) -> list[Delivery]:
        return [d for d in self.deliveries if is_late(d, self.today)]

    @property
    def inspections(self):
        return [i for d in self.deliveries for i in d.inspections]

    @property
    def history(self) -> list[dict[str, Any]]:
        return by_period(self.results)


def load_facts(db: Session, supplier_id: int | None = None, today: date | None = None) -> dict[int, Facts]:
    today = today or date.today()
    start = today - timedelta(days=round(get_setting(db, "risk_rules")["window_months"] * 30.44))
    suppliers = select(Supplier).order_by(Supplier.name)
    if supplier_id:
        suppliers = suppliers.where(Supplier.id == supplier_id)
    facts = {s.id: Facts(s, today=today) for s in db.scalars(suppliers)}

    def rows(model):
        stmt = select(model, Contract.supplier_id).join(Contract, model.contract_id == Contract.id)
        stmt = stmt.order_by(model.id)  # a stable order keeps finding fingerprints stable
        return db.execute(stmt.where(Contract.supplier_id == supplier_id) if supplier_id else stmt)

    for d, sid in rows(Delivery):
        if d.delivered_date or d.due_date < today:
            facts[sid].all_deliveries.append(d)
    for f in facts.values():
        f.all_deliveries.sort(key=lambda d: (d.due_date, d.id))
        f.deliveries = [d for d in f.all_deliveries if d.due_date >= start]
    for c, sid in rows(ComplianceAssessment):
        if c.assessed_on >= start:
            facts[sid].checks.append(c)
    for b, sid in rows(Breach):
        if not b.resolved_on:
            facts[sid].breaches.append(b)
    for a in db.scalars(select(CorrectiveAction).where(CorrectiveAction.status != "closed")):
        if a.supplier_id in facts:
            facts[a.supplier_id].actions.append(a)
    for r in results(db, Filters(supplier_id=supplier_id)):
        facts[r.supplier.id].results.append(r)
    return facts


# ---------------------------------------------------------------- risk
def risk(f: Facts, rules: dict[str, Any]) -> dict[str, Any]:
    """Sum of capped, linear factor points. Returns every factor so the level can be explained."""
    inspections = f.inspections
    checked = sum(i.quantity_inspected for i in inspections)
    history = f.history
    values: dict[str, tuple[float, str] | None] = {
        "late_deliveries": (pct(len(f.late), len(f.deliveries)), f"{len(f.late)} of {len(f.deliveries)}") if f.deliveries else None,
        "rejected_quantity": (pct(sum(i.quantity_rejected for i in inspections), checked), f"{len(inspections)} inspections")
        if checked else None,
        "non_compliance": (pct(sum(c.result != "compliant" for c in f.checks), len(f.checks)), f"{len(f.checks)} checks")
        if f.checks else None,
        "open_breaches": (sum(2 if b.severity == "major" else 1 for b in f.breaches), f"{len(f.breaches)} open"),
        "falling_score": (round(max(0.0, history[-2]["overall"] - history[-1]["overall"]), 1),
                          f"{history[-2]['period']} to {history[-1]['period']}") if len(history) > 1 else None,
        "overdue_actions": (sum(a.due_date < f.today for a in f.actions), f"{len(f.actions)} open"),
    }
    factors = []
    for key, rule in rules["factors"].items():
        label, unit = FACTOR_LABELS[key]
        measured = values.get(key)
        points = 0.0
        if measured:
            share = (measured[0] - rule["from"]) / (rule["to"] - rule["from"])
            points = round(max(0.0, min(1.0, share)) * rule["points"], 1)
        factors.append({"key": key, "label": label, "value": measured[0] if measured else None, "unit": unit,
                        "detail": measured[1] if measured else "No records", "points": points, "max_points": rule["points"]})
    score = round(sum(x["points"] for x in factors), 1)
    enough = len(f.deliveries) >= rules["minimum_deliveries"]
    level = "not_rated"
    if enough:
        level = "high" if score >= rules["high_from"] else "moderate" if score >= rules["moderate_from"] else "low"
    return {"level": level, "score": score, "factors": factors, "window_months": rules["window_months"],
            "thresholds": {"moderate_from": rules["moderate_from"], "high_from": rules["high_from"]},
            "deliveries": len(f.deliveries), "minimum_deliveries": rules["minimum_deliveries"]}


# ---------------------------------------------------------------- delay probability
def delay_probability(outcomes: list[bool], base_rate: float) -> float:
    """Recency-weighted late rate, pulled towards the all-supplier rate when history is short."""
    weights = [0.5 ** ((len(outcomes) - 1 - i) / HALF_LIFE) for i in range(len(outcomes))]
    late = sum(w for w, o in zip(weights, outcomes, strict=True) if o)
    return (late + base_rate * PRIOR_STRENGTH) / (sum(weights) + PRIOR_STRENGTH)


def base_late_rate(facts: dict[int, Facts]) -> float:
    pool = [is_late(d, f.today) for f in facts.values() for d in f.all_deliveries]
    return sum(pool) / len(pool) if pool else 0.0


def predict(f: Facts, base_rate: float) -> dict[str, Any] | None:
    outcomes = [is_late(d, f.today) for d in f.all_deliveries]
    if len(outcomes) < MIN_HISTORY:
        return None
    return {"probability": round(100 * delay_probability(outcomes, base_rate), 1), "deliveries": len(outcomes),
            "late": sum(outcomes), "all_supplier_rate": round(100 * base_rate, 1)}


def backtest(facts: dict[int, Facts]) -> dict[str, Any]:
    """Replay history: predict each delivery from earlier ones only, and compare with a simple baseline."""
    events = sorted(((d.due_date, d.id, sid, is_late(d, f.today)) for sid, f in facts.items() for d in f.all_deliveries))
    seen: dict[int, list[bool]] = defaultdict(list)
    model, baseline, late, total = [], [], 0, 0
    pending: list[tuple[int, bool]] = []
    current = None
    for due, _, sid, outcome in events:
        if due != current:  # outcomes from the same day are not known in advance
            for s, o in pending:
                seen[s].append(o)
                late, total = late + o, total + 1
            pending, current = [], due
        if len(seen[sid]) >= MIN_HISTORY:
            base = late / total
            model.append((delay_probability(seen[sid], base) - outcome) ** 2)
            baseline.append((base - outcome) ** 2)
        pending.append((sid, outcome))
    if len(model) < 20:
        return {"available": False, "predictions": len(model), "needed": 20}
    m, b = mean(model), mean(baseline)
    return {"available": True, "predictions": len(model), "model_error": round(m, 4), "baseline_error": round(b, 4),
            "improvement": round(100 * (b - m) / b, 1) if b else 0.0}


# ---------------------------------------------------------------- findings
def _slope(values: list[float]) -> float:
    xs = range(len(values))
    mx, my = mean(xs), mean(values)
    return sum((x - mx) * (y - my) for x, y in zip(xs, values, strict=True)) / sum((x - mx) ** 2 for x in xs)


def supplier_findings(f: Facts, risk_result: dict[str, Any], prediction: dict[str, Any] | None) -> list[dict[str, Any]]:
    out: list[dict[str, Any]] = []

    def add(kind, severity, title, explanation, recommendation, evidence, prediction=False):
        out.append({"kind": kind, "severity": severity, "title": title, "explanation": explanation,
                    "recommendation": recommendation, "evidence": evidence, "is_prediction": prediction})

    late, n = f.late, len(f.deliveries)
    months = risk_result["window_months"]
    if len(late) >= 3 and pct(len(late), n) >= 25:
        average = round(mean(days_late(d, f.today) for d in late), 1)
        add("recurring_late_delivery", "high" if pct(len(late), n) >= 40 else "moderate", "Recurring late deliveries",
            f"{len(late)} of {n} deliveries due in the last {months} months were late, by {average} days on average.",
            "Agree a delivery recovery plan with dates, and confirm stock and transport before the next order is placed.",
            {"late": len(late), "deliveries": n, "average_days_late": average, "delivery_ids": [d.id for d in late]})
    inspections = f.inspections
    failed = [i for i in inspections if not i.meets_specification]
    checked = sum(i.quantity_inspected for i in inspections)
    rejected = pct(sum(i.quantity_rejected for i in inspections), checked)
    if len(failed) >= 2 and (rejected >= 5 or pct(len(failed), len(inspections)) >= 25):
        add("quality_pattern", "high" if rejected >= 10 else "moderate", "Repeated quality problems",
            f"{len(failed)} of {len(inspections)} inspections did not meet the specification and {rejected}% of the inspected "
            f"quantity was rejected.",
            "Request a root-cause report and pre-delivery inspection evidence for the next consignments.",
            {"failed_inspections": len(failed), "inspections": len(inspections), "rejection_rate": rejected,
             "inspection_ids": sorted(i.id for i in failed)})
    gaps = Counter(c.area for c in f.checks if c.result == "non_compliant")
    if gaps and (max(gaps.values()) >= 2 or sum(gaps.values()) >= 3):
        areas = ", ".join(f"{AREA[a]} ({c})" for a, c in gaps.most_common())
        add("repeated_non_compliance", "high" if sum(gaps.values()) >= 4 else "moderate", "Repeated contractual non-compliance",
            f"{sum(gaps.values())} compliance checks failed in the last {months} months: {areas}.",
            "Send a written reminder of the obligations concerned and set a dated corrective action for each one.",
            {"failed_checks": dict(gaps), "checks": len(f.checks)})
    history = f.history
    if len(history) >= 3:
        recent = history[-4:]
        slope = round(_slope([h["overall"] for h in recent]), 1)
        series = {h["period"]: h["overall"] for h in recent}
        if slope <= -2:
            weakest = min(("delivery", "quality", "compliance"), key=lambda d: recent[-1][d] - recent[0][d])
            add("declining_performance", "high" if slope <= -5 else "moderate", "Performance is declining",
                f"The overall score fell by about {abs(slope)} points per period across the last {len(recent)} evaluated periods. "
                f"The largest fall is in {weakest}.",
                f"Hold a performance review meeting focused on {weakest} before the next period closes.",
                {"scores": series, "points_per_period": slope})
        elif slope >= 2:
            add("improving_performance", "info", "Performance is improving",
                f"The overall score rose by about {slope} points per period across the last {len(recent)} evaluated periods.",
                "Record what changed so the improvement can be sustained.", {"scores": series, "points_per_period": slope})
    if risk_result["level"] in ("moderate", "high"):
        top = sorted((x for x in risk_result["factors"] if x["points"]), key=lambda x: -x["points"])[:3]
        add("management_attention", risk_result["level"], f"{risk_result['level'].capitalize()} supplier risk",
            f"Risk points: {risk_result['score']} out of 100. Main factors: "
            + "; ".join(f"{x['label'].lower()} ({x['value']} {x['unit'].split(',')[0]})" for x in top) + ".",
            "Review the factors, confirm the records are correct and decide on follow-up.",
            {"risk_score": risk_result["score"], "factors": top})
    if prediction and prediction["probability"] >= 40:
        add("delivery_risk_prediction", "high" if prediction["probability"] >= 60 else "moderate",
            "Next delivery may be late",
            f"Estimated chance that the next delivery is late: {prediction['probability']}%. Based on {prediction['deliveries']} past "
            f"deliveries, with recent ones counting more. The rate for all suppliers is {prediction['all_supplier_rate']}%.",
            "Contact the supplier early about the next delivery date. Treat this as a prompt to check, not as a finding of fault.",
            prediction, prediction=True)
    return out


def scoring_findings(db: Session) -> list[dict[str, Any]]:
    """Patterns in how evaluators score. Signals for an auditor to look at, not evidence of misconduct."""
    evaluations = list(db.scalars(select(Evaluation).where(Evaluation.status.in_(("submitted", "approved"))).options(
        joinedload(Evaluation.evaluator), joinedload(Evaluation.contract), joinedload(Evaluation.period)).order_by(Evaluation.id)))
    out: list[dict[str, Any]] = []
    people: dict[int, list[Evaluation]] = defaultdict(list)
    pairs: dict[tuple[int, int], list[Evaluation]] = defaultdict(list)
    for e in evaluations:
        people[e.evaluator_id].append(e)
        pairs[(e.contract_id, e.period_id)].append(e)

    def add(severity, title, explanation, evidence):
        out.append({"kind": "scoring_pattern", "severity": severity, "title": title, "explanation": explanation,
                    "recommendation": "Review the evidence and comments on these evaluations, and speak with the evaluators.",
                    "evidence": evidence, "is_prediction": False})

    for group in people.values():
        name = group[0].evaluator.full_name
        # Suggestions of 1 or 5 leave room in one direction only, which would hide or invent a bias, so they are left out.
        gaps = [s.rating - s.suggested_rating for e in group for s in e.scores
                if s.rating is not None and s.suggested_rating in (2, 3, 4)]
        if len(gaps) >= 15 and abs(mean(gaps)) >= 0.5:
            word = "above" if mean(gaps) > 0 else "below"
            add("high" if abs(mean(gaps)) >= 1 else "moderate", f"{name} scores {word} the records",
                f"Across {len(gaps)} ratings where the records suggested 2, 3 or 4, {name} scored {abs(mean(gaps)):.2f} points {word} the rating "
                f"suggested by the records, on average.",
                {"evaluator": name, "ratings": len(gaps), "average_gap": round(mean(gaps), 2), "evaluation_ids": [e.id for e in group]})
        flat = [e for e in group if len(r := [s.rating for s in e.scores if s.rating is not None]) >= 8 and pstdev(r) == 0]
        if len(flat) >= 2:
            add("moderate", f"{name} gave identical ratings",
                f"{len(flat)} evaluations by {name} use the same rating for every criterion, which can mean criteria were not "
                f"considered one by one.", {"evaluator": name, "evaluation_ids": [e.id for e in flat]})
    for group in pairs.values():
        scores = [float(e.overall_score) for e in group]
        if len(group) > 1 and max(scores) - min(scores) >= 15:
            e = group[0]
            add("moderate", f"Evaluators disagree on {e.contract.reference}",
                f"Scores for {e.contract.reference} in {e.period.name} range from {min(scores):.1f} to {max(scores):.1f}.",
                {"scores": {x.evaluator.full_name: float(x.overall_score) for x in group}, "evaluation_ids": [x.id for x in group]})
    return out


def _fingerprint(supplier_id: int | None, finding: dict[str, Any]) -> str:
    key = json.dumps([supplier_id, finding["kind"], finding["title"], finding["evidence"]], sort_keys=True, default=str)
    return hashlib.sha256(key.encode()).hexdigest()


def refresh(db: Session) -> dict[str, int]:
    """Recalculate findings. Unchanged ones keep their review; ones that no longer hold are marked outdated."""
    rules, facts = get_setting(db, "risk_rules"), load_facts(db)
    base = base_late_rate(facts)
    found: dict[str, tuple[int | None, dict[str, Any]]] = {}
    for sid, f in facts.items():
        for item in supplier_findings(f, risk(f, rules), predict(f, base)):
            found[_fingerprint(sid, item)] = (sid, item)
    for item in scoring_findings(db):
        found[_fingerprint(None, item)] = (None, item)
    created = outdated = 0
    current = {i.fingerprint: i for i in db.scalars(select(Insight).where(
        Insight.status != "outdated", Insight.basis == "statistical"))}
    for fingerprint, insight in current.items():
        if fingerprint not in found:
            insight.status = "outdated"
            outdated += 1
    for fingerprint, (sid, item) in found.items():
        if fingerprint not in current:
            db.add(Insight(supplier_id=sid, fingerprint=fingerprint, **item))
            created += 1
    db.flush()
    return {"created": created, "outdated": outdated, "current": len(found)}


# ---------------------------------------------------------------- scorecard text
CRITERION_STRONG, CRITERION_WEAK = 4.0, 3.0


def criterion_averages(rows: list[Result]) -> list[dict[str, Any]]:
    """Average rating per criterion over the most recent evaluated period."""
    if not rows:
        return []
    latest = max(r.period.start_date for r in rows)
    ratings: dict[int, list[int]] = defaultdict(list)
    names: dict[int, Any] = {}
    for r in rows:
        if r.period.start_date == latest:
            for e in r.evaluations:
                for s in e.scores:
                    if s.rating is not None:
                        ratings[s.criterion_id].append(s.rating)
                        names[s.criterion_id] = s.criterion
    return [{"code": names[c].code, "name": names[c].name, "dimension": names[c].dimension, "rating": round(mean(v), 2)}
            for c, v in sorted(ratings.items(), key=lambda x: names[x[0]].position)]


def summary_text(f: Facts, risk_result: dict[str, Any]) -> str:
    history = f.history
    if not history:
        return f"{f.supplier.name} has no approved evaluation yet, so no performance summary can be given."
    last = history[-1]
    names = {"delivery": "delivery", "quality": "quality", "compliance": "contract compliance"}
    ordered = sorted(names, key=lambda d: last[d])
    parts = [f"{f.supplier.name} scored {last['overall']:.1f} out of 100 in {last['period']}."]
    if last[ordered[-1]] > last[ordered[0]]:
        parts.append(f"The strongest area is {names[ordered[-1]]} ({last[ordered[-1]]:.1f}) and the weakest is "
                     f"{names[ordered[0]]} ({last[ordered[0]]:.1f}).")
    if len(history) > 1:
        change = last["overall"] - history[-2]["overall"]
        word = "unchanged from" if abs(change) < 0.05 else f"{abs(change):.1f} points {'above' if change > 0 else 'below'}"
        parts.append(f"The score is {word} {history[-2]['period']}.")
    if f.deliveries:
        parts.append(f"In the last {risk_result['window_months']} months, {len(f.late)} of {len(f.deliveries)} deliveries were late.")
    if risk_result["level"] != "not_rated":
        parts.append(f"The risk indicator is {risk_result['level']} ({risk_result['score']} points).")
    return " ".join(parts)
