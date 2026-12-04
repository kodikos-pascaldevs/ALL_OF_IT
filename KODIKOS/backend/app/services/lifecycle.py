"""Hold, release and write-off: the lot-lifecycle moves a human makes.

These are the transitions the queue and lot screen offer:

* **hold** quarantines a lot (``IN_STORAGE`` -> ``HELD``). A held lot still ages
  and still occupies space, but is excluded from the dispatch queue (FR-19).
* **release** returns it (``HELD`` -> ``IN_STORAGE``).
* **write-off** discards some or all of a lot (TASK-30). The weight is reduced and
  an append-only ``write_off`` row records what was discarded, why, by whom and
  when, so cumulative loss can be recomputed and audited.

A dispatched or already written-off lot is frozen: these actions refuse it. That
is the same "only a human moves a lot, and only through a real transition" rule
the order service follows.
"""

from __future__ import annotations

from sqlalchemy.orm import Session

from ..domain.crops import volume_m3_for
from ..repositories import lot_repo
from . import clock as clock_service

# States a lot can still be written off from.
WRITE_OFF_STATUSES = ("IN_STORAGE", "HELD")


class LotNotFound(Exception):
    def __init__(self, lot_id: str) -> None:
        super().__init__(lot_id)
        self.lot_id = lot_id


class WrongState(Exception):
    """The lot is not in a state that allows the requested move."""

    def __init__(self, status: str) -> None:
        super().__init__(status)
        self.status = status


class ReasonRequired(Exception):
    pass


class InvalidWriteOff(Exception):
    def __init__(self, detail: str) -> None:
        super().__init__(detail)
        self.detail = detail


def hold(session: Session, lot_id: str, reason: str, actor: str) -> "lot_repo.LotRow":
    row = lot_repo.get_lot(session, lot_id)
    if row is None:
        raise LotNotFound(lot_id)
    if row.status != "IN_STORAGE":
        raise WrongState(row.status)

    reason = (reason or "").strip()
    if not reason:
        raise ReasonRequired()

    row.status = "HELD"
    row.hold_reason = reason
    row.held_at = clock_service.simulated_now_iso(session)
    return row


def release(session: Session, lot_id: str) -> "lot_repo.LotRow":
    row = lot_repo.get_lot(session, lot_id)
    if row is None:
        raise LotNotFound(lot_id)
    if row.status != "HELD":
        raise WrongState(row.status)

    row.status = "IN_STORAGE"
    row.hold_reason = None
    row.held_at = None
    return row


def write_off(session: Session, lot_id: str, kg: int, reason: str, actor: str) -> "lot_repo.LotRow":
    row = lot_repo.get_lot(session, lot_id)
    if row is None:
        raise LotNotFound(lot_id)
    if row.status not in WRITE_OFF_STATUSES:
        raise WrongState(row.status)

    reason = (reason or "").strip()
    if not reason:
        raise ReasonRequired()
    if kg is None or kg <= 0:
        raise InvalidWriteOff("The write-off amount must be at least 1 kg.")
    if kg > row.weight_kg:
        raise InvalidWriteOff(
            f"Cannot write off {kg} kg: the lot holds only {row.weight_kg} kg."
        )

    at = clock_service.simulated_now_iso(session)
    # Value is proportional to the kg discarded, from the lot's current value.
    value = int(round(row.value_dzd * (kg / row.weight_kg))) if row.weight_kg else 0
    value = max(0, min(value, row.value_dzd))
    lot_repo.add_write_off(session, row.lot_id, kg, value, reason, actor, at)

    remaining = row.weight_kg - kg
    if remaining <= 0:
        # Full write-off: the lot has left the store. Keep the original weight and
        # value as the historical record; WRITTEN_OFF is excluded from occupancy
        # and the queue, so they cannot skew anything.
        row.status = "WRITTEN_OFF"
    else:
        row.weight_kg = remaining
        row.volume_m3 = volume_m3_for(row.crop, remaining)
        row.value_dzd = max(0, row.value_dzd - value)
    return row
