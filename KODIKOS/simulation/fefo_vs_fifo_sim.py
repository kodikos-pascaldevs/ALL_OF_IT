"""
Cold-Storage Spoilage & Dispatch Simulation (Algeria Packhouse PoC)
Compares:
  1. Ad-hoc / Random Dispatch ("whoever calls first")
  2. Standard FIFO (First-In, First-Out by arrival day)
  3. Dynamic FEFO (Spoilage-Risk Prioritized Dispatch using intake condition + temp excursions)

All data is synthetic, modeling an Algerian citrus/potato cold-storage facility.
"""

import random
from dataclasses import dataclass, field
from typing import List, Dict

# Seed for reproducible results
RANDOM_SEED = 42

# Crop parameters: base shelf life in cold storage (days), temp sensitivity, price per kg (DZD)
CROP_PROFILES = {
    "Citrus (Washington Navel)": {
        "base_shelf_life_days": 18,
        "optimal_temp_c": 4.0,
        "temp_sensitivity": 0.55,
        "price_per_kg_dzd": 140,
    },
    "Tomatoes / Greenhouse": {
        "base_shelf_life_days": 11,
        "optimal_temp_c": 10.0,
        "temp_sensitivity": 0.70,
        "price_per_kg_dzd": 110,
    },
    "Potato (Early Harvest)": {
        "base_shelf_life_days": 24,
        "optimal_temp_c": 7.0,
        "temp_sensitivity": 0.40,
        "price_per_kg_dzd": 85,
    },
}


@dataclass
class ProduceLot:
    lot_id: str
    crop: str
    weight_kg: int
    arrival_day: int
    intake_quality_score: float  # 0.60 (bruised/delayed) to 1.00 (pristine)
    pre_arrival_delay_hours: int
    temp_excursion_severity: float  # cumulative degree-hours above optimal during storage
    remaining_life_days: float = 0.0
    dispatched_day: int = -1
    spoiled: bool = False

    def __post_init__(self):
        profile = CROP_PROFILES[self.crop]
        base = profile["base_shelf_life_days"]
        # Intake condition & pre-arrival heat delay reduce effective starting shelf life
        delay_penalty = self.pre_arrival_delay_hours * 0.18
        self.remaining_life_days = max(
            2.0, (base * self.intake_quality_score) - delay_penalty
        )


def generate_synthetic_lots(num_lots: int = 50) -> List[ProduceLot]:
    rng = random.Random(RANDOM_SEED)
    crops = list(CROP_PROFILES.keys())
    lots = []
    for i in range(1, num_lots + 1):
        crop = rng.choice(crops)
        weight_kg = rng.choice([1500, 2000, 2500, 3000, 4000])
        arrival_day = rng.randint(1, 18)
        intake_quality = round(rng.uniform(0.58, 0.98), 2)
        pre_delay = rng.choice([0, 2, 4, 8, 14, 24])
        # Simulate occasional cold-room door-open / power-dip excursion
        excursion = round(rng.choice([0.0, 0.0, 1.5, 3.5, 6.5, 10.0]), 1)
        lots.append(
            ProduceLot(
                lot_id=f"LOT-{i:03d}",
                crop=crop,
                weight_kg=weight_kg,
                arrival_day=arrival_day,
                intake_quality_score=intake_quality,
                pre_arrival_delay_hours=pre_delay,
                temp_excursion_severity=excursion,
            )
        )
    return lots


def effective_days_left(lot: ProduceLot, current_day: int) -> float:
    """Dynamic shelf-life model factoring in storage age + temperature excursion acceleration."""
    age = current_day - lot.arrival_day
    sensitivity = CROP_PROFILES[lot.crop]["temp_sensitivity"]
    excursion_penalty = lot.temp_excursion_severity * sensitivity
    return lot.remaining_life_days - age - excursion_penalty


