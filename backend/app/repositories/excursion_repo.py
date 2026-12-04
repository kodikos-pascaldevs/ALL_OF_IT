"""Excursion persistence.

The lifecycle is deliberately narrow: a record can be opened, extended while it is
open, and closed once. There is no update for a closed record and no delete, so a
finished excursion is evidence rather than a draft.
"""

from __future__ import annotations

from typing import List, Optional

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from ..db.models import ExcursionRow
from ..schemas.excursion import ExcursionRecord

OPEN = "OPEN"
CLOSED = "CLOSED"


def to_schema(row: ExcursionRow) -> ExcursionRecord:
    return ExcursionRecord(
        excursion_id=row.id,
        room_id=row.room_id,
        crop=row.crop,
        started_at=row.started_at,
        ended_at=row.ended_at,
        peak_temp_c=row.peak_temp_c,
        duration_min=row.duration_min,
        penalty_days=row.penalty_days,
        status=row.status,
    )


def open(
    session: Session,
    *,
    room_id: str,
    crop: str,
    started_at: str,
    peak_temp_c: float,
) -> ExcursionRow:
    row = ExcursionRow(
        room_id=room_id,
        crop=crop,
        started_at=started_at,
        peak_temp_c=peak_temp_c,
        duration_min=0,
        penalty_days=0.0,
        status=OPEN,
    )
    session.add(row)
    return row


def open_for_room(session: Session, room_id: str) -> Optional[ExcursionRow]:
    statement = select(ExcursionRow).where(
        ExcursionRow.room_id == room_id, ExcursionRow.status == OPEN
    )
    return session.scalars(statement).first()


def extend(session: Session, row: ExcursionRow, *, peak_temp_c: float, duration_min: int) -> None:
    """Track the running peak and duration of an open event."""
    if row.status != OPEN:  # pragma: no cover - guarded by the service
        raise ValueError(f"excursion {row.id} is closed and cannot be extended")
    row.peak_temp_c = max(row.peak_temp_c, peak_temp_c)
    row.duration_min = max(row.duration_min, duration_min)


def close(
    session: Session,
    row: ExcursionRow,
    *,
    ended_at: str,
    duration_min: int,
    penalty_days: float,
) -> None:
    """Close an open event. A second close is a programming error, not a no-op."""
    if row.status != OPEN:  # pragma: no cover - guarded by the service
        raise ValueError(f"excursion {row.id} is already closed")
    row.status = CLOSED
    row.ended_at = ended_at
    row.duration_min = duration_min
    row.penalty_days = penalty_days


def list_for_room(session: Session, room_id: str, limit: int = 20) -> List[ExcursionRow]:
    """One room's excursions, newest first."""
    statement = (
        select(ExcursionRow)
        .where(ExcursionRow.room_id == room_id)
        .order_by(ExcursionRow.started_at.desc(), ExcursionRow.id.desc())
        .limit(limit)
    )
    return list(session.scalars(statement))


def count(session: Session, room_id: Optional[str] = None) -> int:
    statement = select(func.count()).select_from(ExcursionRow)
    if room_id is not None:
        statement = statement.where(ExcursionRow.room_id == room_id)
    return session.scalar(statement) or 0
