"""Cold-room observation state.

Observation only. There is deliberately no relay, setpoint or manual-override
field: SmartStock is decision support and must never control equipment.
"""

from __future__ import annotations

from typing import Optional

from pydantic import BaseModel, Field


class RoomState(BaseModel):
    """Observed state of a cold room, as returned by the read API."""

    room_id: str
    name: str
    crop: str
    source: str  # "WOKWI_MQTT" or "SIMULATOR"
    target_temp_c: float
    max_humidity_pct: float
    max_ethylene_ppm: float
    temp_c: float
    humidity_pct: float
    ethylene_ppm: float
    door_open: bool
    excursion_active: bool = False
    last_updated: str
    expected_interval_s: int = Field(default=15, gt=0, le=3600)
    capacity_m3: float = Field(gt=0)


class RoomView(RoomState):
    """A room plus its derived occupancy.

    ``used_m3`` and friends are computed from the lots in storage, never stored,
    so they cannot drift away from the lots they describe.
    """

    used_m3: float = 0.0
    available_m3: float = 0.0
    occupancy_pct: float = 0.0
    # How many lots physically occupy the room. Derived, never stored.
    lot_count: int = 0

    # Derived on every read from ``last_updated`` and the clock, never stored.
    status: str = "LIVE"  # LIVE, STALE, NO_DATA
    stale_for_s: Optional[int] = None
    stale_after_s: int = 45
    recommended_action: Optional[str] = None


class RoomCreate(BaseModel):
    """Input for creating or updating a room. No equipment control fields."""

    room_id: str = Field(min_length=1, max_length=32)
    name: str = Field(min_length=1, max_length=120)
    crop: str
    source: str = "SIMULATOR"
    target_temp_c: float
    max_humidity_pct: float = Field(ge=0, le=100)
    max_ethylene_ppm: float = Field(ge=0)
    capacity_m3: float = Field(gt=0)
