from datetime import date, datetime
from decimal import Decimal
from typing import Any

from sqlalchemy import (
    BigInteger, Boolean, CheckConstraint, Column, Date, DateTime, ForeignKey, Index, Integer, Numeric, String, Table,
    Text, UniqueConstraint, func, text,
)
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.orm import Mapped, mapped_column, relationship

from .db import Base

Money = Numeric(18, 2)
Qty = Numeric(14, 2)
Score = Numeric(5, 2)


def fk(target: str, *, null: bool = False, index: bool = True, ondelete: str = "RESTRICT"):
    return mapped_column(ForeignKey(target, ondelete=ondelete), nullable=null, index=index)


class Pk:
    id: Mapped[int] = mapped_column(primary_key=True)


class Stamped(Pk):
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())


# ---------------------------------------------------------------- access control
role_permissions = Table(
    "role_permissions",
    Base.metadata,
    Column("role_id", ForeignKey("roles.id", ondelete="CASCADE"), primary_key=True),
    Column("permission_id", ForeignKey("permissions.id", ondelete="CASCADE"), primary_key=True),
)


class Permission(Pk, Base):
    __tablename__ = "permissions"
    code: Mapped[str] = mapped_column(String(60), unique=True)
    description: Mapped[str] = mapped_column(String(255))


class Role(Pk, Base):
    __tablename__ = "roles"
    code: Mapped[str] = mapped_column(String(40), unique=True)
    name: Mapped[str] = mapped_column(String(80))
    description: Mapped[str] = mapped_column(String(255))
    permissions: Mapped[list[Permission]] = relationship(secondary=role_permissions, lazy="selectin")


class ProcuringEntity(Stamped, Base):
    __tablename__ = "procuring_entities"
    code: Mapped[str] = mapped_column(String(20), unique=True)
    name: Mapped[str] = mapped_column(String(200))
    entity_type: Mapped[str] = mapped_column(String(60), default="Public institution")
    district: Mapped[str | None] = mapped_column(String(60))
    is_active: Mapped[bool] = mapped_column(Boolean, default=True)
    is_demo: Mapped[bool] = mapped_column(Boolean, default=False)


class Supplier(Stamped, Base):
    __tablename__ = "suppliers"
    supplier_no: Mapped[str] = mapped_column(String(20), unique=True)
    name: Mapped[str] = mapped_column(String(200), index=True)
    registration_number: Mapped[str] = mapped_column(String(60), unique=True)
    tin: Mapped[str] = mapped_column(String(9), unique=True)
    contact_person: Mapped[str] = mapped_column(String(120))
    email: Mapped[str] = mapped_column(String(200))
    phone: Mapped[str] = mapped_column(String(30))
    address: Mapped[str] = mapped_column(String(255))
    province: Mapped[str] = mapped_column(String(40))
    district: Mapped[str] = mapped_column(String(40))
    sector: Mapped[str] = mapped_column(String(60))
    category: Mapped[str] = mapped_column(String(80), index=True)
    goods_services: Mapped[str] = mapped_column(Text)
    registration_date: Mapped[date] = mapped_column(Date)
    status: Mapped[str] = mapped_column(String(20), default="active", index=True)
    is_demo: Mapped[bool] = mapped_column(Boolean, default=False)
    __table_args__ = (CheckConstraint("status in ('active','inactive','pending')", name="ck_supplier_status"),)


class User(Stamped, Base):
    __tablename__ = "users"
    email: Mapped[str] = mapped_column(String(200), unique=True)
    full_name: Mapped[str] = mapped_column(String(120))
    password_hash: Mapped[str] = mapped_column(String(255))
    role_id: Mapped[int] = fk("roles.id")
    entity_id: Mapped[int | None] = fk("procuring_entities.id", null=True)
    supplier_id: Mapped[int | None] = fk("suppliers.id", null=True)
    is_active: Mapped[bool] = mapped_column(Boolean, default=True)
    must_change_password: Mapped[bool] = mapped_column(Boolean, default=True)
    email_notifications: Mapped[bool] = mapped_column(Boolean, default=True)
    failed_attempts: Mapped[int] = mapped_column(Integer, default=0)
    locked_until: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    token_version: Mapped[int] = mapped_column(Integer, default=0)
    last_login_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    is_demo: Mapped[bool] = mapped_column(Boolean, default=False)
    role: Mapped[Role] = relationship(lazy="joined")
    entity: Mapped[ProcuringEntity | None] = relationship()
    supplier: Mapped[Supplier | None] = relationship()

    @property
    def permissions(self) -> set[str]:
        return {p.code for p in self.role.permissions}

    def can(self, code: str) -> bool:
        return code in self.permissions


