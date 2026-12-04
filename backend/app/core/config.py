"""Runtime configuration for the SmartStock Agro API.

Every setting comes from the environment. The defaults are chosen so that the
demo runs with **no network, no broker and no secrets**: the built-in simulator
is the telemetry source.

Environment variables (all optional unless noted):

    SMARTSTOCK_TELEMETRY_SOURCE   simulator | mqtt          (default: simulator)
    SMARTSTOCK_MQTT_HOST          private broker hostname   (required if source=mqtt)
    SMARTSTOCK_MQTT_PORT          broker port               (default: 8883)
    SMARTSTOCK_MQTT_USE_TLS       true | false              (default: true)
    SMARTSTOCK_MQTT_TOPIC         telemetry topic           (default: smartstock/telemetry)
    SMARTSTOCK_MQTT_USERNAME      broker username           (optional)
    SMARTSTOCK_MQTT_PASSWORD      broker password           (optional)
    SMARTSTOCK_MQTT_ALLOW_PUBLIC  true | false              (default: false)
    SMARTSTOCK_SIMULATOR_INTERVAL_S  seconds between samples (default: 5)
    SMARTSTOCK_CORS_ORIGINS       comma separated allow-list (default: local dev)
    SMARTSTOCK_DATABASE_URL       SQLAlchemy URL (default: sqlite file in backend/)
    SMARTSTOCK_TELEMETRY_KEY      shared key for POST /api/telemetry (default: unset)
    SMARTSTOCK_AUTH_PROVIDER      hosted auth provider: supabase | oidc (default: supabase)
    SMARTSTOCK_AUTH_JWT_SECRET    HMAC secret for verifying hosted JWTs (optional)
    SMARTSTOCK_AUTH_ISSUER        expected JWT issuer URL (optional)
    SMARTSTOCK_AUTH_AUDIENCE      expected JWT audience (default: authenticated)
    SMARTSTOCK_SUPABASE_URL       Supabase project URL for hosted auth/invites (optional)
    SMARTSTOCK_SUPABASE_ANON_KEY  Supabase anon key for /auth/v1/user checks (optional)
    SMARTSTOCK_SUPABASE_SERVICE_ROLE_KEY  Supabase service role key for invites (optional)
    SMARTSTOCK_BOOTSTRAP_ADMIN_EMAIL      email auto-bound as initial facility admin (optional)

A telemetry key is unset by default, and that means telemetry *writes* are refused
rather than accepted: an open ingest endpoint lets anyone forge a cold-chain
record. The simulator writes in-process and does not need the key.

Configuration errors are raised at startup, never at request time. A misconfigured
deployment should fail loudly and immediately, not serve half-broken data.
"""

from __future__ import annotations

import os
from dataclasses import dataclass
from pathlib import Path
from typing import Optional, Tuple

# backend/ directory, so the default database file does not depend on the cwd.
BACKEND_DIR = Path(__file__).resolve().parents[2]
DEFAULT_DATABASE_URL = f"sqlite:///{BACKEND_DIR / 'smartstock.db'}"

# Hosts that are open to the entire internet. Publishing or subscribing to these
# means anyone can inject data. We refuse them unless the operator explicitly
# opts in, because a public broker in a cold-chain demo is a real integrity risk.
PUBLIC_BROKERS = (
    "broker.hivemq.com",
    "test.mosquitto.org",
    "broker.emqx.io",
    "broker.mqttdashboard.com",
    "iot.eclipse.org",
)

_TRUE = {"1", "true", "yes", "on"}
_FALSE = {"0", "false", "no", "off"}

DEFAULT_SIMULATOR_INTERVAL_S = 5.0
DEFAULT_CORS_ORIGINS = ("http://localhost:5173", "http://127.0.0.1:5173")


class ConfigError(RuntimeError):
    """Raised when the environment cannot produce a valid configuration."""


def _raw(name: str) -> str:
    return os.environ.get(name, "").strip()


def _text(name: str, default: str = "") -> str:
    value = _raw(name)
    return value if value else default


def _flag(name: str, default: bool) -> bool:
    value = _raw(name).lower()
    if not value:
        return default
    if value in _TRUE:
        return True
    if value in _FALSE:
        return False
    raise ConfigError(f"{name} must be a boolean (true/false), got {value!r}")


