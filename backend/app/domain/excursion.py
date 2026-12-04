"""Excursion rules: pure functions, no database.

An excursion is a period when a room was outside the range its crop can tolerate.
The thresholds and the life charge live here, not in the service, so they can be
tested without a session and explained without reading SQL.

Every constant below is a **demo estimate**, like the rest of the shelf-life
model. The UI must present the charge as an estimate, never as a measured loss.
"""

from __future__ import annotations

from datetime import datetime

from .clock import parse_iso

# How far above the room's target temperature still counts as in range. A room
# cannot hold an exact setpoint, so a tolerance is not slack - it is honesty.
OUT_OF_RANGE_MARGIN_C = 1.5

# Days of remaining life charged per degree-hour above the tolerance.
# A demo estimate: 6 °C over target for one hour costs ~2 days on a citrus lot.
PENALTY_DAYS_PER_DEGREE_HOUR = 0.35

# A lot cannot lose more life than it had. The caller clamps against remaining
# life; this is the floor for an event that never exceeded the tolerance.
MIN_PENALTY_DAYS = 0.0


def is_out_of_range(
    *,
    temp_c: float,
    ethylene_ppm: float,
    door_open: bool,
    target_temp_c: float,
    max_ethylene_ppm: float,
) -> bool:
    """True when one observation shows the room outside its tolerated range.

    Temperature is the primary signal. Ethylene above the limit and an open door
    also count: they are the two conditions that actually spoil stored produce,
    and ignoring them would make the excursion log disagree with the room card.
    """
    return (
        temp_c > target_temp_c + OUT_OF_RANGE_MARGIN_C
        or ethylene_ppm > max_ethylene_ppm
        or door_open
    )


def duration_minutes(started_at: str, ended_at: str) -> int:
    """Whole minutes between two stored timestamps, never negative.

    Floors on purpose: 50 seconds is 0 minutes, and the UI prints "<1 min" rather
    than rounding a brief event up to a minute it did not last.
    """
    elapsed = (parse_iso(ended_at) - parse_iso(started_at)).total_seconds()
    return max(0, int(elapsed // 60))


def penalty_days(peak_temp_c: float, target_temp_c: float, duration_min: int) -> float:
    """Remaining life charged for one excursion, from its peak and its length.

    Deliberately simple and explainable: excess degrees x hours x a configured
    rate. It is charged **once, when the event closes** - the prototype charged a
    penalty on every telemetry tick, so a five-minute excursion cost hundreds of
    days and the queue lost all meaning.
    """
    excess_c = max(0.0, peak_temp_c - (target_temp_c + OUT_OF_RANGE_MARGIN_C))
    if excess_c <= 0.0 or duration_min <= 0:
        return MIN_PENALTY_DAYS
    return round(excess_c * (duration_min / 60.0) * PENALTY_DAYS_PER_DEGREE_HOUR, 2)


def elapsed_minutes(started_at: str, now: datetime) -> int:
    """Whole minutes since an open excursion began, for a live duration display."""
    return max(0, int((now - parse_iso(started_at)).total_seconds() // 60))
