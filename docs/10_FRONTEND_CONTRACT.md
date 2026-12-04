# SmartStock Agro — Frontend Contract

**Purpose:** one living file that says, after every backend feature, **exactly what the screen must become** — what the operator types in, and what they get back.
**Rule:** any backend task that changes an API shape **must update this file in the same commit**. A task is not done until its section here is true.
**Owner:** design (this file) → build (UI). The UI is written against this, never against guesses.
**Related:** `08_P0_SYSTEM_DESIGN.md` (backend design), `09_FRONT_PAGE_SPEC.md` (first screen detail).

---

## 0. How to read a section

Every section answers four things:

| Column | Meaning |
|---|---|
| **Inputs** | What the human supplies on screen. Type, constraint, default. `—` means the screen is read-only. |
| **Outputs** | What the screen shows the human after the backend feature exists. This is the user's gain. |
| **API** | Endpoints the screen calls. Changing the shape breaks the screen. |
| **Status** | `PLANNED` → `API READY` → `UI READY` |

Never write "AI", "machine learning", "prediction", "certified", or "food safe" in the UI. The estimate is **estimated remaining commercial life**.

---

## 1. Screen map

| Screen | Route | Consumes | Status |
|---|---|---|---|
| Today (home) | `/` | health, rooms, queue, alerts, value | PLANNED |
| Rooms | `/rooms` | rooms, readings, excursions | UI READY (no capacity yet) |
| Room detail | `/rooms/:id` | room, readings, excursions, lots | PLANNED |
| Dispatch queue | `/queue` | queue, orders | UI READY (no approval yet) |
| Lot detail | `/lots/:id` | lot, life breakdown, timeline | PLANNED |
| Intake | `/intake` | crops, rooms, lots | UI READY (no validation) |
| Proof / benchmark | `/proof` | benchmark, holdout | UI READY (untrusted numbers) |
| Certificate | `/certificates/:id` | certificate, verify | PLANNED |

---

## 2. Sections by backend task

### TASK-03 — removed the refrigeration-control path
**Status: API READY · UI READY**

Removing `POST /rooms/{id}/command`, the relay fields, the MQTT command topic and the firmware relay outputs.

| | |
|---|---|
| **Inputs** | `—` The room screen is now read-only. There is nothing to switch. |
| **Outputs** | Room cards show **observed** temperature, humidity, ethylene, door state and last-reading time. No relay badges, no "Auto/Manual" toggle, no cooling or vent button. |
| **API** | `GET /api/rooms` — response no longer contains `cooling_relay`, `vent_relay`, `manual_override`. `POST /api/rooms/{id}/command` returns **404**. |
| **User-visible change** | The screen can no longer be misread as a refrigeration controller. |
| **Still available** | `POST /api/rooms/{id}/excursion` and `/reset` — clearly labelled **demo** actions. |

> **Invariant for all future sections:** if a screen element could switch or set equipment, it is a bug, not a feature.

---

### TASK-04 — simulator is the default, broker is opt-in and private
**Status: API READY · UI READY (no visual change needed)**

| | |
|---|---|
| **Inputs** | `—` No new UI input. These are **operator** settings, not screen settings: `SMARTSTOCK_TELEMETRY_SOURCE`, `SMARTSTOCK_MQTT_HOST`, `SMARTSTOCK_MQTT_PORT`, `SMARTSTOCK_MQTT_USE_TLS`, `SMARTSTOCK_SIMULATOR_INTERVAL_S`, `SMARTSTOCK_CORS_ORIGINS`. |
| **Outputs** | The data-source badge tells the truth. With defaults the badge reads **"Simulator Mode"** and the app works with no network and no broker. The badge reads "Wokwi ESP32 Live" **only** when real readings have arrived within 8 s. `GET /api/health` now also returns `telemetry_source`, so a screen can label data as *Simulator* / *Live sensors* / *Offline dataset* without guessing. |
| **API** | `GET /api/health` → `{status, telemetry_source, mqtt_connected, wokwi_live}`. `mqtt_connected` is always `false` unless the operator opted into a broker. |
| **User-visible change** | None required on screen. The important change is invisible and honest: the demo never connects to a public broker, so no outsider can inject readings during judging. |
| **Done check** | Boot with defaults and no network → app serves, badge says "Simulator Mode", zero outbound sockets. Setting `SOURCE=mqtt` without a private host is refused at startup. |

---

### TASK-06 — SQLite persistence and repository layer
**Status: API READY · UI READY (no visible change)**

