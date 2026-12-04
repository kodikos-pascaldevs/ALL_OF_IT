"""Build a lot record from validated intake input.

Separated from the route so that the same construction can be reused by the seed
loader and by tests without going through HTTP.
"""

from __future__ import annotations

from ..schemas.lot import LotCreate, LotRecord
from .crops import get_profile, volume_m3_for
from .shelf_life import classify_urgency, compute_safe_days


def build_new_lot(payload: LotCreate, next_num: int, received_at: str) -> LotRecord:
    """Create a freshly received lot: zero days in storage, no excursion penalty."""
    profile = get_profile(payload.crop)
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
        value_dzd=payload.weight_kg * profile["price_per_kg_dzd"],
        volume_m3=volume_m3_for(payload.crop, payload.weight_kg),
        received_at=received_at,
        intake_quality_score=payload.intake_quality_score,
        pre_arrival_delay_hours=payload.pre_arrival_delay_hours,
        days_in_storage=0,
        excursion_penalty_days=0.0,
        safe_days_remaining=safe_days,
        urgency=classify_urgency(safe_days),
        status="IN_STORAGE",
    )
