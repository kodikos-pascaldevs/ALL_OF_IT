#include <Arduino.h>
#include <WiFi.h>
#include <PubSubClient.h>
#include <DHT.h>
#include <ArduinoJson.h>

// --- Pin Definitions ---
#define DHT_PIN 15
#define DHT_TYPE DHT22
#define ETHYLENE_POT_PIN 34
#define DOOR_SWITCH_PIN 4
#define COOLING_RELAY_PIN 2
#define VENT_RELAY_PIN 5

// --- WiFi & MQTT Settings ---
const char* WIFI_SSID = "Wokwi-GUEST";
const char* WIFI_PASS = "";
const char* MQTT_BROKER = "broker.hivemq.com";
const int MQTT_PORT = 1883;

const char* TOPIC_TELEMETRY = "smartstock/dz/room1/telemetry";
const char* TOPIC_CMD = "smartstock/dz/room1/cmd";

WiFiClient espClient;
PubSubClient mqtt(espClient);
DHT dht(DHT_PIN, DHT_TYPE);

// --- Control State ---
float targetTempC = 4.0;
float maxHumidity = 90.0;
float maxEthylenePpm = 15.0;
bool manualOverride = false;
bool manualCoolingState = false;
bool manualVentState = false;

unsigned long lastPublishMs = 0;

void handleMqttCommand(char* topic, byte* payload, unsigned int length) {
  JsonDocument doc;
  DeserializationError err = deserializeJson(doc, payload, length);
  if (err) {
    Serial.println("[MQTT] Invalid JSON command");
    return;
  }

  if (doc["target_temp"].is<float>()) {
    targetTempC = doc["target_temp"];
  }
  if (doc["manual_override"].is<bool>()) {
    manualOverride = doc["manual_override"];
  }
  if (doc["cooling"].is<bool>()) {
    manualCoolingState = doc["cooling"];
  }
  if (doc["ventilation"].is<bool>()) {
    manualVentState = doc["ventilation"];
  }

  Serial.printf("[CMD] override=%d targetTemp=%.1f cool=%d vent=%d\n",
                manualOverride, targetTempC, manualCoolingState, manualVentState);
}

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
      mqtt.subscribe(TOPIC_CMD);
    } else {
      Serial.printf(" Failed (rc=%d), retrying in 2s...\n", mqtt.state());
      delay(2000);
    }
  }
}

void setup() {
  Serial.begin(115200);
  pinMode(DOOR_SWITCH_PIN, INPUT_PULLUP);
  pinMode(COOLING_RELAY_PIN, OUTPUT);
  pinMode(VENT_RELAY_PIN, OUTPUT);

  dht.begin();
  connectWiFi();

  mqtt.setServer(MQTT_BROKER, MQTT_PORT);
  mqtt.setCallback(handleMqttCommand);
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

    // Automated Regulation Logic (unless manual override is active)
    bool coolingOn = manualOverride ? manualCoolingState : (temp > targetTempC + 1.0);
    bool ventOn = manualOverride ? manualVentState : (hum > maxHumidity || ethylenePpm > maxEthylenePpm);

    digitalWrite(COOLING_RELAY_PIN, coolingOn ? HIGH : LOW);
    digitalWrite(VENT_RELAY_PIN, ventOn ? HIGH : LOW);

    // Build JSON telemetry payload
    JsonDocument doc;
    doc["room_id"] = "ROOM-1";
    doc["crop"] = "Citrus (Washington Navel)";
    doc["temp_c"] = round(temp * 10.0) / 10.0;
    doc["humidity_pct"] = round(hum * 10.0) / 10.0;
    doc["ethylene_ppm"] = round(ethylenePpm * 10.0) / 10.0;
    doc["door_open"] = doorOpen;
    doc["cooling_relay"] = coolingOn;
    doc["vent_relay"] = ventOn;
    doc["manual_override"] = manualOverride;

    char out[256];
    serializeJson(doc, out);

    mqtt.publish(TOPIC_TELEMETRY, out);
    Serial.printf("[PUB] %s\n", out);
  }
}
