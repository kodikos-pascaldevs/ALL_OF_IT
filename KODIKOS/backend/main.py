"""SmartStock Agro API.

Entry point and HTTP layer. Business rules live in ``app/domain``, persistence in
``app/repositories``, configuration in ``app/core``.

The API writes sensor readings and lot records. It cannot command equipment: no
relay, setpoint or control route exists anywhere, and a test enforces that.
"""

from __future__ import annotations

import asyncio
import logging
import random
import sys
import time
from contextlib import asynccontextmanager
from pathlib import Path
from typing import List, Optional

from fastapi import Depends, FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy.orm import Session

from app.core.config import ConfigError, Settings, get_settings
from app.db import seed
from app.db.bootstrap import prepare_database
from app.db.session import check_database, get_db, get_session_factory, init_db
from app.domain.clock import utc_now_iso
from app.domain.crops import CROP_PROFILES
from app.domain.lot_factory import build_new_lot
from app.domain.shelf_life import classify_urgency, compute_safe_days
from app.repositories import lot_repo, room_repo
from app.schemas.demo import ClockAdvance, ClockState, ResetRequest, ResetResult
from app.schemas.lot import LotCreate, LotRecord
from app.schemas.room import RoomState, RoomView
from app.services import clock as clock_service
from app.services import demo as demo_service
from app.services import occupancy as occupancy_service
from app.telemetry.mqtt_bridge import MqttBridge

# Allow importing the benchmark simulation from ../simulation
ROOT_DIR = Path(__file__).resolve().parent.parent
sys.path.append(str(ROOT_DIR / "simulation"))
from fefo_vs_fifo_sim import generate_synthetic_lots, run_strategy  # noqa: E402

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(name)s: %(message)s")
logger = logging.getLogger("smartstock")

try:
    settings: Settings = get_settings()
except ConfigError as exc:
    # Fail fast and loudly: a misconfigured deployment must not serve partial data.
    raise SystemExit(f"SmartStock configuration error: {exc}") from None

logger.info("Starting with configuration: %s", settings.describe())

# Timestamp of the last reading received from a real sensor, if any.
last_sensor_seen: float = 0.0


# ---------------------------------------------------------------------------
# Domain helpers used by the simulator and the telemetry handler
# ---------------------------------------------------------------------------
def apply_excursion_penalty(session: Session, room: "RoomState | object") -> None:
    """Penalise remaining life for lots in a room that is out of range.

    NOTE: this charges a penalty per telemetry tick, which over-penalises long
    excursions. It is preserved here to avoid mixing a behaviour change into the
    persistence change; slice 2 replaces it with one excursion record plus ageing
    from the temperature series.
    """
    temp_excess = max(0.0, room.temp_c - (room.target_temp_c + 1.5))
    eth_excess = max(0.0, room.ethylene_ppm - room.max_ethylene_ppm)
    if temp_excess <= 0 and eth_excess <= 0:
        return

    penalty_tick = round((temp_excess * 0.08) + (eth_excess * 0.03), 2)
    for lot in lot_repo.list_by_room(session, room.room_id):
        lot.excursion_penalty_days = round(lot.excursion_penalty_days + penalty_tick, 2)
        lot.safe_days_remaining = compute_safe_days(
            lot.crop,
            lot.intake_quality_score,
            lot.pre_arrival_delay_hours,
            lot.days_in_storage,
            lot.excursion_penalty_days,
        )
        lot.urgency = classify_urgency(lot.safe_days_remaining)


def handle_sensor_telemetry(payload: dict) -> None:
    """Ingest one sample from the optional sensor bridge.

    Sensor fields only. Relay or override keys in the payload are ignored: this
    service never observes or acts on equipment control state.
    """
    global last_sensor_seen

    session = get_session_factory()()
    try:
        room = room_repo.get_room(session, "ROOM-1")
        if room is None:
            return

        last_sensor_seen = time.time()
        room.temp_c = float(payload.get("temp_c", room.temp_c))
        room.humidity_pct = float(payload.get("humidity_pct", room.humidity_pct))
        room.ethylene_ppm = float(payload.get("ethylene_ppm", room.ethylene_ppm))
        room.door_open = bool(payload.get("door_open", room.door_open))
        room.excursion_active = (
            room.temp_c > room.target_temp_c + 1.5
            or room.ethylene_ppm > room.max_ethylene_ppm
            or room.door_open
        )
        room.last_updated = utc_now_iso()
        apply_excursion_penalty(session, room)
        session.commit()
    except Exception:
        session.rollback()
        logger.exception("Failed to ingest a sensor reading")
    finally:
        session.close()


