# Database

PostgreSQL 16. The models are in `backend/app/models.py` and the migrations in `backend/alembic/versions`.

| Migration | Content |
|---|---|
| `0001_initial_schema` | 27 tables with keys, checks and indexes |
| `0002_integrity_triggers` | Triggers that protect the audit trail and submitted evaluations |

Apply migrations, from `backend`:

```bash
python -m alembic upgrade head
```

After changing a model, create a migration and review it before use:

```bash
python -m alembic revision --autogenerate -m "describe the change"
```

## Rules the database itself enforces

- `audit_logs` refuses update, delete and truncate. Each row stores the hash of the row before it, and *Verify the trail* recalculates the chain.
- Once an evaluation is submitted, its scores cannot change unless it is returned. Approved evaluations stay as they are.
- A database superuser can still remove triggers. For stronger proof, store a copy of the latest hash outside the server regularly.

## Relationships

Most tables also reference `users` (who recorded it). Those links are left out of the diagram.

```mermaid
erDiagram
    permissions ||--o{ role_permissions : has
    roles ||--o{ role_permissions : has
    procuring_entities ||--o{ users : has
    roles ||--o{ users : has
    suppliers ||--o{ users : has
    suppliers ||--o{ ai_insights : has
    procuring_entities ||--o{ contracts : has
    suppliers ||--o{ contracts : has
    contracts ||--o{ additional_costs : has
    contracts ||--o{ compliance_assessments : has
    contracts ||--o{ contract_amendments : has
    contracts ||--o{ contract_breaches : has
    contracts ||--o{ contract_milestones : has
    contracts ||--o{ purchase_orders : has
    contracts ||--o{ quality_assessments : has
    contracts ||--o{ supplier_evaluations : has
    evaluation_periods ||--o{ supplier_evaluations : has
    suppliers ||--o{ supplier_evaluations : has
    suppliers ||--o{ corrective_actions : has
    supplier_evaluations ||--o{ corrective_actions : has
    contracts ||--o{ corrective_actions : has
    purchase_orders ||--o{ deliveries : has
    contracts ||--o{ deliveries : has
    supplier_evaluations ||--o{ evaluation_scores : has
    evaluation_criteria ||--o{ evaluation_scores : has
    suppliers ||--o{ supplier_disputes : has
    supplier_evaluations ||--o{ supplier_disputes : has
    deliveries ||--o{ delivery_inspections : has
    suppliers ||--o{ documents : has
    supplier_evaluations ||--o{ documents : has
    deliveries ||--o{ documents : has
    contracts ||--o{ documents : has
    supplier_disputes ||--o{ documents : has
```

| Table | Columns |
|---|---|
| `evaluation_criteria` | code, dimension, name, guidance, weight, position, is_active, id |
| `evaluation_periods` | name, financial_year, start_date, end_date, id |
| `permissions` | code, description, id |
| `procuring_entities` | code, name, entity_type, district, is_active, is_demo, created_at, id |
| `roles` | code, name, description, id |
| `settings` | key, value, updated_at |
| `suppliers` | supplier_no, name, registration_number, tin, contact_person, email, phone, address, province, district, sector, category, goods_services, registration_date, status, is_demo, created_at, id |
| `role_permissions` | role_id, permission_id |
| `users` | email, full_name, password_hash, role_id, entity_id, supplier_id, is_active, must_change_password, email_notifications, failed_attempts, locked_until, token_version, last_login_at, is_demo, created_at, id |
| `ai_insights` | supplier_id, kind, severity, title, explanation, recommendation, evidence, basis, is_prediction, status, reviewed_by_id, reviewed_at, review_note, fingerprint, created_at, id |
| `audit_logs` | id, at, user_id, user_label, action, entity_type, entity_id, summary, old_values, new_values, ip_address, previous_hash, hash |
| `contracts` | reference, title, description, supplier_id, entity_id, procurement_type, category, original_amount, amount, award_date, start_date, original_end_date, expected_end_date, actual_end_date, status, officer_id, manager_id, is_demo, created_at, id |
| `notifications` | user_id, kind, severity, title, body, link, dedupe_key, read_at, email_status, created_at, id |
| `additional_costs` | contract_id, kind, amount, incurred_on, evidence_reference, description, recorded_by_id, created_at, id |
| `compliance_assessments` | contract_id, area, requirement, result, assessed_on, notes, assessor_id, created_at, id |
| `contract_amendments` | contract_id, number, amended_on, reason, amount_change, new_end_date, recorded_by_id, created_at, id |
| `contract_breaches` | contract_id, occurred_on, severity, description, resolved_on, recorded_by_id, created_at, id |
| `contract_milestones` | contract_id, kind, title, due_date, completed_date, verified_by_id, created_at, id |
| `purchase_orders` | contract_id, po_number, description, order_date, amount, created_at, id |
| `quality_assessments` | contract_id, assessed_on, subject, rating, findings, assessor_id, created_at, id |
| `supplier_evaluations` | supplier_id, contract_id, period_id, evaluator_id, initiated_by_id, status, due_date, delivery_score, quality_score, compliance_score, overall_score, classification, method_snapshot, comments, supplier_feedback, submitted_at, reviewed_by_id, reviewed_at, review_comment, published_at, version, supersedes_id, correction_reason, created_at, id |
| `corrective_actions` | supplier_id, contract_id, evaluation_id, title, description, due_date, status, supplier_response, responded_at, closed_on, created_by_id, created_at, id |
| `deliveries` | contract_id, purchase_order_id, description, unit, due_date, delivered_date, quantity_ordered, quantity_delivered, notes, recorded_by_id, created_at, id |
| `evaluation_scores` | evaluation_id, criterion_id, rating, not_applicable, comment, suggested_rating, evidence, id |
| `supplier_disputes` | supplier_id, evaluation_id, kind, subject, message, status, response, responded_by_id, responded_at, raised_by_id, created_at, id |
| `delivery_inspections` | delivery_id, inspected_on, quantity_inspected, quantity_defective, quantity_rejected, meets_specification, notes, inspector_id, created_at, id |
| `documents` | supplier_id, contract_id, delivery_id, evaluation_id, dispute_id, document_type, filename, content_type, size, sha256, storage_key, uploaded_by_id, created_at, id |
