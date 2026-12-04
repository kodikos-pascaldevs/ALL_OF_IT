# SmartStock Agro — P0 System Design

**Status:** design baseline, Friday 4 December 2026
**Inputs:** `SPECIFICATION.md`, `02_IMPLEMENTATION_AUDIT.md`, `03_IMPLEMENTATION_ROADMAP.md`, `04_ARCHITECTURE_DECISIONS.md`, `05_PRIORITY_MATRIX.md`
**Decision:** the 13 features below are **P0-A** and are implemented before any P1/P2 work. They are the demo spine. The remaining specification P0 items (certificate, audit verification, seed/reset, evidence log) are **P0-B**: they land immediately after P0-A in the same demo, because approval, traceability and the pitch depend on them.

---

## 1. P0-A feature map

| # | Feature | FR | Primary components | Data | API | Test | Current |
|---|---|---|---|---|---|---|---|
| 1 | Multiple cold rooms and capacity | FR-04 | `RoomService`, `OccupancyService` | `room`, `lot.volume_m3` | `GET /rooms` | T03 | BROKEN |
| 2 | Temperature history | FR-07 | `TelemetryService`, `ReadingRepository` | `reading` | `GET /rooms/{id}/readings` | history test | MISSING |
| 3 | Excursion records | FR-08 | `ExcursionDetector`, `EventService` | `excursion`, `lot_event` | `GET /rooms/{id}/excursions` | T05 | BROKEN |
| 4 | Stale sensor detection | FR-09 | `StaleDetector`, `ClockService` | `room.status`, `alert` | `GET /rooms` | T06 | MISSING |
| 5 | Dynamic remaining-life estimate | FR-13 | `ShelfLifeEngine`, `ClockService` | `reading`, `lot` | `GET /lots/{id}`, `GET /queue` | T08 | BROKEN |
| 6 | Explainable shelf-life calculation | FR-14 | `ShelfLifeEngine` breakdown | computed | `GET /lots/{id}` | T09 | MISSING |
| 7 | Improved FEFO dispatch queue | FR-16 | `FefoRanker`, `StatusPolicy` | `lot`, computed | `GET /queue` | T10 | PARTIAL |
| 8 | Human-approved dispatch | FR-17, FR-18 | `OrderService`, `AuthGuard` | `dispatch_order`, `lot_event` | `POST /orders`, `POST /orders/{id}/approve` | T11, T12 | BROKEN |
| 9 | Lot event timeline | FR-22 | `EventService` | `lot_event` | `GET /lots/{id}` | ordered-event test | MISSING |
| 10 | Persistent database | FR-32 | `db.session`, repositories | all tables | — | restart test | MISSING |
| 11 | Write-off and loss records | FR-27 | `LossService` | `loss_record`, `lot.state` | `POST /lots/{id}/writeoff`, `GET /losses` | T16 | MISSING |
| 12 | Corrected benchmark | FR-30, FR-31 | `BenchmarkEngine` | stored seed/results | `GET /benchmark`, `/benchmark/holdout` | T18 | PARTIAL |
| 13 | Offline demo fallback | FR-35 | `OfflineProvider` | bundled JSON | — | stop API | BROKEN |

### Implicit prerequisites (must exist before P0-A works)

These are not in the 13-feature list because they are plumbing, but they are P0 and are built first:

- **No control path** (FR-11): delete the room command endpoint, MQTT command publish, and relay toggles.
- **Validated telemetry** (FR-06): one write path for simulator and MQTT.
- **Editable crop profiles** (FR-12): ranges, base life, Q10, source note.
- **Lot intake** (FR-01): the queue needs lots to rank.
- **Seed/reset** (FR-33): the demo must be repeatable.
- **Auth** (FR-18): a named approver is required. Hosted sign-in is P0; the full role matrix is P1.

### P0-B (immediately after P0-A, same demo)

| Feature | FR | Why it cannot be dropped |
|---|---|---|
| Loading certificate PDF + SHA-256 + QR | FR-23 | Human-approved dispatch is incomplete without the loading record; the demo script shows it. |
| Audit chain verification | FR-32 | Persistence without a tamper-evident event log does not satisfy the requirement. |
| Seed/reset | FR-33 | Repeatable demo and benchmark. |
| Evidence log | FR-34 | Business is 55/100; the pitch needs real, anonymised calls. |
| Expired-lot block | FR-21 | A visibly unsafe dispatch would fail the demo. |
| Status classes | FR-15 | The queue must explain OK / WARNING / CRITICAL / EXPIRED. |

