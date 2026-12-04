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
from typing import List, Literal, Optional

from fastapi import Depends, FastAPI, HTTPException, Query
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from sqlalchemy.orm import Session
from starlette.exceptions import HTTPException as StarletteHTTPException

from app.core.config import ConfigError, Settings, get_settings
from app.core.security import require_telemetry_key
from app.db import seed
from app.db.bootstrap import prepare_database
from app.db.session import check_database, get_db, get_session_factory
from app.domain import alerts as alert_rules
from app.domain import orders as order_rules
from app.domain.clock import iso_utc_bound, utc_now, utc_now_iso
from app.domain.crops import CROP_PROFILES
from app.domain.lot_factory import build_new_lot
from app.repositories import (
    alert_repo,
    excursion_repo,
    lot_repo,
    order_repo,
    reading_repo,
    room_repo,
)
from app.schemas.alert import AlertAck, AlertRecord
from app.schemas.demo import (
    ClockAdvance,
    ClockState,
    FeedState,
    FeedStatus,
    ResetRequest,
    ResetResult,
)
from app.schemas.excursion import ExcursionRecord
from app.schemas.lot import LotCreate, LotHold, LotRecord, LotRelease, LotWriteOff
from app.schemas.order import OrderApprove, OrderCreate, OrderRecord, OrderReject
from app.schemas.room import RoomState, RoomView
from app.schemas.telemetry import ReadingRecord, TelemetryAccepted, TelemetryIn
from app.services import alerts as alert_service
from app.services import clock as clock_service
from app.services import demo as demo_service
from app.services import freshness as freshness_service
from app.services import lifecycle as lifecycle_service
from app.services import occupancy as occupancy_service
from app.services import orders as order_service
from app.services import telemetry as telemetry_service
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
# Telemetry paths
# ---------------------------------------------------------------------------
def handle_sensor_telemetry(payload: dict) -> None:
    """Ingest one sample from the optional MQTT bridge.

    The payload is validated by the same schema as the HTTP endpoint, so a device
    cannot send a field the API would reject. The room comes from the payload: the
    earlier version hardcoded ROOM-1, which meant a sensor in another room silently
    overwrote the citrus room.
    """
    global last_sensor_seen

    session = get_session_factory()()
    try:
        sample = TelemetryIn.model_validate(payload)
        telemetry_service.ingest(session, sample, source="MQTT")
        last_sensor_seen = time.time()
        session.commit()
    except Exception:
        session.rollback()
        logger.exception("Rejected a sensor payload")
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


def _next_sample(room, rng: random.Random) -> tuple[float, float, float, bool]:
    """One simulated observation for a room, following the room's own excursion state."""
    if room.excursion_active:
        temp = round(min(room.target_temp_c + 7.5, room.temp_c + rng.uniform(0.2, 0.7)), 1)
        ethylene = round(min(38.0, room.ethylene_ppm + rng.uniform(0.5, 1.5)), 1)
        humidity = round(min(97.0, room.humidity_pct + rng.uniform(0.1, 0.5)), 1)
        door_open = True
    else:
        temp = round(room.target_temp_c + rng.uniform(-0.3, 0.6), 1)
        humidity = round(87.0 + rng.uniform(-1.5, 2.0), 1)
        ethylene = round(max(1.0, 3.5 + rng.uniform(-0.8, 1.2)), 1)
        door_open = False
    return temp, humidity, ethylene, door_open


