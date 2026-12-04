"""Remaining commercial shelf life.

Pure functions: no database, no clock, no FastAPI. Everything they need is passed
in, which is what makes the estimate testable and explainable.

This is a **configurable heuristic**, not machine learning. The UI must call it
"estimated remaining commercial life" and must never call it a prediction.
"""

from __future__ import annotations

from .crops import get_profile

# Lower bound so a lot with awful intake data still shows a usable number.
MIN_STARTING_LIFE_DAYS = 2.0

CRITICAL_MAX_DAYS = 2.5
WARNING_MAX_DAYS = 5.5

# Days of life lost per hour of pre-arrival delay.
DELAY_PENALTY_DAYS_PER_HOUR = 0.18


def starting_life_days(crop: str, intake_quality_score: float, pre_arrival_delay_hours: int) -> float:
    """Life the lot had on arrival, before any time in storage."""
    profile = get_profile(crop)
    delay_penalty = pre_arrival_delay_hours * DELAY_PENALTY_DAYS_PER_HOUR
    return max(
        MIN_STARTING_LIFE_DAYS,
        (profile["base_shelf_life_days"] * intake_quality_score) - delay_penalty,
    )


def compute_safe_days(
    crop: str,
    intake_quality_score: float,
    pre_arrival_delay_hours: int,
    days_in_storage: int,
    excursion_penalty_days: float,
) -> float:
    """Remaining commercial life, clamped at zero and rounded to one decimal."""
    remaining = (
        starting_life_days(crop, intake_quality_score, pre_arrival_delay_hours)
        - days_in_storage
        - excursion_penalty_days
    )
    return round(max(0.0, remaining), 1)


def classify_urgency(safe_days: float) -> str:
    """Coarse status for the queue. Replaced by transit-aware classes in slice 3."""
    if safe_days <= CRITICAL_MAX_DAYS:
        return "CRITICAL"
    if safe_days <= WARNING_MAX_DAYS:
        return "WARNING"
    return "SAFE"
