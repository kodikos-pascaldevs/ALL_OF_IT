"""The demo clock.

A cold store's whole value is about time: a lot that has 2 days left must be
dispatched before one that has 8. A demo cannot wait two days, so the clock can
be advanced. The offset is **persisted**, which means a judge who advances 24 h,
restarts the API and reloads the page sees the same simulated date - not a
silently reset demo.

Only lot ageing follows the simulated clock. Sensor readings keep real
timestamps, because "when did this reading arrive" is an operational fact and
should not be invented.
"""

from __future__ import annotations

from datetime import datetime, timedelta

from sqlalchemy.orm import Session

from ..domain.clock import utc_now
from ..repositories import setting_repo
from ..schemas.demo import ClockState
from . import aging

KEY_CLOCK_OFFSET = setting_repo.KEY_CLOCK_OFFSET


def get_offset_hours(session: Session) -> float:
    raw = setting_repo.get(session, KEY_CLOCK_OFFSET)
    if raw is None:
        return 0.0
    try:
        return float(raw)
    except ValueError:  # pragma: no cover - only a corrupt database can do this
        return 0.0


def simulated_now(session: Session) -> datetime:
    return utc_now() + timedelta(hours=get_offset_hours(session))


def simulated_now_iso(session: Session) -> str:
    return simulated_now(session).isoformat()


def state(session: Session, lots_updated: int = 0) -> ClockState:
    return ClockState(
        simulated_now=simulated_now_iso(session),
        real_now=utc_now().isoformat(),
        offset_hours=get_offset_hours(session),
        lots_updated=lots_updated,
    )


def advance(session: Session, hours: float) -> ClockState:
    """Move the demo clock forward and re-age every lot that is still stored."""
    total = round(get_offset_hours(session) + hours, 2)
    setting_repo.put(session, KEY_CLOCK_OFFSET, str(total))

    updated = aging.recompute(session, simulated_now(session))
    return state(session, lots_updated=updated)
