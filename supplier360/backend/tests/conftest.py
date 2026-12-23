"""Tests run against a real PostgreSQL database (TEST_DATABASE_URL). Its schema is dropped and rebuilt for each test module."""
import os
import tempfile

TEST_URL = os.environ.get("TEST_DATABASE_URL", "postgresql+psycopg://supplier360:supplier360@localhost:5432/supplier360_test")
if "test" not in TEST_URL.rsplit("/", 1)[-1]:
    raise RuntimeError("The test database name must contain 'test', because its contents are deleted.")
os.environ.update(DATABASE_URL=TEST_URL, UPLOAD_DIR=tempfile.mkdtemp(), ALERT_INTERVAL_MINUTES="0", ANTHROPIC_API_KEY="", SMTP_HOST="",
                  ENVIRONMENT="test", SECRET_KEY="test-only-secret-key-with-enough-length", COOKIE_SECURE="false")

from datetime import date, timedelta  # noqa: E402
from pathlib import Path  # noqa: E402

import pytest  # noqa: E402
from alembic import command  # noqa: E402
from alembic.config import Config as AlembicConfig  # noqa: E402
from fastapi.testclient import TestClient  # noqa: E402
from sqlalchemy import select, text  # noqa: E402

from app import bootstrap, demo  # noqa: E402
from app.db import SessionLocal, engine  # noqa: E402
from app.main import app  # noqa: E402
from app.models import EvaluationPeriod, ProcuringEntity, Role, Supplier, User  # noqa: E402
from app.security import hash_password  # noqa: E402

PASSWORD = "Test-Password-123"
_HASH = hash_password(PASSWORD)
TODAY = date.today()


@pytest.fixture(scope="module", autouse=True)
def fresh_database():
    engine.dispose()
    with engine.begin() as c:
        c.execute(text("DROP SCHEMA public CASCADE"))
        c.execute(text("CREATE SCHEMA public"))
    cfg = AlembicConfig(str(Path(__file__).parents[1] / "alembic.ini"))
    cfg.set_main_option("script_location", str(Path(__file__).parents[1] / "alembic"))
    command.upgrade(cfg, "head")
    yield
    engine.dispose()


@pytest.fixture
def db():
    with SessionLocal() as session:
        yield session


class Client:
    """A signed-in browser-like client."""

    def __init__(self, email: str, password: str = PASSWORD):
        self.http = TestClient(app, headers={"X-Requested-With": "fetch"})
        r = self.http.post("/api/auth/login", json={"email": email, "password": password})
        assert r.status_code == 200, r.text
        self.me = r.json()

    def call(self, method: str, path: str, expect: int = 200, **kw):
        r = self.http.request(method, f"/api{path}", **kw)
        assert r.status_code == expect, f"{method} {path}: {r.status_code} {r.text[:600]}"
        return r.json() if r.content and "json" in r.headers.get("content-type", "") else r

    def get(self, path, expect=200, **kw):
        return self.call("GET", path, expect, **kw)

    def post(self, path, json=None, expect=200, **kw):
        return self.call("POST", path, expect, json=json, **kw)

    def put(self, path, json=None, expect=200):
        return self.call("PUT", path, expect, json=json)

    def patch(self, path, json=None, expect=200):
        return self.call("PATCH", path, expect, json=json)


def supplier_values(n: int, **kw) -> dict:
    return {"name": f"Test Supplier {n}", "registration_number": f"REG-{n}", "tin": f"{100000000 + n}", "contact_person": "Test Contact",
            "email": f"s{n}@example.com", "phone": "+250 788 000 000", "address": "KG 1 St", "province": "Kigali City", "district": "Gasabo",
            "sector": "Remera", "category": "Office supplies and furniture", "goods_services": "Paper", "registration_date": "2020-01-01", **kw}


@pytest.fixture(scope="module")
def world(fresh_database):
    """Two institutions, every role, two suppliers and signed-in clients."""
    with SessionLocal() as db:
        bootstrap.run(db)
        entities = [ProcuringEntity(code=f"E{i}", name=f"Institution {i}") for i in (1, 2)]
        suppliers = [Supplier(supplier_no=f"T-{i}", **{**supplier_values(i), "registration_date": date(2020, 1, 1)}) for i in (1, 2)]
        db.add_all([*entities, *suppliers])
        db.flush()
        roles = {r.code: r for r in db.scalars(select(Role))}
        people = [("admin", "admin", None, None), ("officer", "procurement_officer", 0, None), ("manager", "contract_manager", 0, None),
                  ("evaluator", "evaluator", 0, None), ("evaluator_b", "evaluator", 0, None), ("auditor", "auditor", None, None),
                  ("supplier", "supplier", None, 0), ("supplier_b", "supplier", None, 1), ("officer_2", "procurement_officer", 1, None)]
        for name, role, e, s in people:
            db.add(User(email=f"{name}@example.com", full_name=f"{name} user", role=roles[role], password_hash=_HASH, must_change_password=False,
                        entity_id=entities[e].id if e is not None else None, supplier_id=suppliers[s].id if s is not None else None))
        db.commit()
        closed = db.scalar(select(EvaluationPeriod).where(EvaluationPeriod.end_date < TODAY).order_by(EvaluationPeriod.end_date.desc()))
        w = {"entities": [e.id for e in entities], "suppliers": [s.id for s in suppliers], "period": closed}
    for name, *_ in people:
        w[name] = Client(f"{name}@example.com")
    return w


def make_contract(world, reference: str, who: str = "officer", entity: int = 0, **kw) -> int:
    start = world["period"].start_date
    body = {"reference": reference, "title": "Test supply contract", "supplier_id": world["suppliers"][0], "entity_id": world["entities"][entity],
            "procurement_type": "goods", "category": "Office supplies and furniture", "amount": "1000000.00", "award_date": str(start - timedelta(days=5)),
            "start_date": str(start), "expected_end_date": str(TODAY + timedelta(days=200)), **kw}
    return world[who].post("/contracts", body, 201)["id"]


@pytest.fixture(scope="module")
def demo_world(fresh_database):
    with SessionLocal() as db:
        demo.load(db)
        db.commit()
    return {name: Client(f"{name}@example.com", demo.PASSWORD) for name in ("admin", "officer", "evaluator", "auditor", "supplier")}