async def simulator_loop() -> None:
    """Generate sensor readings for every room on a fixed interval.

    This is the default telemetry source, so the demo needs no network, no broker
    and no hardware. It writes through the same service as a real device, so the
    history it produces is indistinguishable in shape from measured data - only the
    ``source`` column says which one it was.
    """
    interval = settings.simulator_interval_s
    rng = random.Random(seed.DEMO_SEED)
    while True:
        await asyncio.sleep(interval)
        now_ts = time.time()
        session = get_session_factory()()
        try:
            # Demo fault injection: a paused feed stops writing, which is how a
            # dead sensor is demonstrated. The loop stays alive so resuming is
            # instant.
            if demo_service.feed_paused(session):
                continue

            for room in room_repo.list_rooms(session):
                # A live sensor owns ROOM-1 while it is sending.
                if room.room_id == "ROOM-1" and (now_ts - last_sensor_seen) < 8.0:
                    continue

                temp, humidity, ethylene, door_open = _next_sample(room, rng)
                telemetry_service.ingest(
                    session,
                    TelemetryIn(
                        room_id=room.room_id,
                        temp_c=temp,
                        humidity_pct=humidity,
                        ethylene_ppm=ethylene,
                        door_open=door_open,
                    ),
                    source="SIMULATOR",
                )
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
# Error format (NFR-09: a code and a readable detail, every time)
# ---------------------------------------------------------------------------
_STATUS_CODES = {
    400: "BAD_REQUEST",
    401: "UNAUTHORIZED",
    403: "FORBIDDEN",
    404: "NOT_FOUND",
    405: "METHOD_NOT_ALLOWED",
    409: "CONFLICT",
    422: "INVALID_INPUT",
    503: "UNAVAILABLE",
}


@app.exception_handler(StarletteHTTPException)
async def http_error_handler(request, exc: StarletteHTTPException):
    return JSONResponse(
        status_code=exc.status_code,
        content={
            "code": _STATUS_CODES.get(exc.status_code, "ERROR"),
            "detail": exc.detail,
        },
        headers=getattr(exc, "headers", None),
    )


@app.exception_handler(RequestValidationError)
async def validation_error_handler(request, exc: RequestValidationError):
    """Flatten Pydantic's list of internals into one sentence a UI can show."""
    first = exc.errors()[0]
    field = ".".join(str(part) for part in first.get("loc", ()) if part != "body")
    detail = f"{field}: {first['msg']}" if field else str(first["msg"])
    return JSONResponse(status_code=422, content={"code": "INVALID_INPUT", "detail": detail})


# ---------------------------------------------------------------------------
# Routes
# ---------------------------------------------------------------------------
@app.get("/api/health")
def health(db: Session = Depends(get_db)):
    return {
        "status": "ok",
        "telemetry_source": settings.telemetry_source,
        "telemetry_writes": "enabled" if settings.telemetry_writes_enabled else "disabled",
        "simulator_paused": demo_service.feed_paused(db),
        "mqtt_connected": mqtt_bridge.connected if mqtt_bridge is not None else False,
        "wokwi_live": (time.time() - last_sensor_seen) < 8.0,
        "database": "ok" if check_database() else "error",
    }


@app.post("/api/telemetry", response_model=TelemetryAccepted, status_code=201)
def ingest_telemetry(
    payload: TelemetryIn,
    db: Session = Depends(get_db),
    _: None = Depends(require_telemetry_key),
):
    """Machine-facing ingest: validate one sample and store it.

    Protected by ``X-Telemetry-Key``. If no key is configured the endpoint refuses
    every write (503) instead of accepting anonymous cold-chain evidence.
    """
    try:
        result = telemetry_service.ingest(db, payload, source="HTTP")
        db.commit()
    except telemetry_service.UnknownRoom as exc:
        db.rollback()
        raise HTTPException(status_code=404, detail=f"Unknown room {exc.room_id!r}") from None
    except Exception:
        db.rollback()
        raise

    return TelemetryAccepted(
        reading_id=result.reading.reading_id,
        room_id=result.reading.room_id,
        ts=result.reading.ts,
        room_status=result.room_status,
    )


