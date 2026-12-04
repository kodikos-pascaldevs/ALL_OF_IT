"""TASK-04 regression guard: the demo must boot with no network and no broker.

Configuration is validated at startup. These tests pin the defaults and the
refusals, so "just point it at a public broker to make it work" cannot slip in.
"""

from __future__ import annotations

import pytest

from app.core.config import (
    DEFAULT_CORS_ORIGINS,
    PUBLIC_BROKERS,
    ConfigError,
    get_settings,
    load_settings,
)


def test_defaults_use_the_simulator_and_open_no_socket():
    settings = load_settings()

    assert settings.telemetry_source == "simulator"
    assert settings.mqtt_enabled is False
    assert settings.mqtt_host is None
    assert settings.simulator_interval_s == 5.0
    assert settings.cors_origins == DEFAULT_CORS_ORIGINS


def test_mqtt_requires_an_explicit_host(monkeypatch):
    monkeypatch.setenv("SMARTSTOCK_TELEMETRY_SOURCE", "mqtt")

    with pytest.raises(ConfigError, match="SMARTSTOCK_MQTT_HOST"):
        load_settings()


@pytest.mark.parametrize("broker", PUBLIC_BROKERS)
def test_public_brokers_are_refused(monkeypatch, broker):
    monkeypatch.setenv("SMARTSTOCK_TELEMETRY_SOURCE", "mqtt")
    monkeypatch.setenv("SMARTSTOCK_MQTT_HOST", broker)

    with pytest.raises(ConfigError, match="public broker"):
        load_settings()


def test_public_broker_allowed_only_with_explicit_opt_in(monkeypatch):
    monkeypatch.setenv("SMARTSTOCK_TELEMETRY_SOURCE", "mqtt")
    monkeypatch.setenv("SMARTSTOCK_MQTT_HOST", "broker.hivemq.com")
    monkeypatch.setenv("SMARTSTOCK_MQTT_ALLOW_PUBLIC", "true")

    settings = load_settings()
    assert settings.mqtt_enabled is True
    assert settings.mqtt_host == "broker.hivemq.com"


def test_private_broker_is_accepted_with_tls_defaults(monkeypatch):
    monkeypatch.setenv("SMARTSTOCK_TELEMETRY_SOURCE", "mqtt")
    monkeypatch.setenv("SMARTSTOCK_MQTT_HOST", "coldstore.local")

    settings = load_settings()
    assert settings.mqtt_enabled is True
    assert settings.mqtt_use_tls is True
    assert settings.mqtt_port == 8883


def test_plaintext_port_defaults_to_1883_when_tls_is_off(monkeypatch):
    monkeypatch.setenv("SMARTSTOCK_TELEMETRY_SOURCE", "mqtt")
    monkeypatch.setenv("SMARTSTOCK_MQTT_HOST", "coldstore.local")
    monkeypatch.setenv("SMARTSTOCK_MQTT_USE_TLS", "false")

    assert load_settings().mqtt_port == 1883


@pytest.mark.parametrize(
    "name,value",
    [
        ("SMARTSTOCK_TELEMETRY_SOURCE", "carrier-pigeon"),
        ("SMARTSTOCK_MQTT_USE_TLS", "maybe"),
        ("SMARTSTOCK_MQTT_PORT", "99999"),
        ("SMARTSTOCK_MQTT_PORT", "not-a-number"),
        ("SMARTSTOCK_SIMULATOR_INTERVAL_S", "0"),
        ("SMARTSTOCK_MQTT_ALLOW_PUBLIC", "sometimes"),
    ],
)
def test_invalid_values_fail_at_startup(monkeypatch, name, value):
    monkeypatch.setenv(name, value)

    with pytest.raises(ConfigError):
        load_settings()


def test_describe_never_leaks_the_password(monkeypatch):
    monkeypatch.setenv("SMARTSTOCK_TELEMETRY_SOURCE", "mqtt")
    monkeypatch.setenv("SMARTSTOCK_MQTT_HOST", "coldstore.local")
    monkeypatch.setenv("SMARTSTOCK_MQTT_PASSWORD", "hunter2")
    monkeypatch.setenv("SMARTSTOCK_TELEMETRY_KEY", "a-very-secret-telemetry-key")

    described = load_settings().describe()
    assert "hunter2" not in str(described)
    assert "a-very-secret-telemetry-key" not in str(described)
    assert described["telemetry_key_configured"] is True
    assert set(described) == {
        "telemetry_source",
        "simulator_interval_s",
        "mqtt_host",
        "mqtt_port",
        "mqtt_use_tls",
        "database_url",
        "telemetry_key_configured",
    }


def test_describe_never_leaks_database_credentials(monkeypatch):
    monkeypatch.setenv(
        "SMARTSTOCK_DATABASE_URL", "postgresql://smartstock:s3cret@db.internal:5432/agro"
    )

    described = str(load_settings().describe())

    assert "s3cret" not in described
    assert "db.internal" in described


def test_invalid_database_url_is_refused(monkeypatch):
    monkeypatch.setenv("SMARTSTOCK_DATABASE_URL", "not-a-url")

    with pytest.raises(ConfigError, match="SQLAlchemy URL"):
        load_settings()


def test_cors_is_an_explicit_allow_list(monkeypatch):
    monkeypatch.setenv("SMARTSTOCK_CORS_ORIGINS", "http://a.test, http://b.test")

    assert load_settings().cors_origins == ("http://a.test", "http://b.test")


def test_wildcard_cors_is_not_the_default():
    assert "*" not in load_settings().cors_origins


def test_settings_are_cached_and_cache_can_be_reset(monkeypatch):
    first = get_settings()
    assert get_settings() is first

    from app.core.config import reset_settings_cache

    monkeypatch.setenv("SMARTSTOCK_SIMULATOR_INTERVAL_S", "7")
    reset_settings_cache()

    assert get_settings().simulator_interval_s == 7.0
