"""Re-age lots against a point in time.

``days_in_storage`` is derived from ``received_at`` and the clock, but it is also
**stored**, because the queue is ordered by remaining life in SQL and a computed
column would force every read to load and sort every lot. Stored-and-derived is a
denormalisation, so it needs exactly one place that recomputes it: this module.

Lots that have left the room are frozen. A dispatched lot keeps the numbers it had
when it left, because that is what the certificate records.

There are two entry points and no others:
  * :func:`recompute` - the clock moved, so every stored lot ages.
  * :func:`charge_excursion` - one closed excursion, so its lots lose life once.
Any other code that writes ``days_in_storage``, ``safe_days_remaining`` or
``urgency`` is a bug: two writers drift, and then the queue and the lot detail
disagree about the same fruit.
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


def charge_excursion(session: Session, room, penalty_days: float) -> int:
    """Charge one closed excursion's life loss to the lots in that room.

    Called once per excursion, never per reading. The lots keep the total they have
    been charged so far, so several excursions add up instead of overwriting.

    Returns how many lots changed.
    """
    if penalty_days <= 0:
        return 0

    changed = 0
    for lot in lot_repo.list_lots(session):
        if lot.room_id != room.room_id or lot.status not in AGEING_STATUSES:
            continue

        lot.excursion_penalty_days = round(lot.excursion_penalty_days + penalty_days, 2)
        lot.safe_days_remaining = compute_safe_days(
            lot.crop,
            lot.intake_quality_score,
            lot.pre_arrival_delay_hours,
            lot.days_in_storage,
            lot.excursion_penalty_days,
        )
        lot.urgency = classify_urgency(lot.safe_days_remaining)
        changed += 1
    return changed