| | |
|---|---|
| **Inputs** | `—` None. Database location is operator configuration: `SMARTSTOCK_DATABASE_URL` (default: `sqlite:///./smartstock.db` inside `KODIKOS/backend`). |
| **Outputs** | **Nothing resets when the backend restarts.** Every lot, room and setting survives. `GET /api/health` now also returns `database: "ok" | "error"`, so the UI can show a storage problem honestly instead of an empty list that looks like "no lots". |
| **API** | Unchanged endpoints and payloads; `GET /api/health` adds `database`. |
| **User-visible change** | None by design. The win is what stops happening: refresh/restart no longer wipes the demo mid-judging. |
| **Done check** | Create a lot → restart the API → the lot is still there. Verified: `LOT-105` created, both processes restarted, `LOT-105` still returned. |

---

### TASK-08 — three rooms with m³ capacity and derived occupancy
**Status: API READY · UI PENDING**

| | |
|---|---|
| **Inputs** | No new input fields. On intake the operator already picks `room_id` and `weight_kg`; the UI should now show the room's free space next to that choice, and should surface the refusal message instead of a generic error. |
| **Outputs** | Three rooms, one per crop (citrus / tomatoes / potatoes). Every room object gains `capacity_m3`, `used_m3`, `available_m3`, `occupancy_pct`, `lot_count`. Occupancy is computed from the lots physically in the room, so it rises on intake and falls on dispatch. Every lot gains `volume_m3`, derived from weight ÷ the crop's bulk density (`kg_per_m3`), so heavy potatoes take less space per kg than tomatoes. Intake that does not fit is refused with **409** and a readable reason: *"Not enough space in ROOM-2: the lot needs 375.0 m³, only 50.42 m³ of 80.0 m³ is free."* |
| **API** | `GET /api/rooms` → adds `capacity_m3`, `used_m3`, `available_m3`, `occupancy_pct`, `lot_count`. `POST /api/lots` → may return **409** with `{detail}`. `GET /api/lots`, `GET /api/dispatch-queue` → lots add `volume_m3`. |
| **Screen** | Rooms: a bar per room with used / capacity m³ and %. Intake: free space for the selected room, and the 409 reason in the form. Today: "space left" KPI. |
| **Done check** | Verified live: ROOM-2 went 24.58 → 29.58 m³ when 1200 kg of tomatoes (5.0 m³) was added; 90 t was refused with 409; dispatching a lot freed its volume; occupancy was identical after a restart. |

### TASK-08b — what is inside a room
**Status: API READY · UI READY**

| | |
|---|---|
| **Inputs** | None beyond opening a room card. |
| **Outputs** | The lots physically inside one room, soonest-to-expire first. Each row carries `lot_id, crop, weight_kg, days_in_storage, safe_days_remaining, urgency, status, estimate_unconfirmed`. Uses the **same `IN_STORAGE`/`HELD` rule** as occupancy and `lot_count`, so the list behind "N lots in storage" always matches the number on the card; a dispatched or written-off lot disappears immediately. A lot in a stale room is flagged `estimate_unconfirmed`. |
| **API** | `GET /api/rooms/{room_id}/lots` → FEFO order; unknown room → **404 `NOT_FOUND`**. |
| **Screen** | Each room card has a **"Show lots (N)"** toggle that fetches on demand (the rooms list stays light) and lists `LOT-101 · citrus · 2500 kg / 3.1 d left · WARNING`. |
| **Done check** | Verified live: ROOM-1 returns LOT-101 (3.1 d), LOT-102 (11.4 d), LOT-104 (12.5 d) in that order; the list length equals `lot_count`; `ROOM-NOPE` → 404; dispatching a lot removes it from the list. |

---

### TASK-09 — simulated clock and demo mode
**Status: API READY · UI PENDING**

| | |
|---|---|
| **Inputs** | Demo-only controls: **Advance 6 h** / **Advance 24 h** / custom hours (1–720, forward only). `POST /api/demo/clock {"hours": 24}`. |
| **Outputs** | `GET /api/demo/clock` → `{simulated_now, real_now, offset_hours, lots_updated}`. Advancing re-ages **every lot still in storage**: `days_in_storage` grows, `safe_days_remaining` falls by the same number of whole days, `urgency` is reclassified, and the queue re-orders. 23 h costs nothing; 24 h costs exactly one day. The offset is persisted, so a restart does not silently reset the demo. Dispatched lots are frozen — their numbers are what the certificate records. |
| **API** | `GET /api/demo/clock`, `POST /api/demo/clock`. `POST /api/lots` now stamps `received_at` from the simulated clock. `LotRecord` adds `received_at`. |
| **User-visible change** | **A persistent "Simulated time +2 d" banner whenever `offset_hours > 0`.** This is not decoration: without it the screen shows a future date and a judge will read it as broken or as fake data. With it, the demo is visibly a simulation. |
| **Done check** | Verified live: `+24 h` re-aged all 9 lots, each losing exactly 1.0 day (three were already clamped at 0); `+23 h` changed nothing; offset 47 survived a restart; `-5`, `0` and `9999` hours were refused with 422. |