@app.get("/api/rooms", response_model=List[RoomView])
def get_rooms(db: Session = Depends(get_db)):
    """Rooms with capacity, derived occupancy and freshness.

    Occupancy is computed from the lots in storage on every read, so it can never
    disagree with the lots the queue shows. Freshness is computed from the last
    reading and the clock, so it cannot go stale itself.
    """
    views: List[RoomView] = []
    moment = utc_now()
    for row in room_repo.list_rooms(db):
        occupancy = occupancy_service.for_room(db, row.room_id, row.capacity_m3)
        views.append(
            room_repo.to_view(
                row,
                used_m3=occupancy.used_m3,
                available_m3=occupancy.available_m3,
                occupancy_pct=occupancy.occupancy_pct,
                lot_count=occupancy.lot_count,
                freshness=freshness_service.for_room(row, moment),
            )
        )
    return views


@app.get("/api/rooms/{room_id}/lots", response_model=List[LotRecord])
def get_room_lots(room_id: str, db: Session = Depends(get_db)):
    """The lots physically inside one room.

    Same ``IN_STORAGE``/``HELD`` rule as occupancy and ``lot_count``, so the list
    behind "N lots in storage" always matches the number on the card. Ordered
    soonest-to-expire first. A lot in a stale room is flagged
    ``estimate_unconfirmed``, because its remaining life may have drifted.
    """
    if room_repo.get_room(db, room_id) is None:
        raise HTTPException(status_code=404, detail="Room not found")

    stale = freshness_service.stale_room_ids(db)
    return [
        lot_repo.to_schema(row, estimate_unconfirmed=row.room_id in stale)
        for row in lot_repo.list_occupying_in_room(db, room_id)
    ]


@app.get("/api/rooms/{room_id}/readings", response_model=List[ReadingRecord])
def get_room_readings(
    room_id: str,
    from_ts: Optional[str] = Query(default=None, alias="from"),
    to_ts: Optional[str] = Query(default=None, alias="to"),
    limit: int = Query(default=500, ge=1, le=5000),
    db: Session = Depends(get_db),
):
    """Temperature/humidity history for one room, oldest first.

    The server owns the clock: readings are stamped on arrival, so a caller can
    only choose the window it reads, never the time a sample claims to describe.
    Filters are normalised to UTC before comparison, because two ISO strings with
    different offsets do not sort chronologically as text.
    """
    if room_repo.get_room(db, room_id) is None:
        raise HTTPException(status_code=404, detail="Room not found")

    bounds = {}
    for name, value in (("from", from_ts), ("to", to_ts)):
        if value is None:
            continue
        try:
            bounds[name] = iso_utc_bound(value, upper=(name == "to"))
        except ValueError:
            raise HTTPException(
                status_code=422,
                detail=f"{name}: must be an ISO 8601 timestamp",
            ) from None

    rows = reading_repo.list_for_room(
        db,
        room_id,
        since=bounds.get("from"),
        until=bounds.get("to"),
        limit=limit,
    )
    return [reading_repo.to_schema(row) for row in rows]


@app.get("/api/rooms/{room_id}/excursions", response_model=List[ExcursionRecord])
def get_room_excursions(
    room_id: str,
    limit: int = Query(default=20, ge=1, le=200),
    db: Session = Depends(get_db),
):
    """Recorded out-of-range periods for one room, newest first.

    This is the evidence behind the excursion flag: when it started, how hot it
    got, how long it lasted and what it charged the lots in the room. An open
    record has ``ended_at = null`` and ``penalty_days = 0``, because the charge is
    applied when the event closes.
    """
    if room_repo.get_room(db, room_id) is None:
        raise HTTPException(status_code=404, detail="Room not found")

    return [excursion_repo.to_schema(row) for row in excursion_repo.list_for_room(db, room_id, limit)]


