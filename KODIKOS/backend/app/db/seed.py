"""Deterministic demo data.

The demo must be repeatable: the same seed produces the same rooms and lots every
time, so a judge sees the same picture and the benchmark can be reproduced.

Three rooms, one per crop, because a real packhouse separates crops and because
occupancy only tells the truth when a room has a capacity it can approach.
"""

from __future__ import annotations

import random
from datetime import timedelta
from typing import Dict, List

from sqlalchemy.orm import Session

from ..domain.clock import utc_now
from ..domain.crops import get_profile, volume_m3_for
from ..domain.shelf_life import classify_urgency, compute_safe_days
from ..repositories import lot_repo, reading_repo, room_repo, setting_repo
from ..schemas.lot import LotRecord
from ..schemas.room import RoomState

DEMO_SEED = 42

# A room chart needs a past as well as a present, otherwise every fresh demo opens
# on an empty graph. The history below is simulated and labelled as such.
READING_HISTORY_HOURS = 24
READING_HISTORY_STEP_MIN = 15

# (room_id, name, crop, capacity_m3, target_temp_c, max_humidity_pct, max_ethylene_ppm)
_SEED_ROOMS = (
    (
        "ROOM-1",
        "Chambre Froide 1 (Mitidja Citrus)",
        "Citrus (Washington Navel)",
        120.0,
        4.0,
        90.0,
        15.0,
    ),
    (
        "ROOM-2",
        "Chambre Froide 2 (Tomate Serre)",
        "Tomatoes / Greenhouse",
        80.0,
        10.0,
        92.0,
        12.0,
    ),
    (
        "ROOM-3",
        "Chambre Froide 3 (Pomme de Terre)",
        "Potato (Early Harvest)",
        150.0,
        7.0,
        94.0,
        20.0,
    ),
)

# (lot_id, crop, room, supplier, weight_kg, quality, delay_h, days_in_storage, excursion_days)
_SEED_LOTS = (
    ("LOT-101", "Citrus (Washington Navel)", "ROOM-1", "Ferme Boufarik", 2500, 0.78, 12, 7, 1.8),
    ("LOT-102", "Citrus (Washington Navel)", "ROOM-1", "Coopérative Blida", 3000, 0.94, 2, 5, 0.2),
    ("LOT-103", "Citrus (Washington Navel)", "ROOM-1", "Domaine Chrea", 2000, 0.68, 18, 6, 2.2),
    ("LOT-104", "Citrus (Washington Navel)", "ROOM-1", "Verger Oued El Alleug", 2200, 0.90, 4, 3, 0.0),
    ("LOT-105", "Tomatoes / Greenhouse", "ROOM-2", "Serre Soumaa", 1800, 0.92, 1, 2, 0.0),
    ("LOT-106", "Tomatoes / Greenhouse", "ROOM-2", "Serre Birtouta", 1500, 0.71, 9, 6, 1.4),
    ("LOT-107", "Tomatoes / Greenhouse", "ROOM-2", "Coopérative Douera", 2600, 0.88, 3, 4, 0.4),
    ("LOT-108", "Potato (Early Harvest)", "ROOM-3", "Ferme El Affroun", 6000, 0.85, 5, 9, 0.3),
    ("LOT-109", "Potato (Early Harvest)", "ROOM-3", "Domaine Mouzaia", 4500, 0.66, 20, 12, 1.1),
)


def create_initial_rooms() -> Dict[str, RoomState]:
    """Seed room state. Observation only - no relay or override state exists."""
    now = utc_now().isoformat()
    rooms: Dict[str, RoomState] = {}
    for room_id, name, crop, capacity_m3, target_temp, max_rh, max_eth in _SEED_ROOMS:
        rooms[room_id] = RoomState(
            room_id=room_id,
            name=name,
            crop=crop,
            source="SIMULATOR",
            target_temp_c=target_temp,
            max_humidity_pct=max_rh,
            max_ethylene_ppm=max_eth,
            temp_c=round(target_temp + 0.4, 1),
            humidity_pct=round(max_rh - 2.0, 1),
            ethylene_ppm=3.2,
            door_open=False,
            last_updated=now,
            capacity_m3=capacity_m3,
        )
    return rooms


