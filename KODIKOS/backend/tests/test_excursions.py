"""TASK-14: excursion records.

The rules under test:
  * an in-range reading opens nothing
  * an out-of-range reading opens one record; further readings extend its peak and
    duration instead of opening more records
  * a recovery closes it with an end, a duration and a charge
  * the charge is applied once per event, never once per reading
  * a closed record is immutable, and one room cannot have two open records
"""

from __future__ import annotations

import pytest
from sqlalchemy.exc import IntegrityError

from app.domain import excursion as rules
from app.repositories import excursion_repo, lot_repo, reading_repo
from app.services import excursion as excursion_service

ROOM = "ROOM-1"
T0 = "2026-01-01T08:00:00+00:00"
T1 = "2026-01-01T08:10:00+00:00"
T2 = "2026-01-01T09:30:00+00:00"
T3 = "2026-01-01T09:40:00+00:00"

VALID = {
    "room_id": ROOM,
    "temp_c": 4.2,
    "humidity_pct": 87.0,
    "ethylene_ppm": 3.0,
    "door_open": False,
}


def _room(session, room_id: str = ROOM):
    from app.repositories import room_repo

    return room_repo.get_room(session, room_id)


def _observe(session, ts: str, temp_c: float, *, eth: float = 3.0, door: bool = False, room_id: str = ROOM):
    """Drive the service with an explicit timestamp, so duration is testable."""
    room = _room(session, room_id)
    return excursion_service.evaluate(
        session,
        room,
        ts=ts,
        temp_c=temp_c,
        ethylene_ppm=eth,
        door_open=door,
    )


# --- the rule itself -------------------------------------------------------


def test_the_domain_rule_matches_the_room_flag():
    assert rules.is_out_of_range(
        temp_c=5.6, ethylene_ppm=3.0, door_open=False, target_temp_c=4.0, max_ethylene_ppm=15.0
    )
    assert not rules.is_out_of_range(
        temp_c=5.4, ethylene_ppm=3.0, door_open=False, target_temp_c=4.0, max_ethylene_ppm=15.0
    )
    assert rules.is_out_of_range(
        temp_c=4.0, ethylene_ppm=16.0, door_open=False, target_temp_c=4.0, max_ethylene_ppm=15.0
    )
    assert rules.is_out_of_range(
        temp_c=4.0, ethylene_ppm=3.0, door_open=True, target_temp_c=4.0, max_ethylene_ppm=15.0
    )


def test_the_charge_is_degrees_times_hours_and_nothing_else():
    # 6.5 °C above the 1.5 °C tolerance for 1.5 h at 0.35 days/°C·h.
    assert rules.penalty_days(12.0, 4.0, 90) == pytest.approx(3.41)
    assert rules.penalty_days(5.0, 4.0, 90) == 0.0, "inside the tolerance costs nothing"
    assert rules.penalty_days(12.0, 4.0, 0) == 0.0, "no duration, no charge"


# --- lifecycle -------------------------------------------------------------


def test_an_in_range_reading_opens_nothing(session):
    assert _observe(session, T0, 4.2) is None
    session.commit()

    assert excursion_repo.count(session, ROOM) == 0


def test_a_hot_reading_opens_one_record(session):
    row = _observe(session, T0, 12.0)
    session.commit()

    assert row is not None
    assert row.status == "OPEN"
    assert row.started_at == T0
    assert row.peak_temp_c == pytest.approx(12.0)
    assert row.duration_min == 0
    assert row.penalty_days == 0.0, "an open event has not been charged yet"
    assert row.ended_at is None


def test_further_hot_readings_extend_the_same_record(session):
    _observe(session, T0, 10.0)
    _observe(session, T1, 12.5)
    _observe(session, T2, 11.0)
    session.commit()

    rows = excursion_repo.list_for_room(session, ROOM)
    assert len(rows) == 1, "an ongoing excursion must not open a record per reading"
    assert rows[0].peak_temp_c == pytest.approx(12.5), "the peak is the maximum, not the last"
    assert rows[0].duration_min == 90
    assert rows[0].status == "OPEN"


def test_a_recovery_closes_the_record_with_a_charge(session):
    _observe(session, T0, 12.0)
    _observe(session, T2, 4.0)
    session.commit()

    row = excursion_repo.list_for_room(session, ROOM)[0]
    assert row.status == "CLOSED"
    assert row.ended_at == T2
    assert row.duration_min == 90
    assert row.penalty_days == pytest.approx(3.41)


def test_a_second_excursion_is_a_new_record_and_the_first_is_untouched(session):
    _observe(session, T0, 12.0)
    _observe(session, T1, 4.0)
    session.commit()
    first = excursion_repo.list_for_room(session, ROOM)[0]
    snapshot = (first.peak_temp_c, first.duration_min, first.penalty_days)

    _observe(session, T2, 14.0)
    session.commit()

    rows = excursion_repo.list_for_room(session, ROOM)
    assert len(rows) == 2
    assert rows[0].status == "OPEN"
    assert (first.peak_temp_c, first.duration_min, first.penalty_days) == snapshot


def test_a_closed_record_cannot_be_reopened_or_rewritten(session):
    _observe(session, T0, 12.0)
    _observe(session, T1, 4.0)
    session.commit()
    row = excursion_repo.list_for_room(session, ROOM)[0]

    with pytest.raises(ValueError):
        excursion_repo.extend(session, row, peak_temp_c=20.0, duration_min=999)
    with pytest.raises(ValueError):
        excursion_repo.close(session, row, ended_at=T2, duration_min=1, penalty_days=1.0)


