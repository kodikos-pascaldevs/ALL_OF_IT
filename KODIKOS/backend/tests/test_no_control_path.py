"""TASK-03 regression guard: the product must have no equipment-control path.

If any of these tests fail, someone has re-added the ability to switch cooling or
ventilation equipment. That is a disqualifying regression for this product, not a
style issue.
"""

from __future__ import annotations

from pathlib import Path

import pytest

from main import app
from app.schemas.room import RoomState
from app.telemetry.mqtt_bridge import MqttBridge

PROJECT_DIR = Path(__file__).resolve().parents[2]

# Code that must never come back.
FORBIDDEN_TOKENS = (
    "cooling_relay",
    "vent_relay",
    "manual_override",
    "publish_command",
    "TOPIC_CMD",
    "digitalWrite",
    "RELAY_PIN",
    "/command",
)

SCAN_ROOTS = ("backend", "frontend/src", "iot_wokwi/src")
SCAN_SUFFIXES = {".py", ".js", ".jsx", ".cpp", ".h", ".ino", ".json"}
SKIP_DIR_NAMES = {
    "tests",
    "__pycache__",
    ".venv",
    "node_modules",
    ".pio",
    "dist",
    "build",
}


def _api_paths() -> set[str]:
    return {route.path for route in app.routes if hasattr(route, "path")}


def test_no_control_route_is_registered():
    offenders = [path for path in _api_paths() if "command" in path.lower()]
    assert offenders == [], f"equipment-command route still exposed: {offenders}"


@pytest.mark.parametrize("method", ["POST", "PUT", "PATCH", "DELETE"])
def test_control_endpoint_is_unreachable(client, method):
    response = client.request(
        method,
        "/api/rooms/ROOM-1/command",
        json={"cooling": True, "ventilation": True, "manual_override": True},
    )
    assert response.status_code in (404, 405), (
        f"{method} /api/rooms/ROOM-1/command returned {response.status_code}; "
        "the control path is back"
    )


def test_room_state_exposes_no_equipment_state():
    fields = set(RoomState.model_fields)
    forbidden = {"cooling_relay", "vent_relay", "manual_override"}
    assert fields & forbidden == set(), f"equipment fields reappeared on RoomState: {fields & forbidden}"


def test_mqtt_bridge_can_only_start_and_stop():
    public_methods = {name for name in dir(MqttBridge) if not name.startswith("_")}
    assert public_methods == {"start", "stop"}, (
        f"MqttBridge grew extra public methods: {public_methods - {'start', 'stop'}}. "
        "It must stay receive-only."
    )


def test_no_control_code_remains_in_sources():
    offenders: list[str] = []

    for root in SCAN_ROOTS:
        base = PROJECT_DIR / root
        if not base.exists():
            continue
        for path in base.rglob("*"):
            if not path.is_file() or path.suffix not in SCAN_SUFFIXES:
                continue
            if SKIP_DIR_NAMES & set(path.parts):
                continue
            text = path.read_text(encoding="utf-8", errors="ignore")
            offenders.extend(
                f"{path.relative_to(PROJECT_DIR)}: {token}"
                for token in FORBIDDEN_TOKENS
                if token in text
            )

    assert offenders == [], "equipment-control code found:\n" + "\n".join(offenders)


def test_simulator_starts_even_without_a_broker():
    """TASK-04: the demo must run with no network and no MQTT bridge."""
    from main import mqtt_bridge, settings

    assert settings.telemetry_source == "simulator"
    assert mqtt_bridge is None, "an MQTT bridge was created without being asked for"