def run_strategy(strategy: str, base_lots: List[ProduceLot], sim_days: int = 35) -> Dict:
    rng = random.Random(RANDOM_SEED)
    # Deep copy lots for fair comparison
    lots = [
        ProduceLot(
            lot_id=l.lot_id,
            crop=l.crop,
            weight_kg=l.weight_kg,
            arrival_day=l.arrival_day,
            intake_quality_score=l.intake_quality_score,
            pre_arrival_delay_hours=l.pre_arrival_delay_hours,
            temp_excursion_severity=l.temp_excursion_severity,
        )
        for l in base_lots
    ]

    daily_dispatch_capacity = 1  # 1 to 2 lots shipped per day based on market demand

    for day in range(1, sim_days + 1):
        in_storage = [
            l for l in lots if l.arrival_day <= day and l.dispatched_day == -1 and not l.spoiled
        ]

        # Mark any lot whose effective remaining life hit <= 0 as spoiled
        for l in in_storage:
            if effective_days_left(l, day) <= 0:
                l.spoiled = True

        active = [l for l in in_storage if not l.spoiled]
        if not active:
            continue

        # Daily demand: 1 or 2 lots
        demand_slots = 1 if day % 2 == 1 else 2

        if strategy == "ADHOC":
            # "Whoever calls first" / random pick
            rng.shuffle(active)
            chosen = active[:demand_slots]
        elif strategy == "FIFO":
            # Oldest arrival day first
            active.sort(key=lambda x: (x.arrival_day, x.lot_id))
            chosen = active[:demand_slots]
        elif strategy == "DYNAMIC_FEFO":
            # Lowest effective remaining shelf life first (Dynamic FEFO)
            active.sort(key=lambda x: effective_days_left(x, day))
            chosen = active[:demand_slots]
        else:
            raise ValueError(f"Unknown strategy: {strategy}")

        for l in chosen:
            l.dispatched_day = day

    total_kg = sum(l.weight_kg for l in lots)
    total_value_dzd = sum(
        l.weight_kg * CROP_PROFILES[l.crop]["price_per_kg_dzd"] for l in lots
    )
    spoiled_lots = [l for l in lots if l.spoiled]
    spoiled_kg = sum(l.weight_kg for l in spoiled_lots)
    spoiled_value_dzd = sum(
        l.weight_kg * CROP_PROFILES[l.crop]["price_per_kg_dzd"] for l in spoiled_lots
    )
    spoilage_pct = (spoiled_kg / total_kg) * 100.0

    return {
        "strategy": strategy,
        "total_lots": len(lots),
        "spoiled_lots": len(spoiled_lots),
        "total_kg": total_kg,
        "spoiled_kg": spoiled_kg,
        "spoilage_pct": round(spoilage_pct, 2),
        "spoiled_value_dzd": spoiled_value_dzd,
        "total_value_dzd": total_value_dzd,
    }


if __name__ == "__main__":
    lots = generate_synthetic_lots(50)
    print("=== KODIKOS 3.0 — COLD STORAGE DISPATCH SIMULATION (50 SYNTHETIC LOTS) ===\n")
    results = []
    for strat in ["ADHOC", "FIFO", "DYNAMIC_FEFO"]:
        res = run_strategy(strat, lots)
        results.append(res)
        print(
            f"{res['strategy']:14s} | Spoiled Lots: {res['spoiled_lots']:2d}/{res['total_lots']} "
            f"| Spoiled Weight: {res['spoiled_kg']:6,d} kg ({res['spoilage_pct']:5.2f}%) "
            f"| Lost Value: {res['spoiled_value_dzd']:10,d} DZD"
        )

    adhoc_loss = results[0]["spoiled_value_dzd"]
    fifo_loss = results[1]["spoiled_value_dzd"]
    fefo_loss = results[2]["spoiled_value_dzd"]
    print(f"\nDynamic FEFO vs Ad-hoc -> Saved {adhoc_loss - fefo_loss:,d} DZD")
    print(f"Dynamic FEFO vs FIFO   -> Saved {fifo_loss - fefo_loss:,d} DZD")