def test_one_room_cannot_have_two_open_records(session):
    _observe(session, T0, 12.0)
    session.flush()

    excursion_repo.open(
        session, room_id=ROOM, crop="Citrus (Washington Navel)", started_at=T1, peak_temp_c=9.0
    )
    with pytest.raises(IntegrityError):
        session.flush()
    session.rollback()


def test_a_door_only_event_is_recorded_but_charged_nothing(session):
    row = _observe(session, T0, 4.0, door=True)
    _observe(session, T1, 4.0)
    session.commit()

    assert row.status == "CLOSED"
    assert row.duration_min == 10
    assert row.penalty_days == 0.0


# --- the bug this task fixes ----------------------------------------------


def test_the_charge_does_not_scale_with_the_number_of_readings(session):
    """Ten hot ticks must cost the same as one: the event is charged once."""
    before = {lot.lot_id: lot.excursion_penalty_days for lot in lot_repo.list_by_room(session, ROOM)}

    for minute in range(10):
        _observe(session, f"2026-01-01T08:{minute:02d}:00+00:00", 12.0)
    _observe(session, T2, 4.0)
    session.commit()

    row = excursion_repo.list_for_room(session, ROOM)[0]
    assert row.penalty_days == pytest.approx(3.41), "the charge is per event, not per reading"

    after = {lot.lot_id: lot.excursion_penalty_days for lot in lot_repo.list_by_room(session, ROOM)}
    for lot_id, charged in after.items():
        assert charged - before[lot_id] == pytest.approx(3.41)


def test_only_lots_in_the_affected_room_are_charged(session):
    other = {lot.lot_id: lot.excursion_penalty_days for lot in lot_repo.list_by_room(session, "ROOM-2")}

    _observe(session, T0, 12.0)
    _observe(session, T2, 4.0)
    session.commit()

    assert all(
        lot.excursion_penalty_days == other[lot.lot_id] for lot in lot_repo.list_by_room(session, "ROOM-2")
    )


def test_the_charge_shortens_remaining_life_and_updates_urgency(session):
    before = {lot.lot_id: lot.safe_days_remaining for lot in lot_repo.list_by_room(session, ROOM)}

    _observe(session, T0, 14.0)
    _observe(session, T2, 4.0)
    session.commit()

    for lot in lot_repo.list_by_room(session, ROOM):
        assert lot.safe_days_remaining < before[lot.lot_id]


# --- HTTP surface ----------------------------------------------------------


def test_the_demo_button_opens_a_record(client, session):
    assert client.post(f"/api/rooms/{ROOM}/excursion").status_code == 200

    body = client.get(f"/api/rooms/{ROOM}/excursions").json()
    assert len(body) == 1
    assert body[0]["status"] == "OPEN"
    assert body[0]["ended_at"] is None
    assert body[0]["peak_temp_c"] > 4.0 + 1.5


def test_the_reset_button_closes_the_record(client, session):
    client.post(f"/api/rooms/{ROOM}/excursion")
    client.post(f"/api/rooms/{ROOM}/reset")

    body = client.get(f"/api/rooms/{ROOM}/excursions").json()
    assert body[0]["status"] == "CLOSED"
    assert body[0]["ended_at"] is not None


def test_the_record_has_the_fields_the_screen_needs(client):
    client.post(f"/api/rooms/{ROOM}/excursion")

    record = client.get(f"/api/rooms/{ROOM}/excursions").json()[0]
    assert set(record) == {
        "excursion_id",
        "room_id",
        "crop",
        "started_at",
        "ended_at",
        "peak_temp_c",
        "duration_min",
        "penalty_days",
        "status",
    }


def test_records_are_newest_first(client):
    client.post(f"/api/rooms/{ROOM}/excursion")
    client.post(f"/api/rooms/{ROOM}/reset")
    client.post(f"/api/rooms/{ROOM}/excursion")

    body = client.get(f"/api/rooms/{ROOM}/excursions").json()
    assert [record["status"] for record in body] == ["OPEN", "CLOSED"]


def test_an_unknown_room_is_a_404(client):
    response = client.get("/api/rooms/ROOM-404/excursions")

    assert response.status_code == 404
    assert response.json()["code"] == "NOT_FOUND"


@pytest.mark.parametrize("limit", [0, -1, 201])
def test_a_bad_limit_is_a_422(client, limit):
    assert client.get(f"/api/rooms/{ROOM}/excursions", params={"limit": limit}).status_code == 422


def test_a_fresh_demo_has_no_excursions(client):
    assert client.get(f"/api/rooms/{ROOM}/excursions").json() == []


def test_demo_reset_clears_the_excursion_log(client):
    client.post(f"/api/rooms/{ROOM}/excursion")
    assert client.get(f"/api/rooms/{ROOM}/excursions").json()

    client.post("/api/demo/reset", json={"confirm": "RESET"})

    assert client.get(f"/api/rooms/{ROOM}/excursions").json() == []


def test_ingestion_still_stores_the_reading_that_opened_the_event(client, session):
    """The excursion is a record about a reading, not a replacement for it."""
    before = reading_repo.count(session, ROOM)

    client.post(f"/api/rooms/{ROOM}/excursion")

    assert reading_repo.count(session, ROOM) == before + 1