@app.post("/api/rooms/{room_id}/excursion", response_model=RoomState)
def trigger_excursion(room_id: str, db: Session = Depends(get_db)):
    """DEMO ONLY: inject a simulated excursion so the demo is repeatable.

    The injected values go through the normal telemetry path, so the excursion is a
    real reading in the history and the lots are penalised by the same code that
    handles a real one.
    """
    room = room_repo.get_room(db, room_id)
    if room is None:
        raise HTTPException(status_code=404, detail="Room not found")

    telemetry_service.ingest(
        db,
        TelemetryIn(
            room_id=room.room_id,
            temp_c=round(room.target_temp_c + 5.8, 1),
            humidity_pct=round(min(99.0, room.humidity_pct + 4.0), 1),
            ethylene_ppm=round(room.max_ethylene_ppm + 8.5, 1),
            door_open=True,
        ),
        source="SIMULATOR",
    )
    db.commit()
    return room_repo.to_schema(room)


@app.post("/api/rooms/{room_id}/reset", response_model=RoomState)
def reset_room(room_id: str, db: Session = Depends(get_db)):
    """DEMO ONLY: clear a simulated excursion and return the room to its nominal reading.

    Also a normal reading, so the recovery is visible in the history rather than
    the excursion simply vanishing from the record.
    """
    room = room_repo.get_room(db, room_id)
    if room is None:
        raise HTTPException(status_code=404, detail="Room not found")

    telemetry_service.ingest(
        db,
        TelemetryIn(
            room_id=room.room_id,
            temp_c=room.target_temp_c,
            humidity_pct=round(room.max_humidity_pct - 2.0, 1),
            ethylene_ppm=3.0,
            door_open=False,
        ),
        source="SIMULATOR",
    )
    db.commit()
    return room_repo.to_schema(room)


@app.get("/api/alerts", response_model=List[AlertRecord])
def get_alerts(
    status: Literal["open", "acknowledged", "closed", "all"] = "open",
    limit: int = Query(default=50, ge=1, le=200),
    db: Session = Depends(get_db),
):
    """The alert log, materialised from room state on read.

    Listing repairs the log before returning it: a stale sensor nobody has looked
    at yet still has an alert, and a recovered room's stale alert is already
    closed. That is why a read may write - the alternative is a background sweep
    that may never have run, and an alert log that is quietly out of date.
    """
    if alert_service.reconcile(db):
        db.commit()

    wanted = {
        "open": alert_rules.OPEN,
        "acknowledged": alert_rules.ACKNOWLEDGED,
        "closed": alert_rules.CLOSED,
        "all": None,
    }[status]
    moment = utc_now()
    return [
        alert_repo.to_schema(row, moment)
        for row in alert_repo.list_alerts(db, status=wanted, limit=limit)
    ]


@app.post("/api/alerts/{alert_id}/ack", response_model=AlertRecord)
def acknowledge_alert(alert_id: int, payload: AlertAck, db: Session = Depends(get_db)):
    """Record who acknowledged an alert, once.

    A second acknowledgement is refused rather than overwriting the first person's
    name: the log answers "who took responsibility", and that answer must not
    change after the fact.
    """
    try:
        row = alert_service.acknowledge(db, alert_id, payload.actor)
        db.commit()
    except alert_service.AlertNotFound:
        raise HTTPException(status_code=404, detail="Alert not found") from None
    except alert_service.AlertNotOpen as exc:
        raise HTTPException(
            status_code=409,
            detail=f"This alert is already {exc.status.lower()}.",
        ) from None
    return alert_repo.to_schema(row, utc_now())


@app.get("/api/dispatch-queue", response_model=List[LotRecord])
def get_dispatch_queue(db: Session = Depends(get_db)):
    stale = freshness_service.stale_room_ids(db)
    return [
        lot_repo.to_schema(row, estimate_unconfirmed=row.room_id in stale)
        for row in lot_repo.list_in_storage(db)
    ]


@app.get("/api/lots", response_model=List[LotRecord])
def get_all_lots(db: Session = Depends(get_db)):
    stale = freshness_service.stale_room_ids(db)
    return [
        lot_repo.to_schema(row, estimate_unconfirmed=row.room_id in stale)
        for row in lot_repo.list_lots(db)
    ]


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


