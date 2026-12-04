"""TASK-16: the alert log, acknowledgement and escalation.

The rules under test:
  * a stale room raises one alert, and listing twice does not duplicate it
  * a recovered room closes its stale alert, but an excursion alert stays open
    until a human acknowledges it (FR-10)
  * an acknowledgement records who and when, once; a second is refused
  * an unacknowledged alert escalates after the configured minutes, derived from
    the clock rather than stored
  * a new excursion raises a new alert even after the previous one was acked
  * the recommended action is advice to a person, never a control command
  * the demo reset clears the log
"""

from __future__ import annotations

from datetime import datetime, timedelta, timezone

import pytest
from sqlalchemy.exc import IntegrityError

from app.db.models import AlertRow, RoomRow

ROOM = "ROOM-1"


def _make_stale(session, room_id: str = ROOM, seconds: int = 600) -> None:
    row = session.get(RoomRow, room_id)
    row.last_updated = (datetime.now(timezone.utc) - timedelta(seconds=seconds)).isoformat()
    session.commit()


def _alerts(client, status: str = "open") -> list:
    response = client.get(f"/api/alerts?status={status}")
    assert response.status_code == 200, response.text
    return response.json()


def _ack(client, alert_id: int, actor: str = "Shift Supervisor"):
    return client.post(f"/api/alerts/{alert_id}/ack", json={"actor": actor})


# --- the rule ---------------------------------------------------------------


def test_escalation_is_derived_from_the_clock_not_stored():
    from app.domain import alerts as rules

    now = datetime(2026, 1, 1, 12, 0, tzinfo=timezone.utc)

    assert rules.is_escalated(rules.OPEN, (now - timedelta(minutes=9)).isoformat(), now) is False
    assert rules.is_escalated(rules.OPEN, (now - timedelta(minutes=10)).isoformat(), now) is True
    assert (
        rules.is_escalated(rules.ACKNOWLEDGED, (now - timedelta(hours=5)).isoformat(), now)
        is False
    )


# --- stale sensor alerts ----------------------------------------------------


def test_a_live_demo_has_no_alerts(client):
    assert _alerts(client) == []


def test_a_stale_room_raises_one_alert(client, session):
    _make_stale(session)

    alerts = _alerts(client)

    assert len(alerts) == 1
    alert = alerts[0]
    assert alert["kind"] == "STALE_SENSOR"
    assert alert["room_id"] == ROOM
    assert alert["status"] == "OPEN"
    assert alert["recommended_action"] == "Inspect room and sensor"
    assert ROOM in alert["message"]
    assert alert["escalated"] is False
    assert alert["acknowledged_by"] is None


def test_listing_twice_does_not_duplicate_the_alert(client, session):
    _make_stale(session)

    _alerts(client)
    alerts = _alerts(client)

    assert len(alerts) == 1


def test_recovery_closes_the_stale_alert(client, session):
    _make_stale(session)
    assert len(_alerts(client)) == 1

    client.post(f"/api/rooms/{ROOM}/reset")  # a nominal reading; room is live again

    assert _alerts(client) == []
    closed = _alerts(client, "closed")
    assert len(closed) == 1
    assert closed[0]["close_reason"] == "Room is reporting again"


# --- excursion alerts -------------------------------------------------------


def test_an_open_excursion_raises_an_alert(client):
    client.post(f"/api/rooms/{ROOM}/excursion")

    alerts = _alerts(client)

    assert len(alerts) == 1
    alert = alerts[0]
    assert alert["kind"] == "EXCURSION"
    assert alert["subject_ref"].startswith("excursion:")
    assert "peak" in alert["message"]
    assert alert["recommended_action"] == "Inspect room, door and load; log the cause"


def test_an_excursion_alert_stays_open_until_acknowledged(client):
    client.post(f"/api/rooms/{ROOM}/excursion")
    alert = _alerts(client)[0]

    client.post(f"/api/rooms/{ROOM}/reset")  # the excursion is over

    alerts = _alerts(client)
    assert len(alerts) == 1, "an unacknowledged excursion must not silently disappear"
    assert alerts[0]["alert_id"] == alert["alert_id"]
    assert alerts[0]["status"] == "OPEN"


