from typing import Optional
from pydantic import BaseModel, Field


class RoomState(BaseModel):
    """Observed state of a cold room. Read-only: this API only reports, never commands.

    There is deliberately no relay, setpoint or manual-override field. SmartStock is
    decision support; equipment control stays with the facility's own refrigeration
    controller. Never add a writable equipment field here.
    """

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


class LotCreate(BaseModel):
    crop: str
    room_id: str
    supplier: str = "Coopérative Mitidja"
    weight_kg: int = Field(gt=0)
    intake_quality_score: float = Field(ge=0.5, le=1.0, default=0.9)
    pre_arrival_delay_hours: int = Field(ge=0, le=72, default=2)


class LotRecord(BaseModel):
    lot_id: str
    crop: str
    room_id: str
    supplier: str
    weight_kg: int
    value_dzd: int
    intake_quality_score: float
    pre_arrival_delay_hours: int
    days_in_storage: int
    excursion_penalty_days: float
    safe_days_remaining: float
    urgency: str  # CRITICAL, WARNING, SAFE
    status: str   # IN_STORAGE, DISPATCHED
    dispatched_at: Optional[str] = None
