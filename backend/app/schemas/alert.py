"""Alerts as the API returns them."""

from __future__ import annotations

from typing import Optional

from pydantic import BaseModel, Field, field_validator


class AlertRecord(BaseModel):
    """One operator-facing alert.

    ``escalated`` and ``age_s`` are derived on read from ``opened_at`` and the
    clock, so a client never has to trust a flag that may have gone stale.
    ``escalation_due_at`` is when an unacknowledged alert will escalate.
    """

    alert_id: int
    room_id: str
    kind: str
    subject_ref: str
    message: str
    recommended_action: str
    opened_at: str
    status: str
    acknowledged_by: Optional[str] = None
    acknowledged_at: Optional[str] = None
    closed_at: Optional[str] = None
    close_reason: Optional[str] = None
    age_s: int
    escalated: bool
    escalation_due_at: str


class AlertAck(BaseModel):
    """Who is taking responsibility for an alert.

    Required, and required to be a name: FR-10 asks for "who and when", and an
    anonymous acknowledgement is not an acknowledgement. Until hosted auth lands
    (TASK-37) the client supplies a demo operator name; that seam is deliberate.
    """

    actor: str = Field(min_length=1, max_length=80)

    @field_validator("actor")
    @classmethod
    def _named(cls, value: str) -> str:
        """A blank name is not a name. Strip, then refuse an empty result."""
        value = value.strip()
        if not value:
            raise ValueError("must be a name, not blank")
        return value