---

## 2. System context

```mermaid
flowchart TB
    subgraph Client
        UI[React + Vite + Tailwind<br/>8 screens, role-aware]
        OFF[Bundled offline dataset<br/>labelled, read-only]
    end

    subgraph API["FastAPI — single writer"]
        R[routers /api/v1]
        S[services]
        D[domain engine<br/>shelf life, status, FEFO, excursions]
        REPO[repositories]
        AUTH[hosted token verification]
    end

    subgraph Data
        DB[(SQLite<br/>10 spec tables + excursion + app_setting)]
    end

    subgraph Telemetry
        SIM[Python simulator<br/>default]
        MQTT[Private MQTT<br/>optional, TLS]
    end

    UI -->|HTTPS JSON| R
    OFF -.->|when API down| UI
    R --> AUTH
    R --> S
    S --> D
    S --> REPO
    REPO --> DB
    SIM -->|POST /telemetry| R
    MQTT -->|POST /telemetry| R
```

**Hard boundary:** no component sends a cooling, ventilation or relay command. The simulator writes readings only. The ESP32/Wokwi sketch is not in the live path.

---

## 3. Backend module design

```
backend/app/
├── main.py                 app factory, CORS allow-list, router mount
├── core/
│   ├── config.py           env, DEMO_MODE, seed, broker switch
│   ├── clock.py            simulated clock, persisted in app_setting
│   ├── security.py         hosted token → {name, role}; telemetry key
│   └── errors.py           {code, detail} envelope
├── db/
│   ├── session.py          engine, session dependency, PRAGMA foreign_keys=ON
│   ├── models.py           SQLAlchemy tables
│   ├── migrations/         schema versions
│   └── seed.py             deterministic demo data
├── schemas/                Pydantic request/response
├── api/v1/
│   ├── health.py
│   ├── rooms.py
│   ├── telemetry.py
│   ├── crops.py
│   ├── lots.py
│   ├── queue.py
│   ├── orders.py
│   ├── certificates.py
│   ├── verify.py
│   ├── alerts.py
│   ├── losses.py
│   ├── benchmark.py
│   ├── audit.py
│   ├── demo.py
│   └── evidence.py
├── domain/
│   ├── shelf_life.py       L0, f(T), R, breakdown
│   ├── status.py           OK/WARNING/CRITICAL/EXPIRED
│   ├── fefo.py             ranking + tie-break
│   ├── excursions.py       start/end/peak/duration
│   ├── grading.py          assisted grade
│   └── value.py            at-risk, saved, ROI
├── services/
│   ├── telemetry_service.py
│   ├── room_service.py
│   ├── lot_service.py
│   ├── order_service.py
│   ├── certificate_service.py
│   ├── loss_service.py
│   ├── benchmark_service.py
│   └── audit_service.py
└── repositories/
    ├── room_repo.py
    ├── reading_repo.py
    ├── lot_repo.py
    ├── event_repo.py
    ├── order_repo.py
    └── ...
```

### Dependency rule

```
router → service → (domain, repository) → db
```

- Domain functions are pure and take explicit inputs (`now`, readings, crop profile).
- Repositories never call domain services.
- Routers never open transactions; services do.
- One HTTP request = one service call = one transaction.

---

## 4. Data model

### 4.1 ERD

```mermaid
erDiagram
    CROP_PROFILE ||--o{ LOT : "defines"
    ROOM ||--o{ READING : "receives"
    ROOM ||--o{ LOT : "stores"
    ROOM ||--o{ EXCURSION : "has"
    ROOM ||--o{ ALERT : "raises"
    LOT ||--o{ LOT_EVENT : "records"
    LOT ||--o{ LOSS_RECORD : "written off as"
    DISPATCH_ORDER }o--o{ LOT : "proposes"
    DISPATCH_ORDER ||--|| CERTIFICATE : "issues"
    LOT_EVENT }o--|| DISPATCH_ORDER : "may reference"
```

### 4.2 Tables

