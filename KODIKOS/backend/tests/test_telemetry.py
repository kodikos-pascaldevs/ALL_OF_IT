"""TASK-12: telemetry ingestion.

The rules under test:
  * a valid sample is stored, timestamped by the server, and visible immediately
  * a physically impossible sample is refused and nothing is written
  * the ingest endpoint is closed unless a machine key is configured
  * readings are append-only, and the same room+timestamp cannot be stored twice
"""

from __future__ import annotations

import pytest

from app.db.models import ReadingRow
from app.repositories import reading_repo

KEY = "test-telemetry-key-0123456789"
HEADERS = {"X-Telemetry-Key": KEY}

VALID = {
    "room_id": "ROOM-1",
    "temp_c": 4.2,
    "humidity_pct": 87.5,
    "ethylene_ppm": 3.1,
    "door_open": False,
}


@pytest.fixture()
def keyed(monkeypatch):
    """Configure the machine key for the duration of one test."""
    from app.core.config import reset_settings_cache

    monkeypatch.setenv("SMARTSTOCK_TELEMETRY_KEY", KEY)
    reset_settings_cache()
    yield KEY
    reset_settings_cache()


def _post(client, body=None, headers=HEADERS):
    return client.post("/api/telemetry", json=body or VALID, headers=headers)


def _room(client, room_id: str) -> dict:
    rooms = client.get("/api/rooms").json()
    return next(room for room in rooms if room["room_id"] == room_id)


def test_a_valid_reading_is_stored_and_acknowledged(client, keyed, session):
    before = reading_repo.count(session, "ROOM-1")

    response = _post(client)

    assert response.status_code == 201, response.text
    body = response.json()
    assert isinstance(body["reading_id"], int)
    assert body["room_id"] == "ROOM-1"
    assert body["ts"]
    assert body["room_status"] == "LIVE"
    assert reading_repo.count(session, "ROOM-1") == before + 1


def test_the_server_stamps_the_timestamp(client, keyed, session):
    before = reading_repo.count(session)

    _post(client)

    row = reading_repo.latest(session, "ROOM-1")
    assert row is not None
    assert row.ts.endswith("+00:00"), "readings must be stored in UTC"


def test_a_client_cannot_choose_the_timestamp(client, keyed):
    response = _post(client, {**VALID, "ts": "2020-01-01T00:00:00+00:00"})

    assert response.status_code == 422
    assert "ts" in response.json()["detail"]


def test_the_reading_updates_the_room_latest_observation(client, keyed):
    _post(client, {**VALID, "temp_c": 6.7, "humidity_pct": 81.0, "ethylene_ppm": 9.4})

    room = _room(client, "ROOM-1")
    assert room["temp_c"] == pytest.approx(6.7)
    assert room["humidity_pct"] == pytest.approx(81.0)
    assert room["ethylene_ppm"] == pytest.approx(9.4)


def test_readings_accumulate_into_a_history(client, keyed, session):
    for temp in (4.0, 4.5, 5.0):
        assert _post(client, {**VALID, "temp_c": temp}).status_code == 201

    # The seeded 24 h backfill is older than these three samples, so the newest
    # three are exactly the ones just ingested.
    history = reading_repo.list_for_room(session, "ROOM-1", limit=3)

    assert [row.temp_c for row in history] == [4.0, 4.5, 5.0], "history must be chronological"


def test_history_limit_keeps_the_newest_samples(client, keyed, session):
    for temp in (1.0, 2.0, 3.0, 4.0):
        _post(client, {**VALID, "temp_c": temp})

    history = reading_repo.list_for_room(session, "ROOM-1", limit=2)

    assert [row.temp_c for row in history] == [3.0, 4.0]


def test_500_degrees_is_rejected_and_nothing_is_written(client, keyed, session):
    before = reading_repo.count(session)

    response = _post(client, {**VALID, "temp_c": 500})

    assert response.status_code == 422
    body = response.json()
    assert body["code"] == "INVALID_INPUT"
    assert "temp_c" in body["detail"]
    assert reading_repo.count(session) == before


@pytest.mark.parametrize(
    "field,value",
    [
        ("humidity_pct", 101),
        ("humidity_pct", -1),
        ("ethylene_ppm", -0.1),
        ("temp_c", -31),
        ("door_open", "maybe"),
    ],
)
def test_out_of_range_or_wrongly_typed_values_are_rejected(client, keyed, field, value):
    response = _post(client, {**VALID, field: value})

    assert response.status_code == 422
    assert response.json()["code"] == "INVALID_INPUT"


def test_unknown_fields_are_rejected(client, keyed):
    """NFR-09: an unknown field is an error, not something to ignore."""
    response = _post(client, {**VALID, "cooling_setpoint": 2.0})

    assert response.status_code == 422
    assert "cooling_setpoint" in response.json()["detail"]


