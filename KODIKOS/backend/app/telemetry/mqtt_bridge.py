"""Optional MQTT telemetry subscriber.

Design constraints:
  * **Receive-only.** There is no publish path, so SmartStock can never switch
    refrigeration or ventilation equipment.
  * **Opt-in.** The bridge is only constructed when the operator sets
    ``SMARTSTOCK_TELEMETRY_SOURCE=mqtt``. The default demo uses the simulator and
    never opens a socket.
  * **Private.** The broker host is configuration, not a constant, and public
    brokers are rejected by :mod:`config` unless explicitly allowed.
"""

from __future__ import annotations

import json
import logging
from typing import Callable, Optional

import paho.mqtt.client as mqtt

logger = logging.getLogger("mqtt_bridge")


class MqttBridge:
    """Subscribes to sensor telemetry. It cannot send anything to the device."""

    def __init__(
        self,
        host: str,
        port: int,
        topic: str,
        on_telemetry: Callable[[dict], None],
        use_tls: bool = True,
        username: str = "",
        password: str = "",
    ) -> None:
        self.host = host
        self.port = port
        self.topic = topic
        self.use_tls = use_tls
        self.username = username
        self.password = password
        self.on_telemetry = on_telemetry
        self.connected = False
        self.client: Optional[mqtt.Client] = None

    def start(self) -> None:
        """Connect in the background. Never raises: telemetry is best effort."""
        try:
            self.client = mqtt.Client(mqtt.CallbackAPIVersion.VERSION2)
            self.client.on_connect = self._on_connect
            self.client.on_disconnect = self._on_disconnect
            self.client.on_message = self._on_message

            if self.use_tls:
                self.client.tls_set()
            if self.username:
                self.client.username_pw_set(self.username, self.password or None)

            self.client.connect_async(self.host, self.port, keepalive=60)
            self.client.loop_start()
            logger.info("MQTT bridge starting: %s:%s (topic %s)", self.host, self.port, self.topic)
        except Exception as exc:  # pragma: no cover - depends on the network
            logger.warning("MQTT startup failed, continuing without live telemetry: %s", exc)

    def stop(self) -> None:
        if self.client is not None:
            try:
                self.client.loop_stop()
                self.client.disconnect()
            except Exception as exc:  # pragma: no cover
                logger.warning("MQTT shutdown error: %s", exc)
            finally:
                self.client = None
                self.connected = False

    def _on_connect(self, client, userdata, flags, reason_code, properties):
        self.connected = True
        client.subscribe(self.topic)
        logger.info("MQTT connected to %s, subscribed to %s", self.host, self.topic)

    def _on_disconnect(self, client, userdata, flags, reason_code, properties):
        self.connected = False
        logger.warning("MQTT disconnected (rc=%s)", reason_code)

    def _on_message(self, client, userdata, msg):
        try:
            payload = json.loads(msg.payload.decode("utf-8"))
        except Exception as exc:
            logger.error("Discarding unparseable MQTT payload: %s", exc)
            return
        if not isinstance(payload, dict):
            logger.error("Discarding MQTT payload: expected a JSON object")
            return
        try:
            self.on_telemetry(payload)
        except Exception as exc:
            logger.error("Telemetry handler rejected a payload: %s", exc)