| Table | Key fields | Constraints |
|---|---|---|
| `crop_profile` | `key`, `name`, `t_min`, `t_max`, `rh_min`, `rh_max`, `base_days`, `q10`, `kg_per_m3`, `chilling_sensitive`, `source_note` | `source_note` required; ranges valid; `base_days > 0` |
| `room` | `id`, `name`, `capacity_m3`, `crop_group`, `status`, `expected_interval_s` | `capacity_m3 > 0`; status `LIVE/STALE/NO_DATA` |
| `reading` | `id`, `room_id`, `ts`, `temp_c`, `rh`, `ethylene_ppm`, `door_open` | temp −30…80; rh 0…100; unique `(room_id, ts)`; never updated |
| `excursion` | `id`, `room_id`, `crop`, `started_at`, `ended_at`, `peak_temp_c`, `duration_min`, `penalty_days`, `status` | status `OPEN/CLOSED`; at most one `OPEN` per room (partial unique index); a closed row is immutable |
| `lot` | `id`, `crop_key`, `room_id`, `supplier_code`, `quantity_kg`, `volume_m3`, `value_dzd`, `harvest_date`, `delay_hours`, `intake_score`, `grade`, `start_life_days`, `state`, `version` | `quantity_kg > 0`; state set; `version` for optimistic lock |
| `lot_event` | `id`, `lot_id`, `ts`, `type`, `actor`, `payload_json`, `prev_hash`, `hash` | append-only; `hash` unique |
| `dispatch_order` | `id`, `lot_ids_json`, `buyer_code`, `truck`, `planned_date`, `transit_h`, `status`, `proposed_by`, `approved_by`, `approved_at`, `reason_if_out_of_order` | status `PENDING/APPROVED/REJECTED`; approver recorded |
| `certificate` | `id`, `order_id`, `snapshot_json`, `sha256`, `pdf_path`, `issued_at`, `received_by`, `received_at` | `sha256` unique; snapshot immutable |
| `alert` | `id`, `room_id`, `kind`, `opened_at`, `acknowledged_by`, `acknowledged_at`, `escalated_at`, `recommended_action` | open until acknowledged |
| `loss_record` | `id`, `lot_id`, `kg`, `value_dzd`, `reason`, `ts` | one per write-off |
| `evidence_entry` | `id`, `date`, `role_code`, `quote`, `number_given`, `unit`, `anonymized` | no names |
| `app_setting` | `key`, `value` | clock, seed, demo mode |

### 4.3 Two design deviations that must be recorded

1. **`excursion` table** — FR-08 asks for a record with start, end, peak and duration. Deriving it from readings every time is correct but expensive and makes the room view awkward. A first-class room-level table is simpler and auditable. Recorded as deviation D-01.
2. **`lot.volume_m3` and `crop_profile.kg_per_m3`** — occupancy needs a volume. Deriving it from crop density at read time makes historical occupancy change when a crop profile is edited. Storing `volume_m3` at intake keeps occupancy stable. Recorded as deviation D-02.

The earlier `app_setting` and `certificate.snapshot_json` deviations remain.

### 4.4 Lot state

```
IN_STORAGE ──hold──► HELD ──release──► IN_STORAGE
     │                                     │
     │ propose (no state change)           │
     │                                     ▼
     └──────── approve ───────────────► DISPATCHED ──receipt──► RECEIVED
     │
     └── write-off ──► WRITTEN_OFF
```

`PROPOSED` is **not** a lot state. A lot in a pending order is still `IN_STORAGE`. Pending membership is derived from `dispatch_order.status = PENDING`.

---

## 5. API surface for P0-A

All paths under `/api/v1`. Errors: `401` no session, `403` wrong role, `404` unknown ID, `409` state conflict, `422` invalid/unknown field. Every error returns `{code, detail}`.

| Method | Path | Who | Purpose |
|---|---|---|---|
| `GET` | `/health` | public | API, DB, simulator status |
| `GET` | `/rooms` | signed in | Rooms + latest reading + status + capacity + occupancy |
| `GET` | `/rooms/{id}/readings?from&to` | signed in | Temperature/humidity history |
| `GET` | `/rooms/{id}/excursions` | signed in | Excursion records |
| `POST` | `/telemetry` | simulator/bridge key | Validate and store one reading |
| `GET` | `/crops` | signed in | Crop profiles |
| `PUT` | `/crops/{key}` | manager | Edit profile + source note |
| `POST` | `/lots` | clerk | Create lot; validate crop, weight, value, date |
| `GET` | `/lots/{id}` | signed in | Lot + life breakdown + timeline |
| `GET` | `/queue?transit_h=` | signed in | Ranked lots with status and reason |
| `POST` | `/lots/{id}/hold` | supervisor | Hold with reason |
| `POST` | `/lots/{id}/release` | manager | Release |
| `POST` | `/lots/{id}/writeoff` | manager | Loss record |
| `GET` | `/losses` | manager | Cumulative loss |
| `POST` | `/orders` | manager | Create PENDING proposal (no lot change) |
| `POST` | `/orders/{id}/approve` | manager | Named approval; moves lots |
| `POST` | `/orders/{id}/reject` | manager | Reject with reason |
| `GET` | `/benchmark` | signed in | Stored-seed results |
| `GET` | `/benchmark/holdout` | signed in | Held-out metric |
| `POST` | `/demo/reset` | demo mode | Reseed |
| `POST` | `/demo/clock` | demo mode | Advance simulated time |
| `POST` | `/demo/excursion` | demo mode | Inject a failure |

