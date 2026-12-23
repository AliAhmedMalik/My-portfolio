"""The twelve-step workflow through the public API, plus the rules that protect it."""
from datetime import timedelta

import pytest
from sqlalchemy import func, select, text
from sqlalchemy.exc import DBAPIError

from app import alerts, audit
from app.db import SessionLocal
from app.models import AuditLog, Evaluation, EvaluationScore, Notification

from .conftest import TODAY, make_contract, supplier_values

PDF = ("proof.pdf", b"%PDF-1.4 test", "application/pdf")


@pytest.fixture(scope="module")
def case(world):
    """A contract with known records: 4 deliveries, 3 on time, 3 in full."""
    cid, start, m = make_contract(world, "WF-1"), world["period"].start_date, world["manager"]
    for i, (late, qty) in enumerate([(0, 100), (-2, 100), (0, 100), (10, 80)]):
        due = start + timedelta(days=10 * (i + 1))
        d = m.post(f"/contracts/{cid}/deliveries", {"description": f"Batch {i}", "due_date": str(due), "quantity_ordered": 100}, 201)["id"]
        arrived = due + timedelta(days=late)
        m.post(f"/deliveries/{d}/receive", {"delivered_date": str(arrived), "quantity_delivered": qty})
        m.post(f"/deliveries/{d}/inspections", {"inspected_on": str(arrived), "quantity_inspected": 50, "quantity_defective": 5 if i == 3 else 0,
                                                "quantity_rejected": 5 if i == 3 else 0, "meets_specification": i != 3}, 201)
    for area, result in (("terms", "compliant"), ("documentation", "partial"), ("specification", "compliant"), ("legal", "compliant")):
        m.post(f"/contracts/{cid}/compliance", {"area": area, "requirement": "Check", "result": result, "assessed_on": str(start + timedelta(days=30))}, 201)
    m.post(f"/contracts/{cid}/breaches", {"occurred_on": str(start + timedelta(days=31)), "severity": "minor", "description": "Late report"}, 201)
    o = world["officer"].post(f"/contracts/{cid}/milestones", {"kind": "obligation", "title": "Report", "due_date": str(start + timedelta(days=40))}, 201)["id"]
    m.post(f"/milestones/{o}/complete", {"completed_date": str(start + timedelta(days=39))})
    return {"contract": cid}


def draft(e: dict, change: dict | None = None, **kw) -> dict:
    """Follow the suggestions; explain criteria without records."""
    scores = []
    for c in e["criteria"]:
        s = {"criterion_id": c["id"], "rating": c["evidence"]["rating"] if c["evidence"] else None, "not_applicable": not c["evidence"],
             "comment": "" if c["evidence"] else "No activity of this type in the period."}
        scores.append({**s, **(change or {}).get(c["code"], {})})
    return {"scores": scores, "comments": "Ratings follow the recorded evidence.", "supplier_feedback": "Please improve the last delivery.", **kw}


def test_records_become_the_expected_suggestions(world, case):
    ids = [u["id"] for u in world["officer"].get("/staff?permission=evaluations.score")]
    body = {"contract_id": case["contract"], "period_id": world["period"].id, "evaluator_ids": [world["evaluator"].me["id"]], "due_date": str(TODAY + timedelta(days=5))}
    assert world["evaluator"].me["id"] in ids
    case["id"] = world["officer"].post("/evaluations", body, 201)["ids"][0]
    world["officer"].post("/evaluations", body, 409)
    e = world["evaluator"].get(f"/evaluations/{case['id']}")
    got = {c["code"]: (c["evidence"]["rating"], c["evidence"]["value"]) for c in e["criteria"] if c["evidence"]}
    assert got == {
        "on_time_delivery": (3, 75.0), "delivery_completeness": (5, 95.0), "delivery_reliability": (3, 75.0), "delay_frequency": (4, 2.5),
        "goods_quality": (5, 97.5), "technical_specification": (3, 75.0), "defect_rate": (4, 2.5), "rejection_rate": (4, 2.5),
        "quality_consistency": (4, 4.3), "contract_terms": (4, 90.0), "required_documentation": (2, 50.0), "agreed_specifications": (5, 100.0),
        "contractual_obligations": (5, 100.0), "legal_requirements": (5, 100.0)}


