"""Dispatch orders as the API accepts and returns them.

The request models validate shape only. Whether a lot may be dispatched - exists,
in storage, not held, not expired - is a business rule and lives in the service,
so it is enforced no matter which caller arrives.
"""

from __future__ import annotations

from typing import List, Optional

from pydantic import BaseModel, Field, field_validator

MAX_LOTS_PER_ORDER = 50


class OrderCreate(BaseModel):
    """A proposal. Building it moves no lot; it only records an intention."""

    lot_ids: List[str] = Field(min_length=1, max_length=MAX_LOTS_PER_ORDER)
    buyer_code: str = Field(min_length=1, max_length=80)
    truck: str = Field(min_length=1, max_length=80)
    planned_date: str = Field(min_length=1, max_length=40)
    transit_h: int = Field(default=0, ge=0, le=168)
    # Until hosted auth lands (TASK-37) the client names the proposer; the field is
    # required so a proposal is never anonymous.
    proposed_by: str = Field(min_length=1, max_length=80)

    @field_validator("lot_ids")
    @classmethod
    def _clean_lots(cls, value: List[str]) -> List[str]:
        cleaned = [part.strip() for part in value]
        if any(not part for part in cleaned):
            raise ValueError("lot ids must not be blank")
        if len(set(cleaned)) != len(cleaned):
            raise ValueError("a lot may appear only once in a proposal")
        return cleaned

    @field_validator("buyer_code", "truck", "planned_date", "proposed_by")
    @classmethod
    def _not_blank(cls, value: str) -> str:
        value = value.strip()
        if not value:
            raise ValueError("must not be blank")
        return value


class OrderApprove(BaseModel):
    """Who is approving. Optional at the schema layer so a missing name becomes a
    deliberate ``403`` (FR-18: anonymous approval is forbidden), not a generic
    validation error."""

    actor: Optional[str] = Field(default=None, max_length=80)


class OrderReject(BaseModel):
    """Who is rejecting, and why. A rejection without a reason is not a decision
    anyone can act on, so the service refuses it."""

    actor: Optional[str] = Field(default=None, max_length=80)
    reason: Optional[str] = Field(default=None, max_length=200)


class OrderLotSummary(BaseModel):
    """The lots named in an order, resolved to what the UI needs to show them."""

    lot_id: str
    crop: str
    room_id: str
    weight_kg: int
    safe_days_remaining: float
    urgency: str
    status: str


class OrderRecord(BaseModel):
    """An order as the API returns it, with its lots resolved for display."""

    order_id: int
    lot_ids: List[str]
    buyer_code: str
    truck: str
    planned_date: str
    transit_h: int
    status: str
    proposed_by: str
    proposed_at: str
    approved_by: Optional[str] = None
    approved_at: Optional[str] = None
    rejected_by: Optional[str] = None
    rejected_at: Optional[str] = None
    rejection_reason: Optional[str] = None
    lots: List[OrderLotSummary] = []