### Key contracts

```http
POST /api/v1/telemetry
{"room_id":"ROOM-2","ts":"2026-12-04T11:00:00Z",
 "temp_c":12.4,"rh":86.0,"ethylene_ppm":3.1,"door_open":false}

201 {"reading_id":91823,"room_status":"LIVE"}
422 {"code":"OUT_OF_RANGE","detail":"temp_c must be between -30 and 80"}
```

```http
POST /api/v1/lots
{"crop_key":"Tomatoes / Greenhouse","room_id":"ROOM-2",
 "supplier_code":"S-014","quantity_kg":1800,"value_dzd":198000,
 "harvest_date":"2026-12-01","delay_hours":6,"intake_score":0.86}

201 {"id":"LOT-108","state":"IN_STORAGE","volume_m3":3.6,
     "remaining_days":9.4,"status_class":"OK","components":{...}}
```

```http
GET /api/v1/queue?transit_h=18

200 [{"rank":1,"lot_id":"LOT-103","remaining_days":1.2,
      "status_class":"CRITICAL","value_dzd":280000,
      "why":"base 18.0 − quality 2.9 − delay 3.2 − storage 6.0 − temperature 4.7"}]
```

```http
POST /api/v1/orders
{"lot_ids":["LOT-103"],"buyer_code":"B-03","truck":"T-01",
 "planned_date":"2026-12-05","transit_h":18,"out_of_order_reason":null}

201 {"id":"ORD-0007","status":"PENDING"}
409 {"code":"REASON_REQUIRED","skipped_lots":["LOT-101"]}
409 {"code":"LOT_EXPIRED","lot_id":"LOT-102"}
```

```http
POST /api/v1/orders/ORD-0007/approve
(no body; approver from session)

200 {"status":"APPROVED","certificate_id":"CERT-0007","sha256":"<64 hex>"}
403 {"code":"NOT_ALLOWED"}
409 {"code":"ORDER_STALE","detail":"a lot changed state since the proposal"}
```

```http
POST /api/v1/lots/LOT-103/writeoff
{"kg":1200,"reason":"soft rot after excursion"}

200 {"lot_state":"WRITTEN_OFF","loss_dzd":132000,"cumulative_loss_dzd":451000}
409 {"code":"LOT_DISPATCHED","detail":"dispatched lots cannot be written off"}
```

---

## 6. Core flows

### 6.1 Telemetry → excursion → aging

```mermaid
sequenceDiagram
    participant S as Simulator
    participant API as Telemetry API
    participant TS as TelemetryService
    participant DB as SQLite
    participant EX as ExcursionDetector
    participant SL as ShelfLifeEngine
    participant AL as AlertService

    S->>API: POST /telemetry
    API->>API: validate range + timestamp
    API->>TS: ingest(reading)
    TS->>DB: insert reading (unique room_id, ts)
    TS->>EX: evaluate(room, crop range)
    EX->>DB: open/close excursion, peak, duration
    TS->>SL: re-age affected lots(hourly series)
    SL->>DB: read readings, compute R
    TS->>AL: open/refresh alert if needed
    TS-->>API: accepted
    API-->>S: 201
```

Rules:

- Invalid reading → `422`, logged, not stored.
- The same room cannot have two open excursions.
- An excursion closes when the room is back in range for a configurable hysteresis window (default 1 reading).
- Duration is `ended_at − started_at`; peak is `max(temp_c)` inside the window.
- Aging uses the hourly mean; excursion peak uses the raw maximum.

### 6.2 Intake → queue

