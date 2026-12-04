"""Database tables.

Scope of this slice: ``room``, ``lot`` and ``app_setting``. Readings, excursions,
orders, certificates and events arrive with the slices that need them, so the
schema never carries tables nothing writes to.

Constraints live in the database, not only in Pydantic. A rule that matters
(positive weight, valid state, known room) must survive a direct SQL insert, a
buggy script, or a future second writer.
"""

from __future__ import annotations

from typing import List, Optional

from sqlalchemy import (
    Boolean,
    CheckConstraint,
    Float,
    ForeignKey,
    Index,
    Integer,
    String,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from .base import Base

# Lot lifecycle. Kept as a database CHECK so an invalid state cannot be stored.
LOT_STATES = ("IN_STORAGE", "HELD", "DISPATCHED", "RECEIVED", "WRITTEN_OFF")


class RoomRow(Base):
    """Observed state of a cold room.

    There is no relay, setpoint or override column, by design. Adding one would
    turn decision support into an equipment controller.
    """

    __tablename__ = "room"

    room_id: Mapped[str] = mapped_column(String(32), primary_key=True)
    name: Mapped[str] = mapped_column(String(120), nullable=False)
    crop: Mapped[str] = mapped_column(String(120), nullable=False)
    source: Mapped[str] = mapped_column(String(16), nullable=False, default="SIMULATOR")

    target_temp_c: Mapped[float] = mapped_column(Float, nullable=False)
    max_humidity_pct: Mapped[float] = mapped_column(Float, nullable=False)
    max_ethylene_ppm: Mapped[float] = mapped_column(Float, nullable=False, default=0.0)

    temp_c: Mapped[float] = mapped_column(Float, nullable=False)
    humidity_pct: Mapped[float] = mapped_column(Float, nullable=False)
    ethylene_ppm: Mapped[float] = mapped_column(Float, nullable=False, default=0.0)
    door_open: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)

    excursion_active: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    last_updated: Mapped[str] = mapped_column(String(40), nullable=False)

    capacity_m3: Mapped[float] = mapped_column(Float, nullable=False)

    # A relationship, not just a foreign key, so the unit of work inserts rooms
    # before their lots. Without it SQLAlchemy has no ordering information and the
    # database rejects the lot insert.
    lots: Mapped[List["LotRow"]] = relationship(back_populates="room", passive_deletes=True)

    __table_args__ = (
        CheckConstraint("capacity_m3 > 0", name="ck_room_capacity_positive"),
        CheckConstraint("max_humidity_pct >= 0 AND max_humidity_pct <= 100", name="ck_room_max_rh"),
        CheckConstraint("humidity_pct >= 0 AND humidity_pct <= 100", name="ck_room_rh"),
        CheckConstraint("temp_c >= -30 AND temp_c <= 80", name="ck_room_temp"),
        CheckConstraint("target_temp_c >= -30 AND target_temp_c <= 30", name="ck_room_target_temp"),
        CheckConstraint("ethylene_ppm >= 0", name="ck_room_ethylene"),
        CheckConstraint("max_ethylene_ppm >= 0", name="ck_room_max_ethylene"),
    )


class LotRow(Base):
    """A stored lot."""

    __tablename__ = "lot"

    lot_id: Mapped[str] = mapped_column(String(32), primary_key=True)
    crop: Mapped[str] = mapped_column(String(120), nullable=False)
    room_id: Mapped[str] = mapped_column(
        ForeignKey("room.room_id", ondelete="RESTRICT"), nullable=False, index=True
    )
    supplier: Mapped[str] = mapped_column(String(120), nullable=False)

    weight_kg: Mapped[int] = mapped_column(Integer, nullable=False)
    value_dzd: Mapped[int] = mapped_column(Integer, nullable=False)
    # Storage volume implied by weight and crop bulk density, fixed at intake.
    volume_m3: Mapped[float] = mapped_column(Float, nullable=False, default=0.0)
    # When the lot arrived. Age is derived from this and the clock, so it is the
    # only source of truth for how long the lot has been stored.
    received_at: Mapped[str] = mapped_column(String(40), nullable=False, index=True)

    intake_quality_score: Mapped[float] = mapped_column(Float, nullable=False)
    pre_arrival_delay_hours: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    days_in_storage: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    excursion_penalty_days: Mapped[float] = mapped_column(Float, nullable=False, default=0.0)

    safe_days_remaining: Mapped[float] = mapped_column(Float, nullable=False)
    urgency: Mapped[str] = mapped_column(String(16), nullable=False)

    status: Mapped[str] = mapped_column(String(16), nullable=False, default="IN_STORAGE")
    dispatched_at: Mapped[Optional[str]] = mapped_column(String(40), nullable=True)

    room: Mapped["RoomRow"] = relationship(back_populates="lots")

    __table_args__ = (
        CheckConstraint("weight_kg > 0", name="ck_lot_weight_positive"),
        CheckConstraint("volume_m3 >= 0", name="ck_lot_volume_non_negative"),
        CheckConstraint("value_dzd >= 0", name="ck_lot_value_non_negative"),
        CheckConstraint("intake_quality_score >= 0 AND intake_quality_score <= 1", name="ck_lot_quality"),
        CheckConstraint("pre_arrival_delay_hours >= 0 AND pre_arrival_delay_hours <= 72", name="ck_lot_delay"),
        CheckConstraint("days_in_storage >= 0", name="ck_lot_days_in_storage"),
        CheckConstraint("excursion_penalty_days >= 0", name="ck_lot_excursion_penalty"),
        CheckConstraint("safe_days_remaining >= 0", name="ck_lot_safe_days"),
        CheckConstraint(
            "status IN ('IN_STORAGE', 'HELD', 'DISPATCHED', 'RECEIVED', 'WRITTEN_OFF')",
            name="ck_lot_status",
        ),
        # The queue query is "in storage, ordered by remaining life".
        Index("ix_lot_queue", "status", "safe_days_remaining"),
        Index("ix_lot_room_status", "room_id", "status"),
    )


class SettingRow(Base):
    """Key/value settings that must survive a restart: schema version, demo seed, clock."""

    __tablename__ = "app_setting"

    key: Mapped[str] = mapped_column(String(64), primary_key=True)
    value: Mapped[str] = mapped_column(String(255), nullable=False)