def test_submission_rules(world, case):
    ev, path = world["evaluator"], f"/evaluations/{case['id']}"
    e = ev.get(path)
    for change, words in (({"on_time_delivery": {"rating": None}}, "choose a rating"), ({"on_time_delivery": {"rating": 5}}, "explain the difference"),
                          ({"on_time_delivery": {"rating": None, "not_applicable": True, "comment": "Not relevant here"}}, "needs a rating"),
                          ({"service_works_quality": {"comment": ""}}, "explain why"),
                          ({"service_works_quality": {"rating": 4, "not_applicable": False, "comment": ""}}, "describe your evidence")):
        r = ev.post(f"{path}/submit", draft(e, change), 422)
        assert any(words in p for p in r["detail"]["problems"]), r
    ev.post(f"{path}/submit", draft(e, comments=""), 422)
    ev.post(f"{path}/submit", {**draft(e), "scores": [{"criterion_id": e["criteria"][0]["id"], "rating": 6}]}, 422)
    world["evaluator_b"].get(path, 404)  # evaluators work independently
    ev.put(path, draft(e))
    assert ev.get(path)["criteria"][0]["rating"] == 3


def test_submit_calculates_and_locks(world, case, db):
    ev, path = world["evaluator"], f"/evaluations/{case['id']}"
    body = draft(ev.get(path))
    preview = ev.post(f"{path}/preview", body)["result"]
    done = ev.post(f"{path}/submit", body)
    # delivery (30x3+20x5+20x3+15x4)/85 x20 = 72.94; quality (20x5+20x3+15x4+15x4+10x4)/80 x20 = 80; compliance (20x4+15x2+15x5+20x5+15x5)/85 x20 = 84.71
    assert (done["delivery_score"], done["quality_score"], done["compliance_score"]) == (72.94, 80.0, 84.71)
    assert done["overall_score"] == 78.94 and done["classification"] == "Good" and float(preview["overall"]) == 78.94
    ev.put(path, body, 409)
    ev.post(f"{path}/submit", body, 409)
    for statement in ("UPDATE supplier_evaluations SET overall_score = 99 WHERE id = :i", "UPDATE evaluation_scores SET rating = 5 WHERE evaluation_id = :i",
                      "DELETE FROM evaluation_scores WHERE evaluation_id = :i", "DELETE FROM supplier_evaluations WHERE id = :i",
                      "UPDATE supplier_evaluations SET status = 'draft' WHERE id = :i"):
        with pytest.raises(DBAPIError):
            db.execute(text(statement), {"i": case["id"]})
        db.rollback()


def test_later_records_do_not_change_submitted_evidence(world, case):
    before = world["officer"].get(f"/evaluations/{case['id']}")["criteria"]
    due = world["period"].start_date + timedelta(days=50)
    world["manager"].post(f"/contracts/{case['contract']}/deliveries", {"description": "Late entry", "due_date": str(due), "quantity_ordered": 10}, 201)
    assert world["officer"].get(f"/evaluations/{case['id']}")["criteria"] == before


def test_review_return_resubmit_approve(world, case):
    o, ev, path = world["officer"], world["evaluator"], f"/evaluations/{case['id']}"
    world["officer_2"].post(f"{path}/approve", {}, 404)
    o.post(f"{path}/return", {"comment": "Check the delivery dates again."})
    e = ev.get(path)
    assert e["status"] == "returned" and e["can"]["edit"]
    ev.post(f"{path}/submit", draft(e))
    assert world["supplier"].get("/portal/overview")["evaluations"] == []
    assert o.post(f"{path}/approve", {"comment": "Agreed"})["status"] == "approved"
    assert world["supplier"].get("/portal/overview")["evaluations"] == []  # approved, not yet published
    world["supplier"].get(f"/portal/evaluations/{case['id']}", 404)
    o.post(f"{path}/publish")
    seen = world["supplier"].get(f"/portal/evaluations/{case['id']}")
    assert "evaluator" not in str(seen) and "Agreed" not in str(seen) and seen["feedback"]
    world["supplier_b"].get(f"/portal/evaluations/{case['id']}", 404)


def test_nobody_reviews_their_own_evaluation(world, case):
    a = world["admin"]
    roles = {r["code"]: r["permissions"] for r in a.get("/roles")["roles"]}
    a.put("/roles/procurement_officer/permissions", {"permissions": [*roles["procurement_officer"], "evaluations.score"]})
    try:
        o = world["officer"]
        eid = o.post("/evaluations", {"contract_id": case["contract"], "period_id": world["period"].id, "evaluator_ids": [o.me["id"]], "due_date": str(TODAY)}, 201)["ids"][0]
        o.post(f"/evaluations/{eid}/submit", draft(o.get(f"/evaluations/{eid}")))
        o.post(f"/evaluations/{eid}/approve", {}, 403)
        a.put("/roles/procurement_officer/permissions", {"permissions": roles["procurement_officer"]})
        o.post(f"/evaluations/{eid}/return", {"comment": "Test clean-up"}, 403)
    finally:
        a.put("/roles/procurement_officer/permissions", {"permissions": roles["procurement_officer"]})