def _build_mqtt_bridge() -> Optional[MqttBridge]:
    """Create the bridge only when the operator opted in. Default: no socket, no broker."""
    if not settings.mqtt_enabled:
        logger.info("Telemetry source is the built-in simulator; no MQTT connection will be opened.")
        return None
    if not settings.mqtt_host:
        return None  # load_settings already rejects this; defensive only.
    return MqttBridge(
        host=settings.mqtt_host,
        port=settings.mqtt_port,
        topic=settings.mqtt_topic,
        on_telemetry=handle_sensor_telemetry,
        use_tls=settings.mqtt_use_tls,
        username=settings.mqtt_username,
        password=settings.mqtt_password,
    )


mqtt_bridge: Optional[MqttBridge] = _build_mqtt_bridge()


def _next_sample(room, rng: random.Random) -> tuple[float, float, float]:
    """One simulated observation for a room, following the room's own excursion state."""
    if room.excursion_active:
        temp = round(min(room.target_temp_c + 7.5, room.temp_c + rng.uniform(0.2, 0.7)), 1)
        ethylene = round(min(38.0, room.ethylene_ppm + rng.uniform(0.5, 1.5)), 1)
        humidity = round(min(97.0, room.humidity_pct + rng.uniform(0.1, 0.5)), 1)
    else:
        temp = round(room.target_temp_c + rng.uniform(-0.3, 0.6), 1)
        humidity = round(87.0 + rng.uniform(-1.5, 2.0), 1)
        ethylene = round(max(1.0, 3.5 + rng.uniform(-0.8, 1.2)), 1)
    return temp, humidity, ethylene


async def simulator_loop() -> None:
    """Generate sensor readings for every room on a fixed interval.

    This is the default telemetry source, so the demo needs no network, no broker
    and no hardware. It writes sensor readings only: no relays, no setpoints.
    """
    interval = settings.simulator_interval_s
    rng = random.Random(seed.DEMO_SEED)
    while True:
        await asyncio.sleep(interval)
        now_ts = time.time()
        session = get_session_factory()()
        try:
            for room in room_repo.list_rooms(session):
                # A live sensor owns ROOM-1 while it is sending.
                if room.room_id == "ROOM-1" and (now_ts - last_sensor_seen) < 8.0:
                    continue

                temp, humidity, ethylene = _next_sample(room, rng)
                room.temp_c = temp
                room.humidity_pct = humidity
                room.ethylene_ppm = ethylene
                room.last_updated = utc_now_iso()
                apply_excursion_penalty(session, room)
            session.commit()
        except Exception:
            session.rollback()
            logger.exception("Simulator tick failed")
        finally:
            session.close()


@asynccontextmanager
async def lifespan(app: FastAPI):
    prepare_database()

    if mqtt_bridge is not None:
        mqtt_bridge.start()
    task = asyncio.create_task(simulator_loop())
    try:
        yield
    finally:
        task.cancel()
        if mqtt_bridge is not None:
            mqtt_bridge.stop()


app = FastAPI(title="SmartStock Agro API", version="1.0.0", lifespan=lifespan)

