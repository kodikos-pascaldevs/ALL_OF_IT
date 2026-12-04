"""Alert rules: the vocabulary and the escalation clock.

Pure functions and constants. The database stores an alert's lifecycle; this
module decides what "escalated" means so the service, the API and the UI cannot
disagree about it.

Escalation is *derived* from ``opened_at`` and the clock, exactly like room
freshness. A stored ``escalated = true`` written by a job would be wrong until the
job next ran; a derived flag is correct on every read. It is measured on the real
clock, not the demo's simulated storage clock: "nobody acknowledged this for ten
minutes" is wall time, and advancing the demo clock by a day must not escalate
every open alert.
"""

from __future__ import annotations

from datetime import datetime, timedelta

from .clock import parse_iso

# What raised the alert. A kind is a category, not a severity.
STALE_SENSOR = "STALE_SENSOR"
EXCURSION = "EXCURSION"
KINDS = (STALE_SENSOR, EXCURSION)

# Lifecycle. OPEN needs a human; ACKNOWLEDGED has one; CLOSED is over.
OPEN = "OPEN"
ACKNOWLEDGED = "ACKNOWLEDGED"
CLOSED = "CLOSED"
STATUSES = (OPEN, ACKNOWLEDGED, CLOSED)

# An unacknowledged alert escalates after this many real minutes. One constant, so
# the demo, the API and the test agree on the threshold.
ESCALATE_AFTER_MIN = 10

# The recommended action is a human instruction, never a control command. The
# system tells someone what to look at; it never actuates anything (FR-11).
STALE_ACTION = "Inspect room and sensor"
EXCURSION_ACTION = "Inspect room, door and load; log the cause"


def escalation_due_at(opened_at: str, minutes: int = ESCALATE_AFTER_MIN) -> datetime:
    """The moment an unacknowledged alert becomes an escalation."""
    return parse_iso(opened_at) + timedelta(minutes=minutes)


def is_escalated(
    status: str,
    opened_at: str,
    now: datetime,
    minutes: int = ESCALATE_AFTER_MIN,
) -> bool:
    """True when an alert is still open and has waited too long for a human."""
    if status != OPEN:
        return False
    return now >= escalation_due_at(opened_at, minutes)


def age_seconds(opened_at: str, now: datetime) -> int:
    """Whole seconds since the alert opened, never negative."""
    return max(0, int((now - parse_iso(opened_at)).total_seconds()))