# ---------------------------------------------------------------- contracts and delivery records
class Contract(Stamped, Base):
    __tablename__ = "contracts"
    reference: Mapped[str] = mapped_column(String(60), unique=True)
    title: Mapped[str] = mapped_column(String(200))
    description: Mapped[str] = mapped_column(Text, default="")
    supplier_id: Mapped[int] = fk("suppliers.id")
    entity_id: Mapped[int] = fk("procuring_entities.id")
    procurement_type: Mapped[str] = mapped_column(String(20))
    category: Mapped[str] = mapped_column(String(80), index=True)
    original_amount: Mapped[Decimal] = mapped_column(Money)
    amount: Mapped[Decimal] = mapped_column(Money)
    award_date: Mapped[date] = mapped_column(Date)
    start_date: Mapped[date] = mapped_column(Date)
    original_end_date: Mapped[date] = mapped_column(Date)
    expected_end_date: Mapped[date] = mapped_column(Date, index=True)
    actual_end_date: Mapped[date | None] = mapped_column(Date)
    status: Mapped[str] = mapped_column(String(20), default="active", index=True)
    officer_id: Mapped[int] = fk("users.id")
    manager_id: Mapped[int | None] = fk("users.id", null=True)
    is_demo: Mapped[bool] = mapped_column(Boolean, default=False)
    supplier: Mapped[Supplier] = relationship()
    entity: Mapped[ProcuringEntity] = relationship()
    officer: Mapped[User] = relationship(foreign_keys=[officer_id])
    manager: Mapped[User | None] = relationship(foreign_keys=[manager_id])
    __table_args__ = (
        CheckConstraint("procurement_type in ('goods','works','services')", name="ck_contract_type"),
        CheckConstraint("status in ('draft','active','on_hold','completed','terminated')", name="ck_contract_status"),
        CheckConstraint("amount > 0 and original_amount > 0", name="ck_contract_amount"),
        CheckConstraint("expected_end_date >= start_date", name="ck_contract_dates"),
    )


class PurchaseOrder(Stamped, Base):
    __tablename__ = "purchase_orders"
    contract_id: Mapped[int] = fk("contracts.id")
    po_number: Mapped[str] = mapped_column(String(60), unique=True)
    description: Mapped[str] = mapped_column(String(255))
    order_date: Mapped[date] = mapped_column(Date)
    amount: Mapped[Decimal] = mapped_column(Money)
    __table_args__ = (CheckConstraint("amount > 0", name="ck_po_amount"),)


class Milestone(Stamped, Base):
    """A dated deliverable, or a contractual obligation, that the contract manager verifies."""
    __tablename__ = "contract_milestones"
    contract_id: Mapped[int] = fk("contracts.id")
    kind: Mapped[str] = mapped_column(String(20), default="milestone")
    title: Mapped[str] = mapped_column(String(200))
    due_date: Mapped[date] = mapped_column(Date, index=True)
    completed_date: Mapped[date | None] = mapped_column(Date)
    verified_by_id: Mapped[int | None] = fk("users.id", null=True)
    verified_by: Mapped[User | None] = relationship()
    __table_args__ = (CheckConstraint("kind in ('milestone','obligation')", name="ck_milestone_kind"),)


class Amendment(Stamped, Base):
    __tablename__ = "contract_amendments"
    contract_id: Mapped[int] = fk("contracts.id")
    number: Mapped[int] = mapped_column(Integer)
    amended_on: Mapped[date] = mapped_column(Date)
    reason: Mapped[str] = mapped_column(Text)
    amount_change: Mapped[Decimal] = mapped_column(Money, default=0)
    new_end_date: Mapped[date | None] = mapped_column(Date)
    recorded_by_id: Mapped[int] = fk("users.id")
    recorded_by: Mapped[User] = relationship()
    __table_args__ = (UniqueConstraint("contract_id", "number"),)


