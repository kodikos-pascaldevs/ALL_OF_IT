"""Room occupancy.

Occupancy is **derived**, never stored. A stored counter would drift the first
time a lot is written off in a path that forgot to decrement it; summing the lots
that are physically present cannot drift.

Only lots that still take up space count: ``IN_STORAGE`` and ``HELD``. A
dispatched or written-off lot has left the room.
"""

from __future__ import annotations

from dataclasses import dataclass

from sqlalchemy.orm import Session

from ..repositories import lot_repo

# Statuses whose lots are physically in the room.
OCCUPYING_STATUSES = ("IN_STORAGE", "HELD")


@dataclass(frozen=True)
class Occupancy:
    capacity_m3: float
    used_m3: float
    available_m3: float
    occupancy_pct: float
    lot_count: int = 0

    @property
    def is_full(self) -> bool:
        return self.available_m3 <= 0


def compute(capacity_m3: float, used_m3: float, lot_count: int = 0) -> Occupancy:
    """Clamp to the physically possible range and round for display."""
    used = round(max(0.0, used_m3), 2)
    capacity = round(capacity_m3, 2)
    available = round(max(0.0, capacity - used), 2)
    pct = round(min(100.0, (used / capacity) * 100.0), 1) if capacity > 0 else 0.0
    return Occupancy(
        capacity_m3=capacity,
        used_m3=used,
        available_m3=available,
        occupancy_pct=pct,
        lot_count=max(0, lot_count),
    )


def for_room(session: Session, room_id: str, capacity_m3: float) -> Occupancy:
    used = lot_repo.occupied_volume_m3(session, room_id, OCCUPYING_STATUSES)
    count = lot_repo.count_occupying(session, room_id, OCCUPYING_STATUSES)
    return compute(capacity_m3, used, count)


def fits(occupancy: Occupancy, extra_m3: float) -> bool:
    """Would this much more volume fit? A tolerance absorbs float noise."""
    return occupancy.used_m3 + extra_m3 <= occupancy.capacity_m3 + 1e-9