```mermaid
sequenceDiagram
    participant U as Clerk
    participant API as Lots API
    participant LS as LotService
    participant SL as ShelfLifeEngine
    participant Q as Queue API

    U->>API: POST /lots
    API->>LS: create(validated payload)
    LS->>LS: resolve crop profile, compute volume_m3
    LS->>SL: initial L0 and breakdown
    LS->>API: write lot + LOT_RECEIVED event
    API-->>U: 201 lot
    U->>Q: GET /queue
    Q->>SL: recompute R from readings + clock
    Q-->>U: ranked rows with why
```

### 6.3 Human-approved dispatch

```mermaid
sequenceDiagram
    participant M as Manager
    participant O as Orders API
    participant OS as OrderService
    participant DB as SQLite
    participant AU as AuthGuard

    M->>O: POST /orders {lot_ids, buyer, truck, date, transit}
    O->>OS: propose()
    OS->>DB: read lots, check state/held/expired
    OS->>OS: detect skipped lower-life lots
    alt reason missing
        OS-->>M: 409 REASON_REQUIRED
    else valid
        OS->>DB: insert order PENDING + DISPATCH_PROPOSED events
        OS-->>M: 201 PENDING (no lot changed)
    end

    M->>O: POST /orders/{id}/approve
    O->>AU: require manager session
    AU-->>O: {name, role}
    O->>OS: approve(order_id, approver)
    OS->>DB: BEGIN
    OS->>DB: re-read order + lots (stale check)
    OS->>DB: set lots DISPATCHED, write DISPATCH_APPROVED
    OS->>DB: build certificate snapshot + sha256
    OS->>DB: insert certificate + CERTIFICATE_ISSUED
    OS->>DB: COMMIT
    OS-->>M: 200 APPROVED + certificate
```

Rules:

- Proposal writes **zero** lot-state changes.
- Approval re-reads the lots inside the transaction; if any changed, `409 ORDER_STALE`.
- Expired, held, dispatched or written-off lots are rejected.
- PDF failure rolls back the whole approval.
- Approval is idempotent: approving an already-approved order returns the existing certificate, not a second one.

### 6.4 Write-off

```
BEGIN
  load lot FOR UPDATE (SQLite: BEGIN IMMEDIATE)
  require state IN_STORAGE or HELD
  require 0 < kg <= quantity_kg
  insert loss_record(kg, value_dzd = kg * unit_value, reason, ts)
  decrement quantity_kg; if zero, state = WRITTEN_OFF
  write WRITTEN_OFF event
COMMIT
```

### 6.5 Offline fallback

```
App start
  → GET /health (2 s timeout)
  → success: live mode
  → failure: offline mode
       banner: "Offline dataset — not live data"
       load bundled dataset.json
       render rooms, queue, lot detail
       disable approve / reject / hold / write-off / receipt
```

Never show stale live data as live. Never allow a write in offline mode.

---

## 7. Feature designs

### 7.1 Multiple rooms, capacity and occupancy

- `room.capacity_m3` is entered per room.
- `crop_profile.kg_per_m3` is an estimate with a source note.
- `lot.volume_m3 = quantity_kg / kg_per_m3` at intake.
- `used_m3 = SUM(lot.volume_m3)` for lots in `IN_STORAGE` or `HELD` in that room.
- `occupancy_pct = used_m3 / capacity_m3 × 100`, rounded to 1 decimal.
- Available space is `capacity_m3 − used_m3`.
- A new lot that would exceed capacity is rejected with `409 ROOM_FULL`.
- Occupancy is **derived, never stored**, so it cannot drift.

### 7.2 Temperature history

- Store one row per reading; never update a reading.
- Index `(room_id, ts)` and a unique constraint on the pair.
- `GET /rooms/{id}/readings?from&to` returns raw points for ≤ 24 h and hourly aggregates for longer ranges.
- Aggregation: `avg(temp_c)`, `min`, `max`, `avg(rh)` per hour.
- Demo keeps all readings; production adds a retention job later.

### 7.3 Excursion records

- Each crop profile defines `[t_min, t_max]`.
- A room is in excursion when `temp_c > t_max` or `temp_c < t_min` (ethylene and door are optional extras).
- Open one `excursion` row; update `peak_temp_c` and `duration_min` on each reading; close when back in range.
- A closed excursion is immutable.
- Warning: the current prototype applies a penalty every 2.5 s. The new design applies **no penalty per reading**; it writes one record, and the shelf-life engine derives the loss from the temperature series.

