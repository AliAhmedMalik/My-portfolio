from datetime import date
from typing import Any

from sqlalchemy import select
from sqlalchemy.orm import Session

from . import insights
from .analytics import averages, results, Filters
from .common import pick
from .models import CorrectiveAction, Insight, Supplier
from .scoring import classify
from .settings_store import get_setting


def build(db: Session, supplier: Supplier) -> dict[str, Any]:
    facts = insights.load_facts(db, supplier.id)[supplier.id]
    # The all-supplier rate feeds the prediction, so it is read from every supplier's deliveries.
    everyone = insights.load_facts(db)
    risk = insights.risk(facts, get_setting(db, "risk_rules"))
    bands, history = get_setting(db, "performance_bands"), facts.history
    scores = averages(facts.results)
    criteria = insights.criterion_averages(facts.results)
    findings = db.scalars(select(Insight).where(
        Insight.supplier_id == supplier.id, Insight.status.in_(("new", "accepted"))).order_by(Insight.id.desc()))
    actions = db.scalars(select(CorrectiveAction).where(CorrectiveAction.supplier_id == supplier.id)
                         .order_by(CorrectiveAction.due_date.desc()))
    return {
        "scores": scores, "classification": classify(scores["overall"], bands),
        "latest": history[-1] if history else None, "previous": history[-2] if len(history) > 1 else None,
        "change": round(history[-1]["overall"] - history[-2]["overall"], 2) if len(history) > 1 else None,
        "trend": history, "results": len(facts.results), "contracts_evaluated": len({r.contract.id for r in facts.results}),
        "criteria": criteria,
        "strengths": sorted((c for c in criteria if c["rating"] >= insights.CRITERION_STRONG), key=lambda c: -c["rating"])[:5],
        "weaknesses": sorted((c for c in criteria if c["rating"] <= insights.CRITERION_WEAK), key=lambda c: c["rating"])[:5],
        "risk": risk, "prediction": insights.predict(facts, insights.base_late_rate(everyone)),
        "summary": insights.summary_text(facts, risk),
        "insights": [pick(i, "id", "kind", "severity", "title", "explanation", "recommendation", "basis", "is_prediction",
                          "status", "created_at") for i in findings],
        "actions": [pick(a, "id", "title", "description", "due_date", "status", "closed_on",
                         overdue=a.status != "closed" and a.due_date < date.today()) for a in actions],
        "evaluations": [{
            "id": e.id, "contract_id": r.contract.id, "contract": r.contract.reference, "period": r.period.name,
            **{k: float(getattr(e, f"{k}_score")) for k in ("delivery", "quality", "compliance", "overall")},
            "classification": e.classification, "published": e.published_at is not None, "version": e.version,
        } for r in reversed(facts.results) for e in r.evaluations],
    }
