"""Crop profiles: the constants behind the remaining-life estimate.

Every number here is an **estimate** calibrated for a demo, not a published
horticultural constant. When these are moved into the database (slice 3) each
profile must carry a `source_note` saying where the number came from, or the
word "estimate".
"""

from __future__ import annotations

from typing import Dict, TypedDict


class CropProfile(TypedDict):
    base_shelf_life_days: float
    optimal_temp_c: float
    temp_sensitivity: float
    price_per_kg_dzd: int


CROP_PROFILES: Dict[str, CropProfile] = {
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

DEFAULT_CROP_KEY = "Citrus (Washington Navel)"


def get_profile(crop_key: str) -> CropProfile:
    """Return a crop profile, falling back to the default rather than failing."""
    return CROP_PROFILES.get(crop_key, CROP_PROFILES[DEFAULT_CROP_KEY])
