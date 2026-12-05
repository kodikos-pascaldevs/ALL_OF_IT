# SmartStock Agro — Backend

FastAPI REST API, SQLAlchemy persistence layer, Q10 shelf-life domain engine, and built-in cold-room telemetry simulator.

> **Scope:** This service records telemetry, evaluates spoilage risk, and manages lot/order workflows. No route, background loop, or MQTT subscriber can issue commands to cooling or ventilation hardware.

---

## Prerequisites

- **Python 3.10+** (`python3` on Linux/macOS, `python` on Windows)
- `pip` and `venv` module

Dependencies are split into two files:
- [`requirements.txt`](./requirements.txt) — runtime (`fastapi`, `uvicorn[standard]`, `paho-mqtt`, `pydantic`, `SQLAlchemy`)
- [`requirements-dev.txt`](./requirements-dev.txt) — runtime + test tools (`pytest`, `httpx`)

---

## Setup & Installation

Run all commands from the `backend/` directory.

### 1. Create Virtual Environment & Install Dependencies

**Linux / macOS:**
```bash
python3 -m venv .venv
.venv/bin/pip install --upgrade pip
.venv/bin/pip install -r requirements-dev.txt
```

**Windows (PowerShell):**
```powershell
python -m venv .venv
.venv\Scripts\python.exe -m pip install --upgrade pip
.venv\Scripts\pip.exe install -r requirements-dev.txt
```

> Use `requirements.txt` instead of `requirements-dev.txt` for production/runtime-only environments.

### 2. Configure Environment Variables (Optional)

Default settings require **zero configuration** and run entirely offline using SQLite and the in-process simulator.

If you need to override defaults:

1. Copy the template:
   ```bash
   # Linux / macOS
   cp .env.example .env

   # Windows (PowerShell)
   Copy-Item .env.example .env
   ```
2. **Important:** The backend reads OS environment variables directly via `os.environ` (`app/core/config.py`); it does **not** auto-load `.env` files. Export the file into your shell before launching `uvicorn`:

   **Linux / macOS:**
   ```bash
   set -a; . ./.env; set +a
   ```

   **Windows (PowerShell):**
   ```powershell
   Get-Content .env | Where-Object { $_ -match '^[^#].*=' } | ForEach-Object {
     $name, $val = $_ -split '=', 2
     [Environment]::SetEnvironmentVariable($name.Trim(), $val.Trim(), 'Process')
   }
   ```

### 3. Start the API Server

**Linux / macOS:**
```bash
.venv/bin/uvicorn main:app --reload --port 8000
```

**Windows (PowerShell):**
```powershell
.venv\Scripts\uvicorn.exe main:app --reload --port 8000
```

On startup, the `lifespan` handler in [`main.py`](./main.py):
1. Creates SQLite tables (with WAL journal mode and foreign keys enabled) if they do not exist.
2. Seeds 3 cold rooms (`ROOM-1`, `ROOM-2`, `ROOM-3`), initial lots, and 24 hours of simulated readings (`DEMO_SEED = 42`) **only if the database is empty**.
3. Starts the background `simulator_loop` (and the `MqttBridge` if `SMARTSTOCK_TELEMETRY_SOURCE=mqtt`).

### 4. Verify Running Service

