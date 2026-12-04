from datetime import datetime, timezone
from typing import Dict, List
from models import LotCreate, LotRecord, RoomState

CROP_PROFILES = {
    "Citrus (Washington Navel)": {
        "base_shelf_life_days": 18.0,
        "optimal_temp_c": 4.0,
        "temp_sensitivity": 0.55,
        "price_per_kg_dzd": 140,
    },
    "Tomatoes / Greenhouse": {
        "base_shelf_life_days": 11.0,
        "optimal_temp_c": 10.0,
        "temp_sensitivity": 0.70,
        "price_per_kg_dzd": 110,
    },
    "Potato (Early Harvest)": {
        "base_shelf_life_days": 24.0,
        "optimal_temp_c": 7.0,
        "temp_sensitivity": 0.40,
        "price_per_kg_dzd": 85,
    },
}


def utc_now_iso() -> str:
    return datetime.now(timezone.utc).isoformat()


def compute_safe_days(
    crop: str,
    intake_quality_score: float,
    pre_arrival_delay_hours: int,
    days_in_storage: int,
    excursion_penalty_days: float,
) -> float:
    profile = CROP_PROFILES.get(crop, CROP_PROFILES["Citrus (Washington Navel)"])
    base = profile["base_shelf_life_days"]
    delay_penalty = pre_arrival_delay_hours * 0.18
    starting_life = max(2.0, (base * intake_quality_score) - delay_penalty)
    remaining = starting_life - days_in_storage - excursion_penalty_days
    return round(max(0.0, remaining), 1)


def classify_urgency(safe_days: float) -> str:
    if safe_days <= 2.5:
        return "CRITICAL"
    if safe_days <= 5.5:
        return "WARNING"
    return "SAFE"


def create_initial_rooms() -> Dict[str, RoomState]:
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
            cooling_relay=False,
            vent_relay=False,
            manual_override=False,
            last_updated=now,
        ),
    }


def create_initial_lots() -> List[LotRecord]:
    seeds = [
        ("LOT-101", "Citrus (Washington Navel)", "ROOM-1", "Ferme Boufarik", 2500, 0.78, 12, 7, 1.8),
        ("LOT-102", "Citrus (Washington Navel)", "ROOM-1", "Coopérative Blida", 3000, 0.94, 2, 5, 0.2),
        ("LOT-103", "Citrus (Washington Navel)", "ROOM-1", "Domaine Chrea", 2000, 0.68, 18, 6, 2.2),
        ("LOT-104", "Citrus (Washington Navel)", "ROOM-1", "Verger Oued El Alleug", 2200, 0.90, 4, 3, 0.0),
    ]
    lots: List[LotRecord] = []
    for lot_id, crop, room_id, supplier, weight, qual, delay, age, exc in seeds:
        price = CROP_PROFILES[crop]["price_per_kg_dzd"]
        safe_days = compute_safe_days(crop, qual, delay, age, exc)
        lots.append(
            LotRecord(
                lot_id=lot_id,
                crop=crop,
                room_id=room_id,
                supplier=supplier,
                weight_kg=weight,
                value_dzd=weight * price,
                intake_quality_score=qual,
                pre_arrival_delay_hours=delay,
                days_in_storage=age,
                excursion_penalty_days=exc,
                safe_days_remaining=safe_days,
                urgency=classify_urgency(safe_days),
                status="IN_STORAGE",
            )
        )
    return lots


def build_new_lot(payload: LotCreate, next_num: int) -> LotRecord:
    price = CROP_PROFILES.get(payload.crop, CROP_PROFILES["Citrus (Washington Navel)"])["price_per_kg_dzd"]
    safe_days = compute_safe_days(
        payload.crop,
        payload.intake_quality_score,
        payload.pre_arrival_delay_hours,
        0,
        0.0,
    )
    return LotRecord(
        lot_id=f"LOT-{next_num}",
        crop=payload.crop,
        room_id=payload.room_id,
        supplier=payload.supplier,
        weight_kg=payload.weight_kg,
        value_dzd=payload.weight_kg * price,
        intake_quality_score=payload.intake_quality_score,
        pre_arrival_delay_hours=payload.pre_arrival_delay_hours,
        days_in_storage=0,
        excursion_penalty_days=0.0,
        safe_days_remaining=safe_days,
        urgency=classify_urgency(safe_days),
        status="IN_STORAGE",
    )
