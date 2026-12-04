"""TASK-10: demo reset.

The rule under test: reset restores exactly the seed and today's clock, in one
transaction, and refuses to run without the typed confirmation.
"""

from __future__ import annotations

import pytest

from app.db import seed
from app.db.session import get_session_factory
from app.repositories import lot_repo, reading_repo, setting_repo


def _reset(client, confirm: str = "RESET"):
    return client.post("/api/demo/reset", json={"confirm": confirm})


def _lot_ids(client) -> list[str]:
    return sorted(lot["lot_id"] for lot in client.get("/api/lots").json())


def test_reset_restores_exactly_the_seed(client):
    expected = sorted(lot.lot_id for lot in seed.create_initial_lots())

    client.post(
        "/api/lots",
        json={"crop": "Citrus (Washington Navel)", "room_id": "ROOM-1", "weight_kg": 900},
    )
    response = _reset(client)

    assert response.status_code == 200
    body = response.json()
    assert body["rooms_created"] == 3
    assert body["lots_created"] == len(expected)
    assert _lot_ids(client) == expected


def test_reset_removes_lots_the_operator_created(client):
    created = client.post(
        "/api/lots",
        json={"crop": "Potato (Early Harvest)", "room_id": "ROOM-3", "weight_kg": 500},
    ).json()["lot_id"]

    _reset(client)

    assert created not in _lot_ids(client)


def test_reset_returns_the_clock_to_today(client):
    client.post("/api/demo/clock", json={"hours": 240})
    assert client.get("/api/demo/clock").json()["offset_hours"] == pytest.approx(240)

    body = _reset(client).json()

    assert body["clock_offset_hours"] == 0
    assert client.get("/api/demo/clock").json()["offset_hours"] == 0


def test_reset_restores_seed_ages_not_the_advanced_ones(client):
    before = {lot["lot_id"]: lot["days_in_storage"] for lot in client.get("/api/lots").json()}
    client.post("/api/demo/clock", json={"hours": 24 * 3})
    advanced = {lot["lot_id"]: lot["days_in_storage"] for lot in client.get("/api/lots").json()}
    assert advanced["LOT-101"] == before["LOT-101"] + 3

    _reset(client)

    after = {lot["lot_id"]: lot["days_in_storage"] for lot in client.get("/api/lots").json()}
    assert after == before


def test_reset_restores_occupancy(client):
    before = {room["room_id"]: room["used_m3"] for room in client.get("/api/rooms").json()}
    client.post(
        "/api/lots",
        json={"crop": "Tomatoes / Greenhouse", "room_id": "ROOM-2", "weight_kg": 2000},
    )

    _reset(client)

    after = {room["room_id"]: room["used_m3"] for room in client.get("/api/rooms").json()}
    assert after == before


@pytest.mark.parametrize("confirm", ["", "reset", "RESET ", "yes", "DROP"])
def test_reset_requires_the_exact_confirmation(client, confirm):
    response = _reset(client, confirm)

    assert response.status_code == 400
    assert "RESET" in response.json()["detail"]
    assert len(_lot_ids(client)) == len(seed.create_initial_lots())


def test_reset_is_idempotent(client):
    first = _reset(client).json()
    second = _reset(client).json()

    assert first["lots_created"] == second["lots_created"]
    assert _lot_ids(client) == sorted(lot.lot_id for lot in seed.create_initial_lots())


def test_reset_keeps_the_schema_version(client):
    _reset(client)

    with get_session_factory()() as session:
        assert setting_repo.get(session, setting_repo.KEY_SCHEMA_VERSION) == setting_repo.SCHEMA_VERSION


def test_new_lots_after_reset_do_not_reuse_an_id(client):
    _reset(client)

    created = client.post(
        "/api/lots",
        json={"crop": "Citrus (Washington Navel)", "room_id": "ROOM-1", "weight_kg": 400},
    ).json()

    assert created["lot_id"] not in _lot_ids(client)[:-1]
    assert created["lot_id"] not in {lot.lot_id for lot in seed.create_initial_lots()}


def test_reset_replaces_the_history_with_a_clean_seeded_one(client):
    """Reset must not keep an excursion in the record it just declared clean."""
    client.post("/api/rooms/ROOM-1/excursion")
    with get_session_factory()() as session:
        polluted = reading_repo.count(session, "ROOM-1")

    _reset(client)

    with get_session_factory()() as session:
        restored = reading_repo.list_for_room(session, "ROOM-1", limit=5000)

    expected = len(seed.create_initial_readings()) // len(seed.create_initial_rooms())
    assert len(restored) == expected
    assert len(restored) < polluted
    assert {row.source for row in restored} == {"SIMULATOR"}
    room = next(r for r in client.get("/api/rooms").json() if r["room_id"] == "ROOM-1")
    assert room["excursion_active"] is False


def test_reset_leaves_no_orphan_lots(client):
    _reset(client)

    with get_session_factory()() as session:
        lots = lot_repo.list_lots(session)

    rooms = {room["room_id"] for room in client.get("/api/rooms").json()}

    assert lots
    assert all(lot.room_id in rooms for lot in lots)
