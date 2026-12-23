"""DEMO DATA. Every institution, supplier, person, contract and result below is invented for testing and teaching."""
import hashlib
import io
import random
import secrets
from datetime import UTC, date, datetime, time, timedelta
from decimal import Decimal

from reportlab.pdfgen.canvas import Canvas
from sqlalchemy import select
from sqlalchemy.orm import Session

from . import alerts, bootstrap, evidence, insights
from .audit import record
from .config import config
from .models import (
    AdditionalCost, Amendment, Breach, ComplianceAssessment, Contract, CorrectiveAction, Criterion, Delivery, Dispute, Document, Evaluation,
    EvaluationPeriod, EvaluationScore, Inspection, Milestone, ProcuringEntity, PurchaseOrder, QualityAssessment, Role, Supplier, User,
)
from .scoring import DIMENSIONS, Item, calculate, classify
from .security import hash_password
from .settings_store import get_setting, put_setting

PASSWORD = "Demo-Rwanda-2028"
ACCOUNTS = [  # email, name, role, institution index
    ("admin@example.com", "Aline Demo-Admin", "admin", None),
    ("officer@example.com", "Bosco Demo-Officer", "procurement_officer", 0),
    ("manager@example.com", "Claire Demo-Manager", "contract_manager", 0),
    ("evaluator@example.com", "David Demo-Evaluator", "evaluator", 0),
    ("auditor@example.com", "Esther Demo-Auditor", "auditor", None),
    ("supplier@example.com", "Felix Demo-Supplier", "supplier", None),
    ("evaluator2@example.com", "Grace Demo-Evaluator", "evaluator", 0),
    ("officer.hospital@example.com", "Henri Demo-Officer", "procurement_officer", 1),
    ("manager.hospital@example.com", "Irene Demo-Manager", "contract_manager", 1),
    ("evaluator.hospital@example.com", "Jules Demo-Evaluator", "evaluator", 1),
    ("officer.district@example.com", "Keza Demo-Officer", "procurement_officer", 2),
    ("manager.district@example.com", "Leon Demo-Manager", "contract_manager", 2),
    ("evaluator.district@example.com", "Marie Demo-Evaluator", "evaluator", 2),
]
ENTITIES = [("DEMO-MIN", "Demo Ministry of Services", "Ministry", "Gasabo"), ("DEMO-HOS", "Demo District Hospital", "Hospital", "Huye"),
            ("DEMO-DIS", "Demo District Administration", "District", "Musanze")]