class Breach(Stamped, Base):
    __tablename__ = "contract_breaches"
    contract_id: Mapped[int] = fk("contracts.id")
    occurred_on: Mapped[date] = mapped_column(Date)
    severity: Mapped[str] = mapped_column(String(10))
    description: Mapped[str] = mapped_column(Text)
    resolved_on: Mapped[date | None] = mapped_column(Date)
    recorded_by_id: Mapped[int] = fk("users.id")
    recorded_by: Mapped[User] = relationship()
    __table_args__ = (CheckConstraint("severity in ('minor','major')", name="ck_breach_severity"),)


class Delivery(Stamped, Base):
    __tablename__ = "deliveries"
    contract_id: Mapped[int] = fk("contracts.id")
    purchase_order_id: Mapped[int | None] = fk("purchase_orders.id", null=True)
    description: Mapped[str] = mapped_column(String(255))
    unit: Mapped[str] = mapped_column(String(30), default="units")
    due_date: Mapped[date] = mapped_column(Date, index=True)
    delivered_date: Mapped[date | None] = mapped_column(Date, index=True)
    quantity_ordered: Mapped[Decimal] = mapped_column(Qty)
    quantity_delivered: Mapped[Decimal] = mapped_column(Qty, default=0)
    notes: Mapped[str] = mapped_column(Text, default="")
    recorded_by_id: Mapped[int] = fk("users.id")
    recorded_by: Mapped[User] = relationship()
    inspections: Mapped[list["Inspection"]] = relationship(back_populates="delivery", lazy="selectin")
    __table_args__ = (
        CheckConstraint("quantity_ordered > 0 and quantity_delivered >= 0", name="ck_delivery_qty"),
    )


class Inspection(Stamped, Base):
    __tablename__ = "delivery_inspections"
    delivery_id: Mapped[int] = fk("deliveries.id")
    inspected_on: Mapped[date] = mapped_column(Date)
    quantity_inspected: Mapped[Decimal] = mapped_column(Qty)
    quantity_defective: Mapped[Decimal] = mapped_column(Qty, default=0)
    quantity_rejected: Mapped[Decimal] = mapped_column(Qty, default=0)
    meets_specification: Mapped[bool] = mapped_column(Boolean)
    notes: Mapped[str] = mapped_column(Text, default="")
    inspector_id: Mapped[int] = fk("users.id")
    inspector: Mapped[User] = relationship()
    delivery: Mapped[Delivery] = relationship(back_populates="inspections")
    __table_args__ = (
        CheckConstraint(
            "quantity_inspected > 0 and quantity_defective between 0 and quantity_inspected "
            "and quantity_rejected between 0 and quantity_inspected", name="ck_inspection_qty"),
    )


class QualityAssessment(Stamped, Base):
    """Rated assessment of goods, services or completed works."""
    __tablename__ = "quality_assessments"
    contract_id: Mapped[int] = fk("contracts.id")
    assessed_on: Mapped[date] = mapped_column(Date)
    subject: Mapped[str] = mapped_column(String(200))
    rating: Mapped[int] = mapped_column(Integer)
    findings: Mapped[str] = mapped_column(Text)
    assessor_id: Mapped[int] = fk("users.id")
    assessor: Mapped[User] = relationship()
    __table_args__ = (CheckConstraint("rating between 1 and 5", name="ck_quality_rating"),)


class ComplianceAssessment(Stamped, Base):
    __tablename__ = "compliance_assessments"
    contract_id: Mapped[int] = fk("contracts.id")
    area: Mapped[str] = mapped_column(String(20))
    requirement: Mapped[str] = mapped_column(String(255))
    result: Mapped[str] = mapped_column(String(20))
    assessed_on: Mapped[date] = mapped_column(Date)
    notes: Mapped[str] = mapped_column(Text, default="")
    assessor_id: Mapped[int] = fk("users.id")
    assessor: Mapped[User] = relationship()
    __table_args__ = (
        CheckConstraint("area in ('terms','documentation','specification','legal')", name="ck_compliance_area"),
        CheckConstraint("result in ('compliant','partial','non_compliant')", name="ck_compliance_result"),
    )


