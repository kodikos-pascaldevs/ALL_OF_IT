"""Database tables.

Scope of this slice: ``room``, ``lot``, ``reading``, ``excursion`` and
``app_setting``. Orders, certificates and events arrive with the slices that need
them, so the schema never carries tables nothing writes to.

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
    UniqueConstraint,
    text,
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

    # How often this room is supposed to report. Staleness is judged against it,
    # so a 5 s simulator and a 30 s battery sensor are not held to the same clock.
    expected_interval_s: Mapped[int] = mapped_column(Integer, nullable=False, default=15)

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
        CheckConstraint(
            "expected_interval_s > 0 AND expected_interval_s <= 3600",
            name="ck_room_expected_interval",
        ),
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
    # Quarantine. Set when a lot is held for inspection and cleared on release;
    # the write-off and event logs keep the durable history.
    hold_reason: Mapped[Optional[str]] = mapped_column(String(200), nullable=True)
    held_at: Mapped[Optional[str]] = mapped_column(String(40), nullable=True)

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


class WriteOffRow(Base):
    """One write-off event. Append-only: the lot's weight is reduced, but the
    record of what was discarded and why is never overwritten, so cumulative loss
    can be recomputed and audited (TASK-30/31)."""

    __tablename__ = "write_off"

    write_off_id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    lot_id: Mapped[str] = mapped_column(
        ForeignKey("lot.lot_id", ondelete="RESTRICT"), nullable=False, index=True
    )
    kg: Mapped[int] = mapped_column(Integer, nullable=False)
    value_dzd: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    reason: Mapped[str] = mapped_column(String(200), nullable=False)
    actor: Mapped[str] = mapped_column(String(80), nullable=False)
    created_at: Mapped[str] = mapped_column(String(40), nullable=False)

    __table_args__ = (
        CheckConstraint("kg > 0", name="ck_writeoff_kg_positive"),
        CheckConstraint("value_dzd >= 0", name="ck_writeoff_value_non_negative"),
    )


class ReadingRow(Base):
    """One sensor sample. Evidence, so it is append-only.

    Nothing in the application updates or deletes a reading. The unique
    ``(room_id, ts)`` constraint means the same sample cannot be stored twice, and
    the range CHECKs mean a physically impossible value cannot be stored even by a
    script that bypasses the API.

    ``room`` keeps the *latest* observation so the rooms list is one query, but the
    reading table is the history. A room row that is overwritten every five seconds
    is not a history and never can be.
    """

    __tablename__ = "reading"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    room_id: Mapped[str] = mapped_column(
        ForeignKey("room.room_id", ondelete="RESTRICT"), nullable=False
    )
    # ISO 8601 UTC, stamped by the server on receipt. A client-supplied timestamp
    # would let a caller place a reading inside an excursion it never measured.
    ts: Mapped[str] = mapped_column(String(40), nullable=False)

    temp_c: Mapped[float] = mapped_column(Float, nullable=False)
    humidity_pct: Mapped[float] = mapped_column(Float, nullable=False)
    ethylene_ppm: Mapped[float] = mapped_column(Float, nullable=False, default=0.0)
    door_open: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)

    # Which path produced the sample: the built-in simulator, the MQTT bridge, or
    # a direct HTTP post. Kept because a simulated reading and a measured one must
    # never be confused later.
    source: Mapped[str] = mapped_column(String(16), nullable=False, default="SIMULATOR")

    __table_args__ = (
        CheckConstraint("temp_c >= -30 AND temp_c <= 80", name="ck_reading_temp"),
        CheckConstraint("humidity_pct >= 0 AND humidity_pct <= 100", name="ck_reading_rh"),
        CheckConstraint("ethylene_ppm >= 0 AND ethylene_ppm <= 100", name="ck_reading_ethylene"),
        CheckConstraint("source IN ('SIMULATOR', 'MQTT', 'HTTP')", name="ck_reading_source"),
        # Also the index for "this room, between these times": a unique constraint
        # in SQLite is a unique index, so a second index on the same columns would
        # only cost writes.
        UniqueConstraint("room_id", "ts", name="uq_reading_room_ts"),
    )


class ExcursionRow(Base):
    """One out-of-range period in one room.

    A boolean flag on the room cannot answer "how long, how hot, and what did it
    cost". This row can, and it is written once per event rather than once per
    reading, so a long excursion cannot be charged hundreds of times.

    Closed rows are immutable: the repository can open, extend and close, and
    nothing else. Editing a closed record would make the cold-chain evidence
    editable, which defeats the point of keeping it.
    """

    __tablename__ = "excursion"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    room_id: Mapped[str] = mapped_column(
        ForeignKey("room.room_id", ondelete="RESTRICT"), nullable=False, index=True
    )
    # The crop the room held when the event started. Kept because the room's crop
    # can change and a past excursion should still explain the lots it affected.
    crop: Mapped[str] = mapped_column(String(120), nullable=False)

    started_at: Mapped[str] = mapped_column(String(40), nullable=False)
    ended_at: Mapped[Optional[str]] = mapped_column(String(40), nullable=True)
    peak_temp_c: Mapped[float] = mapped_column(Float, nullable=False)
    duration_min: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    # Life charged to the affected lots when the event closed. Stored so the
    # record explains the queue instead of only implying it.
    penalty_days: Mapped[float] = mapped_column(Float, nullable=False, default=0.0)
    status: Mapped[str] = mapped_column(String(16), nullable=False, default="OPEN")

    __table_args__ = (
        CheckConstraint("status IN ('OPEN', 'CLOSED')", name="ck_excursion_status"),
        CheckConstraint("peak_temp_c >= -30 AND peak_temp_c <= 80", name="ck_excursion_peak_temp"),
        CheckConstraint("duration_min >= 0", name="ck_excursion_duration"),
        CheckConstraint("penalty_days >= 0", name="ck_excursion_penalty"),
        # An open record has no end; a closed one must have both end and duration
        # consistency, otherwise "closed but still running" becomes representable.
        CheckConstraint(
            "(status = 'OPEN' AND ended_at IS NULL) OR (status = 'CLOSED' AND ended_at IS NOT NULL)",
            name="ck_excursion_end_matches_status",
        ),
        # At most one OPEN excursion per room. A partial unique index is the only
        # way to say that in the database: a plain UNIQUE(room_id, status) would
        # also forbid a room's second closed record.
        Index(
            "uq_excursion_open_room",
            "room_id",
            unique=True,
            sqlite_where=text("status = 'OPEN'"),
            postgresql_where=text("status = 'OPEN'"),
        ),
        # The room screen reads one room's records, newest first.
        Index("ix_excursion_room_started", "room_id", "started_at"),
    )


class AlertRow(Base):
    """An operator-facing alert raised from room state.

    An excursion or a dead sensor is a fact; an alert is the request for a human
    to look at it. ``recommended_action`` is an instruction to a person, never a
    control command: the product tells someone what to inspect, it never actuates
    equipment (FR-11).

    ``subject_ref`` identifies what the alert is about - ``"stale"`` for a room,
    ``"excursion:<id>"`` for one event. That is what lets one acknowledged
    excursion be closed for good while the next excursion still raises its own
    alert, instead of being silenced by the previous acknowledgement.
    """

    __tablename__ = "alert"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    room_id: Mapped[str] = mapped_column(
        ForeignKey("room.room_id", ondelete="RESTRICT"), nullable=False, index=True
    )
    kind: Mapped[str] = mapped_column(String(24), nullable=False)
    subject_ref: Mapped[str] = mapped_column(String(48), nullable=False)

    message: Mapped[str] = mapped_column(String(200), nullable=False)
    recommended_action: Mapped[str] = mapped_column(String(120), nullable=False)
    opened_at: Mapped[str] = mapped_column(String(40), nullable=False)
    status: Mapped[str] = mapped_column(String(16), nullable=False, default="OPEN")

    acknowledged_by: Mapped[Optional[str]] = mapped_column(String(80), nullable=True)
    acknowledged_at: Mapped[Optional[str]] = mapped_column(String(40), nullable=True)
    closed_at: Mapped[Optional[str]] = mapped_column(String(40), nullable=True)
    close_reason: Mapped[Optional[str]] = mapped_column(String(120), nullable=True)

    __table_args__ = (
        CheckConstraint("kind IN ('STALE_SENSOR', 'EXCURSION')", name="ck_alert_kind"),
        CheckConstraint(
            "status IN ('OPEN', 'ACKNOWLEDGED', 'CLOSED')", name="ck_alert_status"
        ),
        # An acknowledgement is one fact: who and when, or neither.
        CheckConstraint(
            "(acknowledged_by IS NULL AND acknowledged_at IS NULL) OR "
            "(acknowledged_by IS NOT NULL AND acknowledged_at IS NOT NULL)",
            name="ck_alert_ack_pair",
        ),
        CheckConstraint(
            "status <> 'ACKNOWLEDGED' OR acknowledged_at IS NOT NULL",
            name="ck_alert_ack_required",
        ),
        CheckConstraint(
            "status <> 'OPEN' OR acknowledged_at IS NULL",
            name="ck_alert_open_unacked",
        ),
        CheckConstraint(
            "(status = 'CLOSED' AND closed_at IS NOT NULL) OR "
            "(status <> 'CLOSED' AND closed_at IS NULL)",
            name="ck_alert_closed_matches_status",
        ),
        # At most one live alert per (room, kind, subject). A new excursion has a
        # new subject_ref, so it is not blocked by the previous acknowledgement;
        # a repeated reconciliation of the same condition is.
        Index(
            "uq_alert_live_subject",
            "room_id",
            "kind",
            "subject_ref",
            unique=True,
            sqlite_where=text("status <> 'CLOSED'"),
            postgresql_where=text("status <> 'CLOSED'"),
        ),
        # The list query is "alerts in this state, newest first".
        Index("ix_alert_status_opened", "status", "opened_at"),
    )


class DispatchOrderRow(Base):
    """A proposed dispatch that a named human must approve.

    A proposal moves no lot. ``PROPOSED`` is deliberately *not* a lot state: a lot
    named in a pending order is still ``IN_STORAGE``, and pending membership is
    derived from ``status = 'PENDING'`` here. That is what makes "nothing happens
    until someone approves" a property of the data, not a convention.

    Approval records who and when and is the only path that moves lots. There is
    no delete, so the order log keeps both the proposal and the decision.
    """

    __tablename__ = "dispatch_order"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    # JSON array of lot ids. The order is a proposal about lots, not a parent of
    # them; a lot is not owned by an order until that order is approved.
    lot_ids_json: Mapped[str] = mapped_column(String(1000), nullable=False)
    buyer_code: Mapped[str] = mapped_column(String(80), nullable=False)
    truck: Mapped[str] = mapped_column(String(80), nullable=False)
    planned_date: Mapped[str] = mapped_column(String(40), nullable=False)
    transit_h: Mapped[int] = mapped_column(Integer, nullable=False, default=0)

    status: Mapped[str] = mapped_column(String(16), nullable=False, default="PENDING")
    proposed_by: Mapped[str] = mapped_column(String(80), nullable=False)
    proposed_at: Mapped[str] = mapped_column(String(40), nullable=False)

    approved_by: Mapped[Optional[str]] = mapped_column(String(80), nullable=True)
    approved_at: Mapped[Optional[str]] = mapped_column(String(40), nullable=True)
    rejected_by: Mapped[Optional[str]] = mapped_column(String(80), nullable=True)
    rejected_at: Mapped[Optional[str]] = mapped_column(String(40), nullable=True)
    rejection_reason: Mapped[Optional[str]] = mapped_column(String(200), nullable=True)

    __table_args__ = (
        CheckConstraint(
            "status IN ('PENDING', 'APPROVED', 'REJECTED')", name="ck_order_status"
        ),
        CheckConstraint("transit_h >= 0 AND transit_h <= 168", name="ck_order_transit"),
        # An approved order names its approver; an unapproved one has none.
        CheckConstraint(
            "(status = 'APPROVED' AND approved_by IS NOT NULL AND approved_at IS NOT NULL) "
            "OR (status <> 'APPROVED' AND approved_at IS NULL)",
            name="ck_order_approval",
        ),
        # A rejection names who rejected it, when, and why. A rejection without a
        # reason is not a decision anyone can act on.
        CheckConstraint(
            "(status = 'REJECTED' AND rejected_by IS NOT NULL AND rejected_at IS NOT NULL "
            "AND rejection_reason IS NOT NULL) "
            "OR (status <> 'REJECTED' AND rejected_at IS NULL)",
            name="ck_order_rejection",
        ),
        Index("ix_order_status_proposed", "status", "proposed_at"),
    )


class SettingRow(Base):
    """Key/value settings that must survive a restart: schema version, demo seed, clock."""

    __tablename__ = "app_setting"

    key: Mapped[str] = mapped_column(String(64), primary_key=True)
    value: Mapped[str] = mapped_column(String(255), nullable=False)
