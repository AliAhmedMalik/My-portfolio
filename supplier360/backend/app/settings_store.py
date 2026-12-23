"""Configurable method settings. Defaults live here; administrators override them in the settings table."""
from copy import deepcopy
from typing import Any

from sqlalchemy.orm import Session

from .models import Setting

DEFAULTS: dict[str, Any] = {
    "dimension_weights": {"delivery": 35, "quality": 35, "compliance": 30},
    # Lower bound of each band. System thresholds, not an official government classification.
    "performance_bands": [
        {"label": "Excellent", "min": 90},
        {"label": "Very Good", "min": 80},
        {"label": "Good", "min": 70},
        {"label": "Needs Improvement", "min": 60},
        {"label": "Poor", "min": 0},
    ],
    "performance_flags": {"high_performer_min": 80, "needs_improvement_below": 70},
    # How recorded facts translate to a suggested 1-5 rating. Values are the limits for ratings 5, 4, 3 and 2.
    "rating_rules": {
        "rate": [95, 85, 70, 50],  # percentage, higher is better
        "adverse_rate": [1, 3, 7, 15],  # percentage, lower is better
        "average_days_late": [0, 3, 7, 21],
        "variation": [2, 5, 10, 20],  # standard deviation of the acceptance rate, percentage points
        "breach_penalty": {"minor": 10, "major": 25},
        "justify_difference": 2,  # a written reason is required from this gap between rating and suggestion
    },
    "risk_rules": {
        "window_months": 12,
        "minimum_deliveries": 3,
        "moderate_from": 25,
        "high_from": 50,
        # Points rise in a straight line from 0 at "from" to the maximum at "to".
        "factors": {
            "late_deliveries": {"points": 30, "from": 5, "to": 40},
            "rejected_quantity": {"points": 20, "from": 1, "to": 10},
            "non_compliance": {"points": 15, "from": 5, "to": 40},
            "open_breaches": {"points": 15, "from": 0, "to": 3},
            "falling_score": {"points": 10, "from": 2, "to": 15},
            "overdue_actions": {"points": 10, "from": 0, "to": 2},
        },
    },
    "comparison_rules": {"minimum_results": 2},
    "alert_rules": {"deadline_days": 30, "evaluation_due_days": 7, "poor_score_below": 60, "score_change": 10},
    "email": {"enabled": False, "kinds": ["evaluation_due", "late_delivery", "contract_deadline", "poor_performance"]},
    "required_documents": ["Registration certificate", "Tax clearance certificate"],
    "legal_references": {
        "last_reviewed": None,
        "instruments": [
            {"title": "Law No. 031/2022 of 21/11/2022 governing public procurement",
             "note": "Confirm the current text and any amendment before relying on it."},
            {"title": "Law No. 058/2021 of 13/10/2021 relating to the protection of personal data and privacy",
             "note": "Confirm registration, retention and cross-border transfer duties before live use."},
            {"title": "Regulations, standard bidding documents and guidance issued by RPPA",
             "note": "Record the instruments that apply to your institution."},
        ],
    },
    "system": {"organisation": "Supplier360 Rwanda", "demo_data": False},
}


def get_setting(db: Session, key: str) -> Any:
    row = db.get(Setting, key)
    default = deepcopy(DEFAULTS[key])
    if row is None:
        return default
    if isinstance(default, dict) and isinstance(row.value, dict):
        return {**default, **row.value}
    return row.value


def put_setting(db: Session, key: str, value: Any) -> None:
    row = db.get(Setting, key)
    if row:
        row.value = value
    else:
        db.add(Setting(key=key, value=value))
    db.flush()
