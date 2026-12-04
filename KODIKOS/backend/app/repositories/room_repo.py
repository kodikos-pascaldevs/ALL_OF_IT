"""Room persistence.

Repositories take a session and return rows or schema objects. They never open
their own transaction and never call the domain layer.
"""

from __future__ import annotations

from typing import List, Optional

from sqlalchemy import select
from sqlalchemy.orm import Session

from ..db.models import RoomRow
from ..schemas.room import RoomState


def to_schema(row: RoomRow) -> RoomState:
    return RoomState(
        room_id=row.room_id,
        name=row.name,
        crop=row.crop,
        source=row.source,
        target_temp_c=row.target_temp_c,
        max_humidity_pct=row.max_humidity_pct,
        max_ethylene_ppm=row.max_ethylene_ppm,
        temp_c=row.temp_c,
        humidity_pct=row.humidity_pct,
        ethylene_ppm=row.ethylene_ppm,
        door_open=row.door_open,
        excursion_active=row.excursion_active,
        last_updated=row.last_updated,
    )


def list_rooms(session: Session) -> List[RoomRow]:
    return list(session.scalars(select(RoomRow).order_by(RoomRow.room_id)))


def get_room(session: Session, room_id: str) -> Optional[RoomRow]:
    return session.get(RoomRow, room_id)


def add_room(session: Session, room: RoomState) -> RoomRow:
    row = RoomRow(
        room_id=room.room_id,
        name=room.name,
        crop=room.crop,
        source=room.source,
        target_temp_c=room.target_temp_c,
        max_humidity_pct=room.max_humidity_pct,
        max_ethylene_ppm=room.max_ethylene_ppm,
        temp_c=room.temp_c,
        humidity_pct=room.humidity_pct,
        ethylene_ppm=room.ethylene_ppm,
        door_open=room.door_open,
        excursion_active=room.excursion_active,
        last_updated=room.last_updated,
    )
    session.add(row)
    return row


def update_observed_state(session: Session, row: RoomRow, room: RoomState) -> RoomRow:
    """Write a new sensor observation. Only observed fields change."""
    row.temp_c = room.temp_c
    row.humidity_pct = room.humidity_pct
    row.ethylene_ppm = room.ethylene_ppm
    row.door_open = room.door_open
    row.excursion_active = room.excursion_active
    row.last_updated = room.last_updated
    return row


def count_rooms(session: Session) -> int:
    return len(list(session.scalars(select(RoomRow.room_id))))
