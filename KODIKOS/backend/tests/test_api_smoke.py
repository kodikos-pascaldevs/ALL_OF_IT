"""HTTP smoke tests: the API starts and answers the endpoints the UI calls.

These are boundary tests. They check status codes and response shapes, not
business logic - the domain logic gets its own tests as it is built.
"""

from __future__ import annotations


def test_health_reports_the_telemetry_source(client):
    response = client.get("/api/health")

    assert response.status_code == 200
    body = response.json()
    assert body["status"] == "ok"
    assert body["telemetry_source"] == "simulator"
    assert body["mqtt_connected"] is False
    assert body["wokwi_live"] is False
    assert body["database"] == "ok"


def test_rooms_are_listed_without_equipment_fields(client):
    response = client.get("/api/rooms")

    assert response.status_code == 200
    rooms = response.json()
    assert isinstance(rooms, list) and rooms

    room = rooms[0]
    for required in (
        "room_id",
        "name",
        "crop",
        "temp_c",
        "humidity_pct",
        "door_open",
        "last_updated",
        "capacity_m3",
        "used_m3",
        "available_m3",
        "occupancy_pct",
    ):
        assert required in room
    for forbidden in ("cooling_relay", "vent_relay", "manual_override"):
        assert forbidden not in room


def test_crops_are_listed(client):
    response = client.get("/api/crops")

    assert response.status_code == 200
    crops = response.json()
    assert isinstance(crops, dict) and crops
    assert all("base_shelf_life_days" in profile for profile in crops.values())


def test_dispatch_queue_returns_lots_in_storage(client):
    response = client.get("/api/dispatch-queue")

    assert response.status_code == 200
    queue = response.json()
    assert isinstance(queue, list)
    assert all(lot["status"] == "IN_STORAGE" for lot in queue)


def test_intake_rejects_a_non_positive_weight(client):
    response = client.post(
        "/api/lots",
        json={"crop": "Citrus (Washington Navel)", "room_id": "ROOM-1", "weight_kg": 0},
    )

    assert response.status_code == 422


def test_intake_rejects_an_unknown_room(client):
    response = client.post(
        "/api/lots",
        json={"crop": "Citrus (Washington Navel)", "room_id": "ROOM-404", "weight_kg": 100},
    )

    assert response.status_code == 404


def test_unknown_room_excursion_is_a_404(client):
    assert client.post("/api/rooms/ROOM-404/excursion").status_code == 404


def test_unknown_room_reset_is_a_404(client):
    assert client.post("/api/rooms/ROOM-404/reset").status_code == 404