def _integer(name: str, default: int, minimum: int, maximum: int) -> int:
    raw = _raw(name)
    if not raw:
        return default
    try:
        value = int(raw)
    except ValueError:
        raise ConfigError(f"{name} must be an integer, got {raw!r}") from None
    if not minimum <= value <= maximum:
        raise ConfigError(f"{name} must be between {minimum} and {maximum}, got {value}")
    return value


def _decimal(name: str, default: float, minimum: float, maximum: float) -> float:
    raw = _raw(name)
    if not raw:
        return default
    try:
        value = float(raw)
    except ValueError:
        raise ConfigError(f"{name} must be a number, got {raw!r}") from None
    if not minimum <= value <= maximum:
        raise ConfigError(f"{name} must be between {minimum} and {maximum}, got {value}")
    return value


def _origins() -> Tuple[str, ...]:
    raw = _raw("SMARTSTOCK_CORS_ORIGINS")
    if not raw:
        return DEFAULT_CORS_ORIGINS
    origins = tuple(part.strip() for part in raw.split(",") if part.strip())
    return origins or DEFAULT_CORS_ORIGINS


@dataclass(frozen=True)
class Settings:
    """Validated, immutable configuration. Build with :func:`load_settings`."""

    telemetry_source: str
    simulator_interval_s: float
    cors_origins: Tuple[str, ...]
    mqtt_host: Optional[str]
    mqtt_port: int
    mqtt_use_tls: bool
    mqtt_topic: str
    mqtt_username: str
    mqtt_password: str
    database_url: str
    telemetry_key: str
    auth_provider: str = "supabase"
    auth_jwt_secret: str = ""
    auth_issuer: str = ""
    auth_audience: str = "authenticated"
    supabase_url: str = ""
    supabase_anon_key: str = ""
    supabase_service_role_key: str = ""
    bootstrap_admin_email: str = ""

    @property
    def mqtt_enabled(self) -> bool:
        """True only when the operator deliberately opted into a broker."""
        return self.telemetry_source == "mqtt"

    @property
    def telemetry_writes_enabled(self) -> bool:
        """Machine writes need a configured key; without one the endpoint refuses."""
        return bool(self.telemetry_key)

    @property
    def auth_configured(self) -> bool:
        """True when hosted JWT verification or Supabase token lookup is configured."""
        return bool(self.auth_jwt_secret or (self.supabase_url and self.supabase_anon_key))

    def describe(self) -> dict:
        """Safe-to-log summary. Never includes a password or the telemetry key."""
        return {
            "telemetry_source": self.telemetry_source,
            "simulator_interval_s": self.simulator_interval_s,
            "mqtt_host": self.mqtt_host if self.mqtt_enabled else None,
            "mqtt_port": self.mqtt_port if self.mqtt_enabled else None,
            "mqtt_use_tls": self.mqtt_use_tls if self.mqtt_enabled else None,
            "database_url": _redact_database_url(self.database_url),
            "telemetry_key_configured": self.telemetry_writes_enabled,
        }


def _redact_database_url(url: str) -> str:
    """Strip credentials before a URL is logged."""
    if "@" not in url:
        return url
    scheme, _, rest = url.partition("://")
    _, _, host_part = rest.rpartition("@")
    return f"{scheme}://***@{host_part}"


def _validate_database_url(url: str) -> str:
    if "://" not in url:
        raise ConfigError(
            f"SMARTSTOCK_DATABASE_URL must be a SQLAlchemy URL such as "
            f"'sqlite:///path/to.db', got {url!r}"
        )
    return url


def _validate_broker(host: str, allow_public: bool) -> None:
    normalised = host.lower().strip()
    if normalised in PUBLIC_BROKERS and not allow_public:
        raise ConfigError(
            f"SMARTSTOCK_MQTT_HOST={host!r} is a public broker, so anyone could inject "
            "readings. Use a private broker, or set SMARTSTOCK_MQTT_ALLOW_PUBLIC=true "
            "if you accept that risk."
        )


# A guessable key is worse than no key, because it looks protected and is not.
MIN_TELEMETRY_KEY_LENGTH = 16