# Explicit allow-list, never "*". A wildcard origin with credentials is rejected by
# browsers anyway and would let any site drive the API.
app.add_middleware(
    CORSMiddleware,
    allow_origins=list(settings.cors_origins),
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


# ---------------------------------------------------------------------------
# Routes
# ---------------------------------------------------------------------------
@app.get("/api/health")
def health():
    return {
        "status": "ok",
        "telemetry_source": settings.telemetry_source,
        "mqtt_connected": mqtt_bridge.connected if mqtt_bridge is not None else False,
        "wokwi_live": (time.time() - last_sensor_seen) < 8.0,
        "database": "ok" if check_database() else "error",
    }


@app.get("/api/rooms", response_model=List[RoomView])
def get_rooms(db: Session = Depends(get_db)):
    """Rooms with capacity and derived occupancy.

    Occupancy is computed from the lots in storage on every read, so it can never
    disagree with the lots the queue shows.
    """
    views: List[RoomView] = []
    for row in room_repo.list_rooms(db):
        occupancy = occupancy_service.for_room(db, row.room_id, row.capacity_m3)
        views.append(
            room_repo.to_view(
                row,
                used_m3=occupancy.used_m3,
                available_m3=occupancy.available_m3,
                occupancy_pct=occupancy.occupancy_pct,
            )
        )
    return views


@app.post("/api/rooms/{room_id}/excursion", response_model=RoomState)
def trigger_excursion(room_id: str, db: Session = Depends(get_db)):
    """DEMO ONLY: inject a simulated excursion so the demo is repeatable."""
    room = room_repo.get_room(db, room_id)
    if room is None:
        raise HTTPException(status_code=404, detail="Room not found")

    room.excursion_active = True
    room.temp_c = round(room.target_temp_c + 5.8, 1)
    room.ethylene_ppm = round(room.max_ethylene_ppm + 8.5, 1)
    room.door_open = True
    room.last_updated = utc_now_iso()
    apply_excursion_penalty(db, room)
    db.commit()
    return room_repo.to_schema(room)


@app.post("/api/rooms/{room_id}/reset", response_model=RoomState)
def reset_room(room_id: str, db: Session = Depends(get_db)):
    """DEMO ONLY: clear a simulated excursion and return the room to its nominal reading."""
    room = room_repo.get_room(db, room_id)
    if room is None:
        raise HTTPException(status_code=404, detail="Room not found")

    room.excursion_active = False
    room.door_open = False
    room.temp_c = room.target_temp_c
    room.ethylene_ppm = 3.0
    room.last_updated = utc_now_iso()
    db.commit()
    return room_repo.to_schema(room)


@app.get("/api/dispatch-queue", response_model=List[LotRecord])
def get_dispatch_queue(db: Session = Depends(get_db)):
    return [lot_repo.to_schema(row) for row in lot_repo.list_in_storage(db)]


@app.get("/api/lots", response_model=List[LotRecord])
def get_all_lots(db: Session = Depends(get_db)):
    return [lot_repo.to_schema(row) for row in lot_repo.list_lots(db)]


@app.post("/api/lots", response_model=LotRecord)
def create_lot(payload: LotCreate, db: Session = Depends(get_db)):
    room = room_repo.get_room(db, payload.room_id)
    if room is None:
        raise HTTPException(status_code=404, detail="Room not found")

    lot = build_new_lot(payload, lot_repo.next_lot_number(db), clock_service.simulated_now_iso(db))

    # Capacity is a real constraint, not a warning: accepting a lot that does not
    # fit would make the occupancy the operator trusts a lie.
    occupancy = occupancy_service.for_room(db, room.room_id, room.capacity_m3)
    if not occupancy_service.fits(occupancy, lot.volume_m3):
        raise HTTPException(
            status_code=409,
            detail=(
                f"Not enough space in {room.room_id}: the lot needs {lot.volume_m3} m³, "
                f"only {occupancy.available_m3} m³ of {occupancy.capacity_m3} m³ is free."
            ),
        )

    try:
        lot_repo.add_lot(db, lot)
        db.commit()
    except Exception:
        db.rollback()
        raise
    return lot


@app.post("/api/lots/{lot_id}/dispatch")
def dispatch_lot(lot_id: str, db: Session = Depends(get_db)):
    row = lot_repo.get_lot(db, lot_id)
    if row is None:
        raise HTTPException(status_code=404, detail="Lot not found")
    if row.status == "DISPATCHED":
        raise HTTPException(status_code=400, detail="Lot already dispatched")

    lot_repo.mark_dispatched(db, row, utc_now_iso())
    db.commit()
    return {
        "message": f"Dispatch order generated for {row.lot_id}",
        "certificate_id": f"CERT-DZ-{row.lot_id}",
        "lot": lot_repo.to_schema(row),
    }


@app.get("/api/benchmark")
def get_benchmark():
    sim_lots = generate_synthetic_lots(50)
    results = [run_strategy(s, sim_lots) for s in ["ADHOC", "FIFO", "DYNAMIC_FEFO"]]
    return {
        "sample_size": 50,
        "results": results,
        "saved_vs_adhoc_dzd": results[0]["spoiled_value_dzd"] - results[2]["spoiled_value_dzd"],
        "saved_vs_fifo_dzd": results[1]["spoiled_value_dzd"] - results[2]["spoiled_value_dzd"],
    }


@app.get("/api/crops")
def get_crops():
    return CROP_PROFILES


# ---------------------------------------------------------------------------
# Demo controls (repeatability, not equipment)
# ---------------------------------------------------------------------------
@app.get("/api/demo/clock", response_model=ClockState)
def get_demo_clock(db: Session = Depends(get_db)):
    """Current simulated time. The UI shows this so nobody mistakes it for real time."""
    return clock_service.state(db)


@app.post("/api/demo/clock", response_model=ClockState)
def advance_demo_clock(payload: ClockAdvance, db: Session = Depends(get_db)):
    """Advance the simulated clock and re-age every lot still in storage.

    Forward only: moving the clock back would make remaining life grow, which is
    not something that happens to fruit.
    """
    try:
        result = clock_service.advance(db, payload.hours)
        db.commit()
    except Exception:
        db.rollback()
        raise
    return result


@app.post("/api/demo/reset", response_model=ResetResult)
def reset_demo(payload: ResetRequest, db: Session = Depends(get_db)):
    """DEMO ONLY: restore the seed data and return the clock to today.

    Destructive, so it requires the operator to type the confirmation word. A
    reset is one transaction: either the whole seed comes back or nothing changes.
    """
    if payload.confirm != demo_service.CONFIRMATION:
        raise HTTPException(
            status_code=400,
            detail=f"Type {demo_service.CONFIRMATION} to confirm the demo reset.",
        )

    try:
        result = demo_service.reset(db)
        db.commit()
    except Exception:
        db.rollback()
        raise
    return result
