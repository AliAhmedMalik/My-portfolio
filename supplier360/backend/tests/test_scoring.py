from decimal import Decimal as D

import pytest

from app.scoring import Item, ScoringError, calculate, check_bands, check_weights, classify
from app.settings_store import DEFAULTS

W = {"delivery": 35, "quality": 35, "compliance": 30}
BANDS = DEFAULTS["performance_bands"]


def items(d, q, c):
    return [Item("delivery", D(1), d), Item("quality", D(1), q), Item("compliance", D(1), c)]


def test_formula_matches_the_specification():
    r = calculate(items(4, 5, 3), W)  # 80 x .35 + 100 x .35 + 60 x .30 = 81
    assert (r["delivery"], r["quality"], r["compliance"], r["overall"]) == (D("80.00"), D("100.00"), D("60.00"), D("81.00"))


@pytest.mark.parametrize(("rating", "score"), [(1, "20.00"), (3, "60.00"), (5, "100.00")])
def test_scale_ends(rating, score):
    assert calculate(items(rating, rating, rating), W)["overall"] == D(score)


def test_criterion_weights_and_not_applicable():
    mixed = [Item("delivery", D(30), 5), Item("delivery", D(10), 1), Item("delivery", D(60), None), *items(3, 3, 3)[1:]]
    assert calculate(mixed, W)["delivery"] == D("80.00")  # (30x5 + 10x1) / 40 = 4


def test_rounds_once_at_the_end():
    thirds = [Item("delivery", D(1), 5), Item("delivery", D(1), 4), Item("delivery", D(1), 4), *items(4, 4, 4)[1:]]
    r = calculate(thirds, W)
    assert r["delivery"] == D("86.67") and r["overall"] == D("82.33")


def test_dimension_without_ratings_is_refused():
    with pytest.raises(ScoringError):
        calculate([Item("delivery", D(1), None), *items(3, 3, 3)[1:]], W)


@pytest.mark.parametrize("w", [{"delivery": 35, "quality": 35, "compliance": 31}, {"delivery": 0, "quality": 50, "compliance": 50}, {"delivery": 100}])
def test_bad_weights(w):
    with pytest.raises(ScoringError):
        check_weights(w)


def test_decimal_weights_add_exactly():
    check_weights({"delivery": 33.3, "quality": 33.3, "compliance": 33.4})


@pytest.mark.parametrize(("score", "label"), [("100", "Excellent"), ("90", "Excellent"), ("89.99", "Very Good"), ("80", "Very Good"), ("79.99", "Good"),
                                               ("70", "Good"), ("69.99", "Needs Improvement"), ("60", "Needs Improvement"), ("59.99", "Poor"), ("20", "Poor")])
def test_classification_boundaries(score, label):
    assert classify(D(score), BANDS) == label


def test_bands_must_be_ordered_and_start_at_zero():
    for bad in ([{"label": "A", "min": 50}, {"label": "B", "min": 60}], [{"label": "A", "min": 50}, {"label": "B", "min": 10}]):
        with pytest.raises(ScoringError):
            check_bands(bad)
