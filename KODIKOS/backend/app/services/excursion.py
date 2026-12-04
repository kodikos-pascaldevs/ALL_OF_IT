"""Excursion detection: turn readings into one record per out-of-range period.

Called from the single telemetry write path, so a real sensor and the simulator
produce identical records. The service does not commit; the caller owns the
transaction, exactly like :mod:`app.services.telemetry`.

The life charge is applied **once, when the event closes**. Charging per reading
was the prototype's bug: a five-minute excursion at a five-second interval was
billed 60 times, and the queue became meaningless.
"""

from __future__ import annotations

from typing import Optional

from sqlalchemy.orm import Session

from ..db.models import ExcursionRow
from ..domain import excursion as rules
from ..repositories import excursion_repo
from . import aging


def evaluate(
    session: Session,
    room,
    *,
    ts: str,
    temp_c: float,
    ethylene_ppm: float,
    door_open: bool,
) -> Optional[ExcursionRow]:
    """Open, extend or close the room's excursion for one stored reading.

    Takes the observation fields rather than a stored row so it can run before the
    reading has an id, and so the rule stays independent of the reading schema.

    Returns the record that was touched, or ``None`` when the room stayed in range
    and had no open event.
    """
    out_of_range = rules.is_out_of_range(
        temp_c=temp_c,
        ethylene_ppm=ethylene_ppm,
        door_open=door_open,
        target_temp_c=room.target_temp_c,
        max_ethylene_ppm=room.max_ethylene_ppm,
    )
    current = excursion_repo.open_for_room(session, room.room_id)

    if out_of_range:
        if current is None:
            return excursion_repo.open(
                session,
                room_id=room.room_id,
                crop=room.crop,
                started_at=ts,
                peak_temp_c=temp_c,
            )
        excursion_repo.extend(
            session,
            current,
            peak_temp_c=temp_c,
            duration_min=rules.duration_minutes(current.started_at, ts),
        )
        return current

    if current is None:
        return None

    duration = rules.duration_minutes(current.started_at, ts)
    charge = rules.penalty_days(current.peak_temp_c, room.target_temp_c, duration)
    excursion_repo.close(
        session,
        current,
        ended_at=ts,
        duration_min=duration,
        penalty_days=charge,
    )
    aging.charge_excursion(session, room, charge)
    return current
