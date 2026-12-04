"""TASK-08: three rooms, m³ capacity, derived occupancy.

The rule under test: occupancy is a fact about the lots, not a counter somebody
remembers to update. Every test reads occupancy through the API, so the screen's
numbers are the numbers being checked.
"""

from __future__ import annotations

import pytest

from app.domain.crops import CROP_PROFILES, get_profile, volume_m3_for
from app.db.session import get_session_factory
from app.repositories import lot_repo, setting_repo


def _rooms(client) -> list[dict]:
    response = client.get("/api/rooms")
    assert response.status_code == 200
    return response.json()


def _room(client, room_id: str) -> dict:
    return next(room for room in _rooms(client) if room["room_id"] == room_id)


def test_three_rooms_are_seeded_with_capacity(client):
    rooms = _rooms(client)

    assert len(rooms) == 3
    assert {room["room_id"] for room in rooms} == {"ROOM-1", "ROOM-2", "ROOM-3"}
    for room in rooms:
        assert room["capacity_m3"] > 0
        assert room["crop"] in CROP_PROFILES
        for field in ("used_m3", "available_m3", "occupancy_pct"):
            assert field in room


def test_each_room_stores_its_own_crop(client):
    crops = {room["room_id"]: room["crop"] for room in _rooms(client)}

    assert len(set(crops.values())) == 3


def test_occupancy_equals_the_sum_of_the_lots_in_storage(client, session):
    for room in _rooms(client):
        expected = round(
            sum(
                lot.volume_m3
                for lot in lot_repo.list_lots(session)
                if lot.room_id == room["room_id"] and lot.status == "IN_STORAGE"
            ),
            2,
        )
        assert room["used_m3"] == pytest.approx(expected, abs=0.01)


def test_used_plus_available_equals_capacity(client):
    for room in _rooms(client):
        assert room["used_m3"] + room["available_m3"] == pytest.approx(room["capacity_m3"], abs=0.01)
        assert 0.0 <= room["occupancy_pct"] <= 100.0


def test_adding_a_lot_raises_its_room_occupancy(client):
    before = _room(client, "ROOM-1")

    created = client.post(
        "/api/lots",
        json={"crop": "Citrus (Washington Navel)", "room_id": "ROOM-1", "weight_kg": 1600},
    )
    assert created.status_code == 200
    lot = created.json()

    after = _room(client, "ROOM-1")
    assert after["used_m3"] == pytest.approx(before["used_m3"] + lot["volume_m3"], abs=0.01)
    assert after["occupancy_pct"] > before["occupancy_pct"]


def test_other_rooms_are_unaffected_by_an_intake(client):
    before = {room["room_id"]: room["used_m3"] for room in _rooms(client)}

    client.post(
        "/api/lots",
        json={"crop": "Potato (Early Harvest)", "room_id": "ROOM-3", "weight_kg": 3000},
    )

    after = {room["room_id"]: room["used_m3"] for room in _rooms(client)}
    assert after["ROOM-1"] == before["ROOM-1"]
    assert after["ROOM-2"] == before["ROOM-2"]
    assert after["ROOM-3"] > before["ROOM-3"]


def test_dispatching_a_lot_frees_its_volume(client, session, dispatch_via_order):
    before = _room(client, "ROOM-1")
    lot = next(
        row
        for row in lot_repo.list_lots(session)
        if row.room_id == "ROOM-1"
        and row.status == "IN_STORAGE"
        and row.safe_days_remaining > 0
    )

    dispatch_via_order(lot.lot_id)

    after = _room(client, "ROOM-1")
    assert after["used_m3"] == pytest.approx(before["used_m3"] - lot.volume_m3, abs=0.01)


def test_room_reports_how_many_lots_it_holds(client, session):
    physically_present = [
        lot
        for lot in lot_repo.list_lots(session)
        if lot.room_id == "ROOM-1" and lot.status in ("IN_STORAGE", "HELD")
    ]
    assert _room(client, "ROOM-1")["lot_count"] == len(physically_present)


def test_lot_count_drops_when_a_lot_is_dispatched(client, session, dispatch_via_order):
    before = _room(client, "ROOM-1")["lot_count"]
    lot = next(
        row
        for row in lot_repo.list_lots(session)
        if row.room_id == "ROOM-1"
        and row.status == "IN_STORAGE"
        and row.safe_days_remaining > 0
    )

    dispatch_via_order(lot.lot_id)

    assert _room(client, "ROOM-1")["lot_count"] == before - 1


def test_room_lots_lists_only_the_lots_physically_present(client, session):
    expected = [
        lot.lot_id
        for lot in lot_repo.list_lots(session)
        if lot.room_id == "ROOM-1" and lot.status in ("IN_STORAGE", "HELD")
    ]

    response = client.get("/api/rooms/ROOM-1/lots")

    assert response.status_code == 200
    assert {lot["lot_id"] for lot in response.json()} == set(expected)
    assert len(response.json()) == _room(client, "ROOM-1")["lot_count"]