# name, category, province, district, sector, what they sell, ability (0-1), change per quarter
SUPPLIERS = [
    ("Umucyo Stationers (DEMO)", "Office supplies and furniture", "Kigali City", "Nyarugenge", "Nyarugenge", "Stationery, toner and office furniture", .90, .010),
    ("Inzira Tech Solutions (DEMO)", "ICT equipment and services", "Kigali City", "Gasabo", "Kacyiru", "Laptops, printers and network equipment", .82, .025),
    ("Ubuzima Medical Supply (DEMO)", "Medical supplies and equipment", "Southern Province", "Huye", "Ngoma", "Consumables, reagents and small equipment", .93, .000),
    ("Volcano Builders (DEMO)", "Construction and civil works", "Northern Province", "Musanze", "Muhoza", "Building and road rehabilitation works", .72, -.055),
    ("Akeza Catering (DEMO)", "Food and catering", "Kigali City", "Kicukiro", "Niboye", "Catering for meetings and institutions", .80, .010),
    ("Isuku Facility Services (DEMO)", "Cleaning and security services", "Kigali City", "Gasabo", "Remera", "Cleaning and waste collection", .86, .005),
    ("Lake Kivu Logistics (DEMO)", "Transport and logistics", "Western Province", "Rubavu", "Gisenyi", "Freight and vehicle hire", .50, -.010),
    ("Imbuto Agro Inputs (DEMO)", "Agricultural inputs", "Eastern Province", "Nyagatare", "Nyagatare", "Seed, fertiliser and tools", .66, .045),
    ("Hillside Printers (DEMO)", "Printing and publishing", "Southern Province", "Muhanga", "Nyamabuye", "Forms, reports and signage", .76, -.010),
    ("Muganga Equipment (DEMO)", "Medical supplies and equipment", "Kigali City", "Kicukiro", "Gikondo", "Hospital beds and diagnostic equipment", .60, -.030),
    ("Savanna Office Furniture (DEMO)", "Office supplies and furniture", "Eastern Province", "Rwamagana", "Kigabiro", "Desks, chairs and shelving", .70, .015),
    ("Nyungwe Consulting (DEMO)", "Consultancy services", "Kigali City", "Gasabo", "Kimihurura", "Training and advisory services", .88, .000),
    ("Izuba Energy (DEMO)", "Energy and utilities", "Eastern Province", "Bugesera", "Nyamata", "Solar systems and generators", .74, .020),
    ("Ikoranabuhanga Systems (DEMO)", "ICT equipment and services", "Northern Province", "Gicumbi", "Byumba", "Software support and computer repair", .58, .000),
    ("New Horizon Traders (DEMO)", "Office supplies and furniture", "Western Province", "Karongi", "Bwishyura", "General office supplies", .75, .000),
]
# supplier, institution, type, title, amount in million RWF, quarters running before the current one, end offset in days
CONTRACTS = [
    (0, 0, "goods", "Office stationery framework", 48, 5, 190), (1, 0, "goods", "Laptops and printers for regional offices", 210, 4, 95),
    (4, 0, "services", "Catering for national workshops", 62, 4, 20), (5, 0, "services", "Cleaning of head office buildings", 84, 5, 190),
    (6, 0, "services", "Transport of materials to districts", 95, 5, 40), (8, 0, "goods", "Printing of public service forms", 37, 4, -12),
    (11, 0, "services", "Procurement training programme", 55, 3, 80), (10, 0, "goods", "Furniture for new offices", 73, 3, 120),
    (13, 0, "services", "Maintenance of computer equipment", 41, 5, 60), (2, 1, "goods", "Medical consumables framework", 180, 5, 190),
    (9, 1, "goods", "Hospital beds and monitors", 260, 4, -25), (5, 1, "services", "Hospital cleaning and waste handling", 76, 4, 150),
    (4, 1, "services", "Patient meals", 118, 5, 100), (12, 1, "goods", "Backup solar power system", 145, 3, 70),
    (0, 1, "goods", "Patient record stationery", 22, 3, 25), (3, 2, "works", "Rehabilitation of feeder roads", 640, 5, 45),
    (3, 2, "works", "Construction of a classroom block", 380, 4, 130), (7, 2, "goods", "Seed and fertiliser distribution", 156, 5, 160),
    (6, 2, "services", "Relief goods transport", 58, 3, 90), (12, 2, "goods", "Street lighting equipment", 132, 4, 110),
    (1, 2, "goods", "Tablets for sector offices", 88, 3, 140), (14, 2, "goods", "Office supplies for sectors", 19, 0, 200),
]
ITEMS = {"goods": ("consignment", "units"), "services": ("service cycle", "service days"), "works": ("work section", "metres")}


def _moment(day: date, hour: int = 10) -> datetime:
    return datetime.combine(min(day, date.today()), time(hour), UTC)


def _certificate(title: str, name: str) -> bytes:
    buffer = io.BytesIO()
    c = Canvas(buffer)
    c.setFont("Helvetica-Bold", 18)
    c.drawString(72, 760, "DEMO DATA - not a real document")
    c.setFont("Helvetica", 13)
    c.drawString(72, 725, title)
    c.drawString(72, 700, name)
    c.save()
    return buffer.getvalue()