class AdditionalCost(Stamped, Base):
    """A documented cost to the institution caused by delay, rework or replacement."""
    __tablename__ = "additional_costs"
    contract_id: Mapped[int] = fk("contracts.id")
    kind: Mapped[str] = mapped_column(String(20))
    amount: Mapped[Decimal] = mapped_column(Money)
    incurred_on: Mapped[date] = mapped_column(Date)
    evidence_reference: Mapped[str] = mapped_column(String(255))
    description: Mapped[str] = mapped_column(Text, default="")
    recorded_by_id: Mapped[int] = fk("users.id")
    recorded_by: Mapped[User] = relationship()
    __table_args__ = (
        CheckConstraint("kind in ('delay','rework','replacement','other')", name="ck_cost_kind"),
        CheckConstraint("amount > 0", name="ck_cost_amount"),
    )


# ---------------------------------------------------------------- evaluation
class EvaluationPeriod(Pk, Base):
    __tablename__ = "evaluation_periods"
    name: Mapped[str] = mapped_column(String(40), unique=True)
    financial_year: Mapped[str] = mapped_column(String(12), index=True)
    start_date: Mapped[date] = mapped_column(Date)
    end_date: Mapped[date] = mapped_column(Date)
    __table_args__ = (CheckConstraint("end_date > start_date", name="ck_period_dates"),)


class Criterion(Pk, Base):
    __tablename__ = "evaluation_criteria"
    code: Mapped[str] = mapped_column(String(40), unique=True)
    dimension: Mapped[str] = mapped_column(String(20), index=True)
    name: Mapped[str] = mapped_column(String(120))
    guidance: Mapped[str] = mapped_column(Text, default="")
    weight: Mapped[Decimal] = mapped_column(Score)
    position: Mapped[int] = mapped_column(Integer, default=0)
    is_active: Mapped[bool] = mapped_column(Boolean, default=True)
    __table_args__ = (
        CheckConstraint("dimension in ('delivery','quality','compliance')", name="ck_criterion_dimension"),
        CheckConstraint("weight > 0", name="ck_criterion_weight"),
    )


class Evaluation(Stamped, Base):
    __tablename__ = "supplier_evaluations"
    supplier_id: Mapped[int] = fk("suppliers.id")
    contract_id: Mapped[int] = fk("contracts.id")
    period_id: Mapped[int] = fk("evaluation_periods.id")
    evaluator_id: Mapped[int] = fk("users.id")
    initiated_by_id: Mapped[int] = fk("users.id")
    status: Mapped[str] = mapped_column(String(20), default="draft", index=True)
    due_date: Mapped[date | None] = mapped_column(Date)
    delivery_score: Mapped[Decimal | None] = mapped_column(Score)
    quality_score: Mapped[Decimal | None] = mapped_column(Score)
    compliance_score: Mapped[Decimal | None] = mapped_column(Score)
    overall_score: Mapped[Decimal | None] = mapped_column(Score)
    classification: Mapped[str | None] = mapped_column(String(40))
    # The exact weights and thresholds used, so later configuration changes never rewrite history.
    method_snapshot: Mapped[dict[str, Any] | None] = mapped_column(JSONB)
    comments: Mapped[str] = mapped_column(Text, default="")
    supplier_feedback: Mapped[str] = mapped_column(Text, default="")
    submitted_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    reviewed_by_id: Mapped[int | None] = fk("users.id", null=True)
    reviewed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    review_comment: Mapped[str] = mapped_column(Text, default="")
    published_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    version: Mapped[int] = mapped_column(Integer, default=1)
    supersedes_id: Mapped[int | None] = mapped_column(ForeignKey("supplier_evaluations.id"), unique=True)
    correction_reason: Mapped[str] = mapped_column(Text, default="")
    supplier: Mapped[Supplier] = relationship()
    contract: Mapped[Contract] = relationship()
    period: Mapped[EvaluationPeriod] = relationship()
    evaluator: Mapped[User] = relationship(foreign_keys=[evaluator_id])
    initiated_by: Mapped[User] = relationship(foreign_keys=[initiated_by_id])
    reviewed_by: Mapped[User | None] = relationship(foreign_keys=[reviewed_by_id])
    scores: Mapped[list["EvaluationScore"]] = relationship(back_populates="evaluation", lazy="selectin")
    __table_args__ = (
        CheckConstraint("status in ('draft','submitted','returned','approved','superseded')", name="ck_eval_status"),
        Index("uq_eval_original", "contract_id", "period_id", "evaluator_id", unique=True,
              postgresql_where=text("supersedes_id IS NULL")),
        Index("ix_eval_supplier_period", "supplier_id", "period_id"),
    )


