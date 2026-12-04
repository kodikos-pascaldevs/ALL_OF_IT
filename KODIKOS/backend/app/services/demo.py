"""Demo reset.

A demo is shown more than once: between judges, after a bad experiment, or when
someone advanced the clock thirty days. Deleting the database file by hand is not
a workflow, so this module rebuilds the seed in one transaction.

It is destructive and therefore guarded by a typed confirmation. It deletes demo
data only: rooms, lots and settings. It cannot touch equipment, because no such
path exists.
"""

from __future__ import annotations

from sqlalchemy import delete, func, select
from sqlalchemy.orm import Session

from ..db import seed
from ..db.models import (
    AlertRow,
    DispatchOrderRow,
    ExcursionRow,
    LotRow,
    ReadingRow,
    RoomRow,
    SettingRow,
    WriteOffRow,
)
from ..repositories import setting_repo
from ..schemas.demo import ResetResult

# The operator must type this exactly. Not a checkbox: a click can be a reflex.
CONFIRMATION = "RESET"


def feed_paused(session: Session) -> bool:
    """True when the demo's simulated feed is paused."""
    return setting_repo.get(session, setting_repo.KEY_FEED_PAUSED) == "1"


def set_feed_paused(session: Session, paused: bool) -> None:
    """Pause or resume the simulated feed. Caller commits."""
    setting_repo.put(session, setting_repo.KEY_FEED_PAUSED, "1" if paused else "0")


def reset(session: Session) -> ResetResult:
    """Delete the demo data and reseed. Caller commits."""
    # Children before parents: alert, excursion, reading and lot all point at a
    # room with RESTRICT, so deleting a room before its children would be refused
    # - correctly.
    session.execute(delete(AlertRow))
    session.execute(delete(DispatchOrderRow))
    session.execute(delete(ExcursionRow))
    session.execute(delete(WriteOffRow))
    session.execute(delete(ReadingRow))
    session.execute(delete(LotRow))
    session.execute(delete(RoomRow))
    session.execute(delete(SettingRow))
    session.flush()

    seed.seed_if_empty(session)
    # Seeding writes the schema version and seed id; the clock offset is reset
    # explicitly so "the demo starts at today" is visible in the data, not implied
    # by a missing row.
    setting_repo.put(session, setting_repo.KEY_CLOCK_OFFSET, "0")
    session.flush()

    rooms = session.scalar(select(func.count()).select_from(RoomRow)) or 0
    lots = session.scalar(select(func.count()).select_from(LotRow)) or 0
    return ResetResult(
        message="Demo reset: seed data restored and the clock returned to today.",
        rooms_created=rooms,
        lots_created=lots,
        clock_offset_hours=0.0,
    )
