"""Room freshness as a service, so every route judges staleness the same way.

There is no background job and no stored status: freshness is computed from the
last reading whenever it is read. That costs one timestamp comparison per room and
removes a whole class of bugs where the flag and the data disagree.
"""

from __future__ import annotations

from datetime import datetime
from typing import Dict, Set

from sqlalchemy.orm import Session

from ..domain import freshness as rules
from ..domain.clock import utc_now
from ..repositories import room_repo


def for_room(room, now: datetime) -> rules.Freshness:
    return rules.evaluate(room.last_updated, room.expected_interval_s, now)


def for_rooms(session: Session, now: datetime | None = None) -> Dict[str, rules.Freshness]:
    """Freshness for every room, keyed by room id."""
    moment = now or utc_now()
    return {row.room_id: for_room(row, moment) for row in room_repo.list_rooms(session)}


def stale_room_ids(session: Session, now: datetime | None = None) -> Set[str]:
    """Rooms whose last reading is too old to trust.

    Used to mark their lots' life estimates as unconfirmed. A room with no data at
    all is not marked stale - there is nothing to have drifted from - but it is
    also not LIVE, which the room card shows.
    """
    return {
        room_id
        for room_id, freshness in for_rooms(session, now).items()
        if freshness.status == rules.STALE
    }
