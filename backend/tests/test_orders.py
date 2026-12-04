"""TASK-34/36: pending orders, named approval, and the state checks around them.

The rules under test:
  * a proposal is PENDING and moves no lot (FR-17)
  * approval requires a named human; anonymous approval is 403 (FR-18)
  * approval dispatches the lots atomically and records who/when (FR-18)
  * an expired, held or already-moved lot is refused (FR-21, T40 seam)
  * a rejection needs a reason and moves nothing
  * the direct dispatch route is gone, so approval is the only way out
"""

from __future__ import annotations

import pytest

from app.db.models import DispatchOrderRow, LotRow
from app.repositories import lot_repo


def _safe_lot(session, room_id=None) -> LotRow:
    return next(
        row
        for row in lot_repo.list_lots(session)
        if row.status == "IN_STORAGE"
        and row.safe_days_remaining > 0
        and (room_id is None or row.room_id == room_id)
    )


def _propose(client, lot_ids, **overrides):
    body = {
        "lot_ids": lot_ids,
        "buyer_code": "BUY-ACME",
        "truck": "TRUCK-16",
        "planned_date": "2026-12-05",
        "transit_h": 6,
        "proposed_by": "Shift Supervisor",
    }
    body.update(overrides)
    return client.post("/api/orders", json=body)


def _approve(client, order_id, actor="Cold Store Manager"):
    return client.post(f"/api/orders/{order_id}/approve", json={"actor": actor})


def _reject(client, order_id, actor="Cold Store Manager", reason="Buyer cancelled"):
    return client.post(
        f"/api/orders/{order_id}/reject", json={"actor": actor, "reason": reason}
    )


# --- FR-17: a proposal moves no lot -----------------------------------------


def test_a_proposal_is_pending_and_moves_no_lot(client, session):
    lot = _safe_lot(session)
    status_before = lot.status

    response = _propose(client, [lot.lot_id])

    assert response.status_code == 201, response.text
    order = response.json()
    assert order["status"] == "PENDING"
    assert order["lot_ids"] == [lot.lot_id]
    assert order["approved_by"] is None

    session.expire_all()
    assert session.get(LotRow, lot.lot_id).status == status_before


def test_a_proposal_records_who_proposed_it(client, session):
    lot = _safe_lot(session)
    order = _propose(client, [lot.lot_id], proposed_by="Amina K.").json()
    assert order["proposed_by"] == "Amina K."
    assert order["proposed_at"]


def test_a_pending_order_does_not_remove_the_lot_from_the_queue(client, session):
    lot = _safe_lot(session)
    _propose(client, [lot.lot_id])

    queue = client.get("/api/dispatch-queue").json()
    assert lot.lot_id in [row["lot_id"] for row in queue]


def test_proposing_an_unknown_lot_is_404(client):
    response = _propose(client, ["LOT-9999"])
    assert response.status_code == 404


def test_proposing_a_held_lot_is_refused(client, session):
    lot = _safe_lot(session)
    row = session.get(LotRow, lot.lot_id)
    row.status = "HELD"
    session.commit()

    response = _propose(client, [lot.lot_id])

    assert response.status_code == 409
    assert "hold" in response.json()["detail"].lower()


def test_proposing_an_expired_lot_is_refused(client, session):
    lot = _safe_lot(session)
    row = session.get(LotRow, lot.lot_id)
    row.safe_days_remaining = 0.0
    session.commit()

    response = _propose(client, [lot.lot_id])

    assert response.status_code == 409
    assert "shelf life" in response.json()["detail"].lower()


@pytest.mark.parametrize(
    "body",
    [
        {"lot_ids": []},
        {"lot_ids": ["LOT-1", "LOT-1"]},
        {"buyer_code": "   "},
    ],
)
def test_malformed_proposals_are_422(client, session, body):
    lot = _safe_lot(session)
    payload = {
        "lot_ids": [lot.lot_id],
        "buyer_code": "BUY-ACME",
        "truck": "TRUCK-16",
        "planned_date": "2026-12-05",
        "transit_h": 6,
        "proposed_by": "Shift Supervisor",
    }
    payload.update(body)
    response = client.post("/api/orders", json=payload)
    assert response.status_code == 422


# --- FR-18: approval needs a named human ------------------------------------


def test_anonymous_approval_is_forbidden(client, session):
    lot = _safe_lot(session)
    order = _propose(client, [lot.lot_id]).json()

    response = client.post(f"/api/orders/{order['order_id']}/approve", json={})

    assert response.status_code == 403
    assert response.json()["code"] == "FORBIDDEN"
    # The lot did not move.
    session.expire_all()
    assert session.get(LotRow, lot.lot_id).status == "IN_STORAGE"


@pytest.mark.parametrize("actor", ["", "   "])
def test_a_blank_approver_is_forbidden(client, session, actor):
    lot = _safe_lot(session)
    order = _propose(client, [lot.lot_id]).json()

    response = _approve(client, order["order_id"], actor)

    assert response.status_code == 403