def _telemetry_key() -> str:
    key = _text("SMARTSTOCK_TELEMETRY_KEY")
    if key and len(key) < MIN_TELEMETRY_KEY_LENGTH:
        raise ConfigError(
            f"SMARTSTOCK_TELEMETRY_KEY must be at least {MIN_TELEMETRY_KEY_LENGTH} "
            "characters: the endpoint it protects writes cold-chain evidence."
        )
    return key


def _auth_jwt_secret() -> str:
    secret = _text("SMARTSTOCK_AUTH_JWT_SECRET")
    if secret and len(secret) < MIN_TELEMETRY_KEY_LENGTH:
        raise ConfigError(
            f"SMARTSTOCK_AUTH_JWT_SECRET must be at least {MIN_TELEMETRY_KEY_LENGTH} characters."
        )
    return secret


def load_settings() -> Settings:
    """Read and validate the environment. Raises :class:`ConfigError` if invalid."""
    source = _text("SMARTSTOCK_TELEMETRY_SOURCE", "simulator").lower()
    if source not in {"simulator", "mqtt"}:
        raise ConfigError(
            f"SMARTSTOCK_TELEMETRY_SOURCE must be 'simulator' or 'mqtt', got {source!r}"
        )

    host = _text("SMARTSTOCK_MQTT_HOST")
    use_tls = _flag("SMARTSTOCK_MQTT_USE_TLS", True)
    port = _integer("SMARTSTOCK_MQTT_PORT", 8883 if use_tls else 1883, 1, 65535)
    allow_public = _flag("SMARTSTOCK_MQTT_ALLOW_PUBLIC", False)

    if source == "mqtt":
        if not host:
            raise ConfigError(
                "SMARTSTOCK_TELEMETRY_SOURCE=mqtt requires SMARTSTOCK_MQTT_HOST to be set"
            )
        _validate_broker(host, allow_public)

    auth_provider = _text("SMARTSTOCK_AUTH_PROVIDER", "supabase").lower()
    if auth_provider not in {"supabase", "oidc"}:
        raise ConfigError(
            f"SMARTSTOCK_AUTH_PROVIDER must be 'supabase' or 'oidc', got {auth_provider!r}"
        )

    return Settings(
        telemetry_source=source,
        simulator_interval_s=_decimal("SMARTSTOCK_SIMULATOR_INTERVAL_S", DEFAULT_SIMULATOR_INTERVAL_S, 0.5, 3600.0),
        cors_origins=_origins(),
        mqtt_host=host or None,
        mqtt_port=port,
        mqtt_use_tls=use_tls,
        mqtt_topic=_text("SMARTSTOCK_MQTT_TOPIC", "smartstock/telemetry"),
        mqtt_username=_text("SMARTSTOCK_MQTT_USERNAME"),
        mqtt_password=_text("SMARTSTOCK_MQTT_PASSWORD"),
        database_url=_validate_database_url(
            _text("SMARTSTOCK_DATABASE_URL", DEFAULT_DATABASE_URL)
        ),
        telemetry_key=_telemetry_key(),
        auth_provider=auth_provider,
        auth_jwt_secret=_auth_jwt_secret(),
        auth_issuer=_text("SMARTSTOCK_AUTH_ISSUER").rstrip("/"),
        auth_audience=_text("SMARTSTOCK_AUTH_AUDIENCE", "authenticated"),
        supabase_url=_text("SMARTSTOCK_SUPABASE_URL").rstrip("/"),
        supabase_anon_key=_text("SMARTSTOCK_SUPABASE_ANON_KEY"),
        supabase_service_role_key=_text("SMARTSTOCK_SUPABASE_SERVICE_ROLE_KEY"),
        bootstrap_admin_email=_text("SMARTSTOCK_BOOTSTRAP_ADMIN_EMAIL").lower(),
    )


_cached: Optional[Settings] = None


def get_settings() -> Settings:
    """Return the process-wide configuration, loading it once."""
    global _cached
    if _cached is None:
        _cached = load_settings()
    return _cached


def reset_settings_cache() -> None:
    """Clear the cache. Used by tests to re-read the environment."""
    global _cached
    _cached = None
