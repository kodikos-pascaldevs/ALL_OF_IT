"""Alert persistence.

The lifecycle is narrow on purpose: an alert is opened, acknowledged once, and
closed once. There is no delete, so the alert log is a record of what the operator
was told and what they did about it, not a scratchpad.
"""

from __future__ import annotations

from datetime import datetime
from typing import Iterable, List, Optional

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from ..db.models import AlertRow
from ..domain import alerts as rules
from ..schemas.alert import AlertRecord


def to_schema(row: AlertRow, now: datetime) -> AlertRecord:
    return AlertRecord(
        alert_id=row.id,
        room_id=row.room_id,
        kind=row.kind,
        subject_ref=row.subject_ref,
        message=row.message,
        recommended_action=row.recommended_action,
        opened_at=row.opened_at,
        status=row.status,
        acknowledged_by=row.acknowledged_by,
        acknowledged_at=row.acknowledged_at,
        closed_at=row.closed_at,
        close_reason=row.close_reason,
        age_s=rules.age_seconds(row.opened_at, now),
        escalated=rules.is_escalated(row.status, row.opened_at, now),
        escalation_due_at=rules.escalation_due_at(row.opened_at).isoformat(),
    )


def open(
    session: Session,
    *,
    room_id: str,
    kind: str,
    subject_ref: str,
    message: str,
    recommended_action: str,
    opened_at: str,
) -> AlertRow:
    row = AlertRow(
        room_id=room_id,
        kind=kind,
        subject_ref=subject_ref,
        message=message,
        recommended_action=recommended_action,
        opened_at=opened_at,
        status=rules.OPEN,
    )
    session.add(row)
    return row


def find(
    session: Session,
    *,
    room_id: str,
    kind: str,
    subject_ref: str,
    statuses: Iterable[str],
) -> Optional[AlertRow]:
    """The live alert for one subject, if any.

    ``statuses`` is passed in rather than hard-coded: the stale reconciler wants
    "open or acknowledged" so it does not re-alert every poll, while the excursion
    reconciler keys on the excursion id instead.
    """
    statement = select(AlertRow).where(
        AlertRow.room_id == room_id,
        AlertRow.kind == kind,
        AlertRow.subject_ref == subject_ref,
        AlertRow.status.in_(tuple(statuses)),
    )
    return session.scalars(statement).first()


def get(session: Session, alert_id: int) -> Optional[AlertRow]:
    return session.get(AlertRow, alert_id)


def acknowledge(session: Session, row: AlertRow, *, actor: str, at: str) -> None:
    """Record who took responsibility, once. A second ack is a programming error."""
    if row.status != rules.OPEN:  # pragma: no cover - guarded by the service
        raise ValueError(f"alert {row.id} is {row.status} and cannot be acknowledged")
    row.status = rules.ACKNOWLEDGED
    row.acknowledged_by = actor
    row.acknowledged_at = at


def close(session: Session, row: AlertRow, *, at: str, reason: str) -> None:
    """Close a live alert. A closed alert is immutable."""
    if row.status == rules.CLOSED:  # pragma: no cover - guarded by the service
        raise ValueError(f"alert {row.id} is already closed")
    row.status = rules.CLOSED
    row.closed_at = at
    row.close_reason = reason


def list_alerts(
    session: Session,
    *,
    status: Optional[str] = None,
    limit: int = 50,
) -> List[AlertRow]:
    """Alerts, newest first. ``status=None`` means every state."""
    statement = select(AlertRow)
    if status is not None:
        statement = statement.where(AlertRow.status == status)
    statement = statement.order_by(AlertRow.opened_at.desc(), AlertRow.id.desc()).limit(limit)
    return list(session.scalars(statement))


def count_open(session: Session) -> int:
    statement = (
        select(func.count()).select_from(AlertRow).where(AlertRow.status == rules.OPEN)
    )
    return session.scalar(statement) or 0