---

### TASK-10 — demo reset
**Status: API READY · UI PENDING**

| | |
|---|---|
| **Inputs** | **Reset demo** button, guarded by a text field where the operator must type `RESET`. `POST /api/demo/reset {"confirm": "RESET"}`. |
| **Outputs** | One transaction that deletes the demo data and restores the seed: 3 rooms, 9 lots, clock back to today, occupancy back to the seeded values. Response: `{message, rooms_created, lots_created, clock_offset_hours}`. A wrong confirmation is **400** with the expected word, and nothing is deleted. |
| **API** | `POST /api/demo/reset`. |
| **User-visible change** | The demo can be re-run between judge visits without touching files. After reset the screen must reload its data, and the simulated-time banner must disappear (`offset_hours` is 0). |
| **Done check** | Verified live: with 10 lots and the clock at +71 h, `confirm: "reset"` → 400; `confirm: "RESET"` → 200, 9 seed lots `LOT-101…LOT-109`, clock 0, occupancy back to 30.32 / 24.58 / 17.50 m³. |

### TASK-13 — room temperature history and chart
**Status: API READY · UI READY**

| | |
|---|---|
| **Inputs** | `—` for normal use (readings arrive from the simulator or a sensor). The chart always asks for the **last 24 h**; a range selector is P1 polish, not required for the demo. |
| **Outputs** | Every room card shows a **temperature line chart for the last 24 h**, a dashed line at the room's target temperature, and **min / now / max** in °C. The reading count is shown so an empty graph is distinguishable from a flat one. If the request fails, the card says **"History unavailable"** — never a flat line that looks like a healthy room. |
| **API** | `GET /api/rooms/{room_id}/readings?from&to&limit` → oldest first; each point carries `reading_id, room_id, ts, temp_c, humidity_pct, ethylene_ppm, door_open, source`. Filters are inclusive and normalised to UTC; `limit` is 1–5000 (default 500). Unknown room → **404**, bad timestamp or limit → **422**. |
| **User-visible change** | A room now has a past, not just a number. The demo can show "the room held 4 °C all night" instead of asserting it. |
| **Done check** | Verified live: `GET /api/rooms/ROOM-1/readings?limit=2` returns the two newest points, oldest first; an unknown room returns 404; `from=nope` returns 422 with `INVALID_INPUT`. A fresh demo is seeded with a **24 h simulated history** (`source = SIMULATOR`) so the chart is populated on first boot, and **Demo reset** clears the readings and reseeds that history in the same transaction. The chart header states the span it actually covers, so a long-running demo cannot show 2 h under a "24 h" label. |

---

### Slice 1 — `T06–T11, T18` Persistence, three rooms, capacity, clock, seed
**Status: COMPLETE for T06–T11. T18 (room aggregate) is complete except the `status` field, which arrives with T15 (stale sensor).**

| | |
|---|---|
| **Inputs** | Rooms come from the seed, not from the user. Room filter select (`All` + 3 room IDs). `DEMO_MODE` only: **Advance 6 h** button, **Inject excursion** button (room picker), **Reset demo** (typed confirmation). |
| **Outputs** | Three room cards. Each: name, crop, live/stale status, temperature, humidity, **occupancy bar with used / capacity m³ and %**. Occupancy rises when a lot is added and falls on dispatch. Over-capacity intake is refused with a readable reason. After a backend restart, **every lot, order and event is still there** — the screen does not reset. |
| **API** | `GET /api/rooms` (adds `capacity_m3`, `used_m3`, `available_m3`, `occupancy_pct`, `status` ∈ `LIVE/STALE/NO_DATA`), `POST /api/demo/reset`, `POST /api/demo/clock`. |
| **Screen** | Rooms, Today (KPI "Rooms live"). |
| **Done check** | Restart the API → the same three rooms, same occupancy, same lots. |

---

### TASK-12 — telemetry ingestion with validation and a machine key
**Status: API READY · UI PENDING**

