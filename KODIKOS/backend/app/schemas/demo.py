"""Demo-control schemas.

These exist so the demo can be repeatable (advance the clock, reset the data).
They are explicitly *demo* endpoints: a production deployment would not expose
them, and they never touch equipment.
"""

from __future__ import annotations

from pydantic import BaseModel, Field


class ClockAdvance(BaseModel):
    """Advance the simulated clock. Forward only, up to 30 days per call."""

    hours: float = Field(gt=0, le=720)


class ClockState(BaseModel):
    simulated_now: str
    real_now: str
    offset_hours: float
    lots_updated: int = 0


class ResetRequest(BaseModel):
    """Typed confirmation: a reset destroys every lot, so it must be deliberate."""

    confirm: str


class ResetResult(BaseModel):
    message: str
    rooms_created: int
    lots_created: int
    clock_offset_hours: float
