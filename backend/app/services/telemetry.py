"""Telemetry ingestion: the one way an observation enters the system.

Everything that produces a reading goes through :func:`ingest` - the built-in
simulator, the MQTT bridge and the HTTP endpoint. One write path means the room's
latest state, the reading history and the lot ageing penalty can never disagree
about what the sensors said.

The service does not commit. The caller owns the transaction, so one request is
one transaction and a failed ingest leaves nothing half-written.
"""

from __future__ import annotations

from dataclasses import dataclass

from sqlalchemy.orm import Session

from ..domain.clock import utc_now_iso
from ..domain.excursion import is_out_of_range
from ..repositories import reading_repo, room_repo
from ..schemas.telemetry import ReadingRecord, TelemetryIn
from . import excursion as excursion_service

# Which path produced a reading. Enforced by a CHECK constraint in the database.
SOURCES = ("SIMULATOR", "MQTT", "HTTP")

# Until TASK-15 (stale detection) the only thing we can say about a room that has
# just produced a reading is that it is live.
ROOM_STATUS_LIVE = "LIVE"


class UnknownRoom(LookupError):
    """The payload named a room that does not exist."""

    def __init__(self, room_id: str) -> None:
        super().__init__(room_id)
        self.room_id = room_id


@dataclass(frozen=True)
class Ingestion:
    """What one sample produced."""

    reading: ReadingRecord
    room_status: str


def ingest(session: Session, payload: TelemetryIn, source: str) -> Ingestion:
    """Validate against the room, store the reading and update the latest state.

    Raises :class:`UnknownRoom` when the payload names a room we do not have. A
    reading for an unknown room is not a small error: it means a device is
    misconfigured or someone is injecting data, and both need to be visible.
    """
    if source not in SOURCES:  # pragma: no cover - only a programming error
        raise ValueError(f"unknown telemetry source {source!r}")

    room = room_repo.get_room(session, payload.room_id)
    if room is None:
        raise UnknownRoom(payload.room_id)

    ts = utc_now_iso()
    row = reading_repo.add(
        session,
        room_id=room.room_id,
        ts=ts,
        temp_c=payload.temp_c,
        humidity_pct=payload.humidity_pct,
        ethylene_ppm=payload.ethylene_ppm,
        door_open=payload.door_open,
        source=source,
    )

    # ``room`` caches the latest observation so the rooms list stays one query. It
    # is a cache, not the history: the reading row above is the record.
    room.temp_c = payload.temp_c
    room.humidity_pct = payload.humidity_pct
    room.ethylene_ppm = payload.ethylene_ppm
    room.door_open = payload.door_open
    room.excursion_active = is_out_of_range(
        temp_c=payload.temp_c,
        ethylene_ppm=payload.ethylene_ppm,
        door_open=payload.door_open,
        target_temp_c=room.target_temp_c,
        max_ethylene_ppm=room.max_ethylene_ppm,
    )
    room.last_updated = ts

    # One record per out-of-range period, with its peak and duration. The life
    # charge happens when the event closes, not here.
    excursion_service.evaluate(
        session,
        room,
        ts=ts,
        temp_c=payload.temp_c,
        ethylene_ppm=payload.ethylene_ppm,
        door_open=payload.door_open,
    )
    session.flush()

    return Ingestion(reading=reading_repo.to_schema(row), room_status=ROOM_STATUS_LIVE)
