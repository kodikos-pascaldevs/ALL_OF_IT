"""FR-19 / TASK-30: hold, release and write-off.

The rule under test: each is a real transition, not a label. A held lot still
occupies space and still ages but leaves the queue; a write-off is append-only and
reduces the lot; a dispatched or written-off lot is frozen.
"""

from __future__ import annotations

import pytest

from app.repositories import lot_repo


def _lot(client, lot_id: str) -> dict:
    lots = client.get("/api/lots").json()
    return next(lot for lot in lots if lot["lot_id"] == lot_id)


def _queue_ids(client) -> set[str]:
    return {lot["lot_id"] for lot in client.get("/api/dispatch-queue").json()}


def _room(client, room_id: str) -> dict:
    rooms = client.get("/api/rooms").json()
    return next(room for room in rooms if room["room_id"] == room_id)


def test_hold_moves_a_lot_to_held_and_keeps_it_in_the_room(client, session):
    before = _room(client, "ROOM-1")["lot_count"]

    response = client.post("/api/lots/LOT-101/hold", json={"reason": "inspection"})

    assert response.status_code == 200
    body = response.json()
    assert body["status"] == "HELD"
    # Still physically in the room, so it still counts toward occupancy.
    assert _room(client, "ROOM-1")["lot_count"] == before


def test_a_held_lot_leaves_the_dispatch_queue(client):
    assert "LOT-101" in _queue_ids(client)

    client.post("/api/lots/LOT-101/hold", json={"reason": "inspection"})

    assert "LOT-101" not in _queue_ids(client)


def test_a_held_lot_cannot_be_proposed_for_dispatch(client):
    client.post("/api/lots/LOT-101/hold", json={"reason": "inspection"})

    response = client.post(
        "/api/orders",
        json={
            "lot_ids": ["LOT-101"],
            "buyer_code": "MADAR",
            "truck": "TRUCK-16",
            "planned_date": "2026-12-04",
            "transit_h": 6,
            "proposed_by": "M. Manager",
        },
    )

    assert response.status_code == 409


def test_hold_refuses_a_lot_that_is_not_in_storage(client):
    client.post("/api/lots/LOT-101/hold", json={"reason": "inspection"})

    again = client.post("/api/lots/LOT-101/hold", json={"reason": "again"})

    assert again.status_code == 409


def test_hold_requires_a_reason(client):
    response = client.post("/api/lots/LOT-101/hold", json={"reason": "   "})
    assert response.status_code == 422


def test_hold_unknown_lot_is_404(client):
    response = client.post("/api/lots/LOT-NOPE/hold", json={"reason": "inspection"})
    assert response.status_code == 404
    assert response.json()["code"] == "NOT_FOUND"


def test_release_returns_a_held_lot_to_storage(client):
    client.post("/api/lots/LOT-101/hold", json={"reason": "inspection"})

    response = client.post("/api/lots/LOT-101/release", json={})

    assert response.status_code == 200
    assert response.json()["status"] == "IN_STORAGE"
    assert "LOT-101" in _queue_ids(client)


def test_release_refuses_a_lot_that_is_not_held(client):
    response = client.post("/api/lots/LOT-101/release", json={})
    assert response.status_code == 409


def test_full_write_off_marks_the_lot_written_off_and_frees_the_room(client, session):
    room_before = _room(client, "ROOM-1")
    lot = _lot(client, "LOT-101")

    response = client.post(
        "/api/lots/LOT-101/write-off",
        json={"kg": lot["weight_kg"], "reason": "spoiled", "actor": "Amina"},
    )

    assert response.status_code == 200
    assert response.json()["status"] == "WRITTEN_OFF"
    assert "LOT-101" not in _queue_ids(client)
    # A written-off lot has left the room.
    assert _room(client, "ROOM-1")["lot_count"] == room_before["lot_count"] - 1
    assert _room(client, "ROOM-1")["used_m3"] == pytest.approx(
        room_before["used_m3"] - lot["volume_m3"], abs=0.01
    )
    # The write-off is recorded, not just applied.
    assert len(lot_repo.list_write_offs(session, "LOT-101")) == 1


def test_partial_write_off_reduces_weight_and_value_and_stays_in_storage(client, session):
    lot = _lot(client, "LOT-101")
    kg = lot["weight_kg"] // 2

    response = client.post(
        "/api/lots/LOT-101/write-off",
        json={"kg": kg, "reason": "spoiled", "actor": "Amina"},
    )

    assert response.status_code == 200
    body = response.json()
    assert body["status"] == "IN_STORAGE"
    assert body["weight_kg"] == lot["weight_kg"] - kg
    assert body["value_dzd"] < lot["value_dzd"]
    records = lot_repo.list_write_offs(session, "LOT-101")
    assert len(records) == 1
    assert records[0].kg == kg
    assert records[0].actor == "Amina"


def test_write_off_cannot_exceed_the_weight(client):
    lot = _lot(client, "LOT-101")

    response = client.post(
        "/api/lots/LOT-101/write-off",
        json={"kg": lot["weight_kg"] + 1, "reason": "spoiled"},
    )

    assert response.status_code == 422


def test_write_off_requires_a_positive_amount_and_a_reason(client):
    assert (
        client.post("/api/lots/LOT-101/write-off", json={"kg": 0, "reason": "x"}).status_code
        == 422
    )
    assert (
        client.post("/api/lots/LOT-101/write-off", json={"kg": 10, "reason": " "}).status_code
        == 422
    )


def test_write_off_refuses_a_dispatched_lot(client, dispatch_via_order, session):
    lot = next(
        row
        for row in lot_repo.list_lots(session)
        if row.room_id == "ROOM-1" and row.status == "IN_STORAGE" and row.safe_days_remaining > 0
    )
    dispatch_via_order(lot.lot_id)

    response = client.post(
        f"/api/lots/{lot.lot_id}/write-off",
        json={"kg": 1, "reason": "spoiled"},
    )

    assert response.status_code == 409
