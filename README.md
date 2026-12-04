# SmartStock Agro

**Decision support for cold-store dispatch.** Shows which lot to ship first, why that lot and not another, and what value is at risk.

> Not a refrigeration controller. The system reads sensor data and recommends; it **cannot** switch cooling, ventilation, or any equipment. That is a deliberate design boundary, enforced by tests.

---

## Quick start

```bash
cd KODIKOS
./scripts/dev.sh start
```

Open **http://127.0.0.1:5173**. The app uses a built-in Python simulator, so it needs **no network, no broker and no hardware**.

Screens: **Dashboard** (shelf-life countdown + value at risk), **Rooms** (live telemetry, history, alerts), **Queue** (FEFO ranking, propose dispatch), **Lot detail** (Q10 breakdown, timeline), **Orders & Verify** (propose → named approval → loading record).

| Command | What it does |
|---|---|
| `./scripts/dev.sh start` | install deps on first run, start backend + frontend |
| `./scripts/dev.sh status` | what is running, plus API health |
| `./scripts/dev.sh logs` | tail both logs |
| `./scripts/dev.sh test` | run the backend test suite |
| `./scripts/dev.sh stop` | stop both servers |

Manual equivalent:

```bash
# terminal 1 - API on :8000
cd KODIKOS/backend
python3 -m venv .venv && .venv/bin/pip install -r requirements-dev.txt
.venv/bin/uvicorn main:app --reload --port 8000

# terminal 2 - UI on :5173
cd KODIKOS/frontend
npm install && npm run dev
```

## Tests

```bash
cd KODIKOS/backend && .venv/bin/python -m pytest   # 236 backend tests
cd KODIKOS/frontend && npm test                     # 21 frontend tests
```

**Backend (236 tests)** covering: the no-equipment-control boundary, validated telemetry and the telemetry key, room
history, the simulated clock, rooms and capacity, persistence across restart, demo reset, the lot lifecycle
(hold/release/write-off), and the HTTP contract.

**Frontend (21 tests)** pinning the pure shelf-life math (5-component breakdown, FEFO status policy) and the
UI→backend contract (the exact order and lot-lifecycle URLs and payloads), so a moved route fails a test
instead of a demo.

## Configuration

Defaults are safe: simulator as the telemetry source, no socket opened, CORS restricted to local dev. Overrides are environment variables, documented in [`backend/.env.example`](./backend/.env.example).

Real sensors are **optional** and off by default:

```bash
export SMARTSTOCK_TELEMETRY_SOURCE=mqtt
export SMARTSTOCK_MQTT_HOST=coldstore.local   # a PRIVATE broker
```

Public brokers are refused at startup, because anyone could then inject readings.

## Repo map

```
KODIKOS/
├── backend/       FastAPI API, domain logic, tests
├── frontend/      React + Vite + Tailwind UI
├── simulation/    dispatch-policy benchmark
├── scripts/       dev runner
├── docs/          specification, audit, roadmap, design, frontend contract
└── iot_wokwi/     OPTIONAL sensor fixture; not part of the live demo
```

## Docs

Start at [`docs/00_INDEX.md`](./docs/00_INDEX.md).

| Doc | Purpose |
|---|---|
| `SPECIFICATION.md` | requirements, FR-01–FR-37 |
| `02_IMPLEMENTATION_AUDIT.md` | requirement-by-requirement status |
| `03_IMPLEMENTATION_ROADMAP.md` | task plan |
| `08_P0_SYSTEM_DESIGN.md` | architecture, data model, APIs, flows |
| `10_FRONTEND_CONTRACT.md` | what each screen needs as input and gives as output |

## Status

This is a work in progress. The protocol is:

- **Estimated remaining commercial life** is a configurable heuristic from crop data, intake quality, delay and temperature history. It is not machine learning, and it is not a guarantee.
- Historical benchmark figures from the early prototype are **not** product results and must not be quoted as such.

## Licence

Hackathon project — Kodikos 3.0.
