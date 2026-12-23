from types import SimpleNamespace

import pytest
from sqlalchemy import select

from app import analytics, demo, insights, llm
from app.models import Insight, Supplier
from app.settings_store import DEFAULTS


def test_demo_data_is_labelled(demo_world, db):
    assert demo_world["admin"].get("/meta")["demo_data"] is True
    assert all(s.is_demo and "(DEMO)" in s.name for s in db.scalars(select(Supplier)))
    with pytest.raises(RuntimeError):
        demo.load(db)


def test_dashboard_adds_up(demo_world):
    d = demo_world["admin"].get("/dashboard")
    t = d["totals"]
    ranking = demo_world["admin"].get("/ranking")["items"]
    assert t["evaluated"] == len(ranking) == sum(x["count"] for x in d["distribution"])
    # The dashboard sends only the top of the ranking, so the averages must cover every supplier.
    by = t["average_by_dimension"]
    assert all(by[d] == pytest.approx(sum(r[d] for r in ranking) / len(ranking), abs=.01) for d in by)
    assert .35 * by["delivery"] + .35 * by["quality"] + .3 * by["compliance"] == pytest.approx(t["average_score"], abs=.05)
    assert t["average_score"] == pytest.approx(sum(r["overall"] for r in ranking) / len(ranking), abs=.01)
    assert t["deliveries_due"] == sum(m["on_time"] + m["late"] for m in d["monthly_deliveries"])
    assert t["late_rate"] == pytest.approx(100 * t["late_deliveries"] / t["deliveries_due"], abs=.06)
    assert t["high_performing"] == sum(r["overall"] >= 80 for r in ranking)


def test_filters_narrow_results(demo_world):
    a = demo_world["admin"]
    period = next(p for p in a.get("/periods") if p["name"].endswith("Q1"))
    everything, one = a.get("/dashboard")["totals"], a.get(f"/dashboard?period_id={period['id']}")
    assert 0 < one["totals"]["deliveries_due"] < everything["deliveries_due"] and [x["period_id"] for x in one["trend"]] == [period["id"]]
    category = a.get("/dashboard?category=Food and catering")["totals"]
    assert category["suppliers"] == category["evaluated"] == 1
    entity = demo_world["officer"].me["entity"]["id"]
    assert demo_world["officer"].get("/dashboard")["totals"] == a.get(f"/dashboard?entity_id={entity}")["totals"]


def test_ranking_order_and_minimum(demo_world):
    a = demo_world["admin"]
    r = a.get("/ranking?sort=quality")["items"]
    scores = [x["quality"] for x in r if x["comparable"]]
    assert scores == sorted(scores, reverse=True)
    period = a.get("/periods")
    single = a.get(f"/ranking?category=Consultancy services&period_id={period[-1]['id']}")["items"]
    assert all(x["rank"] is None for x in single if x["results"] < 2)


def test_comparison_uses_shared_periods(demo_world):
    a = demo_world["admin"]
    ids = [r["supplier_id"] for r in a.get("/ranking")["items"][:2]]
    c = a.get("/compare", params={"supplier_ids": ids})
    assert len(c["items"]) == 2 and c["shared_periods"]
    assert any("different categories" in w for w in c["warnings"])
    a.get(f"/compare?supplier_ids={ids[0]}&supplier_ids={ids[0]}", 422)


def test_scorecard_and_pdf(demo_world, db):
    for s in db.scalars(select(Supplier)):
        card = demo_world["officer"].get(f"/suppliers/{s.id}/scorecard")
        assert card["risk"]["score"] == pytest.approx(sum(f["points"] for f in card["risk"]["factors"]), abs=.05)
        assert demo_world["officer"].get(f"/suppliers/{s.id}/scorecard.pdf").content.startswith(b"%PDF")
    new = demo_world["officer"].get("/suppliers/15/scorecard")
    assert new["scores"]["overall"] is None and new["trend"] == [] and new["prediction"] is None


def test_risk_levels_follow_the_thresholds(db):
    rules = DEFAULTS["risk_rules"]
    for f in insights.load_facts(db).values():
        r = insights.risk(f, rules)
        if r["level"] != "not_rated":
            assert r["level"] == ("high" if r["score"] >= 50 else "moderate" if r["score"] >= 25 else "low")
        assert all(0 <= x["points"] <= x["max_points"] for x in r["factors"])