- **Health check:** `GET http://127.0.0.1:8000/api/health`
- **Interactive OpenAPI docs:** [http://127.0.0.1:8000/docs](http://127.0.0.1:8000/docs)

---

## Environment Reference

All variables are validated at startup in [`app/core/config.py`](./app/core/config.py). Invalid values cause the server to fail fast with a `ConfigError`.

| Variable | Default | Description |
|---|---|---|
| `SMARTSTOCK_TELEMETRY_SOURCE` | `simulator` | Telemetry mode: `simulator` or `mqtt` |
| `SMARTSTOCK_SIMULATOR_INTERVAL_S` | `5.0` | Seconds between simulated readings (`0.5`–`3600.0`) |
| `SMARTSTOCK_DATABASE_URL` | `sqlite:///./smartstock.db` | SQLAlchemy DB URL (resolved relative to `backend/`) |
| `SMARTSTOCK_CORS_ORIGINS` | `http://localhost:5173,http://127.0.0.1:5173` | Comma-separated CORS allow-list (never `*`) |
| `SMARTSTOCK_TELEMETRY_KEY` | *(unset)* | Shared `X-Telemetry-Key` header for `POST /api/telemetry` (min 16 chars; unset returns `503`) |
| `SMARTSTOCK_MQTT_HOST` | *(unset)* | Private MQTT broker hostname (required when source is `mqtt`) |
| `SMARTSTOCK_MQTT_PORT` | `8883` (`1883` if no TLS) | MQTT broker port (`1`–`65535`) |
| `SMARTSTOCK_MQTT_USE_TLS` | `true` | Enable TLS for MQTT connection (`true` / `false`) |
| `SMARTSTOCK_MQTT_TOPIC` | `smartstock/telemetry` | MQTT subscription topic |
| `SMARTSTOCK_MQTT_USERNAME` | *(unset)* | Optional MQTT username |
| `SMARTSTOCK_MQTT_PASSWORD` | *(unset)* | Optional MQTT password |
| `SMARTSTOCK_MQTT_ALLOW_PUBLIC` | `false` | Allow public brokers (unsafe; blocked by default) |

> **Note:** `app/core/config.py` also defines optional `SMARTSTOCK_AUTH_*`, `SMARTSTOCK_SUPABASE_*`, and `SMARTSTOCK_BOOTSTRAP_ADMIN_EMAIL` settings reserved for hosted auth integration.

---

## Running Tests

Test configuration is defined in [`pytest.ini`](./pytest.ini) (`testpaths = tests`, `pythonpath = .`). Each test uses an isolated temporary SQLite database and resets `SMARTSTOCK_*` environment variables via [`tests/conftest.py`](./tests/conftest.py).

**Linux / macOS:**
```bash
.venv/bin/python -m pytest
```

**Windows (PowerShell):**
```powershell
.venv\Scripts\python.exe -m pytest
```

You can also run tests from the repository root on POSIX systems with:
```bash
./scripts/dev.sh test
```

---

## Project Structure

```text
backend/
├── main.py                  FastAPI app, lifespan, simulator loop, HTTP route definitions
├── pytest.ini               Pytest configuration
├── requirements.txt         Runtime Python dependencies
├── requirements-dev.txt     Runtime + test Python dependencies
├── .env.example             Documented environment variable template
├── app/
│   ├── core/                Configuration validation (config.py) & telemetry key auth (security.py)
│   ├── db/                  SQLAlchemy engine/session, ORM models, bootstrap & deterministic seed
│   ├── domain/              Pure business rules (crops, Q10 shelf-life, alerts, excursions, orders, clock)
│   ├── repositories/        Database access layer for rooms, lots, readings, alerts, excursions, orders
│   ├── schemas/             Pydantic request/response schemas
│   ├── services/            Application workflows (aging, telemetry ingest, lifecycle, occupancy, demo)
│   └── telemetry/           Optional receive-only MQTT subscriber (mqtt_bridge.py)
└── tests/                   Pytest suite (boundary, config, telemetry, persistence, lifecycle, API)
```

---

## API Endpoint Groups

All routes are mounted under `/api` in [`main.py`](./main.py):

- **Health & Telemetry:** `GET /api/health`, `POST /api/telemetry` (requires `X-Telemetry-Key`)
- **Rooms & Readings:** `GET /api/rooms`, `GET /api/rooms/{room_id}/lots`, `GET /api/rooms/{room_id}/readings`, `GET /api/rooms/{room_id}/excursions`, `POST /api/rooms/{room_id}/excursion`, `POST /api/rooms/{room_id}/reset`
- **Alerts:** `GET /api/alerts`, `POST /api/alerts/{alert_id}/ack`
- **Lots & Dispatch Queue:** `GET /api/dispatch-queue`, `GET /api/lots`, `POST /api/lots`, `POST /api/lots/{lot_id}/hold`, `POST /api/lots/{lot_id}/release`, `POST /api/lots/{lot_id}/write-off`
- **Orders:** `GET /api/orders`, `POST /api/orders`, `POST /api/orders/{order_id}/approve`, `POST /api/orders/{order_id}/reject`
- **Reference & Demo Controls:** `GET /api/crops`, `GET /api/benchmark`, `GET /api/demo/clock`, `POST /api/demo/clock`, `POST /api/demo/feed`, `POST /api/demo/reset`