def create_initial_lots() -> List[LotRecord]:
    lots: List[LotRecord] = []
    now = utc_now()
    for lot_id, crop, room_id, supplier, weight, quality, delay, age, excursion in _SEED_LOTS:
        price = get_profile(crop)["price_per_kg_dzd"]
        safe_days = compute_safe_days(crop, quality, delay, age, excursion)
        lots.append(
            LotRecord(
                lot_id=lot_id,
                crop=crop,
                room_id=room_id,
                supplier=supplier,
                weight_kg=weight,
                value_dzd=weight * price,
                volume_m3=volume_m3_for(crop, weight),
                received_at=(now - timedelta(days=age)).isoformat(),
                intake_quality_score=quality,
                pre_arrival_delay_hours=delay,
                days_in_storage=age,
                excursion_penalty_days=excursion,
                safe_days_remaining=safe_days,
                urgency=classify_urgency(safe_days),
                status="IN_STORAGE",
            )
        )
    return lots


def create_initial_readings() -> List[dict]:
    """A deterministic 24-hour history so the room chart is populated on first boot.

    The values are simulated observations around each room's target. ``source`` is
    ``SIMULATOR``, so a measured reading can never be confused with this backfill.
    """
    now = utc_now()
    rng = random.Random(DEMO_SEED)
    readings: List[dict] = []
    steps = int(READING_HISTORY_HOURS * 60 / READING_HISTORY_STEP_MIN)

    for room_id, _name, _crop, _capacity, target_temp, max_rh, _max_eth in _SEED_ROOMS:
        for step in range(steps, -1, -1):
            readings.append(
                {
                    "room_id": room_id,
                    "ts": (now - timedelta(minutes=step * READING_HISTORY_STEP_MIN)).isoformat(),
                    "temp_c": round(target_temp + rng.uniform(-0.3, 0.6), 1),
                    "humidity_pct": round(max_rh - 2.0 + rng.uniform(-1.5, 2.0), 1),
                    "ethylene_ppm": round(max(1.0, 3.5 + rng.uniform(-0.8, 1.2)), 1),
                    "door_open": False,
                    "source": "SIMULATOR",
                }
            )
    return readings


def seed_if_empty(session: Session) -> bool:
    """Populate an empty database with the demo dataset. Idempotent.

    Returns True when seeding actually happened. Never overwrites existing data,
    so a restart cannot destroy a lot the operator just created.
    """
    if room_repo.count_rooms(session) > 0:
        return False

    for room in create_initial_rooms().values():
        room_repo.add_room(session, room)
    # Flush the rooms first: lots and readings carry a foreign key to them, and a
    # reading has no ORM relationship to order it before its room.
    session.flush()
    for lot in create_initial_lots():
        lot_repo.add_lot(session, lot)
    session.flush()

    latest: Dict[str, dict] = {}
    for reading in create_initial_readings():
        reading_repo.add(session, **reading)
        latest[reading["room_id"]] = reading

    # The room row caches the latest observation. Take it from the last point of
    # the history, so the room card and the chart cannot show different numbers
    # for the same moment.
    for room_id, point in latest.items():
        row = room_repo.get_room(session, room_id)
        row.temp_c = point["temp_c"]
        row.humidity_pct = point["humidity_pct"]
        row.ethylene_ppm = point["ethylene_ppm"]
        row.last_updated = point["ts"]

    setting_repo.put(session, setting_repo.KEY_SCHEMA_VERSION, setting_repo.SCHEMA_VERSION)
    setting_repo.put(session, setting_repo.KEY_DEMO_SEED, str(DEMO_SEED))
    session.flush()
    return True
