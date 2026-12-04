"""Dispatch orders: propose, approve, reject.

The whole point of this slice is the separation:

* ``propose`` records an intention and touches no lot (FR-17);
* ``approve`` is the only function that moves lots, and it refuses to run without a
  named approver (FR-18) and re-checks every lot first (FR-21, and the seam T40
  builds on).

Approval validates every lot *before* it mutates any of them, so a stale or expired
lot in the middle of an order leaves the whole order untouched rather than
half-dispatched.
"""

from __future__ import annotations

import json
from typing import Optional

from sqlalchemy.orm import Session

from ..db.models import DispatchOrderRow
from ..domain import orders as rules
from ..domain.clock import utc_now
from ..repositories import lot_repo, order_repo
from ..schemas.order import OrderCreate


class OrderNotFound(LookupError):
    def __init__(self, order_id: int) -> None:
        super().__init__(order_id)
        self.order_id = order_id


class OrderNotPending(ValueError):
    def __init__(self, status: str) -> None:
        super().__init__(status)
        self.status = status


class LotNotFound(LookupError):
    def __init__(self, lot_id: str) -> None:
        super().__init__(lot_id)
        self.lot_id = lot_id


class LotNotEligible(ValueError):
    def __init__(self, lot_id: str, reason: str) -> None:
        super().__init__(reason)
        self.lot_id = lot_id
        self.reason = reason


class OrderStale(ValueError):
    """A lot changed between proposal and approval. The order is not approved."""

    def __init__(self, lot_id: str, reason: str) -> None:
        super().__init__(reason)
        self.lot_id = lot_id
        self.reason = reason


class ApprovalRequiresName(ValueError):
    """No named approver. FR-18 forbids anonymous approval."""


class RejectionRequiresReason(ValueError):
    """A rejection must say why."""


def _require_actor(actor: Optional[str]) -> str:
    if actor is None or not actor.strip():
        raise ApprovalRequiresName()
    return actor.strip()


def _check_eligible(session: Session, lot_id: str) -> None:
    """Refuse a lot that cannot leave the store right now. Read-only."""
    lot = lot_repo.get_lot(session, lot_id)
    if lot is None:
        raise LotNotFound(lot_id)
    if lot.status == "HELD":
        raise LotNotEligible(lot_id, "is on hold and cannot be dispatched")
    if lot.status != "IN_STORAGE":
        raise LotNotEligible(lot_id, f"is {lot.status.lower()} and cannot be dispatched")
    if rules.is_expired(lot.safe_days_remaining):
        raise LotNotEligible(lot_id, "has no remaining shelf life and must be written off")


def propose(session: Session, payload: OrderCreate) -> DispatchOrderRow:
    """Record a proposal. Moves no lot. Caller commits."""
    for lot_id in payload.lot_ids:
        _check_eligible(session, lot_id)

    return order_repo.open_order(
        session,
        lot_ids=payload.lot_ids,
        buyer_code=payload.buyer_code,
        truck=payload.truck,
        planned_date=payload.planned_date,
        transit_h=payload.transit_h,
        proposed_by=payload.proposed_by,
        proposed_at=utc_now().isoformat(),
    )


def approve(
    session: Session, order_id: int, actor: Optional[str]
) -> DispatchOrderRow:
    """Approve a pending order and dispatch its lots. Caller commits.

    Validates every lot before mutating any, so a refusal never leaves an order
    half-applied.
    """
    row = order_repo.get(session, order_id)
    if row is None:
        raise OrderNotFound(order_id)
    if row.status != rules.PENDING:
        raise OrderNotPending(row.status)

    who = _require_actor(actor)
    ids = json.loads(row.lot_ids_json)

    # Re-check inside the transaction: state may have moved since the proposal.
    for lot_id in ids:
        lot = lot_repo.get_lot(session, lot_id)
        if lot is None:
            raise OrderStale(lot_id, "no longer exists")
        if lot.status != "IN_STORAGE":
            raise OrderStale(lot_id, f"is now {lot.status.lower()}")
        if rules.is_expired(lot.safe_days_remaining):
            raise OrderStale(lot_id, "has expired since the proposal")

    now = utc_now().isoformat()
    for lot_id in ids:
        lot_repo.mark_dispatched(session, lot_repo.get_lot(session, lot_id), now)

    order_repo.mark_approved(session, row, actor=who, at=now)
    return row


def reject(
    session: Session,
    order_id: int,
    actor: Optional[str],
    reason: Optional[str],
) -> DispatchOrderRow:
    """Reject a pending order. Moves no lot. Caller commits."""
    row = order_repo.get(session, order_id)
    if row is None:
        raise OrderNotFound(order_id)
    if row.status != rules.PENDING:
        raise OrderNotPending(row.status)

    who = _require_actor(actor)
    if reason is None or not reason.strip():
        raise RejectionRequiresReason()

    order_repo.mark_rejected(
        session, row, actor=who, at=utc_now().isoformat(), reason=reason.strip()
    )
    return row