### 7.4 Stale sensor detection

- `room.expected_interval_s` default 15 s (demo can use 5 s).
- If `now − last_reading_ts > 3 × expected_interval_s`, set `room.status = STALE`.
- Open an alert with `recommended_action = "Inspect room and sensor"`.
- Age affected lots pessimistically at `max(last_reading, t_max + 5)`.
- Mark the lot estimate `unconfirmed = true`; the UI shows "estimate unconfirmed".
- Recovery: a valid reading returns the room to `LIVE`, closes the stale alert, and re-ages from the real series.

### 7.5 Dynamic remaining-life estimate

```
L0 = B × (0.5 + 0.5s) − (d / 24) × f(28)
R  = L0 − Σ_h f(T_h) / 24
f(T) = Q10^((T − T_max)/10)   T > T_max
     = 1                       T_min ≤ T ≤ T_max
     = 1 + 0.15 × (T_min − T)  T < T_min
```

- `B` = crop base days, `s` = intake score 0…1, `d` = pre-arrival delay hours.
- `T_h` = hourly mean of readings since intake (or since the last 24 h window, depending on the stored series).
- Clamp `R` at 0.
- Use the **simulated clock** for "now".
- Return `R` unrounded internally; display one decimal.

### 7.6 Explainable calculation

```
R = base_life
  − quality_loss      B × (1 − s) / 2
  − delay_loss        (d / 24) × f(28)
  − storage_loss      elapsed in-range days
  − temperature_loss  Σ(f(T_h) − 1) / 24
```

Requirements:

- The five components are returned by the API, not computed in the browser.
- Displayed components sum to the displayed `R` within 0.1. To guarantee T09, compute unrounded, display each to 1 decimal, and put the rounding residual on the largest component. The API also returns `rounding_note`.
- Every constant carries a `source_note` from `crop_profile`; if it is an assumption, it says `estimate`.
- The UI never says "AI" or "prediction". It says "estimated remaining commercial life".

### 7.7 FEFO queue

```
candidates = lots where state IN (IN_STORAGE, HELD?) 
             and state not in (DISPATCHED, RECEIVED, WRITTEN_OFF)
sort by:
  1. remaining_days ascending
  2. value_dzd descending
  3. lot_id ascending
```

- `HELD` lots are excluded from proposal but shown in a separate "on hold" group.
- `EXPIRED` lots are shown at the top with `blocked: true`; they can only be written off.
- `status_class` is computed with transit margin: `need = transit_days + margin`.
- Each row carries `why` (the component string) and `blocked_reason`.
- Out-of-order detection: if the selected lot has a higher `R` than an unselected candidate with a lower `R`, require `out_of_order_reason`.
- The queue is computed on request, never cached across state changes.

### 7.8 Human-approved dispatch

See §6.3. Additional design points:

- `dispatch_order.lot_ids_json` is validated: no duplicates, all lots exist, all in the same room or explicitly allowed.
- `POST /orders` is idempotent by `Idempotency-Key` (optional for P0; recommended).
- Approval uses `BEGIN IMMEDIATE` (SQLite) and re-checks every lot; `lot.version` guards concurrent edits.
- The approver is always the session user; the request body cannot set it.
- A clerk gets `403 NOT_ALLOWED`; anonymous gets `401`.
- Rejection writes `DISPATCH_REJECTED` and leaves lots untouched.
- Pending orders older than the planned date are marked `STALE` by the approval check, not by a background job.

### 7.9 Lot event timeline

Event types:

```
LOT_RECEIVED, GRADE_SUGGESTED, GRADE_ACCEPTED, GRADE_OVERRIDDEN,
ROOM_MOVED, EXCURSION_STARTED, EXCURSION_ENDED, SENSOR_STALE,
HELD, RELEASED, DISPATCH_PROPOSED, DISPATCH_APPROVED,
DISPATCH_REJECTED, CERTIFICATE_ISSUED, RECEIVED, WRITTEN_OFF
```

Each event:

```json
{
  "id": 42,
  "lot_id": "LOT-103",
  "ts": "2026-12-04T11:02:00Z",
  "type": "DISPATCH_APPROVED",
  "actor": "manager@example",
  "payload": {"order_id": "ORD-0007", "certificate_id": "CERT-0007"},
  "prev_hash": "…",
  "hash": "…"
}
```

