"""Is this room still reporting?

Pure functions: no database, no scheduler. A status that is computed from the
last reading and the clock cannot itself go stale, which a stored flag can - a
stored ``status = LIVE`` written at 09:00 is still "live" at 09:00 tomorrow
unless something remembers to rewrite it.

The rule is deliberately generous: a room is stale only after it has missed
``STALE_AFTER_INTERVALS`` reporting slots, so one dropped packet does not raise a
false alarm.
"""

from __future__ import annotations

from dataclasses import dataclass
from datetime import datetime
from typing import Optional

from .clock import parse_iso

LIVE = "LIVE"
STALE = "STALE"
NO_DATA = "NO_DATA"

# Three missed slots, not one: a single late packet is normal.
STALE_AFTER_INTERVALS = 3

# What the operator should do about it. Kept here so every surface says the same.
STALE_ACTION = "Inspect room and sensor"


@dataclass(frozen=True)
class Freshness:
    """How old a room's last observation is, and what that means."""

    status: str
    age_s: Optional[int]
    stale_after_s: int
    recommended_action: Optional[str] = None


def evaluate(
    last_updated: Optional[str],
    expected_interval_s: int,
    now: datetime,
) -> Freshness:
    """Classify a room as LIVE, STALE or NO_DATA.

    ``age_s`` is None when there has never been a reading. A negative age (clock
    moved backwards) is clamped to zero rather than reported as a future reading.
    """
    stale_after_s = max(1, expected_interval_s) * STALE_AFTER_INTERVALS
    if not last_updated:
        return Freshness(status=NO_DATA, age_s=None, stale_after_s=stale_after_s)

    age_s = max(0, int((now - parse_iso(last_updated)).total_seconds()))
    status = STALE if age_s > stale_after_s else LIVE
    action = STALE_ACTION if status == STALE else None
    return Freshness(status=status, age_s=age_s, stale_after_s=stale_after_s, recommended_action=action)
