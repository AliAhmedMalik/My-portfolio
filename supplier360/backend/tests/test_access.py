import pytest
from fastapi.testclient import TestClient
from sqlalchemy import select

from app.main import app
from app.models import AuditLog

from .conftest import PASSWORD, Client, make_contract, supplier_values

ROLES = ["admin", "officer", "manager", "evaluator", "auditor", "supplier"]
READ = {
    "/users": {"admin"}, "/roles": {"admin"}, "/settings": {"admin"}, "/audit": {"admin", "auditor"}, "/audit/verify": {"admin", "auditor"},
    "/dashboard": {"admin", "officer", "manager", "evaluator", "auditor"}, "/suppliers": {"admin", "officer", "manager", "evaluator", "auditor"},
    "/contracts": {"admin", "officer", "manager", "evaluator", "auditor"}, "/evaluations": {"admin", "officer", "manager", "evaluator", "auditor"},
    "/ranking": {"admin", "officer", "manager", "evaluator", "auditor"}, "/value-for-money": {"admin", "officer", "manager", "evaluator", "auditor"},
    "/insights": {"admin", "officer", "manager", "evaluator", "auditor"}, "/insights/scoring-consistency": {"admin", "auditor"},
    "/reports": {"admin", "officer", "manager", "auditor"}, "/reports/ranking": {"admin", "officer", "manager", "auditor"},
    "/corrective-actions": {"admin", "officer", "manager", "evaluator", "auditor"}, "/disputes": {"admin", "officer", "manager", "evaluator", "auditor"},
    "/portal/overview": {"supplier"}, "/notifications": set(ROLES), "/meta": set(ROLES),
}
WRITE = {
    "/users": {"admin"}, "/periods": {"admin"}, "/criteria": {"admin"}, "/suppliers": {"admin", "officer"}, "/contracts": {"officer"},
    "/evaluations": {"officer"}, "/corrective-actions": {"officer", "manager"}, "/contracts/1/compliance": {"manager"}, "/contracts/1/breaches": {"manager"},
    "/contracts/1/costs": {"manager"}, "/contracts/1/deliveries": {"officer", "manager"}, "/deliveries/1/inspections": {"manager", "evaluator"},
    "/evaluations/1/submit": {"evaluator"}, "/evaluations/1/approve": {"officer"}, "/evaluations/1/correct": {"officer"},
    "/disputes/1/reply": {"officer"}, "/portal/messages": {"supplier"},
}


@pytest.mark.parametrize("path", READ)
def test_read_matrix(world, path):
    for role in ROLES:
        assert (world[role].http.get(f"/api{path}").status_code == 200) == (role in READ[path]), role
    assert TestClient(app).get(f"/api{path}").status_code == 401


@pytest.mark.parametrize("path", WRITE)
def test_write_matrix(world, path):
    for role in ROLES:  # an empty body is rejected later (422), so anything but 403 means the role check passed
        status = world[role].http.post(f"/api{path}", json={}).status_code
        assert (status == 403) == (role not in WRITE[path]), f"{role}: {status}"


def test_lockout_and_neutral_message(world):
    http = TestClient(app)
    for _ in range(5):
        r = http.post("/api/auth/login", json={"email": "evaluator_b@example.com", "password": "wrong"})
        assert r.status_code == 401
    good = http.post("/api/auth/login", json={"email": "evaluator_b@example.com", "password": PASSWORD})
    unknown = http.post("/api/auth/login", json={"email": "nobody@example.com", "password": "wrong"})
    assert good.status_code == 401 and good.json() == unknown.json()
    uid = next(u["id"] for u in world["admin"].get("/users") if u["email"] == "evaluator_b@example.com")
    new = world["admin"].post(f"/users/{uid}/reset-password")["temporary_password"]
    c = Client("evaluator_b@example.com", new)
    assert c.me["must_change_password"]
    c.get("/dashboard", 403)
    c.post("/auth/change-password", {"current_password": new, "new_password": "short"}, 422)
    c.post("/auth/change-password", {"current_password": new, "new_password": PASSWORD + "x"})
    c.get("/dashboard")


def test_cookie_requests_need_the_csrf_header(world):
    http = TestClient(app)
    r = http.post("/api/auth/login", json={"email": "admin@example.com", "password": PASSWORD})
    cookie = r.headers["set-cookie"].lower()
    assert "httponly" in cookie and "samesite=strict" in cookie
    assert http.post("/api/suppliers", json=supplier_values(50)).status_code == 403