def test_delay_probability():
    p = insights.delay_probability
    assert p([], .2) == .2 and 0 < p([False] * 50, .2) < .1 and p([True] * 50, .2) > .7
    assert p([False] * 5 + [True] * 5, .2) > p([True] * 5 + [False] * 5, .2)  # recent deliveries count more


def test_backtest_reports_its_own_error(demo_world):
    check = demo_world["officer"].get("/insights/overview")["prediction_check"]
    assert check["available"] and 0 <= check["model_error"] <= 1 and check["predictions"] >= 20


def test_insights_are_explained_and_reviewed(demo_world, db):
    o = demo_world["officer"]
    found = o.get("/insights")
    assert found and all(i["explanation"] and i["recommendation"] and i["evidence"] and i["status"] == "new" for i in found)
    assert all(i["is_prediction"] == (i["kind"] == "delivery_risk_prediction") for i in found)
    o.post(f"/insights/{found[0]['id']}/review", {"status": "dismissed"}, 422)
    o.post(f"/insights/{found[0]['id']}/review", {"status": "accepted", "note": "Meeting planned"})
    demo_world["evaluator"].post(f"/insights/{found[0]['id']}/review", {"status": "accepted"}, 403)
    before = {s.id: s.status for s in db.scalars(select(Supplier))}
    db.rollback()
    assert insights.refresh(db)["created"] == 0  # unchanged findings keep their review
    db.commit()
    assert next(i for i in o.get("/insights") if i["id"] == found[0]["id"])["status"] == "accepted"
    db.expire_all()
    assert before == {s.id: s.status for s in db.scalars(select(Supplier))}  # insights never change a supplier


def test_generous_evaluator_is_flagged_to_the_auditor_only(demo_world):
    found = demo_world["auditor"].get("/insights/scoring-consistency")
    assert any("Grace" in i["title"] for i in found)
    demo_world["officer"].get("/insights/scoring-consistency", 403)
    assert not any(i["kind"] == "scoring_pattern" for i in demo_world["officer"].get("/insights"))
    demo_world["officer"].post(f"/insights/{found[0]['id']}/review", {"status": "accepted"}, 403)


def test_ai_service_is_reported_as_not_connected(demo_world):
    assert demo_world["officer"].get("/meta")["ai_connected"] is False
    demo_world["officer"].post("/insights/narrative/1", None, 503)


def test_ai_narrative_sends_figures_only(demo_world, db, monkeypatch):
    sent = {}

    def create(**kw):
        sent.update(kw)
        return SimpleNamespace(stop_reason="end_turn", content=[SimpleNamespace(type="text", text="A short summary.")])

    import anthropic
    monkeypatch.setattr(llm.config, "anthropic_api_key", "test")
    monkeypatch.setattr(anthropic, "Anthropic", lambda **k: SimpleNamespace(beta=SimpleNamespace(messages=SimpleNamespace(create=create))))
    out = demo_world["officer"].post("/insights/narrative/4", None)
    assert out["basis"] == "language_model" and out["status"] == "new"
    s, message = db.get(Supplier, 4), sent["messages"][0]["content"]
    for private in (s.name, "DEMO", s.tin, s.email, s.contact_person):
        assert private not in message
    insights.refresh(db)
    assert db.get(Insight, out["id"]).status == "new"


def test_value_for_money_is_consistent(demo_world):
    v = demo_world["admin"].get("/value-for-money")
    assert v["summary"]["additional_cost"] == pytest.approx(sum(c["additional_cost"] for c in v["contracts"]))
    assert "does not prove value for money" in v["note"] and not any("index" in k for k in v["summary"])
    assert analytics.Filters().entity_id is None


def test_supplier_portal_sees_only_itself(demo_world):
    o = demo_world["supplier"].get("/portal/overview")
    assert o["supplier"]["name"].startswith("Volcano") and o["evaluations"]
    assert "Demo-Evaluator" not in str(o) and "Demo-Officer" not in str(o)