def load(db: Session) -> None:
    if db.scalar(select(Supplier.id).limit(1)):
        raise RuntimeError("The database already contains suppliers. Load demo data into an empty database only.")
    rng, today = random.Random(360), date.today()
    bootstrap.run(db)
    put_setting(db, "system", {"organisation": "Supplier360 Rwanda", "demo_data": True})

    entities = [ProcuringEntity(code=c, name=n, entity_type=t, district=d, is_demo=True) for c, n, t, d in ENTITIES]
    db.add_all(entities)
    suppliers = []
    for i, (name, category, province, district, sector, goods, _, _) in enumerate(SUPPLIERS, 1):
        suppliers.append(Supplier(
            supplier_no=f"DEMO-{i:03d}", name=name, registration_number=f"DEMO-REG-{i:04d}", tin=f"9990{i:05d}", contact_person=f"Demo Contact {i}",
            email=f"supplier{i}@example.com", phone=f"+250 700 000 {i:03d}", address=f"KG {i} Demo Street", province=province, district=district,
            sector=sector, category=category, goods_services=goods, registration_date=today - timedelta(days=700 + 40 * i), is_demo=True))
    db.add_all(suppliers)
    db.flush()
    roles, hashed = {r.code: r for r in db.scalars(select(Role))}, hash_password(PASSWORD)
    users = {}
    for email, name, role, entity in ACCOUNTS:
        users[email] = User(email=email, full_name=name, role=roles[role], password_hash=hashed, must_change_password=False, is_demo=True,
                            entity_id=entities[entity].id if entity is not None else None, supplier_id=suppliers[3].id if role == "supplier" else None)
    db.add_all(users.values())
    db.flush()

    def team(entity: int, role: str) -> list[User]:
        return [users[e] for e, _, r, i in ACCOUNTS if r == role and i == entity]

    for i, s in enumerate(suppliers):
        for kind in ("Registration certificate", "Tax clearance certificate"):
            if (i, kind) in ((6, "Tax clearance certificate"), (13, "Tax clearance certificate"), (9, "Registration certificate")):
                continue
            data, key = _certificate(kind, s.name), secrets.token_hex(24)
            config.upload_dir.mkdir(parents=True, exist_ok=True)
            (config.upload_dir / key).write_bytes(data)
            db.add(Document(supplier_id=s.id, document_type=kind, filename=f"DEMO {kind}.pdf", content_type="application/pdf", size=len(data),
                            sha256=hashlib.sha256(data).hexdigest(), storage_key=key, uploaded_by_id=users["officer@example.com"].id))

    periods = list(db.scalars(select(EvaluationPeriod).order_by(EvaluationPeriod.start_date)))
    now = next(i for i, p in enumerate(periods) if p.start_date <= today <= p.end_date)
    contracts: list[tuple[Contract, int, int]] = []
    for n, (si, ei, kind, title, million, back, end) in enumerate(CONTRACTS, 1):
        officer, manager = team(ei, "procurement_officer")[0], team(ei, "contract_manager")[0]
        first = max(0, now - back)
        start = periods[first].start_date + timedelta(days=rng.randint(0, 8))
        amount, finish = Decimal(million) * 1_000_000, today + timedelta(days=end)
        c = Contract(reference=f"DEMO/{ENTITIES[ei][0][5:]}/{start.year}/{n:03d}", title=title, supplier_id=suppliers[si].id, entity_id=entities[ei].id,
                     description=f"{title}. Invented contract for demonstration.", procurement_type=kind, category=SUPPLIERS[si][1], original_amount=amount,
                     amount=amount, award_date=start - timedelta(days=20), start_date=start, original_end_date=finish, expected_end_date=finish,
                     officer_id=officer.id, manager_id=manager.id, is_demo=True)
        db.add(c)
        db.flush()
        record(db, officer, "contract_created", "contract", c.id, summary=f"{c.reference} (demo data)", new={"amount": amount, "supplier": suppliers[si].name})
        contracts.append((c, si, first))
        po = PurchaseOrder(contract_id=c.id, po_number=f"DEMO-PO-{n:04d}", description=title, order_date=start, amount=amount / 4)
        db.add(po)
        db.flush()
        item, unit = ITEMS[kind]
        for q in range(first, now + 1):
            p = periods[q]
            ability = max(.15, min(.97, SUPPLIERS[si][6] + SUPPLIERS[si][7] * (q - now + 2) + rng.uniform(-.05, .05)))
            step = 80 // 3
            for k in range(3):
                due = p.start_date + timedelta(days=12 + k * step + rng.randint(0, 6))
                if due < start or due > today + timedelta(days=45):
                    continue
                late = rng.random() > ability + .04
                delay = rng.randint(2, 6 + round(34 * (1 - ability))) if late else -rng.randint(0, 3)
                arrived = max(due + timedelta(days=delay), start)
                ordered = Decimal(rng.randrange(80, 600, 20))
                short = rng.random() > ability + .08
                quantity = (ordered * Decimal(str(round(rng.uniform(.72, .95), 2)))).quantize(Decimal(1)) if short else ordered
                came = arrived <= today
                d = Delivery(contract_id=c.id, purchase_order_id=po.id, description=f"{item.capitalize()} {q - first + 1}.{k + 1}", unit=unit, due_date=due,
                             delivered_date=arrived if came else None, quantity_ordered=ordered, quantity_delivered=quantity if came else 0, recorded_by_id=manager.id)
                db.add(d)
                db.flush()
                if came:
                    poor = rng.random() > ability + .06
                    checked = max(Decimal(20), (quantity / 4).quantize(Decimal(1)))
                    bad = Decimal(rng.randint(2, 3 + round(18 * (1 - ability)))) if poor else Decimal(rng.choice([0, 0, 0, 1]))
                    db.add(Inspection(delivery_id=d.id, inspected_on=min(today, arrived + timedelta(days=1)), quantity_inspected=checked, quantity_defective=bad,
                                      quantity_rejected=bad if poor else 0, meets_specification=not poor, inspector_id=manager.id,
                                      notes="Items outside the specification were returned." if poor else ""))
            middle = p.start_date + timedelta(days=60)
            for title_, kind_, offset in ((f"Quarterly progress report {q - first + 1}", "obligation", 55), (f"Stage {q - first + 1} completed", "milestone", 75)):
                due = p.start_date + timedelta(days=offset)
                done = due + timedelta(days=rng.randint(1, 15) if rng.random() > ability + .05 else -rng.randint(0, 5))
                db.add(Milestone(contract_id=c.id, kind=kind_, title=title_, due_date=due, completed_date=done if done <= today else None,
                                 verified_by_id=manager.id if done <= today else None))
            if middle > today:
                continue
            if kind != "goods":
                rating = max(1, min(5, round(ability * 5 + rng.uniform(-.5, .4))))
                db.add(QualityAssessment(contract_id=c.id, assessed_on=middle, subject=f"{title}, quarter {q - first + 1}", rating=rating, assessor_id=manager.id,
                                         findings="Work meets the agreed standard." if rating >= 4 else "Several points need correction before the next stage."))
            for area, requirement in (("terms", "Contract conditions observed"), ("documentation", "Delivery notes and invoices submitted"),
                                      ("specification", "Agreed scope respected"), ("legal", "Tax and labour obligations confirmed")):
                roll = rng.random()
                result = "compliant" if roll < ability + .08 else "partial" if roll < ability + .2 else "non_compliant"
                db.add(ComplianceAssessment(contract_id=c.id, area=area, requirement=requirement, result=result, assessed_on=middle, assessor_id=manager.id))
            if ability < .62 and rng.random() < .5:
                db.add(AdditionalCost(contract_id=c.id, kind=rng.choice(["delay", "rework", "replacement"]), amount=(amount * Decimal(str(round(rng.uniform(.003, .012), 4)))),
                                      incurred_on=middle, evidence_reference=f"DEMO-COST-{c.id}-{q}", description="Invented cost for demonstration.", recorded_by_id=manager.id))
            if ability < .5 and rng.random() < .4:
                db.add(Breach(contract_id=c.id, occurred_on=middle, severity=rng.choice(["minor", "minor", "major"]), description="Agreed delivery plan not followed.",
                              resolved_on=middle + timedelta(days=25) if rng.random() < .5 and middle + timedelta(days=25) <= today else None, recorded_by_id=manager.id))
    road = contracts[15][0]
    extended = road.expected_end_date + timedelta(days=60)
    db.add(Amendment(contract_id=road.id, number=1, amended_on=today - timedelta(days=50), reason="Additional drainage works after heavy rain (demo).",
                     amount_change=Decimal(38_000_000), new_end_date=extended, recorded_by_id=road.manager_id))
    road.amount, road.expected_end_date = road.amount + 38_000_000, extended
    done = contracts[14][0]  # one completed contract
    done.expected_end_date = done.original_end_date = done.actual_end_date = today - timedelta(days=3)
    done.status = "completed"
    db.flush()

    # Evaluations are scored from the generated records, with small differences between evaluators.
    criteria = list(db.scalars(select(Criterion).order_by(Criterion.position)))
    weights, bands, rules = (get_setting(db, k) for k in ("dimension_weights", "performance_bands", "rating_rules"))
    latest: list[Evaluation] = []
    for c, si, first in contracts:
        ei = entities.index(c.entity)
        evaluators, officer = team(ei, "evaluator"), team(ei, "procurement_officer")[0]
        for q in range(first, now + 1):
            p = periods[q]
            if q == now - 1 and c.reference.endswith(("/009", "/013", "/019")):
                continue  # left without an evaluation, so the missing-evaluation alert has something to report
            hints = evidence.collect(db, c, p)
            for who, u in enumerate(evaluators):
                if (who == 1 and (q + c.id) % 2) or (q == now and (c.id + who) % 3):
                    continue
                submitted_on = p.end_date + timedelta(days=5 + who)
                e = Evaluation(supplier_id=c.supplier_id, contract_id=c.id, period_id=p.id, evaluator_id=u.id, initiated_by_id=officer.id,
                               due_date=max(p.end_date + timedelta(days=14), today + timedelta(days=5)) if q == now else p.end_date + timedelta(days=14))
                db.add(e)
                db.flush()
                if q == now:
                    record(db, officer, "evaluation_opened", "evaluation", e.id, summary=f"{c.reference}, {p.name} (demo data)")
                    continue
                items = []
                for k in criteria:
                    hint = hints.get(k.code)
                    # The second ministry evaluator is slightly generous on purpose, so the consistency check has a signal.
                    drift = (1 if rng.random() < .62 else 0) if who == 1 else rng.choice([0] * 8 + [1, -1])
                    rating = max(1, min(5, hint["rating"] + drift)) if hint else None
                    e.scores.append(EvaluationScore(criterion_id=k.id, rating=rating, not_applicable=hint is None, suggested_rating=hint["rating"] if hint else None,
                                                    evidence=hint, comment="" if hint else "No activity of this type in the period."))
                    items.append(Item(k.dimension, k.weight, rating))
                db.flush()
                result = calculate(items, weights)
                for d in (*DIMENSIONS, "overall"):
                    setattr(e, f"{d}_score", result[d])
                e.classification = classify(result["overall"], bands)
                e.method_snapshot = {"weights": weights, "criteria": {k.code: float(k.weight) for k in criteria}, "bands": bands, "rating_rules": rules}
                e.comments = "Ratings follow the delivery, inspection and compliance records of the period."
                e.supplier_feedback = "Thank you for your work this quarter. Please review the criteria rated 3 or lower and tell us what you plan to change."
                e.submitted_at, e.status = _moment(submitted_on), "submitted"
                record(db, u, "evaluation_submitted", "evaluation", e.id, summary=f"{c.reference}, {p.name}: {e.overall_score} (demo data)", new=result)
                if q == now - 1 and c.id % 7 == 1:
                    continue  # waits for review
                e.reviewed_by_id, e.reviewed_at, e.status = officer.id, _moment(submitted_on + timedelta(days=4)), "approved"
                e.published_at = e.reviewed_at
                record(db, officer, "evaluation_approved", "evaluation", e.id, summary=f"{c.reference}, {p.name}: {e.overall_score} (demo data)",
                       old={"status": "submitted"}, new={"status": "approved", "published": True})
                if q == now - 1:
                    latest.append(e)
    db.flush()

    for e in sorted(latest, key=lambda x: x.overall_score)[:5]:
        closed = e.id % 3 == 0
        db.add(CorrectiveAction(supplier_id=e.supplier_id, contract_id=e.contract_id, evaluation_id=e.id, title="Submit a delivery recovery plan",
                                description="Explain the causes of the late deliveries and give new dates for the coming quarter.",
                                due_date=today + timedelta(days=rng.choice([-9, 6, 18])), status="closed" if closed else "open",
                                closed_on=today - timedelta(days=2) if closed else None, created_by_id=e.initiated_by_id))
    own = next((e for e in reversed(latest) if e.supplier_id == suppliers[3].id), None)
    if own:
        db.add(Dispute(supplier_id=own.supplier_id, evaluation_id=own.id, kind="clarification", subject="Which deliveries were counted as late?",
                       message="Please share the dates used for the on-time delivery criterion so that we can check them against our records.",
                       raised_by_id=users["supplier@example.com"].id))
    record(db, None, "demo_data_loaded", "system", summary="Invented demonstration records were created")
    db.flush()
    insights.refresh(db)
    alerts.scan(db)
