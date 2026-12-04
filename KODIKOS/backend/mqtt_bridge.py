import json
import logging
from typing import Callable, Optional
import paho.mqtt.client as mqtt

logger = logging.getLogger("mqtt_bridge")

MQTT_BROKER = "broker.hivemq.com"
MQTT_PORT = 1883
TOPIC_TELEMETRY = "smartstock/dz/room1/telemetry"
TOPIC_CMD = "smartstock/dz/room1/cmd"


class MqttBridge:
    """Connects to HiveMQ broker to receive Wokwi ESP32 telemetry and send commands."""

    def __init__(self, on_telemetry: Callable[[dict], None]):
        self.on_telemetry = on_telemetry
        self.connected = False
        self.client: Optional[mqtt.Client] = None

    def start(self) -> None:
        try:
            self.client = mqtt.Client(mqtt.CallbackAPIVersion.VERSION2)
            self.client.on_connect = self._on_connect
            self.client.on_disconnect = self._on_disconnect
            self.client.on_message = self._on_message
            self.client.connect_async(MQTT_BROKER, MQTT_PORT, keepalive=60)
            self.client.loop_start()
        except Exception as exc:
            logger.warning("MQTT startup failed (continuing in local simulator mode): %s", exc)

    def stop(self) -> None:
        if self.client is not None:
            self.client.loop_stop()
            self.client.disconnect()

    def publish_command(self, cmd_payload: dict) -> bool:
        if self.client is None or not self.connected:
            return False
        self.client.publish(TOPIC_CMD, json.dumps(cmd_payload))
        return True

    def _on_connect(self, client, userdata, flags, reason_code, properties):
        self.connected = True
        client.subscribe(TOPIC_TELEMETRY)
        logger.info("Connected to MQTT broker %s, subscribed to %s", MQTT_BROKER, TOPIC_TELEMETRY)

    def _on_disconnect(self, client, userdata, flags, reason_code, properties):
        self.connected = False
        logger.warning("Disconnected from MQTT broker (rc=%s)", reason_code)

    def _on_message(self, client, userdata, msg):
        try:
            payload = json.loads(msg.payload.decode("utf-8"))
            self.on_telemetry(payload)
        except Exception as exc:
            logger.error("Failed to parse MQTT message: %s", exc)