def test_supplier_dispute_and_correction(world, case):
    s, o, ev, old = world["supplier"], world["officer"], world["evaluator"], case["id"]
    world["supplier_b"].post("/portal/messages", {"kind": "dispute", "evaluation_id": old, "subject": "Not mine", "message": "Should fail"}, 404)
    did = s.post("/portal/messages", {"kind": "dispute", "evaluation_id": old, "subject": "Delivery 4", "message": "Batch 3 arrived earlier."}, 201)["id"]
    s.post("/portal/messages", {"kind": "dispute", "evaluation_id": old, "subject": "Again", "message": "Second dispute"}, 409)
    s.http.post("/api/documents", data={"owner": "dispute", "owner_id": did, "document_type": "Delivery note"}, files={"file": PDF}).raise_for_status()
    o.post(f"/disputes/{did}/reply", {"status": "answered", "response": "Noted, thank you"}, 422)
    o.post(f"/disputes/{did}/reply", {"status": "upheld", "response": "The delivery note confirms it."})
    new = o.post(f"/evaluations/{old}/correct", {"comment": "Delivery date was recorded wrongly."}, 201)["id"]
    o.post(f"/evaluations/{old}/correct", {"comment": "Second attempt"}, 409)
    assert world["admin"].get(f"/suppliers/{world['suppliers'][0]}/scorecard")["results"] == 1  # original stays in force
    e = ev.get(f"/evaluations/{new}")
    assert e["version"] == 2 and e["correction_reason"]
    ev.post(f"/evaluations/{new}/submit", draft(e, {"on_time_delivery": {"rating": 5, "comment": "Delivery note shows on-time arrival."}}))
    e2 = o.post(f"/evaluations/{new}/approve", {})
    assert o.get(f"/evaluations/{old}")["status"] == "superseded"
    visible = s.get("/portal/overview")["evaluations"]
    assert [x["id"] for x in visible] == [new] and visible[0]["overall_score"] == e2["overall_score"] != 78.94
    card = o.get(f"/suppliers/{world['suppliers'][0]}/scorecard")
    assert card["results"] == 1 and card["scores"]["overall"] == visible[0]["overall_score"]
    trail = [x["action"] for x in world["auditor"].get("/audit?entity_type=evaluation&size=200")["items"]]
    for action in ("evaluation_opened", "evaluation_submitted", "evaluation_returned", "evaluation_approved", "evaluation_published",
                   "evaluation_correction_opened", "evaluation_superseded"):
        assert action in trail


def test_corrective_action_round_trip(world, case):
    body = {"supplier_id": world["suppliers"][0], "contract_id": case["contract"], "title": "Recovery plan", "description": "Send new delivery dates.", "due_date": str(TODAY + timedelta(days=10))}
    world["manager"].post("/corrective-actions", {**body, "supplier_id": world["suppliers"][1]}, 422)
    aid = world["manager"].post("/corrective-actions", body, 201)["id"]
    world["supplier_b"].post(f"/portal/actions/{aid}/respond", {"response": "Not mine to answer"}, 404)
    world["supplier"].post(f"/portal/actions/{aid}/respond", {"response": "Plan attached with new dates."})
    world["officer_2"].post(f"/corrective-actions/{aid}/close", None, 404)
    world["manager"].post(f"/corrective-actions/{aid}/close")
    world["supplier"].post(f"/portal/actions/{aid}/respond", {"response": "Too late now"}, 409)


def test_weights_apply_to_later_evaluations_only(world, case):
    a, before = world["admin"], world["officer"].get(f"/evaluations?status=approved")["items"][0]
    a.put("/settings/dimension_weights", {"value": {"delivery": 50, "quality": 30, "compliance": 21}}, 422)
    a.put("/settings/dimension_weights", {"value": {"delivery": 50, "quality": 30, "compliance": 20}})
    after = world["officer"].get(f"/evaluations/{before['id']}")
    assert after["overall_score"] == before["overall_score"] and after["weights"]["delivery"] == 35
    a.put("/settings/dimension_weights", {"value": {"delivery": 35, "quality": 35, "compliance": 30}})
    for key, bad in (("performance_bands", [{"label": "A", "min": 10}, {"label": "B", "min": 20}]), ("alert_rules", {"deadline_days": 0}),
                     ("email", {"enabled": True, "kinds": ["nope"]}), ("performance_flags", {"high_performer_min": 50, "needs_improvement_below": 70})):
        a.put(f"/settings/{key}", {"value": bad}, 422)
    risk = a.get("/settings")["settings"]["risk_rules"]
    assert a.put("/settings/risk_rules", {"value": risk})["value"] == risk  # what is read can be saved back
    risk["factors"]["late_deliveries"]["points"] = 99
    a.put("/settings/risk_rules", {"value": risk}, 422)