- Append-only: no update or delete in application code.
- Ordering is by `id` (monotonic) and `ts`.
- The timeline endpoint returns events in order with actor and a human-readable label.
- The same rows feed the certificate and the audit chain.

### 7.10 Persistent database

- SQLite with WAL, `PRAGMA foreign_keys=ON`, `busy_timeout`.
- Schema created by migration; seed is separate.
- One session per request; commit/rollback in the service.
- No SQLite-specific SQL in domain code; use SQLAlchemy so PostgreSQL is a configuration change.
- Restart test: create lots, restart the API, assert all lots and events are present.
- Backup: copy the `.db` file only when the app is stopped, or use SQLite backup API.

### 7.11 Write-off and loss

- Only `IN_STORAGE` or `HELD` lots can be written off.
- `kg` must be `> 0` and `<= quantity_kg`.
- Partial write-off reduces `quantity_kg`; full write-off sets `WRITTEN_OFF`.
- `loss_record.value_dzd = kg × (lot.value_dzd / original_quantity_kg)`, rounded to the nearest DZD.
- `GET /losses` returns total kg, total DZD, and a per-reason breakdown.
- Write-off is one transaction: loss row + lot update + event.

### 7.12 Corrected benchmark

**Retire** the old `fefo_vs_fifo_sim.py` numbers (ADHOC 25.75%, FIFO 17.17%, DYNAMIC_FEFO 3.86%, 1,842,500 DZD). They are prototype evidence, not the product result.

New design:

```
For each seed in 1..1000:
  generate 60 lots over 45 days
  assign to rooms by scenario
  generate a hidden "truth" remaining life independently
  run policy: FIFO | static FEFO | dynamic FEFO
  simulate arrivals/shipments under capacity
  record value lost (expired or < 1 day true life at shipment)
aggregate:
  mean loss %, 95% CI, win/tie/lose vs static FEFO
```

Scenarios: A one room per crop; B two rooms per crop; C spare capacity; D no excursions; E different aging law.

Held-out:

```
200 unseen worlds × 25 lots
pair-order accuracy: FIFO, static FEFO, dynamic FEFO
```

Honesty rules:

- Truth is generated **independently** of the policy being evaluated.
- The benchmark never uses the policy's own estimate as truth.
- The script stores its seed and prints it.
- The Proof page says: "truth and model come from the same synthetic generator family; this does not prove field accuracy."
- No old figures are mixed with the new table.

### 7.13 Offline demo fallback

- Build step writes `frontend/src/offline/dataset.json` from the seed.
- The app checks `/health` with a 2 s timeout on startup and on focus.
- On failure: banner, read-only dataset, writes disabled.
- The banner names the dataset and the seed.
- A manual "retry connection" button is available.
- The offline dataset is never presented as live.

---

## 8. Build order (P0-A slices)

Each slice ends with a demo you can show and a test you can run.

| Slice | Features | Tasks | Demo at the end |
|---|---|---|---|
| 1 | Safety, persistence, rooms | T01–T11 | Restart keeps data; 3 rooms with occupancy |
| 2 | Telemetry, history, excursions, stale | T12–T18 | Inject heat; see history, excursion, stale flag |
| 3 | Remaining life, explanation, queue | T19–T22 | Ranked queue with "why" |
| 4 | Intake, timeline, write-off | T24, T27–T32 | Create lot, see timeline, write off, see loss |
| 5 | Human-approved dispatch | T34–T40 | PENDING moves nothing; manager approves |
| 6 | Corrected benchmark | T47–T50 | FIFO vs static FEFO vs dynamic with intervals |
| 7 | Frontend + offline | T51–T58 | Full spine on a phone-sized screen, offline banner |
| 8 | P0-B: certificate, audit, seed, evidence | T10, T28, T41–T46, T60 | QR verify and audit chain |

**Do not start slice 2 until slice 1 is green.** The most common failure mode is building the queue on top of wrong aging.

---

## 9. Acceptance checks for P0-A