| | |
|---|---|
| **Inputs** | No user input. Machine input only: `POST /api/telemetry` with header `X-Telemetry-Key`. Body is sensor fields only: `room_id`, `temp_c`, `humidity_pct`, `ethylene_ppm`, `door_open`. Unknown fields are **rejected**, so the client must send exactly these. |
| **Outputs** | Every sample is stored in a new append-only `reading` table and becomes the room's latest observation. The server stamps the timestamp; a client cannot choose it. The room's `excursion_active` flag is computed from the reading. The built-in simulator and the demo excursion buttons write through the same path, so simulated and measured data have the same shape and differ only in `source`. |
| **API** | `POST /api/telemetry` → **201** `{reading_id, room_id, ts, room_status}`. Errors: **422** invalid/unknown field (`temp_c: Input should be less than or equal to 80`), **404** unknown room, **401** wrong/missing key, **503** no key configured (writes disabled). |
| **Error format change** | **Every error now returns `{code, detail}`**, e.g. `{"code": "NOT_FOUND", "detail": "Unknown room 'ROOM-9'"}`. The UI must render `detail` (a string) and may branch on `code`. It must **not** assume `detail` is a list of Pydantic errors any more. |
| **Health** | `GET /api/health` adds `telemetry_writes`: `enabled` or `disabled`. Never exposes the key. |
| **Screen** | Rooms: the temperature is now the latest stored reading, so it keeps changing while the demo runs. No new screen. |
| **Done check** | Verified live: valid sample → 201 and the room updated; 500 °C → 422; unknown field → 422; unknown room → 404; no key → 401, and with the key unset entirely → 503. 19 readings survived a restart. |

---

### TASK-14 — excursion records
**Status: API READY · UI READY**

| | |
|---|---|
| **Inputs** | No user input. Records are created from readings. Demo only: **Simulate Excursion** opens one, **Reset** closes it. |
| **Outputs** | Each room card shows an **Excursion log**: start time, status (`OPEN` / `CLOSED`), peak temperature, duration, and the life charged. An open event shows "Open since HH:MM"; a closed one shows "N min · peak X °C · charged ≈Y days". An empty log says **"No excursion recorded since this demo started"** — never "all clear". |
| **API** | `GET /api/rooms/{room_id}/excursions?limit=1..200` → newest first; each record carries `excursion_id, room_id, crop, started_at, ended_at, peak_temp_c, duration_min, penalty_days, status`. Unknown room → **404**, bad limit → **422**. An open record has `ended_at: null` and `penalty_days: 0`. |
| **What counts as an excursion** | Temperature more than **1.5 °C above the room target**, ethylene above the room limit, or the door open. One definition shared by the room flag and the record. |
| **User-visible change** | The excursion banner now has a history behind it. The queue is no longer reduced by a penalty charged on every telemetry tick; **the loss is charged once, when the event closes**, from peak and duration. `duration_min = 0` means "under a minute" and the UI prints `<1 min`. |
| **Done check** | Verified live: inject → one `OPEN` record; 70 s later it shows `duration_min: 1, peak 11.5`; reset → `CLOSED`, `ended_at` set, `penalty_days: 0.03`. ROOM-1 lots moved from `1.80 / 0.20 / 2.20 / 0.00` to `1.83 / 0.23 / 2.23 / 0.03` — each charged **once**, not once per reading. Demo reset clears the log. |

---

### TASK-15 — stale sensor
**Status: API READY · UI READY**

| | |
|---|---|
| **Inputs** | No user input. Demo only: **Pause sensor feed (demo)** / **Resume sensor feed** on the Rooms screen. |
| **Outputs** | A room is **`LIVE`**, **`STALE`** or **`NO_DATA`**, computed on every read from the last reading and the clock — never stored. A stale room shows an amber **`STALE`** badge, an amber card border and *"No reading for N min · Inspect room and sensor. The values below are the last known reading."* The navbar shows a rose **Feed Paused** badge while the demo feed is stopped. |
| **API** | `GET /api/rooms` gains `status` (`LIVE`/`STALE`/`NO_DATA`), `stale_for_s`, `stale_after_s`, `expected_interval_s`, `recommended_action`. `GET /api/lots` and `GET /api/dispatch-queue` gain `estimate_unconfirmed: bool` — true for every lot in a stale room. `POST /api/demo/feed {paused: bool}` pauses/resumes the simulated feed; `GET /api/health` gains `simulator_paused`. |
| **The rule** | A room is stale only after **three missed reporting slots** (`stale_after_s = expected_interval_s × 3`, default `15 × 3 = 45 s`), so one late packet is not an alarm. A negative age (clock moved backwards) is clamped to zero. `NO_DATA` (never reported) is **not** the same as `STALE`. |
| **User-visible change** | A dead sensor no longer shows a green `OPTIMAL` badge with its last temperature forever. The room says it is stale, names the action, and every lot it holds is flagged **"estimate unconfirmed · room silent"** in the dispatch queue. A demo reset resumes a paused feed. |
| **Done check** | Verified live: pause → after 58 s all three rooms `STALE` (`stale_for_s` ≥ 45), navbar **Feed Paused**, each card prints *"No reading for N min · Inspect room and sensor"*, 9 of 9 queue lots `estimate_unconfirmed`. Resume → all `LIVE` within one interval, 0 unconfirmed. Reset resumes a paused feed. |

---

### TASK-16 — alert log, acknowledgement and escalation
**Status: API READY · UI READY**

