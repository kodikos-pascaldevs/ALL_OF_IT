"""Reading persistence.

Readings are append-only: this module can add and read, never update or delete.
If that ever changes, the cold-chain evidence stops being evidence.
"""

from __future__ import annotations

from typing import List, Optional

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from ..db.models import ReadingRow
from ..schemas.telemetry import ReadingRecord


def to_schema(row: ReadingRow) -> ReadingRecord:
    return ReadingRecord(
        reading_id=row.id,
        room_id=row.room_id,
        ts=row.ts,
        temp_c=row.temp_c,
        humidity_pct=row.humidity_pct,
        ethylene_ppm=row.ethylene_ppm,
        door_open=row.door_open,
        source=row.source,
    )


def add(
    session: Session,
    room_id: str,
    ts: str,
    temp_c: float,
    humidity_pct: float,
    ethylene_ppm: float,
    door_open: bool,
    source: str,
) -> ReadingRow:
    row = ReadingRow(
        room_id=room_id,
        ts=ts,
        temp_c=temp_c,
        humidity_pct=humidity_pct,
        ethylene_ppm=ethylene_ppm,
        door_open=door_open,
        source=source,
    )
    session.add(row)
    return row


def list_for_room(
    session: Session,
    room_id: str,
    since: Optional[str] = None,
    until: Optional[str] = None,
    limit: int = 500,
) -> List[ReadingRow]:
    """History for one room, oldest first.

    ``limit`` keeps the most recent samples, then reverses them, because a chart
    wants the newest window in chronological order. Without a cap a 24-hour window
    at a five-second interval is ~17,000 points, which no chart needs and no demo
    should send.
    """
    statement = select(ReadingRow).where(ReadingRow.room_id == room_id)
    if since is not None:
        statement = statement.where(ReadingRow.ts >= since)
    if until is not None:
        statement = statement.where(ReadingRow.ts <= until)

    statement = statement.order_by(ReadingRow.ts.desc()).limit(limit)
    return list(reversed(list(session.scalars(statement))))


def latest(session: Session, room_id: str) -> Optional[ReadingRow]:
    statement = (
        select(ReadingRow)
        .where(ReadingRow.room_id == room_id)
        .order_by(ReadingRow.ts.desc())
        .limit(1)
    )
    return session.scalars(statement).first()


def count(session: Session, room_id: Optional[str] = None) -> int:
    statement = select(func.count()).select_from(ReadingRow)
    if room_id is not None:
        statement = statement.where(ReadingRow.room_id == room_id)
    return session.scalar(statement) or 0
