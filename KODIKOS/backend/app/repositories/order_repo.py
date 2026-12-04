"""Dispatch-order persistence.

``lot_ids`` is stored as a JSON array because an order is a proposal *about* lots,
not a parent that owns them. A lot stays independent until an approval dispatches
it, which is exactly the FR-17 guarantee: a pending order moves nothing.

There is no delete. The order log keeps both the proposal and the decision.
"""

from __future__ import annotations

import json
from typing import List, Optional

from sqlalchemy import select
from sqlalchemy.orm import Session

from ..db.models import DispatchOrderRow
from ..schemas.order import OrderLotSummary, OrderRecord
from . import lot_repo


def lot_ids(row: DispatchOrderRow) -> List[str]:
    return json.loads(row.lot_ids_json)


def to_schema(session: Session, row: DispatchOrderRow) -> OrderRecord:
    """Resolve the order's lots for display. A lot deleted by a demo reset is
    skipped rather than crashing the whole list."""
    lots: List[OrderLotSummary] = []
    for lot_id in lot_ids(row):
        lot = lot_repo.get_lot(session, lot_id)
        if lot is None:
            continue
        lots.append(
            OrderLotSummary(
                lot_id=lot.lot_id,
                crop=lot.crop,
                room_id=lot.room_id,
                weight_kg=lot.weight_kg,
                safe_days_remaining=lot.safe_days_remaining,
                urgency=lot.urgency,
                status=lot.status,
            )
        )

    return OrderRecord(
        order_id=row.id,
        lot_ids=lot_ids(row),
        buyer_code=row.buyer_code,
        truck=row.truck,
        planned_date=row.planned_date,
        transit_h=row.transit_h,
        status=row.status,
        proposed_by=row.proposed_by,
        proposed_at=row.proposed_at,
        approved_by=row.approved_by,
        approved_at=row.approved_at,
        rejected_by=row.rejected_by,
        rejected_at=row.rejected_at,
        rejection_reason=row.rejection_reason,
        lots=lots,
    )


def open_order(
    session: Session,
    *,
    lot_ids: List[str],
    buyer_code: str,
    truck: str,
    planned_date: str,
    transit_h: int,
    proposed_by: str,
    proposed_at: str,
) -> DispatchOrderRow:
    row = DispatchOrderRow(
        lot_ids_json=json.dumps(list(lot_ids)),
        buyer_code=buyer_code,
        truck=truck,
        planned_date=planned_date,
        transit_h=transit_h,
        status="PENDING",
        proposed_by=proposed_by,
        proposed_at=proposed_at,
    )
    session.add(row)
    session.flush()
    return row


def get(session: Session, order_id: int) -> Optional[DispatchOrderRow]:
    return session.get(DispatchOrderRow, order_id)


def list_orders(
    session: Session, *, status: Optional[str] = None, limit: int = 50
) -> List[DispatchOrderRow]:
    """Orders, newest first. ``status=None`` means every state."""
    statement = select(DispatchOrderRow)
    if status is not None:
        statement = statement.where(DispatchOrderRow.status == status)
    statement = statement.order_by(
        DispatchOrderRow.proposed_at.desc(), DispatchOrderRow.id.desc()
    ).limit(limit)
    return list(session.scalars(statement))


def mark_approved(
    session: Session, row: DispatchOrderRow, *, actor: str, at: str
) -> None:
    row.status = "APPROVED"
    row.approved_by = actor
    row.approved_at = at


def mark_rejected(
    session: Session, row: DispatchOrderRow, *, actor: str, at: str, reason: str
) -> None:
    row.status = "REJECTED"
    row.rejected_by = actor
    row.rejected_at = at
    row.rejection_reason = reason