| | |
|---|---|
| **Inputs** | **Acknowledge** on an alert (records the operator name; until hosted auth lands the UI sends a demo supervisor name). Demo only: pause the feed or inject an excursion to raise an alert. |
| **Outputs** | An **Alerts** panel on the Rooms screen: open count, and one row per alert with kind (`SENSOR STALE` / `EXCURSION`), room, message, age ("2 min ago"), the **recommended action**, an **ESCALATED** badge once it waits too long, and an **Acknowledge** button. Empty state: *"No open alerts. A silent sensor or an excursion will appear here for someone to acknowledge."* |
| **API** | `GET /api/alerts?status=open|acknowledged|closed|all&limit=1..200` → newest first; each record carries `alert_id, room_id, kind, subject_ref, message, recommended_action, opened_at, status, acknowledged_by, acknowledged_at, closed_at, close_reason, age_s, escalated, escalation_due_at`. `POST /api/alerts/{id}/ack {actor}` → records who/when; a second ack is **409**, a blank name is **422**, an unknown id is **404**. |
| **Lifecycle** | `OPEN → ACKNOWLEDGED` (a human takes responsibility, once) and `OPEN/ACKNOWLEDGED → CLOSED` (condition over). A **stale-sensor** alert auto-closes when the room reports again; an **excursion** alert stays `OPEN` until acknowledged even after the room recovers (FR-10). `subject_ref` (`stale` / `excursion:<id>`) means acknowledging one excursion does not silence the next. |
| **Escalation** | An unacknowledged alert escalates after **10 real minutes**, derived from `opened_at` and the clock, never stored. Measured on wall time, not the demo's simulated storage clock. |
| **User-visible change** | A dead sensor or an excursion no longer only turns a card amber; it opens a named, timestamped alert with an action for a person, and escalates if nobody responds. Nothing in the panel controls equipment — the action is advice. |
| **Done check** | Verified live: pause → 3 `SENSOR STALE` alerts; ack #1 → `ACKNOWLEDGED` by "Amina K.", a second ack **409**, a blank name **422**; backdate #2 → **ESCALATED** badge; resume → all stale alerts `CLOSED` (*"Room is reporting again"*); inject → one `EXCURSION` alert with peak and action. Demo reset clears the log. |

---

### Slice 2 — `T12–T16` Telemetry, history, excursion records, stale sensor
**Status: COMPLETE — T12, T13, T14, T15, T16 done.**

| | |
|---|---|
| **Inputs** | `—` for normal use (readings arrive from the simulator). Demo only: excursion injection, clock advance. Filter: **time range** (`24 h` / `7 d`) on room detail. |
| **Outputs** | **Temperature/humidity history chart** on room detail (raw points ≤ 24 h, hourly means beyond). **Excursion records list**: started, ended, peak temp, duration, status (`open`/`closed`). **Stale badge**: "Stale — inspect", with "no reading for N s" and a recommended action. A stale room's lots are marked **"estimate unconfirmed"**. |
| **API** | `GET /api/rooms/{id}/readings?from&to`, `GET /api/rooms/{id}/excursions`, `GET /api/rooms` (status), `GET /api/alerts?status=open`. |
| **Screen** | Room detail (new), Rooms, Today (Needs attention). |
| **Done check** | Inject +8 °C for 3 simulated hours → one excursion record with start, end, peak, duration. Stop telemetry → room goes stale, lots say unconfirmed. |

---

### Slice 3 — `T19–T22` Remaining life, explanation, status classes, queue
**Status: PLANNED**

| | |
|---|---|
| **Inputs** | **Transit hours** number field (1–72, default 18) — the one real decision input on the queue. Sort is automatic; no manual reorder. |
| **Outputs** | Ranked queue: rank, lot, crop, **remaining days**, status (`OK/Warning/Critical/Expired`), value DZD, and a **"Why"** expander showing the five components: base life − quality − delay − storage − temperature = remaining. Components are shown to 1 decimal and **sum to the displayed total**. Changing transit hours re-classes rows without a reload. Expired lots appear blocked, with "write off" as the only action. |
| **API** | `GET /api/queue?transit_h=`, `GET /api/lots/{id}` (adds `components`, `status_class`, `blocked_reason`), `GET /api/crops`. |
| **Screen** | Dispatch queue, Today (Next to ship, Lots at risk). |
| **Done check** | Lowest remaining life is rank 1. "Why" components sum to the total within 0.1. 18 → 48 h moves at least one row between classes. |

---

### Slice 4 — `T24, T27, T30–T32` Intake, event timeline, write-off and loss
**Status: PLANNED**