def test_room_lots_are_ordered_soonest_to_expire_first(client):
    lots = client.get("/api/rooms/ROOM-1/lots").json()
    remaining = [lot["safe_days_remaining"] for lot in lots]
    assert remaining == sorted(remaining)


def test_room_lots_drops_a_lot_once_it_is_dispatched(client, session, dispatch_via_order):
    before = {lot["lot_id"] for lot in client.get("/api/rooms/ROOM-1/lots").json()}
    lot = next(
        row
        for row in lot_repo.list_lots(session)
        if row.room_id == "ROOM-1"
        and row.status == "IN_STORAGE"
        and row.safe_days_remaining > 0
    )

    dispatch_via_order(lot.lot_id)

    after = {row["lot_id"] for row in client.get("/api/rooms/ROOM-1/lots").json()}
    assert lot.lot_id in before
    assert lot.lot_id not in after


def test_room_lots_404_for_an_unknown_room(client):
    response = client.get("/api/rooms/ROOM-NOPE/lots")
    assert response.status_code == 404
    assert response.json()["code"] == "NOT_FOUND"


def test_over_capacity_intake_is_refused(client, session):
    room = _room(client, "ROOM-1")
    # Volume needed to exceed what is left, converted back to kilograms.
    density = get_profile(room["crop"])["kg_per_m3"]
    too_heavy = int((room["available_m3"] + 10.0) * density)
    lots_before = lot_repo.count_lots(session)

    response = client.post(
        "/api/lots",
        json={"crop": room["crop"], "room_id": "ROOM-1", "weight_kg": too_heavy},
    )

    assert response.status_code == 409
    assert "Not enough space" in response.json()["detail"]
    assert lot_repo.count_lots(session) == lots_before


def test_a_lot_that_exactly_fits_is_accepted(client):
    room = _room(client, "ROOM-2")
    density = get_profile(room["crop"])["kg_per_m3"]
    exact_kg = int(room["available_m3"] * density)

    response = client.post(
        "/api/lots",
        json={"crop": room["crop"], "room_id": "ROOM-2", "weight_kg": exact_kg},
    )

    assert response.status_code == 200
    assert _room(client, "ROOM-2")["occupancy_pct"] == pytest.approx(100.0, abs=0.5)


def test_volume_is_derived_from_weight_and_crop_density():
    assert volume_m3_for("Citrus (Washington Navel)", 3200) == pytest.approx(10.0)
    assert volume_m3_for("Potato (Early Harvest)", 6000) == pytest.approx(10.0)
    assert volume_m3_for("Tomatoes / Greenhouse", 2400) == pytest.approx(10.0)


def test_unknown_crop_falls_back_instead_of_crashing():
    assert volume_m3_for("Mystery Fruit", 320) == pytest.approx(1.0)


def test_capacity_must_be_positive(client, session):
    """A room with no capacity would divide by zero and accept nothing."""
    from app.db.models import RoomRow

    session.add(
        RoomRow(
            room_id="ROOM-BAD",
            name="Bad",
            crop="Citrus (Washington Navel)",
            source="SIMULATOR",
            target_temp_c=4.0,
            max_humidity_pct=90.0,
            max_ethylene_ppm=15.0,
            temp_c=4.0,
            humidity_pct=88.0,
            ethylene_ppm=3.0,
            door_open=False,
            excursion_active=False,
            last_updated="2026-01-01T00:00:00+00:00",
            capacity_m3=0,
        )
    )
    from sqlalchemy.exc import IntegrityError

    with pytest.raises(IntegrityError):
        session.flush()
    session.rollback()


def test_occupancy_survives_a_restart(client):
    from app.db.session import get_session_factory, init_db, reset_engine

    before = _room(client, "ROOM-1")
    reset_engine()
    init_db()

    after = _room(client, "ROOM-1")
    assert after["used_m3"] == before["used_m3"]
    assert after["occupancy_pct"] == before["occupancy_pct"]


def test_old_schema_version_rebuilds_the_demo_database(session):
    """The demo database is disposable, so a version bump rebuilds it."""
    from app.db.bootstrap import prepare_database
    from app.db.session import reset_engine

    setting_repo.put(session, setting_repo.KEY_SCHEMA_VERSION, "1")
    session.commit()

    reset_engine()
    prepare_database()

    with get_session_factory()() as fresh:
        assert setting_repo.get(fresh, setting_repo.KEY_SCHEMA_VERSION) == setting_repo.SCHEMA_VERSION
        assert lot_repo.count_lots(fresh) > 0