# ---------------------------------------------------------------------------
# Lot lifecycle: hold, release, write-off (FR-19, TASK-30)
#
# Each is a real transition on a lot, not a label. A held lot still ages and
# occupies space but leaves the dispatch queue; a write-off is append-only and
# reduces the lot's weight. Dispatched/written-off lots are frozen.
# ---------------------------------------------------------------------------
@app.post("/api/lots/{lot_id}/hold", response_model=LotRecord)
def hold_lot(lot_id: str, payload: LotHold, db: Session = Depends(get_db)):
    """Quarantine a lot in storage. It stays in the room but leaves the queue."""
    try:
        row = lifecycle_service.hold(db, lot_id, payload.reason, payload.actor or "operator")
        db.commit()
    except lifecycle_service.LotNotFound:
        db.rollback()
        raise HTTPException(status_code=404, detail="Lot not found") from None
    except lifecycle_service.WrongState as exc:
        db.rollback()
        raise HTTPException(
            status_code=409, detail=f"Only a lot in storage can be held (it is {exc.status})."
        ) from None
    except lifecycle_service.ReasonRequired:
        db.rollback()
        raise HTTPException(status_code=422, detail="A hold must include a reason.") from None
    return lot_repo.to_schema(row)


@app.post("/api/lots/{lot_id}/release", response_model=LotRecord)
def release_lot(lot_id: str, payload: LotRelease, db: Session = Depends(get_db)):
    """Release a held lot back into storage."""
    try:
        row = lifecycle_service.release(db, lot_id)
        db.commit()
    except lifecycle_service.LotNotFound:
        db.rollback()
        raise HTTPException(status_code=404, detail="Lot not found") from None
    except lifecycle_service.WrongState as exc:
        db.rollback()
        raise HTTPException(
            status_code=409, detail=f"Only a held lot can be released (it is {exc.status})."
        ) from None
    return lot_repo.to_schema(row)


@app.post("/api/lots/{lot_id}/write-off", response_model=LotRecord)
def write_off_lot(lot_id: str, payload: LotWriteOff, db: Session = Depends(get_db)):
    """Discard some or all of a lot. Records who, how much, why and when."""
    try:
        row = lifecycle_service.write_off(
            db, lot_id, payload.kg, payload.reason, payload.actor or "operator"
        )
        db.commit()
    except lifecycle_service.LotNotFound:
        db.rollback()
        raise HTTPException(status_code=404, detail="Lot not found") from None
    except lifecycle_service.WrongState as exc:
        db.rollback()
        raise HTTPException(
            status_code=409,
            detail=f"A {exc.status} lot cannot be written off.",
        ) from None
    except lifecycle_service.ReasonRequired:
        db.rollback()
        raise HTTPException(status_code=422, detail="A write-off must include a reason.") from None
    except lifecycle_service.InvalidWriteOff as exc:
        db.rollback()
        raise HTTPException(status_code=422, detail=exc.detail) from None
    return lot_repo.to_schema(row)


# ---------------------------------------------------------------------------
# Dispatch orders: propose, approve, reject (FR-17, FR-18, FR-21)
#
# There is deliberately no "dispatch this lot now" route. Approval is the only
# path that moves a lot, and it requires a named human. Removing the direct route
# is what makes that a property of the API, not a convention.
# ---------------------------------------------------------------------------
@app.get("/api/orders", response_model=List[OrderRecord])
def get_orders(
    status: Literal["pending", "approved", "rejected", "all"] = "all",
    limit: int = Query(default=50, ge=1, le=200),
    db: Session = Depends(get_db),
):
    """The dispatch order log, newest first."""
    wanted = {
        "pending": order_rules.PENDING,
        "approved": order_rules.APPROVED,
        "rejected": order_rules.REJECTED,
        "all": None,
    }[status]
    return [
        order_repo.to_schema(db, row)
        for row in order_repo.list_orders(db, status=wanted, limit=limit)
    ]


