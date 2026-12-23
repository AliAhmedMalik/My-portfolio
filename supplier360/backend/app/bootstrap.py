"""Reference data every installation needs: roles, criteria and evaluation periods. Safe to run repeatedly."""
from datetime import date, timedelta

from sqlalchemy import select
from sqlalchemy.orm import Session

from .models import Criterion, EvaluationPeriod, Permission, Role
from .permissions import PERMISSIONS, ROLES

CRITERIA = [
    ("on_time_delivery", "delivery", "On-time delivery", 30, "Share of deliveries received on or before the due date."),
    ("delivery_completeness", "delivery", "Delivery completeness", 20, "Quantity delivered compared with quantity ordered."),
    ("delivery_reliability", "delivery", "Delivery reliability", 20, "Share of deliveries that were both on time and complete."),
    ("schedule_compliance", "delivery", "Compliance with the agreed schedule", 15, "Contract milestones completed by their due date."),
    ("delay_frequency", "delivery", "Frequency and length of delays", 15, "How often deliveries were late and by how many days."),
    ("goods_quality", "quality", "Quality of delivered goods", 20, "Share of the inspected quantity that was accepted."),
    ("technical_specification", "quality", "Compliance with technical specifications", 20, "Share of inspections that met the specification."),
    ("service_works_quality", "quality", "Quality of services or completed works", 20, "Average rating in quality assessments."),
    ("defect_rate", "quality", "Defect rate", 15, "Share of the inspected quantity with defects."),
    ("rejection_rate", "quality", "Rejection rate", 15, "Share of the inspected quantity that was rejected."),
    ("quality_consistency", "quality", "Consistency of quality", 10, "How much the acceptance rate varies between inspections."),
    ("contract_terms", "compliance", "Compliance with contract terms", 20, "Contract-term checks, reduced for recorded breaches."),
    ("required_documentation", "compliance", "Submission of required documentation", 15, "Documentation checks."),
    ("agreed_specifications", "compliance", "Compliance with agreed specifications", 15, "Checks against the agreed scope and specifications."),
    ("contractual_obligations", "compliance", "Fulfilment of contractual obligations", 20, "Obligations fulfilled by their due date."),
    ("corrective_responsiveness", "compliance", "Responsiveness to corrective actions", 15, "Corrective actions closed by their due date."),
    ("legal_requirements", "compliance", "Compliance with legal and regulatory requirements", 15, "Checks of applicable legal requirements."),
]


def financial_year_start(day: date) -> int:
    return day.year if day.month >= 7 else day.year - 1


def add_periods(db: Session, first_year: int, last_year: int) -> None:
    """Quarters of Rwanda's July-June financial year."""
    known = set(db.scalars(select(EvaluationPeriod.name)))
    for y in range(first_year, last_year + 1):
        label = f"FY{y}/{(y + 1) % 100:02d}"
        starts = [date(y, 7, 1), date(y, 10, 1), date(y + 1, 1, 1), date(y + 1, 4, 1), date(y + 1, 7, 1)]
        for q in range(4):
            name = f"{label} Q{q + 1}"
            if name not in known:
                db.add(EvaluationPeriod(name=name, financial_year=label, start_date=starts[q], end_date=starts[q + 1] - timedelta(days=1)))
    db.flush()


def run(db: Session) -> None:
    known = {p.code: p for p in db.scalars(select(Permission))}
    for code, description in PERMISSIONS.items():
        if code not in known:
            known[code] = Permission(code=code, description=description)
            db.add(known[code])
    roles = set(db.scalars(select(Role.code)))
    for code, (name, description, permissions) in ROLES.items():
        if code not in roles:
            db.add(Role(code=code, name=name, description=description, permissions=[known[p] for p in permissions]))
    if not db.scalar(select(Criterion.id).limit(1)):
        for i, (code, dimension, name, weight, guidance) in enumerate(CRITERIA, 1):
            db.add(Criterion(code=code, dimension=dimension, name=name, weight=weight, guidance=guidance, position=i))
    year = financial_year_start(date.today())
    add_periods(db, year - 1, year)
    db.flush()