| | |
|---|---|
| **Inputs** | **Intake form:** crop (select), room (select), supplier code, weight kg (> 0), value DZD, harvest date (not future), pre-arrival delay hours (0–72), intake score (0.5–1.0). **Write-off form:** kg (> 0, ≤ remaining), reason (select + free text), confirmation. |
| **Outputs** | On intake: the lot is created with a computed `volume_m3`, an initial remaining life and its five components, and the room's occupancy **increases**. On lot detail: an **ordered event timeline** (received, grade, moved, excursion, held, proposed, approved, written off) with actor and time. On write-off: stock falls, **cumulative loss (kg and DZD) increases**, a loss-reason breakdown appears, and the lot becomes `WRITTEN_OFF`. Invalid input shows a field-level message, never a silent failure. |
| **API** | `POST /api/lots`, `GET /api/lots/{id}` (adds `events`), `POST /api/lots/{id}/writeoff`, `GET /api/losses`. |
| **Screen** | Intake, Lot detail (new), Proof (losses). |
| **Done check** | Create a lot → occupancy rises, timeline has one event. Write off → loss total rises, lot is gone from the queue. |

---

### TASK-29 / TASK-30 — hold, release and write-off
**Status: API READY · UI READY** (T29 is P1 but the UI exposed the buttons, so it is implemented rather than faked)

| | |
|---|---|
| **Inputs** | **Hold:** a reason (required) on a lot in storage. **Release:** one click on a held lot. **Write-off:** kg (> 0, ≤ current weight) and a reason. |
| **Outputs** | Hold moves the lot `IN_STORAGE → HELD`: it stays in its room and still counts toward occupancy, but leaves the dispatch queue and cannot be proposed. Release returns it to `IN_STORAGE`. Write-off records an **append-only** `write_off` row (kg, value, reason, actor, time), reduces the lot's weight/value, and marks the lot `WRITTEN_OFF` when the whole lot is discarded. The lot detail timeline shows the hold with its reason. |
| **API** | `POST /api/lots/{id}/hold {reason, actor}` → **200** with the updated lot, **409** if not `IN_STORAGE`, **422** without a reason. `POST /api/lots/{id}/release {actor}` → **200**, **409** if not `HELD`. `POST /api/lots/{id}/write-off {kg, reason, actor}` → **200**, **409** if dispatched/written off, **422** if kg ≤ 0, kg > weight, or no reason. |
| **Rules** | Dispatched and written-off lots are frozen. A partial write-off keeps the lot `IN_STORAGE` and reduces weight/value proportionally; a full write-off frees the room. Every write-off is recorded, never overwritten, so cumulative loss can be recomputed. |
| **Done check** | Verified live: hold LOT-101 → `HELD`, absent from the queue, room `lot_count` unchanged; proposing it → **409**; release → `IN_STORAGE`; write off 10 kg → weight 2500→2490, value falls; write off > weight → **422**. |

---

### TASK-34 / TASK-36 — pending order and named approval
**Status: API READY · UI READY** (certificate, QR and SHA-256 are T41/T42/T46)

| | |
|---|---|
| **Inputs** | **Propose:** tick lots in the queue (expired and held lots are blocked), then buyer, truck, planned date and transit hours; the proposer name is shown. **Approve:** one click as the named manager. **Reject:** a required reason. |
| **Outputs** | Proposing creates an order in `PENDING` and **moves no lot** — lots stay `IN_STORAGE` and stay in the queue. Approving moves the lots to `DISPATCHED` atomically, records approver + timestamp, and they leave the queue; the order moves to **Recent Decisions**. Rejecting records who/why and moves nothing. A second approve/reject is **409**; an anonymous approve is **403**. |
| **API** | `GET /api/orders?status=pending|approved|rejected|all` → newest first; each record carries `order_id, lot_ids, buyer_code, truck, planned_date, transit_h, status, proposed_by, proposed_at, approved_by/at, rejected_by/at/reason, lots[]`. `POST /api/orders {lot_ids, buyer_code, truck, planned_date, transit_h, proposed_by}` → **201 PENDING**. `POST /api/orders/{id}/approve {actor}` → **403** anonymous, **409** if not pending or a lot moved since the proposal, **200** otherwise. `POST /api/orders/{id}/reject {actor, reason}` → **422** without a reason, **403** anonymous. |
| **Rules** | A lot that is `HELD`, not `IN_STORAGE`, or has **no remaining shelf life** is refused at proposal (409). Approval re-checks every lot inside the transaction before moving any, so a stale lot in a multi-lot order refuses the whole order rather than half-dispatching it (FR-21, and the seam T40 builds on). The old direct `POST /lots/{id}/dispatch` route is **removed**: approval is the only way a lot leaves storage (FR-18). |
| **User-visible change** | Dispatch is now two steps a human cannot skip: propose, then a named manager approves. Nothing leaves the store on a single click, and the log says who approved what and when. |
| **Done check** | Verified live: propose LOT-103 + LOT-101 → `PENDING`, both still `IN_STORAGE` and still in the queue; anonymous approve → **403**; named approve → both `DISPATCHED`, queue 9→8; second approve → **409**; reject blank reason → **422**, with reason → `REJECTED`, lot unchanged; a lot dispatched by another order then approved → **409** stale. |