def test_supplier_rules(world):
    o = world["officer"]
    s = o.post("/suppliers", supplier_values(70), 201)
    assert s["supplier_no"].startswith("S360-")
    o.post("/suppliers", supplier_values(71, tin=s["tin"]), 409)
    for bad in ({"tin": "12"}, {"district": "Huye"}, {"category": "Other"}, {"registration_date": str(TODAY + timedelta(days=2))}, {"email": "x"}):
        o.post("/suppliers", supplier_values(72, **bad), 422)
    o.put(f"/suppliers/{s['id']}", supplier_values(70, name="Renamed Supplier"))
    entry = world["auditor"].get("/audit?action=supplier_updated")["items"][0]
    assert entry["old_values"] == {"name": "Test Supplier 70"} and entry["new_values"] == {"name": "Renamed Supplier"}
    o.post(f"/suppliers/{s['id']}/status", {"status": "inactive", "reason": "Closed business"})
    r = o.http.post("/api/contracts", json={"reference": "INACTIVE", "title": "Test", "supplier_id": s["id"], "entity_id": world["entities"][0], "procurement_type": "goods",
                                            "category": "Office supplies and furniture", "amount": 5, "award_date": "2026-01-01", "start_date": "2026-01-01", "expected_end_date": "2027-01-01"})
    assert r.status_code == 422
    assert o.get("/suppliers?status=inactive")["total"] == 1 and o.get("/suppliers?q=%25")["total"] == 0  # % is a character, not a wildcard


def test_contract_rules(world):
    o, m = world["officer"], world["manager"]
    cid = make_contract(world, "RULES-1")
    start = world["period"].start_date
    m.post(f"/contracts/{cid}/deliveries", {"description": "Future", "due_date": str(start), "quantity_ordered": 5, "delivered_date": str(TODAY + timedelta(days=1)), "quantity_delivered": 5}, 422)
    d = m.post(f"/contracts/{cid}/deliveries", {"description": "Batch", "due_date": str(start), "quantity_ordered": 5}, 201)["id"]
    inspection = {"inspected_on": str(TODAY), "quantity_inspected": 5, "quantity_defective": 0, "quantity_rejected": 0, "meets_specification": True}
    m.post(f"/deliveries/{d}/inspections", inspection, 409)
    m.post(f"/deliveries/{d}/receive", {"delivered_date": str(start), "quantity_delivered": 5})
    m.post(f"/deliveries/{d}/inspections", {**inspection, "quantity_inspected": 6}, 422)
    m.post(f"/contracts/{cid}/amendments", {"amended_on": str(TODAY), "reason": "More items needed", "amount_change": 250000, "new_end_date": str(TODAY + timedelta(days=300))}, 201)
    m.post(f"/contracts/{cid}/amendments", {"amended_on": str(TODAY), "reason": "Too large a cut", "amount_change": -9999999}, 422)
    c = o.get(f"/contracts/{cid}")
    assert c["amount"] == 1250000 and c["original_amount"] == 1000000 and c["expected_end_date"] == str(TODAY + timedelta(days=300))
    m.post(f"/contracts/{cid}/costs", {"kind": "delay", "amount": 12500, "incurred_on": str(TODAY), "evidence_reference": "INV-1"}, 201)
    row = o.get(f"/value-for-money?contract_id={cid}")["contracts"][0]
    assert row["cost_growth"] == 25.0 and row["additional_cost_rate"] == 1.0 and row["on_time_rate"] == 100.0
    m.patch(f"/contracts/{cid}", {"title": "Not allowed"}, 403)
    o.patch(f"/contracts/{cid}", {"status": "completed"}, 422)
    o.patch(f"/contracts/{cid}", {"status": "completed", "actual_end_date": str(TODAY)})
    m.post(f"/contracts/{cid}/deliveries", {"description": "Late add", "due_date": str(TODAY), "quantity_ordered": 5}, 409)
    o.patch(f"/contracts/{cid}", {"status": "active"}, 422)
    o.patch(f"/contracts/{cid}", {"status": "active", "reason": "Closed by mistake"})


