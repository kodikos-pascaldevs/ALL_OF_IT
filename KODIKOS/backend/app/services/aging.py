"""Re-age lots against a point in time.

``days_in_storage`` is derived from ``received_at`` and the clock, but it is also
**stored**, because the queue is ordered by remaining life in SQL and a computed
column would force every read to load and sort every lot. Stored-and-derived is a
denormalisation, so it needs exactly one place that recomputes it: this module.

Lots that have left the room are frozen. A dispatched lot keeps the numbers it had
when it left, because that is what the certificate records.
"""

from __future__ import annotations

from datetime import datetime

from sqlalchemy.orm import Session

from ..domain.clock import whole_days_between
from ..domain.shelf_life import classify_urgency, compute_safe_days
from ..repositories import lot_repo

# Statuses whose lots are still ageing.
AGEING_STATUSES = ("IN_STORAGE", "HELD")


def recompute(session: Session, now: datetime) -> int:
    """Recompute ages and remaining life. Returns how many lots changed."""
    changed = 0
    for lot in lot_repo.list_lots(session):
        if lot.status not in AGEING_STATUSES:
            continue

        days = whole_days_between(lot.received_at, now)
        safe_days = compute_safe_days(
            lot.crop,
            lot.intake_quality_score,
            lot.pre_arrival_delay_hours,
            days,
            lot.excursion_penalty_days,
        )
        urgency = classify_urgency(safe_days)

        if (days, safe_days, urgency) != (lot.days_in_storage, lot.safe_days_remaining, lot.urgency):
            lot.days_in_storage = days
            lot.safe_days_remaining = safe_days
            lot.urgency = urgency
            changed += 1
    return changed