def test_a_new_excursion_raises_a_new_alert_after_the_previous_was_acknowledged(client):
    client.post(f"/api/rooms/{ROOM}/excursion")
    first = _alerts(client)[0]
    assert _ack(client, first["alert_id"]).status_code == 200

    client.post(f"/api/rooms/{ROOM}/reset")
    client.post(f"/api/rooms/{ROOM}/excursion")

    open_alerts = _alerts(client)
    assert len(open_alerts) == 1
    assert open_alerts[0]["alert_id"] != first["alert_id"], (
        "acknowledging one excursion must not silence the next"
    )


# --- acknowledgement --------------------------------------------------------


def test_acknowledging_records_who_and_when(client):
    client.post(f"/api/rooms/{ROOM}/excursion")
    alert = _alerts(client)[0]

    response = _ack(client, alert["alert_id"], "Amina K.")

    assert response.status_code == 200
    body = response.json()
    assert body["status"] == "ACKNOWLEDGED"
    assert body["acknowledged_by"] == "Amina K."
    assert body["acknowledged_at"]
    assert _alerts(client) == [], "an acknowledged alert leaves the open list"


def test_a_second_acknowledgement_is_refused(client):
    client.post(f"/api/rooms/{ROOM}/excursion")
    alert = _alerts(client)[0]
    _ack(client, alert["alert_id"], "Amina K.")

    second = _ack(client, alert["alert_id"], "Someone Else")

    assert second.status_code == 409
    assert second.json()["code"] == "CONFLICT"


def test_acknowledging_an_unknown_alert_is_404(client):
    assert _ack(client, 9999).status_code == 404


@pytest.mark.parametrize("body", [{}, {"actor": ""}, {"actor": "   "}])
def test_acknowledging_requires_a_name(client, body):
    client.post(f"/api/rooms/{ROOM}/excursion")
    alert = _alerts(client)[0]

    response = client.post(f"/api/alerts/{alert['alert_id']}/ack", json=body)

    assert response.status_code == 422


# --- escalation -------------------------------------------------------------


def test_an_unacknowledged_alert_escalates_after_ten_minutes(client, session):
    _make_stale(session)
    alert = _alerts(client)[0]

    row = session.get(AlertRow, alert["alert_id"])
    row.opened_at = (datetime.now(timezone.utc) - timedelta(minutes=11)).isoformat()
    session.commit()

    escalated = _alerts(client)[0]

    assert escalated["escalated"] is True
    assert escalated["escalation_due_at"]


def test_an_acknowledged_alert_does_not_escalate(client, session):
    _make_stale(session)
    alert = _alerts(client)[0]
    row = session.get(AlertRow, alert["alert_id"])
    row.opened_at = (datetime.now(timezone.utc) - timedelta(minutes=30)).isoformat()
    session.commit()
    assert _ack(client, alert["alert_id"]).status_code == 200

    acked = _alerts(client, "acknowledged")[0]

    assert acked["escalated"] is False


# --- advice, not control ----------------------------------------------------


def test_the_recommended_action_is_advice_not_a_command(client, session):
    _make_stale(session)

    action = _alerts(client)[0]["recommended_action"].lower()

    for word in ("relay", "setpoint", "actuate", "turn on", "turn off"):
        assert word not in action


# --- constraints and reset --------------------------------------------------


def test_the_database_refuses_two_live_alerts_for_the_same_subject(session):
    from app.repositories import alert_repo

    now = datetime.now(timezone.utc).isoformat()
    alert_repo.open(
        session,
        room_id=ROOM,
        kind="STALE_SENSOR",
        subject_ref="stale",
        message="first",
        recommended_action="Inspect room and sensor",
        opened_at=now,
    )
    session.flush()

    alert_repo.open(
        session,
        room_id=ROOM,
        kind="STALE_SENSOR",
        subject_ref="stale",
        message="second",
        recommended_action="Inspect room and sensor",
        opened_at=now,
    )
    with pytest.raises(IntegrityError):
        session.flush()


def test_demo_reset_clears_the_alert_log(client, session):
    _make_stale(session)
    assert len(_alerts(client)) == 1

    client.post("/api/demo/reset", json={"confirm": "RESET"})

    assert _alerts(client) == []
