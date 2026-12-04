"""Time access for the domain.

All ageing code reads "now" through this module, never from ``datetime.now()``
directly. That single seam is what lets the demo run on a simulated clock
(TASK-09) without every rule learning about it.

The functions here are pure: the simulated offset is resolved by
:mod:`app.services.clock`, which is the only place that touches storage.
"""

from __future__ import annotations

from datetime import datetime, timezone

SECONDS_PER_DAY = 86400


def utc_now() -> datetime:
    return datetime.now(timezone.utc)


def utc_now_iso() -> str:
    return utc_now().isoformat()


def parse_iso(value: str) -> datetime:
    """Parse a stored timestamp. A naive value is treated as UTC, never local."""
    parsed = datetime.fromisoformat(value)
    if parsed.tzinfo is None:
        return parsed.replace(tzinfo=timezone.utc)
    return parsed


def whole_days_between(start_iso: str, end: datetime) -> int:
    """Completed 24-hour periods between a stored timestamp and ``end``.

    Floors, so 23 h of storage is 0 days and 24 h is 1. A lot can never have a
    negative age, even if the clock is set back.
    """
    elapsed = (end - parse_iso(start_iso)).total_seconds()
    return max(0, int(elapsed // SECONDS_PER_DAY))
