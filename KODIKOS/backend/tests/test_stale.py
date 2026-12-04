"""TASK-15: stale sensor detection.

The rules under test:
  * freshness is derived from the last reading and the clock, never stored
  * a room is stale only after three missed reporting slots, not one
  * a stale room says so, names what to do, and its lots' estimates are marked
    unconfirmed
  * a room that never reported is NO_DATA, which is not the same as stale
  * the demo can pause the feed to show the failure, and a reset resumes it
"""

from __future__ import annotations

from datetime import datetime, timedelta, timezone

import pytest

from app.db.models import RoomRow
from app.domain import freshness as rules

ROOM = "ROOM-1"
NOW = datetime(2026, 1, 1, 12, 0, tzinfo=timezone.utc)


def _ago(seconds: int) -> str:
    return (NOW - timedelta(seconds=seconds)).isoformat()


# --- the rule --------------------------------------------------------------


def test_a_room_that_never_reported_is_no_data_not_stale():
    result = rules.evaluate(None, 15, NOW)

    assert result.status == rules.NO_DATA
    assert result.age_s is None
    assert result.stale_after_s == 45
    assert result.recommended_action is None


def test_one_missed_slot_is_not_stale():
    """A single late packet is normal; three missed slots is a dead sensor."""
    assert rules.evaluate(_ago(5), 15, NOW).status == rules.LIVE
    assert rules.evaluate(_ago(30), 15, NOW).status == rules.LIVE
    assert rules.evaluate(_ago(45), 15, NOW).status == rules.LIVE, "the boundary is not stale"


def test_three_missed_slots_is_stale_with_an_action():
    result = rules.evaluate(_ago(46), 15, NOW)

    assert result.status == rules.STALE
    assert result.age_s == 46
    assert result.recommended_action == "Inspect room and sensor"


def test_a_clock_that_went_backwards_does_not_produce_a_future_reading():
    result = rules.evaluate(_ago(-120), 15, NOW)

    assert result.age_s == 0
    assert result.status == rules.LIVE


# --- the API ---------------------------------------------------------------


def _room(client, room_id: str = ROOM) -> dict:
    return next(room for room in client.get("/api/rooms").json() if room["room_id"] == room_id)


def _make_stale(session, room_id: str = ROOM, seconds: int = 600) -> None:
    row = session.get(RoomRow, room_id)
    row.last_updated = (datetime.now(timezone.utc) - timedelta(seconds=seconds)).isoformat()
    session.commit()


def test_a_fresh_demo_is_live(client):
    room = _room(client)

    assert room["status"] == "LIVE"
    assert room["stale_after_s"] == 45
    assert room["expected_interval_s"] == 15
    assert room["recommended_action"] is None
    assert room["stale_for_s"] is not None


def test_a_silent_room_reports_stale_and_says_what_to_do(client, session):
    _make_stale(session)

    room = _room(client)

    assert room["status"] == "STALE"
    assert room["stale_for_s"] >= 590
    assert room["recommended_action"] == "Inspect room and sensor"


def test_a_stale_room_marks_its_lots_unconfirmed(client, session):
    _make_stale(session)

    lots = client.get("/api/lots").json()

    assert all(lot["estimate_unconfirmed"] for lot in lots if lot["room_id"] == ROOM)
    assert not any(lot["estimate_unconfirmed"] for lot in lots if lot["room_id"] != ROOM)


def test_the_queue_carries_the_same_warning(client, session):
    _make_stale(session)

    queue = client.get("/api/dispatch-queue").json()

    assert all(lot["estimate_unconfirmed"] for lot in queue if lot["room_id"] == ROOM)
    assert not any(lot["estimate_unconfirmed"] for lot in queue if lot["room_id"] != ROOM)


def test_a_live_room_does_not_mark_its_lots(client):
    assert not any(lot["estimate_unconfirmed"] for lot in client.get("/api/lots").json())


def test_fresh_readings_clear_the_warning(client, session):
    _make_stale(session)
    assert _room(client)["status"] == "STALE"

    assert client.post(f"/api/rooms/{ROOM}/excursion").status_code == 200

    assert _room(client)["status"] == "LIVE"
    assert not any(
        lot["estimate_unconfirmed"]
        for lot in client.get("/api/lots").json()
        if lot["room_id"] == ROOM
    )


def test_demo_reset_restores_a_live_room(client, session):
    _make_stale(session)

    client.post("/api/demo/reset", json={"confirm": "RESET"})

    assert _room(client)["status"] == "LIVE"


# --- the demo control that makes the failure visible -----------------------


def test_the_demo_can_pause_and_resume_the_feed(client):
    paused = client.post("/api/demo/feed", json={"paused": True})

    assert paused.status_code == 200
    assert paused.json()["paused"] is True
    assert client.get("/api/health").json()["simulator_paused"] is True

    resumed = client.post("/api/demo/feed", json={"paused": False})

    assert resumed.json()["paused"] is False
    assert client.get("/api/health").json()["simulator_paused"] is False


def test_demo_reset_resumes_a_paused_feed(client):
    client.post("/api/demo/feed", json={"paused": True})

    client.post("/api/demo/reset", json={"confirm": "RESET"})

    assert client.get("/api/health").json()["simulator_paused"] is False


@pytest.mark.parametrize("body", [{"paused": "maybe"}, {}, {"paused": None}])
def test_the_feed_control_validates_its_input(client, body):
    assert client.post("/api/demo/feed", json=body).status_code == 422