def test_approval_dispatches_the_lots_and_records_who(client, session):
    lot = _safe_lot(session)
    order = _propose(client, [lot.lot_id]).json()

    response = _approve(client, order["order_id"], "Amina K.")

    assert response.status_code == 200, response.text
    approved = response.json()
    assert approved["status"] == "APPROVED"
    assert approved["approved_by"] == "Amina K."
    assert approved["approved_at"]

    session.expire_all()
    moved = session.get(LotRow, lot.lot_id)
    assert moved.status == "DISPATCHED"
    assert moved.dispatched_at


def test_approved_lots_leave_the_queue(client, session):
    lot = _safe_lot(session)
    order = _propose(client, [lot.lot_id]).json()
    _approve(client, order["order_id"])

    queue = client.get("/api/dispatch-queue").json()
    assert lot.lot_id not in [row["lot_id"] for row in queue]


def test_approving_twice_is_refused(client, session):
    lot = _safe_lot(session)
    order = _propose(client, [lot.lot_id]).json()
    _approve(client, order["order_id"])

    second = _approve(client, order["order_id"])

    assert second.status_code == 409
    assert second.json()["code"] == "CONFLICT"


def test_approving_an_unknown_order_is_404(client):
    assert _approve(client, 9999).status_code == 404


# --- FR-21 / T40: state is re-checked at approval ---------------------------


def test_a_lot_that_expired_after_proposal_blocks_approval(client, session):
    lot = _safe_lot(session)
    order = _propose(client, [lot.lot_id]).json()

    row = session.get(LotRow, lot.lot_id)
    row.safe_days_remaining = 0.0
    session.commit()

    response = _approve(client, order["order_id"])

    assert response.status_code == 409
    session.expire_all()
    assert session.get(LotRow, lot.lot_id).status == "IN_STORAGE"
    assert session.get(DispatchOrderRow, order["order_id"]).status == "PENDING"


def test_a_stale_lot_in_a_multi_lot_order_blocks_the_whole_order(
    client, session, dispatch_via_order
):
    first = _safe_lot(session)
    second = next(
        row
        for row in lot_repo.list_lots(session)
        if row.status == "IN_STORAGE" and row.safe_days_remaining > 0 and row.lot_id != first.lot_id
    )
    order = _propose(client, [first.lot_id, second.lot_id]).json()

    # Dispatch the second lot through another order while this one waits.
    dispatch_via_order(second.lot_id)

    response = _approve(client, order["order_id"])

    assert response.status_code == 409
    session.expire_all()
    # Neither lot moved: the first was not dispatched before the refusal.
    assert session.get(LotRow, first.lot_id).status == "IN_STORAGE"
    assert session.get(DispatchOrderRow, order["order_id"]).status == "PENDING"


# --- rejection --------------------------------------------------------------


def test_rejection_records_who_and_why_and_moves_nothing(client, session):
    lot = _safe_lot(session)
    order = _propose(client, [lot.lot_id]).json()

    response = _reject(client, order["order_id"], "Amina K.", "Buyer cancelled")

    assert response.status_code == 200, response.text
    rejected = response.json()
    assert rejected["status"] == "REJECTED"
    assert rejected["rejected_by"] == "Amina K."
    assert rejected["rejection_reason"] == "Buyer cancelled"

    session.expire_all()
    assert session.get(LotRow, lot.lot_id).status == "IN_STORAGE"


def test_a_rejection_without_a_reason_is_422(client, session):
    lot = _safe_lot(session)
    order = _propose(client, [lot.lot_id]).json()

    response = _reject(client, order["order_id"], reason="")

    assert response.status_code == 422


def test_a_rejection_without_a_name_is_403(client, session):
    lot = _safe_lot(session)
    order = _propose(client, [lot.lot_id]).json()

    response = _reject(client, order["order_id"], actor="")

    assert response.status_code == 403


def test_rejecting_an_approved_order_is_refused(client, session):
    lot = _safe_lot(session)
    order = _propose(client, [lot.lot_id]).json()
    _approve(client, order["order_id"])

    assert _reject(client, order["order_id"]).status_code == 409


# --- the old direct route is gone -------------------------------------------


def test_direct_dispatch_route_no_longer_exists(client, session):
    lot = _safe_lot(session)
    response = client.post(f"/api/lots/{lot.lot_id}/dispatch")
    assert response.status_code in (404, 405)


# --- listing and reset ------------------------------------------------------


def test_orders_can_be_listed_by_status(client, session):
    lot = _safe_lot(session)
    order = _propose(client, [lot.lot_id]).json()
    _approve(client, order["order_id"])

    pending = client.get("/api/orders?status=pending").json()
    approved = client.get("/api/orders?status=approved").json()

    assert pending == []
    assert [row["order_id"] for row in approved] == [order["order_id"]]


def test_demo_reset_clears_the_order_log(client, session):
    lot = _safe_lot(session)
    _propose(client, [lot.lot_id])

    client.post("/api/demo/reset", json={"confirm": "RESET"})

    assert client.get("/api/orders?status=all").json() == []
