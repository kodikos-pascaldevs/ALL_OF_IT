"""Lot records: what enters the store, and what the API returns about it."""

from __future__ import annotations

from typing import Optional

from pydantic import BaseModel, Field


class LotCreate(BaseModel):
    """Intake input. Validated at the boundary before any domain logic runs."""

    crop: str
    room_id: str
    supplier: str = Field(default="Coopérative Mitidja", max_length=120)
    weight_kg: int = Field(gt=0)
    intake_quality_score: float = Field(ge=0.5, le=1.0, default=0.9)
    pre_arrival_delay_hours: int = Field(ge=0, le=72, default=2)


class LotRecord(BaseModel):
    """A stored lot as the API returns it."""

    lot_id: str
    crop: str
    room_id: str
    supplier: str
    weight_kg: int
    value_dzd: int
    volume_m3: float = 0.0
    received_at: str = ""
    intake_quality_score: float
    pre_arrival_delay_hours: int
    days_in_storage: int
    excursion_penalty_days: float
    safe_days_remaining: float
    urgency: str  # CRITICAL, WARNING, SAFE
    status: str   # IN_STORAGE, DISPATCHED
    dispatched_at: Optional[str] = None
    # True when the room that holds this lot stopped reporting, so the life
    # estimate is the last known one and may have drifted. Derived on read.
    estimate_unconfirmed: bool = False