def test_an_unknown_room_is_a_404(client, keyed, session):
    before = reading_repo.count(session)

    response = _post(client, {**VALID, "room_id": "ROOM-404"})

    assert response.status_code == 404
    assert response.json()["code"] == "NOT_FOUND"
    assert reading_repo.count(session) == before


def test_without_a_configured_key_every_write_is_refused(client, session):
    """No key configured must mean closed, never open."""
    before = reading_repo.count(session)

    response = _post(client)

    assert response.status_code == 503
    assert response.json()["code"] == "UNAVAILABLE"
    assert "SMARTSTOCK_TELEMETRY_KEY" in response.json()["detail"]
    assert reading_repo.count(session) == before


def test_a_wrong_key_is_a_401(client, keyed, session):
    before = reading_repo.count(session)

    response = _post(client, headers={"X-Telemetry-Key": "not-the-key-0123456789"})

    assert response.status_code == 401
    assert response.json()["code"] == "UNAUTHORIZED"
    assert reading_repo.count(session) == before


def test_a_missing_key_header_is_a_401(client, keyed):
    response = client.post("/api/telemetry", json=VALID)

    assert response.status_code == 401


def test_readings_are_append_only(client, keyed, session):
    before = reading_repo.count(session, "ROOM-1")

    _post(client, {**VALID, "temp_c": 4.0})
    first = reading_repo.latest(session, "ROOM-1")

    _post(client, {**VALID, "temp_c": 9.0})

    session.refresh(first)
    assert first.temp_c == 4.0, "an earlier reading was overwritten"
    assert reading_repo.count(session, "ROOM-1") == before + 2


def test_the_same_room_and_timestamp_cannot_be_stored_twice(client, keyed, session):
    _post(client)
    row = reading_repo.latest(session, "ROOM-1")
    duplicate = ReadingRow(
        room_id=row.room_id,
        ts=row.ts,
        temp_c=1.0,
        humidity_pct=50.0,
        ethylene_ppm=1.0,
        door_open=False,
        source="HTTP",
    )
    session.add(duplicate)

    from sqlalchemy.exc import IntegrityError

    with pytest.raises(IntegrityError):
        session.flush()
    session.rollback()


def test_an_out_of_range_reading_flags_the_room_as_in_excursion(client, keyed):
    _post(client, {**VALID, "temp_c": 12.0})

    assert _room(client, "ROOM-1")["excursion_active"] is True


def test_an_in_range_reading_clears_the_excursion_flag(client, keyed):
    _post(client, {**VALID, "temp_c": 12.0})
    _post(client, {**VALID, "temp_c": 4.0})

    assert _room(client, "ROOM-1")["excursion_active"] is False


def test_an_open_door_is_recorded(client, keyed, session):
    _post(client, {**VALID, "door_open": True})

    row = reading_repo.latest(session, "ROOM-1")
    assert row.door_open is True
    assert _room(client, "ROOM-1")["door_open"] is True


def test_the_source_of_the_reading_is_recorded(client, keyed, session):
    _post(client)

    assert reading_repo.latest(session, "ROOM-1").source == "HTTP"


def test_ingestion_does_not_touch_lot_records(client, keyed):
    before = client.get("/api/lots").json()

    _post(client, {**VALID, "temp_c": 4.0})

    after = client.get("/api/lots").json()
    assert after == before, "a sensor reading changed a lot record"


def test_the_simulator_writes_through_the_same_service(client, session):
    """The default demo path must produce the same rows as a real device."""
    from app.schemas.telemetry import TelemetryIn
    from app.services import telemetry as telemetry_service

    telemetry_service.ingest(
        session,
        TelemetryIn(room_id="ROOM-2", temp_c=10.4, humidity_pct=88.0, ethylene_ppm=2.2),
        source="SIMULATOR",
    )
    session.commit()

    row = reading_repo.latest(session, "ROOM-2")
    assert row is not None
    assert row.source == "SIMULATOR"
    assert _room(client, "ROOM-2")["temp_c"] == pytest.approx(10.4)


def test_the_demo_excursion_button_writes_a_reading(client, session):
    before = reading_repo.count(session, "ROOM-1")

    assert client.post("/api/rooms/ROOM-1/excursion").status_code == 200

    assert reading_repo.count(session, "ROOM-1") == before + 1
    room = _room(client, "ROOM-1")
    assert room["excursion_active"] is True
    assert room["temp_c"] > room["target_temp_c"] + 1.5


def test_health_never_exposes_the_key(client, keyed):
    payload = client.get("/api/health").text

    assert KEY not in payload
    assert "telemetry_writes" in payload


def test_a_short_key_is_refused_at_startup(monkeypatch):
    from app.core.config import ConfigError, load_settings

    monkeypatch.setenv("SMARTSTOCK_TELEMETRY_KEY", "short")

    with pytest.raises(ConfigError, match="SMARTSTOCK_TELEMETRY_KEY"):
        load_settings()