def test_documents(world, case):
    o, sid = world["officer"], world["suppliers"][0]

    def send(who, file, owner="supplier", owner_id=sid):
        return who.http.post("/api/documents", data={"owner": owner, "owner_id": owner_id, "document_type": "Registration certificate"}, files={"file": file})

    r = send(o, ("../../etc/certificate.pdf", b"%PDF-1.7 hello", "application/pdf"))
    assert r.status_code == 201 and r.json()["filename"] == "certificate.pdf"
    path = f"/documents/{r.json()['id']}/download"
    got = o.get(path)
    assert got.content == b"%PDF-1.7 hello" and got.headers["content-disposition"].startswith("attachment")
    assert world["supplier"].get(path).content
    world["supplier_b"].get(path, 404)
    world["evaluator"].get(path, 403)
    assert send(o, ("page.html", b"<script>", "text/html")).status_code == 422
    assert send(o, ("fake.pdf", b"MZ\x90", "application/pdf")).status_code == 422
    assert send(o, ("big.pdf", b"%PDF-" + b"0" * (10 * 1024 * 1024 + 1), "application/pdf")).status_code == 413
    assert send(world["auditor"], PDF).status_code == 403
    assert send(world["supplier_b"], PDF).status_code == 404
    assert send(world["evaluator"], PDF, "evaluation", case["id"]).status_code == 409  # evidence is frozen after submission


def test_alert_scan_does_not_repeat(world, db):
    first = alerts.scan(db)
    db.commit()
    assert first > 0 and alerts.scan(db) == 0
    db.commit()
    kinds = set(db.scalars(select(Notification.kind)))
    assert {"late_delivery", "missing_document"} <= kinds
    n = world["officer"].get("/notifications")
    assert n["unread"] > 0
    world["officer"].post("/notifications/read", None, 204)
    assert world["officer"].get("/notifications")["unread"] == 0


def test_email_delivery(world, db, monkeypatch):
    sent = []

    class Server:
        def __init__(self, *a, **k): ...
        def __enter__(self): return self
        def __exit__(self, *a): ...
        def starttls(self): ...
        def send_message(self, m): sent.append(m)

    monkeypatch.setattr(alerts.smtplib, "SMTP", Server)
    monkeypatch.setattr(alerts.config, "smtp_host", "mail.example.com")
    world["admin"].put("/settings/email", {"value": {"enabled": True, "kinds": ["late_delivery"]}})
    from app.models import User
    user = db.scalar(select(User).where(User.email == "manager@example.com"))
    alerts.notify(db, [user], "late_delivery", "Late\nBcc: someone", "Body", key="mail-1")
    alerts.notify(db, [user], "evaluation", "Not chosen", key="mail-2")
    db.commit()
    assert alerts.send_queued_email(db) == {"sent": 1, "failed": 0} and alerts.send_queued_email(db)["sent"] == 0
    assert sent[0]["To"] == "manager@example.com" and sent[0]["Bcc"] is None


def test_audit_is_append_only_and_tamper_evident(world, db):
    assert world["auditor"].get("/audit/verify")["intact"]
    for statement in ("UPDATE audit_logs SET summary = 'x'", "DELETE FROM audit_logs", "TRUNCATE audit_logs"):
        with pytest.raises(DBAPIError):
            db.execute(text(statement))
        db.rollback()
    target = db.scalar(select(func.min(AuditLog.id))) + 3
    db.execute(text("ALTER TABLE audit_logs DISABLE TRIGGER USER"))  # what a database owner could do
    db.execute(text("UPDATE audit_logs SET summary = 'tampered' WHERE id = :i"), {"i": target})
    assert audit.verify(db) == {"intact": False, "checked": 3, "first_problem_id": target}
    db.rollback()
    assert audit.verify(db)["intact"]


def test_every_evaluation_is_fully_linked(db):
    columns = Evaluation.__table__.c
    assert not any(columns[c].nullable for c in ("supplier_id", "contract_id", "period_id", "evaluator_id"))
    assert db.scalar(select(func.count()).select_from(EvaluationScore)) > 0


def test_parallel_audit_writes_keep_one_chain(world):
    from concurrent.futures import ThreadPoolExecutor

    def write(i):
        with SessionLocal() as s:
            audit.record(s, None, "parallel", "test", i)
            s.commit()

    with ThreadPoolExecutor(8) as pool:
        list(pool.map(write, range(40)))
    with SessionLocal() as s:
        assert audit.verify(s)["intact"]