@app.post("/api/orders", response_model=OrderRecord, status_code=201)
def create_order(payload: OrderCreate, db: Session = Depends(get_db)):
    """Propose a dispatch. The order is created PENDING and moves no lot (FR-17)."""
    try:
        row = order_service.propose(db, payload)
        db.commit()
    except order_service.LotNotFound as exc:
        db.rollback()
        raise HTTPException(status_code=404, detail=f"Lot {exc.lot_id} not found") from None
    except order_service.LotNotEligible as exc:
        db.rollback()
        raise HTTPException(
            status_code=409, detail=f"Lot {exc.lot_id} {exc.reason}."
        ) from None
    return order_repo.to_schema(db, row)


@app.post("/api/orders/{order_id}/approve", response_model=OrderRecord)
def approve_order(order_id: int, payload: OrderApprove, db: Session = Depends(get_db)):
    """Approve a pending order. The only path that dispatches lots (FR-18)."""
    try:
        row = order_service.approve(db, order_id, payload.actor)
        db.commit()
    except order_service.OrderNotFound:
        db.rollback()
        raise HTTPException(status_code=404, detail="Order not found") from None
    except order_service.ApprovalRequiresName:
        db.rollback()
        raise HTTPException(
            status_code=403, detail="Approval requires a named signed-in user."
        ) from None
    except order_service.OrderNotPending as exc:
        db.rollback()
        raise HTTPException(
            status_code=409, detail=f"This order is already {exc.status.lower()}."
        ) from None
    except order_service.OrderStale as exc:
        db.rollback()
        raise HTTPException(
            status_code=409,
            detail=(
                f"Order is stale: lot {exc.lot_id} {exc.reason}. Re-propose the dispatch."
            ),
        ) from None
    return order_repo.to_schema(db, row)


@app.post("/api/orders/{order_id}/reject", response_model=OrderRecord)
def reject_order(order_id: int, payload: OrderReject, db: Session = Depends(get_db)):
    """Reject a pending order with a reason. Moves no lot."""
    try:
        row = order_service.reject(db, order_id, payload.actor, payload.reason)
        db.commit()
    except order_service.OrderNotFound:
        db.rollback()
        raise HTTPException(status_code=404, detail="Order not found") from None
    except order_service.ApprovalRequiresName:
        db.rollback()
        raise HTTPException(
            status_code=403, detail="Rejection requires a named signed-in user."
        ) from None
    except order_service.RejectionRequiresReason:
        db.rollback()
        raise HTTPException(
            status_code=422, detail="A rejection must include a reason."
        ) from None
    except order_service.OrderNotPending as exc:
        db.rollback()
        raise HTTPException(
            status_code=409, detail=f"This order is already {exc.status.lower()}."
        ) from None
    return order_repo.to_schema(db, row)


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


@app.post("/api/demo/feed", response_model=FeedStatus)
def set_demo_feed(payload: FeedState, db: Session = Depends(get_db)):
    """DEMO ONLY: pause or resume the simulated sensor feed.

    A sensor that dies is the failure this product exists to notice, and it cannot
    be demonstrated while the simulator keeps writing. This pauses *readings*, not
    equipment: no setpoint, relay or command is involved.
    """
    try:
        demo_service.set_feed_paused(db, payload.paused)
        db.commit()
    except Exception:
        db.rollback()
        raise
    return FeedStatus(
        paused=payload.paused,
        message="Simulated feed paused." if payload.paused else "Simulated feed resumed.",
    )


@app.post("/api/demo/reset", response_model=ResetResult)
def reset_demo(payload: ResetRequest, db: Session = Depends(get_db)):
    """DEMO ONLY: restore the seed data and return the clock to today.

    Destructive, so it requires the operator to type the confirmation word. A
    reset is one transaction: either the whole seed comes back or nothing changes.
    A reset also resumes a paused feed, because a reset means "working demo".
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