class EvaluationScore(Pk, Base):
    __tablename__ = "evaluation_scores"
    evaluation_id: Mapped[int] = fk("supplier_evaluations.id", ondelete="CASCADE")
    criterion_id: Mapped[int] = fk("evaluation_criteria.id")
    rating: Mapped[int | None] = mapped_column(Integer)
    not_applicable: Mapped[bool] = mapped_column(Boolean, default=False)
    comment: Mapped[str] = mapped_column(Text, default="")
    # What the records suggested at the time of submission, and the records behind it.
    suggested_rating: Mapped[int | None] = mapped_column(Integer)
    evidence: Mapped[dict[str, Any] | None] = mapped_column(JSONB)
    evaluation: Mapped[Evaluation] = relationship(back_populates="scores")
    criterion: Mapped[Criterion] = relationship(lazy="joined")
    __table_args__ = (
        UniqueConstraint("evaluation_id", "criterion_id"),
        CheckConstraint("rating is null or rating between 1 and 5", name="ck_score_rating"),
    )


class CorrectiveAction(Stamped, Base):
    __tablename__ = "corrective_actions"
    supplier_id: Mapped[int] = fk("suppliers.id")
    contract_id: Mapped[int | None] = fk("contracts.id", null=True)
    evaluation_id: Mapped[int | None] = fk("supplier_evaluations.id", null=True)
    title: Mapped[str] = mapped_column(String(200))
    description: Mapped[str] = mapped_column(Text)
    due_date: Mapped[date] = mapped_column(Date, index=True)
    status: Mapped[str] = mapped_column(String(20), default="open", index=True)
    supplier_response: Mapped[str] = mapped_column(Text, default="")
    responded_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    closed_on: Mapped[date | None] = mapped_column(Date)
    created_by_id: Mapped[int] = fk("users.id")
    supplier: Mapped[Supplier] = relationship()
    contract: Mapped[Contract | None] = relationship()
    created_by: Mapped[User] = relationship()
    __table_args__ = (CheckConstraint("status in ('open','responded','closed')", name="ck_action_status"),)


class Dispute(Stamped, Base):
    __tablename__ = "supplier_disputes"
    supplier_id: Mapped[int] = fk("suppliers.id")
    evaluation_id: Mapped[int | None] = fk("supplier_evaluations.id", null=True)
    kind: Mapped[str] = mapped_column(String(20))
    subject: Mapped[str] = mapped_column(String(200))
    message: Mapped[str] = mapped_column(Text)
    status: Mapped[str] = mapped_column(String(20), default="open", index=True)
    response: Mapped[str] = mapped_column(Text, default="")
    responded_by_id: Mapped[int | None] = fk("users.id", null=True)
    responded_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    raised_by_id: Mapped[int] = fk("users.id")
    supplier: Mapped[Supplier] = relationship()
    evaluation: Mapped[Evaluation | None] = relationship()
    responded_by: Mapped[User | None] = relationship(foreign_keys=[responded_by_id])
    __table_args__ = (
        CheckConstraint("kind in ('feedback','clarification','dispute','complaint')", name="ck_dispute_kind"),
        CheckConstraint("status in ('open','answered','upheld','rejected')", name="ck_dispute_status"),
    )