def test_bearer_token_and_logout_ends_sessions(world):
    http = TestClient(app)
    token = http.post("/api/auth/token", data={"username": "auditor@example.com", "password": PASSWORD}).json()["access_token"]
    auth = {"Authorization": f"Bearer {token}"}
    assert http.get("/api/audit", headers=auth).status_code == 200
    assert http.post("/api/auth/logout", headers=auth).status_code == 204
    assert http.get("/api/audit", headers=auth).status_code == 401
    assert http.get("/api/audit", headers={"Authorization": "Bearer x.y.z"}).status_code == 401
    world["auditor"] = Client("auditor@example.com")


def test_user_lifecycle(world):
    a = world["admin"]
    body = {"email": "New.Person@example.com", "full_name": "New Person", "role": "evaluator", "entity_id": world["entities"][0]}
    made = a.post("/users", body, 201)
    a.post("/users", {**body, "email": "new.person@example.com"}, 409)
    a.post("/users", {**body, "email": "x@example.com", "role": "supplier"}, 422)
    person = Client("new.person@example.com", made["temporary_password"])
    a.patch(f"/users/{made['id']}", {"is_active": False})
    person.get("/auth/me", 401)
    a.patch(f"/users/{a.me['id']}", {"is_active": False}, 409)
    a.patch(f"/users/{a.me['id']}", {"role": "auditor"}, 409)  # the last administrator stays
    roles = {r["code"]: r["permissions"] for r in a.get("/roles")["roles"]}
    a.put("/roles/admin/permissions", {"permissions": [p for p in roles["admin"] if p != "users.manage"]}, 409)
    a.put("/roles/evaluator/permissions", {"permissions": ["portal.access"]}, 422)
    a.put("/roles/evaluator/permissions", {"permissions": [p for p in roles["evaluator"] if p != "insights.view"]})
    world["evaluator"].get("/insights", 403)
    a.put("/roles/evaluator/permissions", {"permissions": roles["evaluator"]})
    world["evaluator"].get("/insights")


def test_no_password_reaches_the_audit_trail(world, db):
    text = " ".join(str((x.old_values, x.new_values, x.summary)) for x in db.scalars(select(AuditLog)))
    assert "argon2" not in text and PASSWORD not in text


def test_sensitive_supplier_fields_are_hidden(world):
    sid = world["suppliers"][0]
    assert world["officer"].get(f"/suppliers/{sid}")["tin"]
    for role in ("evaluator", "manager"):
        s = world[role].get(f"/suppliers/{sid}")
        assert s["tin"] is s["email"] is s["phone"] is None and s["sensitive_hidden"]
        assert world[role].get("/suppliers?q=100000001")["total"] == 0  # hidden fields cannot be searched either


def test_institutions_are_separated(world):
    cid = make_contract(world, "SCOPE-1")
    other = world["officer_2"]
    other.get(f"/contracts/{cid}", 404)
    other.patch(f"/contracts/{cid}", {"title": "Changed"}, 404)
    assert other.get("/contracts?q=SCOPE-1")["total"] == 0
    assert other.get(f"/contracts?entity_id={world['entities'][0]}")["total"] == 0
    assert other.get(f"/value-for-money?entity_id={world['entities'][0]}")["summary"]["contracts"] == 0
    other.get(f"/documents?owner=contract&owner_id={cid}", 403)
    make_contract(world, "SCOPE-2", who="officer", entity=0)
    r = other.http.post("/api/contracts", json={"reference": "SCOPE-3", "title": "Other", "supplier_id": world["suppliers"][0], "entity_id": world["entities"][0],
                                                "procurement_type": "goods", "category": "Office supplies and furniture", "amount": 5, "award_date": "2026-01-01",
                                                "start_date": "2026-01-01", "expected_end_date": "2027-01-01"})
    assert r.status_code == 403


def test_security_headers():
    r = TestClient(app).get("/api/health")
    assert r.headers["x-content-type-options"] == "nosniff" and "frame-ancestors 'none'" in r.headers["content-security-policy"]


def test_production_refuses_unsafe_settings():
    from app.config import INSECURE_SECRET, Config
    for bad in ({"secret_key": INSECURE_SECRET, "cookie_secure": True}, {"secret_key": "x" * 40, "cookie_secure": False}):
        with pytest.raises(RuntimeError):
            Config(environment="production", **bad).check()
    Config(environment="production", secret_key="x" * 40, cookie_secure=True).check()
