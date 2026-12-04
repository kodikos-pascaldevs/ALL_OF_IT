"""Lot persistence.

The queue lives here as a query, not as a sorted Python list, so ordering stays
correct when the table grows.
"""

from __future__ import annotations

import re
from typing import Iterable, List, Optional

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from ..db.models import LotRow, WriteOffRow
from ..schemas.lot import LotRecord

_LOT_NUMBER = re.compile(r"^LOT-(\d+)$")


def to_schema(row: LotRow, *, estimate_unconfirmed: bool = False) -> LotRecord:
    return LotRecord(
        lot_id=row.lot_id,
        crop=row.crop,
        room_id=row.room_id,
        supplier=row.supplier,
        weight_kg=row.weight_kg,
        value_dzd=row.value_dzd,
        volume_m3=row.volume_m3,
        received_at=row.received_at,
        intake_quality_score=row.intake_quality_score,
        pre_arrival_delay_hours=row.pre_arrival_delay_hours,
        days_in_storage=row.days_in_storage,
        excursion_penalty_days=row.excursion_penalty_days,
        safe_days_remaining=row.safe_days_remaining,
        urgency=row.urgency,
        status=row.status,
        dispatched_at=row.dispatched_at,
        hold_reason=row.hold_reason,
        held_at=row.held_at,
        estimate_unconfirmed=estimate_unconfirmed,
    )


def list_lots(session: Session) -> List[LotRow]:
    return list(session.scalars(select(LotRow).order_by(LotRow.lot_id)))


def list_in_storage(session: Session) -> List[LotRow]:
    """FEFO order: soonest to expire first, then highest value, then lot id."""
    statement = (
        select(LotRow)
        .where(LotRow.status == "IN_STORAGE")
        .order_by(
            LotRow.safe_days_remaining.asc(),
            LotRow.value_dzd.desc(),
            LotRow.lot_id.asc(),
        )
    )
    return list(session.scalars(statement))


def list_by_room(session: Session, room_id: str, status: str = "IN_STORAGE") -> List[LotRow]:
    statement = select(LotRow).where(LotRow.room_id == room_id, LotRow.status == status)
    return list(session.scalars(statement))


def list_occupying_in_room(
    session: Session, room_id: str, statuses: Iterable[str] = ("IN_STORAGE", "HELD")
) -> List[LotRow]:
    """The lots physically in one room, FEFO order.

    Uses the same statuses as occupancy and the lot count, so "3 lots in storage"
    and the list behind it can never disagree. Ordered soonest-to-expire first,
    then by value, then id - the same order the dispatch queue uses.
    """
    statement = (
        select(LotRow)
        .where(LotRow.room_id == room_id, LotRow.status.in_(tuple(statuses)))
        .order_by(
            LotRow.safe_days_remaining.asc(),
            LotRow.value_dzd.desc(),
            LotRow.lot_id.asc(),
        )
    )
    return list(session.scalars(statement))


def get_lot(session: Session, lot_id: str) -> Optional[LotRow]:
    return session.get(LotRow, lot_id)


def add_lot(session: Session, lot: LotRecord) -> LotRow:
    row = LotRow(
        lot_id=lot.lot_id,
        crop=lot.crop,
        room_id=lot.room_id,
        supplier=lot.supplier,
        weight_kg=lot.weight_kg,
        value_dzd=lot.value_dzd,
        volume_m3=lot.volume_m3,
        received_at=lot.received_at,
        intake_quality_score=lot.intake_quality_score,
        pre_arrival_delay_hours=lot.pre_arrival_delay_hours,
        days_in_storage=lot.days_in_storage,
        excursion_penalty_days=lot.excursion_penalty_days,
        safe_days_remaining=lot.safe_days_remaining,
        urgency=lot.urgency,
        status=lot.status,
        dispatched_at=lot.dispatched_at,
    )
    session.add(row)
    return row


def next_lot_number(session: Session) -> int:
    """Highest numeric suffix in use, plus one.

    Derived from the table rather than a module-level counter, so IDs stay unique
    even after a restart or a second writer.
    """
    highest = 0
    for (lot_id,) in session.execute(select(LotRow.lot_id)):
        match = _LOT_NUMBER.match(lot_id or "")
        if match:
            highest = max(highest, int(match.group(1)))
    return highest + 1


def mark_dispatched(session: Session, row: LotRow, dispatched_at: str) -> LotRow:
    row.status = "DISPATCHED"
    row.dispatched_at = dispatched_at
    return row


def count_lots(session: Session) -> int:
    return session.scalar(select(func.count()).select_from(LotRow)) or 0


def occupied_volume_m3(
    session: Session, room_id: str, statuses: Iterable[str] = ("IN_STORAGE", "HELD")
) -> float:
    """Total volume of the lots that are physically in a room.

    Summed in SQL: occupancy must stay correct as the table grows, and a Python
    loop would load every lot of the room to add four numbers.
    """
    statement = select(func.coalesce(func.sum(LotRow.volume_m3), 0.0)).where(
        LotRow.room_id == room_id,
        LotRow.status.in_(tuple(statuses)),
    )
    return float(session.scalar(statement) or 0.0)


def count_occupying(
    session: Session, room_id: str, statuses: Iterable[str] = ("IN_STORAGE", "HELD")
) -> int:
    """How many lots physically occupy a room.

    Counted in SQL and over the same statuses as occupancy: a dispatched or
    written-off lot has left the room and must not be counted.
    """
    statement = (
        select(func.count())
        .select_from(LotRow)
        .where(LotRow.room_id == room_id, LotRow.status.in_(tuple(statuses)))
    )
    return int(session.scalar(statement) or 0)


def add_write_off(
    session: Session,
    lot_id: str,
    kg: int,
    value_dzd: int,
    reason: str,
    actor: str,
    created_at: str,
) -> WriteOffRow:
    """Append one write-off record. Never updated, so loss is auditable."""
    row = WriteOffRow(
        lot_id=lot_id,
        kg=kg,
        value_dzd=value_dzd,
        reason=reason,
        actor=actor,
        created_at=created_at,
    )
    session.add(row)
    return row


def list_write_offs(session: Session, lot_id: Optional[str] = None) -> List[WriteOffRow]:
    statement = select(WriteOffRow).order_by(WriteOffRow.write_off_id)
    if lot_id is not None:
        statement = statement.where(WriteOffRow.lot_id == lot_id)
    return list(session.scalars(statement))
