"""Deterministic demo data.

The demo must be repeatable: the same seed produces the same rooms and lots every
time, so a judge sees the same picture and the benchmark can be reproduced.
"""

from __future__ import annotations

from typing import Dict, List

from sqlalchemy.orm import Session

from ..domain.clock import utc_now_iso
from ..domain.crops import get_profile
from ..domain.shelf_life import classify_urgency, compute_safe_days
from ..repositories import lot_repo, room_repo, setting_repo
from ..schemas.lot import LotRecord
from ..schemas.room import RoomState

DEMO_SEED = 42

# (lot_id, crop, room, supplier, weight_kg, quality, delay_h, days_in_storage, excursion_days)
_SEED_LOTS = (
    ("LOT-101", "Citrus (Washington Navel)", "ROOM-1", "Ferme Boufarik", 2500, 0.78, 12, 7, 1.8),
    ("LOT-102", "Citrus (Washington Navel)", "ROOM-1", "Coopérative Blida", 3000, 0.94, 2, 5, 0.2),
    ("LOT-103", "Citrus (Washington Navel)", "ROOM-1", "Domaine Chrea", 2000, 0.68, 18, 6, 2.2),
    ("LOT-104", "Citrus (Washington Navel)", "ROOM-1", "Verger Oued El Alleug", 2200, 0.90, 4, 3, 0.0),
)


def create_initial_rooms() -> Dict[str, RoomState]:
    """Seed room state. Observation only - no relay or override state exists."""
    now = utc_now_iso()
    return {
        "ROOM-1": RoomState(
            room_id="ROOM-1",
            name="Chambre Froide 1 (Mitidja Citrus)",
            crop="Citrus (Washington Navel)",
            source="WOKWI_MQTT",
            target_temp_c=4.0,
            max_humidity_pct=90.0,
            max_ethylene_ppm=15.0,
            temp_c=4.5,
            humidity_pct=88.0,
            ethylene_ppm=3.2,
            door_open=False,
            last_updated=now,
        ),
    }


def create_initial_lots() -> List[LotRecord]:
    lots: List[LotRecord] = []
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


def seed_if_empty(session: Session) -> bool:
    """Populate an empty database with the demo dataset. Idempotent.

    Returns True when seeding actually happened. Never overwrites existing data,
    so a restart cannot destroy a lot the operator just created.
    """
    if room_repo.count_rooms(session) > 0:
        return False

    for room in create_initial_rooms().values():
        room_repo.add_room(session, room)
    for lot in create_initial_lots():
        lot_repo.add_lot(session, lot)

    setting_repo.put(session, setting_repo.KEY_SCHEMA_VERSION, setting_repo.SCHEMA_VERSION)
    setting_repo.put(session, setting_repo.KEY_DEMO_SEED, str(DEMO_SEED))
    session.flush()
    return True
