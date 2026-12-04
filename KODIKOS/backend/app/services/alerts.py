"""Alerts: materialise the alert log from room state, and acknowledge it.

There is no background job. ``reconcile`` is a projection that runs when the log
is read: it opens the alert a room's state calls for and closes the stale alert a
recovered room no longer needs. Listing is therefore always current, which matters
more than purity for a demo where nothing else guarantees a sweep ran.

The two kinds behave differently on purpose:

* A **stale sensor** alert is closed when the room reports again. The condition is
  gone; leaving the alert open would be a standing false alarm.
* An **excursion** alert stays OPEN until a human acknowledges it (FR-10), even
  after the room recovers. The event happened and someone must take
  responsibility for it; recovery does not erase that.
"""

from __future__ import annotations

from datetime import datetime
from typing import Optional

from sqlalchemy.orm import Session

from ..db.models import AlertRow
from ..domain import alerts as rules
from ..domain import freshness as freshness_rules
from ..domain.clock import utc_now
from ..repositories import alert_repo, excursion_repo, room_repo
from . import freshness as freshness_service


class AlertNotFound(LookupError):
    """No alert with that id."""

    def __init__(self, alert_id: int) -> None:
        super().__init__(alert_id)
        self.alert_id = alert_id


class AlertNotOpen(ValueError):
    """The alert exists but is not in a state that can be acknowledged."""

    def __init__(self, status: str) -> None:
        super().__init__(status)
        self.status = status


def reconcile(session: Session, now: Optional[datetime] = None) -> bool:
    """Open and close alerts so the log matches the rooms. Caller commits.

    Returns True when anything changed, so the caller can skip a commit on the
    common case where nothing needs doing.
    """
    moment = now or utc_now()
    changed = False
    freshness = freshness_service.for_rooms(session, moment)

    for room in room_repo.list_rooms(session):
        state = freshness[room.room_id]

        live_stale = alert_repo.find(
            session,
            room_id=room.room_id,
            kind=rules.STALE_SENSOR,
            subject_ref="stale",
            statuses=(rules.OPEN, rules.ACKNOWLEDGED),
        )
        if state.status == freshness_rules.STALE:
            if live_stale is None:
                alert_repo.open(
                    session,
                    room_id=room.room_id,
                    kind=rules.STALE_SENSOR,
                    subject_ref="stale",
                    message=f"{room.room_id} has not reported for {state.age_s} s",
                    recommended_action=rules.STALE_ACTION,
                    opened_at=moment.isoformat(),
                )
                changed = True
        elif live_stale is not None:
            alert_repo.close(
                session,
                live_stale,
                at=moment.isoformat(),
                reason="Room is reporting again",
            )
            changed = True

        excursion = excursion_repo.open_for_room(session, room.room_id)
        if excursion is None:
            continue

        subject_ref = f"excursion:{excursion.id}"
        existing = alert_repo.find(
            session,
            room_id=room.room_id,
            kind=rules.EXCURSION,
            subject_ref=subject_ref,
            statuses=(rules.OPEN, rules.ACKNOWLEDGED),
        )
        if existing is None:
            alert_repo.open(
                session,
                room_id=room.room_id,
                kind=rules.EXCURSION,
                subject_ref=subject_ref,
                message=f"{room.room_id} excursion open, peak {excursion.peak_temp_c} °C",
                recommended_action=rules.EXCURSION_ACTION,
                opened_at=excursion.started_at,
            )
            changed = True

    return changed


def acknowledge(
    session: Session,
    alert_id: int,
    actor: str,
    now: Optional[datetime] = None,
) -> AlertRow:
    """Record who acknowledged an alert. Caller commits.

    Raises :class:`AlertNotFound` for an unknown id and :class:`AlertNotOpen` when
    the alert is already acknowledged or closed - a second acknowledgement would
    overwrite the first person's name, which is worse than refusing.
    """
    row = alert_repo.get(session, alert_id)
    if row is None:
        raise AlertNotFound(alert_id)
    if row.status != rules.OPEN:
        raise AlertNotOpen(row.status)

    alert_repo.acknowledge(session, row, actor=actor, at=(now or utc_now()).isoformat())
    return row
