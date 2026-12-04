"""TASK-13: room temperature history.

The rules under test:
  * a fresh demo already has a simulated 24-hour history, labelled SIMULATOR
  * the history comes back oldest first and honours the requested limit
  * ``from`` / ``to`` are inclusive and normalised to UTC before comparison
  * an unknown room, a bad timestamp and a bad limit are refused, not guessed
"""

from __future__ import annotations

import pytest

from app.repositories import reading_repo

ROOM = "ROOM-1"


def _add(session, ts: str, temp_c: float) -> None:
    reading_repo.add(
        session,
        room_id=ROOM,
        ts=ts,
        temp_c=temp_c,
        humidity_pct=88.0,
        ethylene_ppm=3.0,
        door_open=False,
        source="HTTP",
    )


def test_a_fresh_demo_has_a_simulated_24_hour_history(client):
    response = client.get(f"/api/rooms/{ROOM}/readings", params={"limit": 5000})

    assert response.status_code == 200, response.text
    body = response.json()
    assert len(body) >= 90, "the seeded history should cover a full day"
    assert all(point["source"] == "SIMULATOR" for point in body)
    assert [point["ts"] for point in body] == sorted(point["ts"] for point in body)


def test_history_honours_the_limit_and_keeps_the_newest(client, session):
    _add(session, "2026-01-01T00:00:00+00:00", 1.0)
    _add(session, "2026-01-01T01:00:00+00:00", 2.0)
    _add(session, "2026-01-01T02:00:00+00:00", 3.0)
    session.commit()

    response = client.get(
        f"/api/rooms/{ROOM}/readings",
        params={"from": "2026-01-01T00:00:00Z", "to": "2026-01-01T03:00:00Z", "limit": 2},
    )

    assert response.status_code == 200, response.text
    assert [point["temp_c"] for point in response.json()] == [2.0, 3.0]


def test_from_and_to_are_inclusive_and_normalised_to_utc(client, session):
    _add(session, "2026-01-01T00:00:00+00:00", 1.0)
    _add(session, "2026-01-01T01:00:00+00:00", 2.0)
    _add(session, "2026-01-01T02:00:00+00:00", 3.0)
    session.commit()

    # 01:30+01:00 is 00:30 UTC, so the first point is excluded.
    response = client.get(
        f"/api/rooms/{ROOM}/readings",
        params={"from": "2026-01-01T01:30:00+01:00", "to": "2026-01-01T02:00:00Z"},
    )

    assert response.status_code == 200, response.text
    assert [point["temp_c"] for point in response.json()] == [2.0, 3.0]


def test_each_point_carries_the_fields_a_chart_needs(client):
    response = client.get(f"/api/rooms/{ROOM}/readings", params={"limit": 5})

    assert response.status_code == 200
    point = response.json()[0]
    for field in (
        "reading_id",
        "room_id",
        "ts",
        "temp_c",
        "humidity_pct",
        "ethylene_ppm",
        "door_open",
        "source",
    ):
        assert field in point


def test_an_unknown_room_is_a_404(client):
    response = client.get("/api/rooms/ROOM-404/readings")

    assert response.status_code == 404
    assert response.json()["code"] == "NOT_FOUND"


@pytest.mark.parametrize("value", ["not-a-date", "2026-13-01T00:00:00Z"])
def test_a_bad_timestamp_is_a_422(client, value):
    response = client.get(f"/api/rooms/{ROOM}/readings", params={"from": value})

    assert response.status_code == 422
    assert response.json()["code"] == "INVALID_INPUT"
    assert "from" in response.json()["detail"]


@pytest.mark.parametrize("limit", [0, -1, 5001])
def test_a_bad_limit_is_a_422(client, limit):
    response = client.get(f"/api/rooms/{ROOM}/readings", params={"limit": limit})

    assert response.status_code == 422


def test_to_includes_the_whole_second(client, session):
    """A reading at 02:00:00.5 must be included by ``to=02:00:00Z``.

    Stored timestamps carry microseconds and a client's rarely do, so a naive text
    comparison would silently drop the last second of every window.
    """
    _add(session, "2026-01-01T01:59:59+00:00", 1.0)
    _add(session, "2026-01-01T02:00:00.500000+00:00", 2.0)
    session.commit()

    response = client.get(
        f"/api/rooms/{ROOM}/readings",
        params={"from": "2026-01-01T01:00:00Z", "to": "2026-01-01T02:00:00Z"},
    )

    assert response.status_code == 200, response.text
    assert [point["temp_c"] for point in response.json()] == [1.0, 2.0]


def test_the_room_card_matches_the_last_history_point(client):
    """The card and the chart must not disagree about 'now'."""
    room = next(r for r in client.get("/api/rooms").json() if r["room_id"] == ROOM)
    history = client.get(f"/api/rooms/{ROOM}/readings", params={"limit": 1}).json()

    assert history[-1]["temp_c"] == pytest.approx(room["temp_c"])
    assert history[-1]["ts"] == room["last_updated"]
