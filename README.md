# SmartStock Agro

**Decision support for cold-store dispatch.** SmartStock Agro monitors cold-chamber telemetry, estimates remaining commercial shelf life using a transparent Q10 spoilage heuristic, ranks lots for FEFO (First-Expired, First-Out) dispatch, and tracks approval workflows for loading orders.

> **Design Boundary:** SmartStock Agro is strictly read-only with respect to facility equipment. It ingests sensor telemetry and recommends dispatch priorities; it **cannot** control refrigeration, ventilation, or relays.

---

## Architecture Overview

```text
smart-stock/
├── backend/       FastAPI REST API, SQLAlchemy persistence, Q10 domain engine, simulator
├── frontend/      React + Vite + Tailwind CSS UI (with offline dataset fallback)
├── simulation/    Standalone 50-lot dispatch benchmark (Ad-hoc vs. FIFO vs. Dynamic FEFO)
├── scripts/       POSIX dev runner (dev.sh) for starting/stopping both servers
├── docs/          Specifications, architecture decisions, audit, and frontend contract
└── iot_wokwi/     Optional ESP32 + DHT22 Wokwi sensor fixture (not required for local run)
```

For component-specific setup, endpoints, and architecture details, see:
- **Backend Guide:** [backend/README.md](./backend/README.md)
- **Frontend Guide:** [frontend/README.md](./frontend/README.md)
- **Documentation Index:** [docs/00_INDEX.md](./docs/00_INDEX.md)

---

## Prerequisites

- **Python 3.10+** (with `venv` and `pip`)
- **Node.js 18+** and **npm**
- **Bash** *(optional — only required if using `scripts/dev.sh` on Linux, macOS, WSL, or Git Bash)*

No external database server, MQTT broker, or IoT hardware is required for local development. By default, the backend initializes a local SQLite database (`backend/smartstock.db`) with deterministic seed data and runs an in-process Python sensor simulator.

---

## Quick Start

### Option A: Automated Runner (Linux / macOS / Git Bash)

From the repository root, run:

```bash
./scripts/dev.sh start
```

On the first run, this creates `backend/.venv`, installs backend dependencies, installs `frontend/node_modules`, starts the API on `127.0.0.1:8000` and the UI on `127.0.0.1:5173`, and waits until `/api/health` responds.

| Command | Description |
|---|---|
| `./scripts/dev.sh start` | Install missing dependencies, start backend + frontend, wait for health |
| `./scripts/dev.sh status` | Show running PIDs and query `/api/health` |
| `./scripts/dev.sh logs` | Tail the last 50 lines of backend and frontend logs |
| `./scripts/dev.sh test` | Install dev dependencies if needed and run `pytest` |
| `./scripts/dev.sh stop` | Stop both background servers |

---

### Option B: Manual Setup (Cross-Platform)

Run the backend and frontend in two separate terminals from the repository root.

#### 1. Start the Backend API (`:8000`)

**Linux / macOS:**
```bash
cd backend
python3 -m venv .venv
.venv/bin/pip install -r requirements-dev.txt
.venv/bin/uvicorn main:app --reload --port 8000
```

**Windows (PowerShell):**
```powershell
cd backend
python -m venv .venv
.venv\Scripts\pip.exe install -r requirements-dev.txt
.venv\Scripts\uvicorn.exe main:app --reload --port 8000
```

#### 2. Start the Frontend UI (`:5173`)

**Linux / macOS / Windows (PowerShell):**
```bash
cd frontend
npm install
npm run dev
```

---

## Verifying the Setup

Once both servers are running:

1. **Open the Web UI:** Navigate to [http://127.0.0.1:5173](http://127.0.0.1:5173) (or `http://localhost:5173`).
2. **Check API Health:** Open [http://127.0.0.1:8000/api/health](http://127.0.0.1:8000/api/health) — it should return HTTP `200` with `telemetry_source` set to `"simulator"` (or `"Simulator"`).
3. **Explore API Docs:** Open Swagger UI at [http://127.0.0.1:8000/docs](http://127.0.0.1:8000/docs).

> **Note:** If the backend is offline, the frontend automatically falls back to a bundled read-only dataset (`frontend/src/offline/dataset.json`) so the interface remains browsable.

---

## Running Tests

### Backend (`pytest`)

```bash
# Linux / macOS
cd backend && .venv/bin/python -m pytest

# Windows (PowerShell)
cd backend; .venv\Scripts\python.exe -m pytest
```

### Frontend (`vitest`)

```bash
cd frontend
npm test
```

---

## Configuration & Optional Modes

All backend settings are configured via `SMARTSTOCK_*` environment variables (see [`backend/.env.example`](./backend/.env.example) and [backend/README.md](./backend/README.md)). All frontend settings use `VITE_*` variables (see [frontend/README.md](./frontend/README.md)).

### Optional: Live MQTT Sensors & Wokwi Firmware

By default, `SMARTSTOCK_TELEMETRY_SOURCE=simulator` is active and no network sockets are opened. To connect a private MQTT broker instead:

```bash
export SMARTSTOCK_TELEMETRY_SOURCE=mqtt
export SMARTSTOCK_MQTT_HOST=coldstore.local
```

Public brokers (such as `broker.hivemq.com` and `test.mosquitto.org`) are blocked at startup unless `SMARTSTOCK_MQTT_ALLOW_PUBLIC=true` is explicitly set. An optional ESP32 PlatformIO/Wokwi sensor sketch is located in [`iot_wokwi/`](./iot_wokwi).

### Optional: Standalone Dispatch Simulation

To run the 50-lot synthetic dispatch benchmark directly:

```bash
python simulation/fefo_vs_fifo_sim.py
```

---

## Demo video link

https://drive.google.com/drive/folders/1p8S84W1i5MXcIG81Lim3dzjhcwhkDy-k

## Disclaimer & License

- **Estimated remaining commercial life** is a configurable Q10-style heuristic derived from crop profiles, intake quality, pre-arrival delay, and temperature history. It is not machine learning and not a commercial guarantee.
- Hackathon project — **Kodikos 3.0**.
