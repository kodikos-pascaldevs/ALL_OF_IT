#include <Arduino.h>
#include <WiFi.h>
#include <PubSubClient.h>
#include <DHT.h>
#include <ArduinoJson.h>

// --- Pin Definitions ---
// Sensor inputs only. This node has no relay output: SmartStock is decision
// support, so the firmware must not be able to switch cooling or ventilation.
#define DHT_PIN 15
#define DHT_TYPE DHT22
#define ETHYLENE_POT_PIN 34
#define DOOR_SWITCH_PIN 4

// --- WiFi & MQTT Settings ---
const char* WIFI_SSID = "Wokwi-GUEST";
const char* WIFI_PASS = "";

// OPTIONAL DEV FIXTURE - NOT PART OF THE LIVE DEMO.
// Set this to your own private broker (LAN IP or .local hostname). It is
// deliberately not a public broker: publishing cold-chain data to a broker that
// anyone can subscribe to would let an outsider read or inject readings.
// If you leave the placeholder, the node simply fails to connect. That is the
// safe default, because the demo uses the Python simulator instead.
const char* MQTT_HOST = "127.0.0.1";
const int MQTT_PORT = 1883;

// Publish-only. There is no command topic to subscribe to.
const char* TOPIC_TELEMETRY = "smartstock/dz/room1/telemetry";

WiFiClient espClient;
PubSubClient mqtt(espClient);
DHT dht(DHT_PIN, DHT_TYPE);

unsigned long lastPublishMs = 0;

void connectWiFi() {
  Serial.print("Connecting to WiFi");
  WiFi.begin(WIFI_SSID, WIFI_PASS);
  while (WiFi.status() != WL_CONNECTED) {
    delay(300);
    Serial.print(".");
  }
  Serial.println(" Connected!");
}

void connectMqtt() {
  while (!mqtt.connected()) {
    String clientId = "SmartStock-ESP32-" + String(random(0xffff), HEX);
    Serial.print("Connecting to MQTT broker...");
    if (mqtt.connect(clientId.c_str())) {
      Serial.println(" Connected!");
    } else {
      Serial.printf(" Failed (rc=%d), retrying in 2s...\n", mqtt.state());
      delay(2000);
    }
  }
}

void setup() {
  Serial.begin(115200);
  pinMode(DOOR_SWITCH_PIN, INPUT_PULLUP);

  dht.begin();
  connectWiFi();

  mqtt.setServer(MQTT_HOST, MQTT_PORT);
}

void loop() {
  if (!mqtt.connected()) {
    connectMqtt();
  }
  mqtt.loop();

  unsigned long now = millis();
  if (now - lastPublishMs >= 2500) {
    lastPublishMs = now;

    float temp = dht.readTemperature();
    float hum = dht.readHumidity();
    if (isnan(temp) || isnan(hum)) {
      Serial.println("[SENSOR] Failed to read DHT22");
      return;
    }

    // Map potentiometer (0..4095) -> Ethylene (0..50 ppm)
    int potRaw = analogRead(ETHYLENE_POT_PIN);
    float ethylenePpm = (potRaw / 4095.0) * 50.0;

    // Slide switch to GND = closed (LOW), open = HIGH
    bool doorOpen = (digitalRead(DOOR_SWITCH_PIN) == HIGH);

    // Build JSON telemetry payload. Sensor readings only.
    //
    // The field set must match the server's TelemetryIn schema exactly: the ingest
    // endpoint rejects unknown fields (NFR-09), so a stray field would make every
    // reading fail. The crop is not sent because the server already knows which
    // crop a room holds, and a device must not be able to contradict it.
    JsonDocument doc;
    doc["room_id"] = "ROOM-1";
    doc["temp_c"] = round(temp * 10.0) / 10.0;
    doc["humidity_pct"] = round(hum * 10.0) / 10.0;
    doc["ethylene_ppm"] = round(ethylenePpm * 10.0) / 10.0;
    doc["door_open"] = doorOpen;

    char out[256];
    serializeJson(doc, out);

    mqtt.publish(TOPIC_TELEMETRY, out);
    Serial.printf("[PUB] %s\n", out);
  }
}
