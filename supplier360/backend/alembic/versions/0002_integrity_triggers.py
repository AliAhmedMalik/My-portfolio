"""Database-level protection of the audit trail and of submitted evaluations

Revision ID: 0002
Revises: 0001
"""
from alembic import op

revision = "0002"
down_revision = "0001"
branch_labels = None
depends_on = None

UP = [
    """
    CREATE FUNCTION s360_block_audit_change() RETURNS trigger LANGUAGE plpgsql AS $$
    BEGIN
        RAISE EXCEPTION 'audit_logs is append-only';
    END $$
    """,
    """
    CREATE TRIGGER audit_logs_no_change BEFORE UPDATE OR DELETE ON audit_logs
    FOR EACH ROW EXECUTE FUNCTION s360_block_audit_change()
    """,
    """
    CREATE TRIGGER audit_logs_no_truncate BEFORE TRUNCATE ON audit_logs
    FOR EACH STATEMENT EXECUTE FUNCTION s360_block_audit_change()
    """,
    """
    CREATE FUNCTION s360_lock_evaluation() RETURNS trigger LANGUAGE plpgsql AS $$
    BEGIN
        IF OLD.status NOT IN ('submitted', 'approved', 'superseded') THEN
            IF TG_OP = 'DELETE' THEN RETURN OLD; END IF;
            RETURN NEW;
        END IF;
        IF TG_OP = 'DELETE' THEN
            RAISE EXCEPTION 'submitted evaluations cannot be deleted';
        END IF;
        IF NOT (OLD.status, NEW.status) IN (('submitted','submitted'), ('submitted','approved'), ('submitted','returned'),
                                            ('approved','approved'), ('approved','superseded'), ('superseded','superseded')) THEN
            RAISE EXCEPTION 'evaluation status cannot change from % to %', OLD.status, NEW.status;
        END IF;
        IF ROW(NEW.supplier_id, NEW.contract_id, NEW.period_id, NEW.evaluator_id, NEW.delivery_score, NEW.quality_score,
               NEW.compliance_score, NEW.overall_score, NEW.classification, NEW.method_snapshot, NEW.comments,
               NEW.supplier_feedback, NEW.submitted_at, NEW.version, NEW.supersedes_id)
           IS DISTINCT FROM
           ROW(OLD.supplier_id, OLD.contract_id, OLD.period_id, OLD.evaluator_id, OLD.delivery_score, OLD.quality_score,
               OLD.compliance_score, OLD.overall_score, OLD.classification, OLD.method_snapshot, OLD.comments,
               OLD.supplier_feedback, OLD.submitted_at, OLD.version, OLD.supersedes_id) THEN
            RAISE EXCEPTION 'submitted evaluations are locked; open a correction instead';
        END IF;
        RETURN NEW;
    END $$
    """,
    """
    CREATE TRIGGER supplier_evaluations_lock BEFORE UPDATE OR DELETE ON supplier_evaluations
    FOR EACH ROW EXECUTE FUNCTION s360_lock_evaluation()
    """,
    """
    CREATE FUNCTION s360_lock_scores() RETURNS trigger LANGUAGE plpgsql AS $$
    DECLARE locked boolean;
    BEGIN
        SELECT status IN ('submitted', 'approved', 'superseded') INTO locked FROM supplier_evaluations
        WHERE id = CASE WHEN TG_OP = 'INSERT' THEN NEW.evaluation_id ELSE OLD.evaluation_id END;
        IF locked THEN
            RAISE EXCEPTION 'scores of submitted evaluations are locked; open a correction instead';
        END IF;
        IF TG_OP = 'DELETE' THEN RETURN OLD; END IF;
        RETURN NEW;
    END $$
    """,
    """
    CREATE TRIGGER evaluation_scores_lock BEFORE INSERT OR UPDATE OR DELETE ON evaluation_scores
    FOR EACH ROW EXECUTE FUNCTION s360_lock_scores()
    """,
]


def upgrade() -> None:
    for statement in UP:
        op.execute(statement)


def downgrade() -> None:
    op.execute("DROP TRIGGER evaluation_scores_lock ON evaluation_scores")
    op.execute("DROP TRIGGER supplier_evaluations_lock ON supplier_evaluations")
    op.execute("DROP TRIGGER audit_logs_no_truncate ON audit_logs")
    op.execute("DROP TRIGGER audit_logs_no_change ON audit_logs")
    for name in ("s360_lock_scores", "s360_lock_evaluation", "s360_block_audit_change"):
        op.execute(f"DROP FUNCTION {name}()")
