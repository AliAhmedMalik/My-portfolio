"""The evaluation method. Pure functions, exact decimal arithmetic, no database access.

criterion ratings (1-5) -> weighted mean per dimension -> x 20 gives a score out of 100
overall = delivery x w1 + quality x w2 + compliance x w3, where the weights total 100%
"""
from collections.abc import Iterable, Mapping
from dataclasses import dataclass
from decimal import ROUND_HALF_UP, Decimal

DIMENSIONS = ("delivery", "quality", "compliance")
_CENT = Decimal("0.01")


class ScoringError(ValueError):
    pass


@dataclass(frozen=True)
class Item:
    dimension: str
    weight: Decimal
    rating: int | None  # None means the criterion does not apply to this contract


def quantize(value: Decimal) -> Decimal:
    return value.quantize(_CENT, rounding=ROUND_HALF_UP)


def check_weights(weights: Mapping[str, float]) -> None:
    if set(weights) != set(DIMENSIONS):
        raise ScoringError("Weights are needed for delivery, quality and compliance.")
    values = [Decimal(str(v)) for v in weights.values()]
    if any(v <= 0 for v in values):
        raise ScoringError("Every weight must be greater than zero.")
    if sum(values) != 100:
        raise ScoringError(f"The weights must total 100%. They currently total {sum(values)}%.")


def dimension_score(items: Iterable[Item]) -> Decimal:
    rated = [i for i in items if i.rating is not None]
    if not rated:
        raise ScoringError("Each dimension needs at least one rated criterion.")
    if any(not 1 <= i.rating <= 5 for i in rated):
        raise ScoringError("Ratings must be between 1 and 5.")
    total = sum(i.weight for i in rated)
    return sum(i.weight * i.rating for i in rated) / total * 20


def calculate(items: Iterable[Item], weights: Mapping[str, float]) -> dict[str, Decimal]:
    check_weights(weights)
    items = list(items)
    raw = {d: dimension_score([i for i in items if i.dimension == d]) for d in DIMENSIONS}
    overall = sum(raw[d] * Decimal(str(weights[d])) for d in DIMENSIONS) / 100
    return {**{d: quantize(v) for d, v in raw.items()}, "overall": quantize(overall)}


def check_bands(bands: list[dict]) -> None:
    minimums = [Decimal(str(b["min"])) for b in bands]
    if len(bands) < 2 or minimums != sorted(minimums, reverse=True) or len(set(minimums)) != len(minimums):
        raise ScoringError("List the classifications from the highest minimum to the lowest, without repeats.")
    if minimums[-1] != 0 or minimums[0] > 100:
        raise ScoringError("The lowest classification must start at 0 and none may start above 100.")
    if any(not str(b.get("label", "")).strip() for b in bands):
        raise ScoringError("Every classification needs a name.")


def classify(score: Decimal | float | None, bands: list[dict]) -> str | None:
    if score is None:
        return None
    return next(b["label"] for b in bands if Decimal(str(score)) >= Decimal(str(b["min"])))