---

### Slice 5 — `T34–T43` Human-approved dispatch, certificate, QR
**Status: PARTIAL — T34, T36 done. Certificate, QR, SHA-256 (T41, T42, T46) pending.**

| | |
|---|---|
| **Inputs** | **Proposal form:** lot selection (must be the FEFO head, or a mandatory **out-of-order reason**), buyer code, truck, planned date, transit hours. **Approval:** a named manager clicks **Approve** (no body — the approver is the session user). **Reject:** reason required. |
| **Outputs** | After proposing: an order in `PENDING`, and **no lot changes state** — lots stay in storage and stay in the queue. After approval: the lots leave the queue, the order shows `APPROVED` with the **approver's name and timestamp**, and a **loading certificate** is issued with a **SHA-256 hash** and a **QR code** that opens a verification page showing the same hash. A clerk sees the Approve button disabled with "managers only"; anonymous users are sent to sign-in. Approving an already-approved order shows the existing certificate, not a second one. |
| **API** | `POST /api/orders`, `POST /api/orders/{id}/approve`, `POST /api/orders/{id}/reject`, `GET /api/orders/{id}`, `GET /api/certificates/{id}`, `GET /api/verify/{sha256}`. |
| **Screen** | Dispatch queue, Order detail (new), Certificate (new). |
| **Done check** | Proposal leaves every lot `IN_STORAGE`. Clerk → 403. Manager → 200 + certificate. QR resolves to matching hash. |

---

### Slice 6 — `T47–T50` Corrected benchmark
**Status: PLANNED**

| | |
|---|---|
| **Inputs** | Scenario select (A–E), **seed** number field (prefilled with the stored seed, editable), sample size. |
| **Outputs** | A table of **FIFO vs static FEFO vs dynamic FEFO** with **mean loss %, 95% confidence interval, and win/tie/lose counts** across seeds, plus the held-out pair-order accuracy. The seed is printed and re-running it reproduces the same table. A visible honesty note: *"truth and model come from the same synthetic generator; this does not prove field accuracy."* The old `25.75% / 17.17% / 3.86%` figures are **removed from the UI**. |
| **API** | `GET /api/benchmark?seed=`, `GET /api/benchmark/holdout`. |
| **Screen** | Proof. |
| **Done check** | Re-run with the printed seed → identical table. No old figure anywhere in the UI. |

---

### Slice 7 — `T51–T57` Router, Today page, offline fallback
**Status: PLANNED**

| | |
|---|---|
| **Inputs** | **Transit hours** (1–72, default 18), **room filter**, **Refresh**, **Acknowledge** (alert), **Why ▸** expander, demo controls (hidden unless `DEMO_MODE`). Offline: **Retry connection**. |
| **Outputs** | A real Router with deep links (`/`, `/rooms`, `/queue`, `/lots/:id`, `/intake`, `/proof`). Today page: KPI strip (rooms live, lots at risk, value at risk, next dispatch), room cards, needs-attention list, top-3 to ship. **If the API is down:** a persistent banner **"Offline dataset — not live data"**, the bundled dataset renders read-only, and **every write action is disabled**. Never shows stale live data labelled as live. |
| **API** | `GET /api/health` (2 s timeout on load and focus), plus every endpoint above. |
| **Screen** | All. |
| **Done check** | Stop the API → banner appears, data still renders, approve/write-off disabled. 360 px width → no horizontal scroll. |

---

## 3. Input register (every user input in the product)

One row per input, so validation is not invented twice.

| Screen | Input | Type | Constraint | Default | Required |
|---|---|---|---|---|---|
| Queue / Today | Transit hours | number | 1–72, integer | 18 | yes |
| Today / Rooms | Room filter | select | 3 room IDs + All | All | no |
| Room detail | Time range | select | 24 h / 7 d | 24 h | no |
| Intake | Crop | select | crop profile keys | — | yes |
| Intake | Room | select | existing rooms with free capacity | — | yes |
| Intake | Supplier code | text | ≤ 32 chars | — | yes |
| Intake | Weight kg | number | > 0 | — | yes |
| Intake | Value DZD | number | ≥ 0 | — | yes |
| Intake | Harvest date | date | not in the future | — | yes |
| Intake | Pre-arrival delay h | number | 0–72 | 2 | yes |
| Intake | Intake score | slider | 0.5–1.0 | 0.9 | yes |
| Write-off | Quantity kg | number | > 0, ≤ remaining | — | yes |
| Write-off | Reason | select + text | from fixed list | — | yes |
| Proposal | Lots | multi-select | queue candidates only | FEFO head | yes |
| Proposal | Out-of-order reason | text | required if not FEFO head | — | conditional |
| Proposal | Buyer code | text | ≤ 32 chars | — | yes |
| Proposal | Truck | text | ≤ 16 chars | — | yes |
| Proposal | Planned date | date | not in the past | today+1 | yes |
| Reject | Reason | text | ≤ 200 chars | — | yes |
| Benchmark | Seed | number | ≥ 1 | stored seed | yes |
| Benchmark | Scenario | select | A–E | A | yes |

