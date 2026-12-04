"""Telemetry payloads.

The ingest schema is strict on purpose (NFR-09): an unknown field is rejected
rather than ignored. A silently dropped field is how a device and a server drift
apart for a month before anyone notices that humidity was never stored.

There is deliberately no ``ts`` field. The server stamps arrival time, because a
caller who can choose the timestamp can write a reading that places the room at
4 °C during an excursion it never measured.
"""

from __future__ import annotations

from pydantic import BaseModel, ConfigDict, Field

# Same limits as the database CHECK constraints in ``db/models.py``. Both layers
# are deliberate: Pydantic produces a readable error, the database is the final
# guarantee.
TEMP_MIN_C = -30.0
TEMP_MAX_C = 80.0
HUMIDITY_MIN_PCT = 0.0
HUMIDITY_MAX_PCT = 100.0
ETHYLENE_MIN_PPM = 0.0
ETHYLENE_MAX_PPM = 100.0


class TelemetryIn(BaseModel):
    """One sensor sample. Sensor fields only: no relay, setpoint or override."""

    model_config = ConfigDict(extra="forbid")

    room_id: str = Field(min_length=1, max_length=32)
    temp_c: float = Field(ge=TEMP_MIN_C, le=TEMP_MAX_C)
    humidity_pct: float = Field(ge=HUMIDITY_MIN_PCT, le=HUMIDITY_MAX_PCT)
    ethylene_ppm: float = Field(default=0.0, ge=ETHYLENE_MIN_PPM, le=ETHYLENE_MAX_PPM)
    door_open: bool = False


class ReadingRecord(BaseModel):
    """A stored reading, as history returns it."""

    reading_id: int
    room_id: str
    ts: str
    temp_c: float
    humidity_pct: float
    ethylene_ppm: float
    door_open: bool
    source: str


class TelemetryAccepted(BaseModel):
    """What the device gets back. Enough to confirm storage, nothing more."""

    reading_id: int
    room_id: str
    ts: str
    room_status: str
