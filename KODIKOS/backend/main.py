import asyncio
import logging
import random
import sys
import time
from contextlib import asynccontextmanager
from pathlib import Path
from typing import Dict, List, Optional

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware

from app.core.config import ConfigError, Settings, get_settings
from app.db.seed import create_initial_lots, create_initial_rooms
from app.domain.clock import utc_now_iso
from app.domain.crops import CROP_PROFILES
from app.domain.lot_factory import build_new_lot
from app.domain.shelf_life import classify_urgency, compute_safe_days
from app.schemas.lot import LotCreate, LotRecord
from app.schemas.room import RoomState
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

rooms: Dict[str, RoomState] = create_initial_rooms()
lots: List[LotRecord] = create_initial_lots()
alerts: List[dict] = []
lot_counter = 108
last_wokwi_seen: float = 0.0


def apply_excursion_to_room_lots(room: RoomState) -> None:
    """Penalize remaining safe days when a room experiences temp/ethylene excursion."""
    temp_excess = max(0.0, room.temp_c - (room.target_temp_c + 1.5))
    eth_excess = max(0.0, room.ethylene_ppm - room.max_ethylene_ppm)
    if temp_excess <= 0 and eth_excess <= 0:
        return

    penalty_tick = round((temp_excess * 0.08) + (eth_excess * 0.03), 2)
    for lot in lots:
        if lot.room_id == room.room_id and lot.status == "IN_STORAGE":
            lot.excursion_penalty_days = round(lot.excursion_penalty_days + penalty_tick, 2)
            lot.safe_days_remaining = compute_safe_days(
                lot.crop,
                lot.intake_quality_score,
                lot.pre_arrival_delay_hours,
                lot.days_in_storage,
                lot.excursion_penalty_days,
            )
            lot.urgency = classify_urgency(lot.safe_days_remaining)


def handle_wokwi_telemetry(payload: dict) -> None:
    """Ingest one telemetry sample from the optional sensor bridge.

    Sensor fields only. Any relay/override keys in the payload are ignored: this
    service never observes or acts on equipment control state.
    """
    global last_wokwi_seen
    room = rooms.get("ROOM-1")
    if room is None:
        return

    last_wokwi_seen = time.time()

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
    apply_excursion_to_room_lots(room)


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
        on_telemetry=handle_wokwi_telemetry,
        use_tls=settings.mqtt_use_tls,
        username=settings.mqtt_username,
        password=settings.mqtt_password,
    )


mqtt_bridge: Optional[MqttBridge] = _build_mqtt_bridge()


async def simulator_loop() -> None:
    """Generate sensor readings for every room on a fixed interval.

    This is the default telemetry source, so the demo needs no network, no broker
    and no hardware. It writes sensor readings only: no relays, no setpoints.
    """
    interval = settings.simulator_interval_s
    rng = random.Random(42)
    while True:
        await asyncio.sleep(interval)
        now_ts = time.time()
        for room_id, room in rooms.items():
            # Skip ROOM-1 when live sensor telemetry has arrived recently.
            if room_id == "ROOM-1" and (now_ts - last_wokwi_seen) < 8.0:
                continue

            if room.excursion_active:
                room.temp_c = round(min(room.target_temp_c + 7.5, room.temp_c + rng.uniform(0.2, 0.7)), 1)
                room.ethylene_ppm = round(min(38.0, room.ethylene_ppm + rng.uniform(0.5, 1.5)), 1)
                room.humidity_pct = round(min(97.0, room.humidity_pct + rng.uniform(0.1, 0.5)), 1)
            else:
                room.temp_c = round(room.target_temp_c + rng.uniform(-0.3, 0.6), 1)
                room.humidity_pct = round(87.0 + rng.uniform(-1.5, 2.0), 1)
                room.ethylene_ppm = round(max(1.0, 3.5 + rng.uniform(-0.8, 1.2)), 1)

            room.last_updated = utc_now_iso()
            apply_excursion_to_room_lots(room)


@asynccontextmanager
async def lifespan(app: FastAPI):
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


@app.get("/api/health")
def health():
    return {
        "status": "ok",
        "telemetry_source": settings.telemetry_source,
        "mqtt_connected": mqtt_bridge.connected if mqtt_bridge is not None else False,
        "wokwi_live": (time.time() - last_wokwi_seen) < 8.0,
    }


@app.get("/api/rooms", response_model=List[RoomState])
def get_rooms():
    return list(rooms.values())


@app.post("/api/rooms/{room_id}/excursion", response_model=RoomState)
def trigger_excursion(room_id: str):
    """DEMO ONLY: inject a simulated excursion so the demo is repeatable."""
    room = rooms.get(room_id)
    if room is None:
        raise HTTPException(status_code=404, detail="Room not found")
    room.excursion_active = True
    room.temp_c = round(room.target_temp_c + 5.8, 1)
    room.ethylene_ppm = round(room.max_ethylene_ppm + 8.5, 1)
    room.door_open = True
    room.last_updated = utc_now_iso()
    apply_excursion_to_room_lots(room)
    return room


@app.post("/api/rooms/{room_id}/reset", response_model=RoomState)
def reset_room(room_id: str):
    """DEMO ONLY: clear a simulated excursion and return the room to its nominal reading."""
    room = rooms.get(room_id)
    if room is None:
        raise HTTPException(status_code=404, detail="Room not found")
    room.excursion_active = False
    room.door_open = False
    room.temp_c = room.target_temp_c
    room.ethylene_ppm = 3.0
    room.last_updated = utc_now_iso()
    return room


@app.get("/api/dispatch-queue", response_model=List[LotRecord])
def get_dispatch_queue():
    in_storage = [l for l in lots if l.status == "IN_STORAGE"]
    in_storage.sort(key=lambda x: (x.safe_days_remaining, -x.value_dzd))
    return in_storage


@app.get("/api/lots", response_model=List[LotRecord])
def get_all_lots():
    return lots


@app.post("/api/lots", response_model=LotRecord)
def create_lot(payload: LotCreate):
    global lot_counter
    if payload.room_id not in rooms:
        raise HTTPException(status_code=404, detail="Room not found")
    new_lot = build_new_lot(payload, lot_counter)
    lot_counter += 1
    lots.append(new_lot)
    return new_lot


@app.post("/api/lots/{lot_id}/dispatch")
def dispatch_lot(lot_id: str):
    for lot in lots:
        if lot.lot_id == lot_id:
            if lot.status == "DISPATCHED":
                raise HTTPException(status_code=400, detail="Lot already dispatched")
            lot.status = "DISPATCHED"
            lot.dispatched_at = utc_now_iso()
            return {
                "message": f"Dispatch order generated for {lot.lot_id}",
                "certificate_id": f"CERT-DZ-{lot.lot_id}",
                "lot": lot,
            }
    raise HTTPException(status_code=404, detail="Lot not found")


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
