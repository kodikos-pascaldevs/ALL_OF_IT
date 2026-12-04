"""TASK-09: the simulated clock.

The rule under test: ageing is a function of a stored arrival time and the clock,
so advancing 24 h costs exactly one day of commercial life, every time.
"""

from __future__ import annotations

import pytest

from app.repositories import lot_repo


def _clock(client) -> dict:
    response = client.get("/api/demo/clock")
    assert response.status_code == 200
    return response.json()


def _lots(client) -> dict[str, dict]:
    return {lot["lot_id"]: lot for lot in client.get("/api/lots").json()}


def _advance(client, hours: float) -> dict:
    response = client.post("/api/demo/clock", json={"hours": hours})
    assert response.status_code == 200, response.text
    return response.json()


def test_clock_starts_at_zero_offset(client):
    from datetime import datetime

    clock = _clock(client)

    assert clock["offset_hours"] == 0
    drift = datetime.fromisoformat(clock["simulated_now"]) - datetime.fromisoformat(
        clock["real_now"]
    )
    assert abs(drift.total_seconds()) < 2


def test_advancing_24_hours_costs_exactly_one_day(client):
    before = _lots(client)
    lot_id = next(iter(before))

    _advance(client, 24)

    after = _lots(client)[lot_id]
    assert after["days_in_storage"] == before[lot_id]["days_in_storage"] + 1
    assert after["safe_days_remaining"] == pytest.approx(
        before[lot_id]["safe_days_remaining"] - 1.0, abs=0.01
    )


def test_advancing_23_hours_costs_nothing(client):
    before = _lots(client)
    lot_id = next(iter(before))

    _advance(client, 23)

    after = _lots(client)[lot_id]
    assert after["days_in_storage"] == before[lot_id]["days_in_storage"]
    assert after["safe_days_remaining"] == before[lot_id]["safe_days_remaining"]


def test_two_advances_accumulate(client):
    before = _lots(client)
    lot_id = next(iter(before))

    _advance(client, 12)
    assert _clock(client)["offset_hours"] == pytest.approx(12)

    _advance(client, 12)

    after = _lots(client)[lot_id]
    assert _clock(client)["offset_hours"] == pytest.approx(24)
    assert after["days_in_storage"] == before[lot_id]["days_in_storage"] + 1


def test_every_stored_lot_is_re_aged(client):
    before = _lots(client)

    result = _advance(client, 24)

    after = _lots(client)
    assert result["lots_updated"] == len(before)
    for lot_id, lot in before.items():
        assert after[lot_id]["days_in_storage"] > lot["days_in_storage"]


def test_advancing_changes_only_time_fields(client):
    before = _lots(client)
    lot_id = next(iter(before))

    _advance(client, 24)

    after = _lots(client)[lot_id]
    for field in ("weight_kg", "value_dzd", "volume_m3", "supplier", "room_id", "status"):
        assert after[field] == before[lot_id][field]


def test_remaining_life_never_goes_negative(client):
    _advance(client, 720)  # 30 days

    for lot in _lots(client).values():
        assert lot["safe_days_remaining"] >= 0
        assert lot["urgency"] == "CRITICAL"


def test_clock_survives_a_restart(client):
    from app.db.bootstrap import prepare_database
    from app.db.session import reset_engine

    before = _lots(client)
    _advance(client, 48)

    reset_engine()
    prepare_database()

    assert _clock(client)["offset_hours"] == pytest.approx(48)
    lot_id = next(iter(before))
    assert _lots(client)[lot_id]["days_in_storage"] == before[lot_id]["days_in_storage"] + 2


def test_new_intake_uses_the_simulated_clock(client):
    _advance(client, 24 * 10)

    created = client.post(
        "/api/lots",
        json={"crop": "Citrus (Washington Navel)", "room_id": "ROOM-1", "weight_kg": 500},
    )
    assert created.status_code == 200
    lot = created.json()

    assert lot["days_in_storage"] == 0
    # Arrived "now" on the simulated clock, which is ten days ahead of real time.
    assert lot["received_at"] > _clock(client)["real_now"]


def test_dispatch_freezes_a_lot(client, session, dispatch_via_order):
    lot = next(
        row
        for row in lot_repo.list_lots(session)
        if row.status == "IN_STORAGE" and row.safe_days_remaining > 0
    )
    dispatch_via_order(lot.lot_id)
    before = _lots(client)[lot.lot_id]

    _advance(client, 24 * 5)

    after = _lots(client)[lot.lot_id]
    assert after["days_in_storage"] == before["days_in_storage"]
    assert after["safe_days_remaining"] == before["safe_days_remaining"]


@pytest.mark.parametrize("hours", [0, -1, -24, 721, "soon"])
def test_invalid_clock_advances_are_refused(client, hours):
    response = client.post("/api/demo/clock", json={"hours": hours})

    assert response.status_code == 422
    assert _clock(client)["offset_hours"] == 0


def test_a_single_large_advance_is_allowed_up_to_30_days(client):
    result = _advance(client, 720)

    assert result["offset_hours"] == pytest.approx(720)