| # | Check | Pass condition |
|---|---|---|
| 1 | Three rooms | `GET /rooms` returns 3 rooms with capacity, used, available, occupancy % |
| 2 | Occupancy | Adding a lot raises its room's occupancy; over-capacity is rejected |
| 3 | History | 24 h of readings return in under 1 s |
| 4 | Excursion | +8 °C for 3 simulated hours creates one record with start, end, peak, duration |
| 5 | Stale | Stopping telemetry flags the room and its lots within one interval |
| 6 | Aging | 24 in-range hours lower every lot by exactly 1 day |
| 7 | Explanation | Components sum to displayed remaining days within 0.1 |
| 8 | Queue | Lowest remaining life is rank 1; equal life ranks higher value first |
| 9 | Proposal | `POST /orders` returns PENDING and changes no lot state |
| 10 | Approval | Anonymous 401, clerk 403, manager 200; lots leave the queue |
| 11 | Expired | Expired lot cannot be proposed or approved |
| 12 | Timeline | Events appear in order with actor and time |
| 13 | Persistence | Restart loses no lot, reading, order or event |
| 14 | Write-off | Stock falls, loss total rises, lot becomes WRITTEN_OFF |
| 15 | Benchmark | Re-run with the stored seed reproduces the table |
| 16 | Held-out | Three policies compared on unseen worlds |
| 17 | Offline | Stop the API; banner appears and UI still renders |
| 18 | No control | No route, UI, or live firmware path can switch equipment |

---

## 10. Risks and open decisions

| Risk / decision | Impact | Recommendation |
|---|---|---|
| Auth provider not chosen | Blocks FR-18 and T37 | Supabase Auth; confirm today |
| Capacity conversion unknown | Occupancy may look wrong | Store `volume_m3` at intake; `kg_per_m3` is an estimate with a source note |
| Simulator interval vs stale threshold | Demo may show false stale | `expected_interval_s` configurable; demo sets it to 5 s |
| Benchmark script missing | Cannot reproduce §10 table | Reconstruct, run, report match or mismatch; never copy numbers |
| Certificate still P0 per spec | Demo script expects it | Keep as P0-B; do not cut it from the pitch |
| Clock vs wall time | Aging wrong across restart | Persist simulated clock in `app_setting`; all aging uses it |
| Rounding of components | T09 may fail by 0.1 | Residual adjustment on the largest component; return `rounding_note` |
| MQTT public broker | Security and disqualification risk | Simulator default; private broker only |
| Old benchmark numbers in UI | Integrity penalty | Remove from UI and deck; keep only in the audit as history |

---

## 11. Definition of done for this design

- The 13 P0-A features are mapped to components, tables, APIs, tests and acceptance checks.
- The four flows (telemetry, intake, approval, write-off) have explicit transaction boundaries.
- The data model resolves the spec's `PROPOSED` contradiction and records the two new deviations.
- The build order is small, vertical, and demoable at every slice.
- No feature controls refrigeration.
- No claim of AI, certification, or food safety.

---

## 12. Frontend ↔ backend status (2026-12-04)

Every button in the dashboard is either wired to a real endpoint or clearly marked as not built. This
table is the contract the frontend tests pin (`KODIKOS/frontend/src/api/v1.test.js`).

| Screen / action | Backend | Status |
|---|---|---|
| Dashboard (at-risk value, urgency) | `GET /rooms`, `GET /lots`, `GET /alerts` | **real** |
| Rooms: live telemetry, 24 h history, excursions | `GET /rooms/{id}/readings`, `GET /rooms/{id}/excursions` | **real** |
| Alert acknowledge | `POST /alerts/{id}/ack` | **real** |
| Queue (FEFO ranking, transit hours) | `GET /lots`, `GET /crops` | **real** |
| Propose dispatch order | `POST /orders` (PENDING, moves nothing) | **real** |
| Approve / reject (named manager) | `POST /orders/{id}/approve`, `POST /orders/{id}/reject` | **real** |
| Hold / release | `POST /lots/{id}/hold`, `POST /lots/{id}/release` | **real** |
| Write-off (full + partial) | `POST /lots/{id}/write-off` | **real** |
| Lot event timeline | derived from the lot record | **real, derived** — the tamper-evident hash chain is T27/28, not built |
| Certificate SHA-256 + QR + public verify | — | **not built** (T41/42/44); the UI shows an explicit "pending" placeholder, never a fake hash or "Verified" |
| Confirm receipt | local session only | **not built** (T45); labelled "Received (session)" |
| Role switch (manager/clerk/anonymous) | client-side demo | **real auth is T37**; the backend still refuses an anonymous approval, so the gate holds |

Rule: a feature that is not built must say so on screen. The UI never claims a hash, a signature, a
certificate, or a prediction it does not have.