---

## 4. Output register (what the user gains, per feature)

| Feature | The user now knows |
|---|---|
| Three rooms + capacity | Which rooms exist, how full they are, how much space is left |
| Temperature history | Whether the room held its range, and for how long |
| Excursion records | When it went out of range, how far, how long |
| Stale sensor | That a room is unmonitored right now and needs a human |
| Remaining life | How long each lot is commercially sellable |
| Explanation | **Why** that number is what it is — which cost the most life |
| FEFO queue | Which lot to ship first, and why not the others |
| Human approval | Who authorized the dispatch, and when |
| Timeline | The full, ordered history of a lot |
| Persistence | Nothing is lost when the server restarts |
| Write-off / loss | What was lost, in kg and DZD, and why |
| Benchmark | Whether temperature-aware dispatch actually beats FIFO |
| Offline fallback | The demo still shows something honest when the network fails |

---

## 5. Change log

| Date | Task | Change |
|---|---|---|
| 2026-12-04 | TASK-03 | Control path removed. Rooms screen is read-only; relay fields gone from API. |
| 2026-12-04 | TASK-04 | Simulator is the default source. MQTT is opt-in and private; `/api/health` adds `telemetry_source`. |
| 2026-12-04 | TASK-06 | SQLite persistence. Data survives a restart; `/api/health` adds `database`. |
| 2026-12-04 | TASK-08 | Three rooms with `capacity_m3`; occupancy derived from lots; over-capacity intake is 409. |
| 2026-12-04 | TASK-09 | Simulated clock: lots carry `received_at`, 24 h costs one day, offset persists, demo banner required. |
| 2026-12-04 | TASK-10 | Demo reset: one transaction restores the seed and today's clock; wrong confirmation is refused. |
| 2026-12-04 | TASK-12 | Telemetry ingest + `reading` table; machine key; every error is now `{code, detail}`. |
| 2026-12-04 | TASK-13 | Reading history: `GET /rooms/{id}/readings`; each room card gains a 24 h temperature chart; seeded backfill labelled `SIMULATOR`. |
| 2026-12-04 | TASK-14 | Excursion records: `GET /rooms/{id}/excursions`, open/close lifecycle, one life charge per event instead of per reading; each room card gains an excursion log. |
| 2026-12-04 | TASK-15 | Stale sensor: rooms report `LIVE`/`STALE`/`NO_DATA` derived from the last reading; stale lots are `estimate_unconfirmed`; demo can pause the feed. |
| 2026-12-04 | TASK-16 | Alert log: `GET /alerts`, `POST /alerts/{id}/ack`; stale alerts auto-close on recovery, excursion alerts stay open until acked; derived escalation after 10 min; Alerts panel on Rooms. |
| 2026-12-04 | TASK-34/36 | Dispatch orders: propose (`PENDING`, moves no lot) then named approve/reject; expired, held and stale lots refused; direct `/lots/{id}/dispatch` removed. |
| 2026-12-04 | TASK-08 | `GET /rooms` adds derived `lot_count`; each room card shows "N lots in storage · used / capacity m³". |
| 2026-12-04 | TASK-08b | `GET /rooms/{id}/lots` lists the lots physically in a room (FEFO); each room card gains a "Show lots (N)" toggle. |
| 2026-12-04 | — | Frontend replaced with the `feat/frontend` dashboard (Today/Rooms/Queue/Lot/Orders). Dispatch now goes through the real `/api/orders` propose → named-approve flow instead of the removed direct `/lots/{id}/dispatch`. |
| 2026-12-04 | TASK-29/30 | Lot lifecycle made real: `POST /lots/{id}/hold|release|write-off`. Hold quarantines (still in room, out of queue), write-off is append-only and reduces weight/value, dispatched/written-off lots are frozen. The lot timeline is labelled as derived (the hash chain is T27/28). Certificate panel no longer shows a fake QR or "Verified"; receipt is labelled session-only (T45). |
| 2026-12-04 | — | Frontend test suite (Vitest, 21 tests) pins the shelf-life math and the UI→backend URL/payload contract. |
| 2026-12-04 | — | File created. Slices 1–7 seeded as PLANNED. |