class Document(Stamped, Base):
    __tablename__ = "documents"
    supplier_id: Mapped[int | None] = fk("suppliers.id", null=True)
    contract_id: Mapped[int | None] = fk("contracts.id", null=True)
    delivery_id: Mapped[int | None] = fk("deliveries.id", null=True)
    evaluation_id: Mapped[int | None] = fk("supplier_evaluations.id", null=True)
    dispute_id: Mapped[int | None] = fk("supplier_disputes.id", null=True)
    document_type: Mapped[str] = mapped_column(String(60))
    filename: Mapped[str] = mapped_column(String(255))
    content_type: Mapped[str] = mapped_column(String(100))
    size: Mapped[int] = mapped_column(BigInteger)
    sha256: Mapped[str] = mapped_column(String(64))
    storage_key: Mapped[str] = mapped_column(String(80), unique=True)
    uploaded_by_id: Mapped[int] = fk("users.id")
    uploaded_by: Mapped[User] = relationship()
    __table_args__ = (
        CheckConstraint("num_nonnulls(supplier_id, contract_id, delivery_id, evaluation_id, dispute_id) = 1",
                        name="ck_document_one_owner"),
    )


# ---------------------------------------------------------------- intelligence, alerts, audit, settings
class Insight(Stamped, Base):
    __tablename__ = "ai_insights"
    supplier_id: Mapped[int | None] = fk("suppliers.id", null=True)
    kind: Mapped[str] = mapped_column(String(40), index=True)
    severity: Mapped[str] = mapped_column(String(10))
    title: Mapped[str] = mapped_column(String(255))
    explanation: Mapped[str] = mapped_column(Text)
    recommendation: Mapped[str] = mapped_column(Text, default="")
    evidence: Mapped[dict[str, Any]] = mapped_column(JSONB, default=dict)
    basis: Mapped[str] = mapped_column(String(20), default="statistical")
    is_prediction: Mapped[bool] = mapped_column(Boolean, default=False)
    status: Mapped[str] = mapped_column(String(20), default="new", index=True)
    reviewed_by_id: Mapped[int | None] = fk("users.id", null=True)
    reviewed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    review_note: Mapped[str] = mapped_column(Text, default="")
    fingerprint: Mapped[str] = mapped_column(String(64), index=True)
    supplier: Mapped[Supplier | None] = relationship()
    reviewed_by: Mapped[User | None] = relationship()
    __table_args__ = (
        CheckConstraint("severity in ('info','moderate','high')", name="ck_insight_severity"),
        CheckConstraint("basis in ('statistical','language_model')", name="ck_insight_basis"),
        CheckConstraint("status in ('new','accepted','dismissed','outdated')", name="ck_insight_status"),
    )


class Notification(Stamped, Base):
    __tablename__ = "notifications"
    user_id: Mapped[int] = fk("users.id")
    kind: Mapped[str] = mapped_column(String(40))
    severity: Mapped[str] = mapped_column(String(10), default="info")
    title: Mapped[str] = mapped_column(String(200))
    body: Mapped[str] = mapped_column(Text, default="")
    link: Mapped[str] = mapped_column(String(200), default="")
    dedupe_key: Mapped[str] = mapped_column(String(160))
    read_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    email_status: Mapped[str] = mapped_column(String(10), default="none")
    __table_args__ = (UniqueConstraint("user_id", "dedupe_key"),)


class Setting(Base):
    __tablename__ = "settings"
    key: Mapped[str] = mapped_column(String(60), primary_key=True)
    value: Mapped[Any] = mapped_column(JSONB)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now(), onupdate=func.now())


class AuditLog(Base):
    """Append-only and hash-chained; database triggers reject UPDATE, DELETE and TRUNCATE."""
    __tablename__ = "audit_logs"
    id: Mapped[int] = mapped_column(BigInteger, primary_key=True)
    at: Mapped[datetime] = mapped_column(DateTime(timezone=True), index=True)
    user_id: Mapped[int | None] = fk("users.id", null=True)
    user_label: Mapped[str] = mapped_column(String(200))
    action: Mapped[str] = mapped_column(String(60), index=True)
    entity_type: Mapped[str] = mapped_column(String(60))
    entity_id: Mapped[int | None] = mapped_column(Integer)
    summary: Mapped[str] = mapped_column(String(300), default="")
    old_values: Mapped[dict[str, Any] | None] = mapped_column(JSONB)
    new_values: Mapped[dict[str, Any] | None] = mapped_column(JSONB)
    ip_address: Mapped[str | None] = mapped_column(String(64))
    previous_hash: Mapped[str] = mapped_column(String(64))
    hash: Mapped[str] = mapped_column(String(64))
    __table_args__ = (Index("ix_audit_entity", "entity_type", "entity_id"),)
