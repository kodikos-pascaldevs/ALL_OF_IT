"""Crop profiles: the constants behind the remaining-life estimate and storage volume.

Every number here is an **estimate** calibrated for a demo, not a published
horticultural constant, and every profile carries a ``source_note`` saying so.
When these move into the database (slice 3) the note travels with them.

``kg_per_m3`` is bulk density of the packed product as it sits in a cold room
(fruit in crates, tubers in boxes). It exists so occupancy is computed from real
weights instead of pretending every crop takes the same space per kilogram.
"""

from __future__ import annotations

from typing import Dict, TypedDict

ESTIMATE_NOTE = "Demo estimate; not a published horticultural constant."


class CropProfile(TypedDict):
    base_shelf_life_days: float
    optimal_temp_c: float
    temp_sensitivity: float
    price_per_kg_dzd: int
    kg_per_m3: int
    source_note: str


CROP_PROFILES: Dict[str, CropProfile] = {
    "Citrus (Washington Navel)": {
        "base_shelf_life_days": 18.0,
        "optimal_temp_c": 4.0,
        "temp_sensitivity": 0.55,
        "price_per_kg_dzd": 140,
        "kg_per_m3": 320,
        "source_note": ESTIMATE_NOTE,
    },
    "Tomatoes / Greenhouse": {
        "base_shelf_life_days": 11.0,
        "optimal_temp_c": 10.0,
        "temp_sensitivity": 0.70,
        "price_per_kg_dzd": 110,
        "kg_per_m3": 240,
        "source_note": ESTIMATE_NOTE,
    },
    "Potato (Early Harvest)": {
        "base_shelf_life_days": 24.0,
        "optimal_temp_c": 7.0,
        "temp_sensitivity": 0.40,
        "price_per_kg_dzd": 85,
        "kg_per_m3": 600,
        "source_note": ESTIMATE_NOTE,
    },
}

DEFAULT_CROP_KEY = "Citrus (Washington Navel)"


def get_profile(crop_key: str) -> CropProfile:
    """Return a crop profile, falling back to the default rather than failing."""
    return CROP_PROFILES.get(crop_key, CROP_PROFILES[DEFAULT_CROP_KEY])


def volume_m3_for(crop: str, weight_kg: float) -> float:
    """Storage volume a weight of a crop takes, rounded to 2 decimals."""
    return round(weight_kg / get_profile(crop)["kg_per_m3"], 2)
