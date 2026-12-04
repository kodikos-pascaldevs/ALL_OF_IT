# SmartStock Agro — Implementation Audit

**Audit date:** Friday 4 December 2026
**Repository:** `/home/ilyes/Desktop/smartstock /ALL_OF_IT/KODIKOS`
**Baseline commit:** `acf11a8 init` (single commit)
**Method:** read every backend, frontend, simulation and firmware source file; ran the simulation; inspected the Git index. The FastAPI app was **not booted** because `fastapi`, `uvicorn`, `paho-mqtt` and `pydantic` are not installed in this environment. Runtime claims are marked **NOT VERIFIED**.
**Source of requirements:** `docs/SPECIFICATION.md` (sections 1–16, FR-01…FR-37, NFR-01…NFR-19), now rebuilt in correct order from the imported files.

---

## 1. Verdict

The repository is a **working demonstration prototype**, not a partial product.

- 11 API endpoints, 4 screens, a 2.5-second simulator, an optional MQTT bridge, an ESP32/Wokwi sketch, and a reproducible 50-lot benchmark exist.
- All state is in Python dictionaries and lists. Restarting the server loses every lot.
- The product spine required by the specification — pending order → named approval → certificate → receipt → audit — does not exist.
- The refrigeration-control endpoint and the auto-switching relay firmware directly violate FR-11 and the Pool 3 scope.
- There are **zero automated tests**, while NFR-16 requires at least 15.

### Functional requirement score

| Status | Count | Requirements |
|---|---:|---|
| COMPLETE | 0 | — |
| PARTIAL | 6 | FR-01, FR-06, FR-12, FR-15, FR-16, FR-30 |
| BROKEN | 9 | FR-04, FR-08, FR-11, FR-13, FR-17, FR-23, FR-28, FR-33, FR-35 |
| MISSING | 22 | FR-02, FR-03, FR-05, FR-07, FR-09, FR-10, FR-14, FR-18, FR-19, FR-20, FR-21, FR-22, FR-24, FR-25, FR-26, FR-27, FR-29, FR-31, FR-32, FR-34, FR-36, FR-37 |
| NOT VERIFIED | 0 | — |
| **Total** | **37** | |

---

## 2. Functional requirements — row by row

Columns are deliberate: `ID | Requirement | Status | Evidence (file:line) | Gap against the acceptance test`.

| ID | Requirement (short) | Status | Evidence (file:line) | Gap against the acceptance test |
|---|---|---|---|---|
| FR-01 | Lot intake: crop, room, supplier code, kg, DZD, harvest date, delay | PARTIAL | `backend/main.py:220-229` (`create_lot`); `backend/models.py:31-38` (`LotCreate`); `backend/fefo_engine.py:108-120` (`build_new_lot`) | No harvest date. Value is derived from a hardcoded price, not entered. Unknown crop silently falls back to Citrus (`fefo_engine.py:109`). No 2-second queue assertion, no automated test. |
| FR-02 | Assisted grading; override requires a reason | MISSING | Only a manual `intake_quality_score` slider: `backend/models.py:36`; `frontend/src/pages/IntakePage.jsx` | No suggestion endpoint, no suggested grade, no override reason, no timeline entry. |
| FR-03 | Unique lot ID and printable QR label | MISSING | Lot IDs are generated at `backend/fefo_engine.py:109`; no label route | No QR generation, no printable label, no scan target. |
| FR-04 | Multiple rooms with capacity (m³ or slots) and live occupancy | BROKEN | `backend/fefo_engine.py:54-75` (`create_initial_rooms`) returns **only ROOM-1**; `backend/models.py:5-21` (`RoomState`) has no capacity field | UI and simulator copy reference ROOM-2/ROOM-3, but those rooms do not exist. No m³, no used/available, no occupancy percentage. |
| FR-05 | Predicted occupancy for 7 days | MISSING | No route, no calculation | — |
| FR-06 | Telemetry ingestion, validated and timestamped | PARTIAL | `backend/main.py:57-83` (`handle_wokwi_telemetry`); `backend/main.py:86-114` (`simulator_loop`); `backend/mqtt_bridge.py:39-51` | No `POST /telemetry`; values are cast with `float()` but no range check; a 500 °C reading would be accepted. Timestamp is server time, not payload time. No machine key. |
| FR-07 | Room history log, filterable by range | MISSING | Only latest values in `RoomState` (`backend/models.py:5-21`); `frontend/src/pages/RoomsPage.jsx` | No reading table, no time series, no `from`/`to` filter, no chart. |
| FR-08 | Excursion detection with start, end, peak, duration | BROKEN | `backend/main.py:36-54` (`apply_excursion_to_room_lots`); `backend/models.py:20` (`excursion_active` boolean) | A boolean is not a record. Penalty is applied every 2.5-second tick, not per simulated hour (`main.py:45-48`), so a one-minute demo excursion can erase many days. No start, end, peak, or duration. |
| FR-09 | Stale-sensor detection and pessimistic aging | MISSING | `backend/main.py:31` keeps `last_wokwi_seen` only for ROOM-1; no STALE state | No three-interval check, no STALE room status, no "inspect room" flag, no pessimistic aging. |
| FR-10 | Alert log, acknowledgement, escalation, outbox | MISSING | `backend/main.py:30` declares `alerts: List[dict] = []` and never writes it | No alert creation, no ack, no who/when, no escalation, no simulated outbox. |
| FR-11 | Recommended human action; no control command | BROKEN | `backend/main.py:154-172` (`POST /api/rooms/{id}/command`); `backend/mqtt_bridge.py:35-38` (`publish_command`); `backend/models.py:24-28` (`RoomCommand`); `iot_wokwi/src/main.cpp:124-129` auto-switches relays | The API accepts cooling, ventilation, target temperature and manual override; the firmware drives relay pins. This is a direct violation and must be deleted, not hidden. |
| FR-12 | Crop profiles as editable data with a source note | PARTIAL | `backend/fefo_engine.py:5-24` (`CROP_PROFILES` hardcoded); `backend/main.py:259-261` (`GET /api/crops`) | Read-only dictionary. No `source_note`, no `PUT`, no persistence, no editable range that changes excursion thresholds. |
| FR-13 | Remaining safe days recomputed from the temperature log on the simulated clock | BROKEN | `backend/fefo_engine.py:31-43` (`compute_safe_days`); `backend/main.py:28-30`; no clock | `days_in_storage` is never incremented, so lots never age naturally. Temperature history is not used; only the per-tick penalty is subtracted. |
| FR-14 | Explanation: days lost to delay, storage, excursion, quality | MISSING | `compute_safe_days` returns one float (`fefo_engine.py:31-43`) | No component breakdown, no explanation API, no UI. |
| FR-15 | Status classes OK / WARNING / CRITICAL / EXPIRED with transit margin | PARTIAL | `backend/fefo_engine.py:46-51` (`classify_urgency`) | Returns only CRITICAL / WARNING / SAFE. No OK or EXPIRED, no transit time, no market-margin rule. |
| FR-16 | Ranked queue by remaining life, value and room; tie by higher value | PARTIAL | `backend/main.py:208-212` (`get_dispatch_queue`) | Sorts by `safe_days_remaining` then value; no status class, no transit margin, no room display contract, and the underlying `safe_days` is stale because aging is broken. |
| FR-17 | Dispatch proposal in PENDING; moves no lot | BROKEN | `backend/main.py:231-244` (`dispatch_lot`) | Dispatch is immediate: it sets `status = "DISPATCHED"` and `dispatched_at`. There is no order entity, no PENDING state, and no proposal step. |
| FR-18 | Approval by a named signed-in user; approval writes audit | MISSING | `backend/main.py:231` dispatch is unauthenticated; no auth middleware | No sign-in, no approver identity, no role check, no audit event. |
| FR-19 | Hold/quarantine with reason; release by manager | MISSING | Lot status only `IN_STORAGE` / `DISPATCHED` (`backend/models.py:52-54`) | No HELD state, no hold reason, no release, no permission. |
| FR-20 | Out-of-order dispatch requires a typed reason | MISSING | `backend/main.py:208-212`; no order model | No skipped-lot detection, no reason field, no certificate text. |
| FR-21 | EXPIRED lot cannot be dispatched; write-off only | MISSING | No EXPIRED state; `backend/main.py:231-244` dispatches any non-dispatched lot | Expired lots can be dispatched. No write-off path. |
| FR-22 | Per-lot timeline of all events | MISSING | No event table or list; `backend/main.py:28-30` | No intake, grade, move, excursion, hold, dispatch or receipt history. |
| FR-23 | Loading certificate PDF with lot, grade, storage summary, excursions, approver, SHA-256, QR | BROKEN | `backend/main.py:240-242` returns the string `CERT-DZ-{lot_id}` | No PDF, no snapshot, no SHA-256, no QR, no approver, no storage summary. |
| FR-24 | Public read-only verification by hash | MISSING | No route | — |
| FR-25 | Receiver acknowledgement closes custody | MISSING | No route, no custody state | — |
| FR-26 | EPCIS 2.0 JSON export | MISSING | No route | — |
| FR-27 | Write-off record with kg, DZD, reason, date and cumulative loss | MISSING | No `loss_record`; no route | — |
| FR-28 | Value at risk shown separately from value saved | BROKEN | `frontend/src/pages/DispatchPage.jsx:21-23` and `:40-43` | The UI sums every non-SAFE lot and labels it **"Value Protected by FEFO Action"**. That is value **at risk**, not value saved. There is no FIFO replay and no saved figure. |
| FR-29 | ROI calculator with manager-supplied inputs | MISSING | No route, no screen | — |
| FR-30 | Benchmark: FIFO, static FEFO, model; mean loss and 95% interval over many worlds | PARTIAL | `simulation/fefo_vs_fifo_sim.py`; `backend/main.py:247-257` (`GET /api/benchmark`); `frontend/src/pages/BenchmarkPage.jsx` | Only ADHOC / FIFO / DYNAMIC_FEFO, 50 lots, one seed, no static FEFO, no 95% interval, no 1,000 worlds. The old numbers are explicitly superseded by `SPECIFICATION.md` §10 and must not be mixed with the new benchmark. |
| FR-31 | Held-out ordering test against hidden ground truth | MISSING | No script, no route | — |
| FR-32 | Persistent storage and tamper-evident audit of every state change | MISSING | `backend/main.py:28-30` (in-memory dicts/lists); no database, no event log | Restart loses all lots. No hash chain, no `/audit/verify`. |
| FR-33 | Seed and reset the demo dataset in one action | BROKEN | `backend/main.py:192-206` (`reset_room`) | Only resets one room's sensors. No global reseed, no deterministic dataset, no persisted seed. |
| FR-34 | Anonymised evidence log with export | MISSING | `docs/evidence/PROBLEM_STUDY_AND_EVIDENCE.md` is a static document | No entry form, no API, no export, no required fields. |
| FR-35 | Offline fallback with a labelled dataset | BROKEN | `frontend/src/api/coldchain.js:4` (`USE_MOCK = false`); `frontend/src/hooks/useColdChain.js:20` (`error` state) | When the API is down the UI shows an error, not a labelled dataset. Approvals are not disabled because there are none. |
| FR-36 | Roles from a hosted auth provider; no custom login | MISSING | No auth code anywhere in `backend/` or `frontend/src/` | No hosted provider, no token verification, no role guard. |
| FR-37 | French and Arabic labels, RTL for Arabic | MISSING | No i18n resources, no toggle | — |

---

## 3. Non-functional requirements

| ID | Requirement (short) | Status | Evidence / reason |
|---|---|---|---|
| NFR-01 | Queue for 500 lots < 500 ms p95 | NOT VERIFIED | No load script; API could not be booted here. Current queue is an O(n log n) sort over an in-memory list (`main.py:208-212`), but no measurement exists. |
| NFR-02 | Telemetry to visible update < 3 s | NOT VERIFIED | Poll interval is 2.5 s (`frontend/src/hooks/useColdChain.js:14,52`), but no timestamp-diff test exists. |
| NFR-03 | Certificate PDF < 5 s | MISSING | No PDF exists. |
| NFR-04 | 20 rooms, 5,000 lots, reading every 15 s | MISSING | One room; in-memory lists; no load test. |
| NFR-05 | No data loss on restart | MISSING | All state is in memory (`main.py:28-30`). |
| NFR-06 | Silent sensors detected, never treated as normal | MISSING | No stale state or pessimistic aging. |
| NFR-07 | UI renders from offline dataset if API/broker down | BROKEN | `USE_MOCK = false` (`coldchain.js:4`); hook sets an error string. |
| NFR-08 | TLS, secrets only in env, no public broker | BROKEN | Public `broker.hivemq.com:1883` without TLS or auth (`mqtt_bridge.py:8-11`); CORS `allow_origins=["*"]` (`main.py:131-136`); `frontend/.env` is tracked. |
| NFR-09 | Server-side validation, ranges, unknown fields rejected | PARTIAL | Pydantic models validate weight and score (`models.py:31-38`), but telemetry uses raw `float()` casts and room IDs are unchecked. |
| NFR-10 | Every state change attributed and hash-chained | MISSING | No actor identity and no event log. |
| NFR-11 | No real personal or company data | PARTIAL | Demo suppliers are plausible real-sounding names ("Ferme Boufarik", "Coopérative Blida") in `fefo_engine.py:79-82`; must become codes. |
| NFR-12 | Explainable life; constants sourced or marked estimate | MISSING | One number, no breakdown; constants have no source note (`fefo_engine.py:5-24`). |
| NFR-13 | Intake < 60 s; approval ≤ 3 clicks | NOT VERIFIED | Intake exists; approval does not. No timed trial. |
| NFR-14 | 360 px phone and desktop; 44 px targets | NOT VERIFIED | Tailwind layout exists; no device test, no touch-target audit. |
| NFR-15 | FR/AR resource files and locale formatting | MISSING | — |
| NFR-16 | One command start; README ≤ 5 steps; ≥ 15 tests | MISSING | No root README, no one-command run, **zero tests** (`find` found no `test_*` / `*.test.*`). |
| NFR-17 | Deterministic benchmark and demo data from a stored seed | PARTIAL | Simulation uses `random.Random(42)`; the API re-generates on each call and does not store the seed (`main.py:247-257`). |
| NFR-18 | Declare boilerplate/AI code; source every figure | MISSING | No README declaration; `docs/reference/` has sources but the deck figures are not registered. |
| NFR-19 | Docker Compose or documented local setup; no paid services | MISSING | No Dockerfile, no compose file, no setup README. |

---

## 4. What actually works (verified or code-confirmed)

| Capability | Status | Evidence |
|---|---|---|
| FastAPI app with 11 routes | COMPLETE (code) | `backend/main.py:139-261` |
| Pydantic request/response models | COMPLETE | `backend/models.py:5-54` |
| Four React screens | COMPLETE (code) | `frontend/src/pages/{Rooms,Dispatch,Intake,Benchmark}Page.jsx` |
| 2.5-second polling hook | COMPLETE | `frontend/src/hooks/useColdChain.js:14,52` |
| Python telemetry simulator | PARTIAL | `backend/main.py:86-114`; mutates rooms and applies penalties, but no validation and no clock |
| Optional MQTT bridge | COMPLETE (insecure) | `backend/mqtt_bridge.py:8-58`; public broker, no TLS/auth |
| ESP32/Wokwi firmware | COMPLETE (out of scope) | `iot_wokwi/src/main.cpp`; reads DHT22, publishes telemetry, drives relays |
| 50-lot benchmark script | COMPLETE and reproduced | `simulation/fefo_vs_fifo_sim.py`; ran it: ADHOC 25.75% / 3,652,500 DZD, FIFO 17.17% / 2,275,000 DZD, DYNAMIC_FEFO 3.86% / 432,500 DZD, saved vs FIFO 1,842,500 DZD |
| Backend syntax | COMPLETE | `python3 -m py_compile` passed on all backend modules |
| Backend runtime | NOT VERIFIED | Dependencies are not installed in this environment |

---

## 5. Critical defects (fix before any feature work)

| # | Defect | Evidence | Why it matters |
|---|---|---|---|
| 1 | Refrigeration-control endpoint and relay commands | `main.py:154-172`; `mqtt_bridge.py:35-38`; `models.py:24-28`; `main.cpp:124-129` | Violates FR-11 and Pool 3 out-of-scope. A judge can disqualify the product for controlling equipment. |
| 2 | Immediate dispatch mutates the lot | `main.py:231-244` | Violates FR-17/FR-18: no pending proposal, no named human approval. |
| 3 | Fake certificate | `main.py:240-242` | Returns a string; no PDF, hash, QR or snapshot. FR-23 fails outright. |
| 4 | Value metric is inverted | `DispatchPage.jsx:21-23,40-43` | Shows value at risk as "Value Protected". Misleads judges and the business case. |
| 5 | Aging never happens | `fefo_engine.py:31-43`; `main.py:28-30` | `days_in_storage` never increments; remaining life is static. FR-13 fails. |
| 6 | Excursion penalty per tick | `main.py:36-54` | A short demo excursion can erase many days; results are not time-based. FR-08 fails. |
| 7 | Only one room exists | `fefo_engine.py:54-75` | UI copy references three rooms; FR-04 fails. |
| 8 | Public MQTT broker, no TLS/auth | `mqtt_bridge.py:8-11` | Violates NFR-08; anyone can inject fake telemetry or commands. |
| 9 | CORS wildcard | `main.py:131-136` | Any origin can call the API. |
| 10 | No persistence, no audit, no tests | `main.py:28-30`; repo scan | FR-32, NFR-05, NFR-10, NFR-16 fail. |
| 11 | Tracked generated files and `.env` | Git index: 6,573 `node_modules`, 295 `.pio`, 3 `dist`, 5 `__pycache__`, `frontend/.env` | Explicit submission-checklist failure; bloats the repo and risks secret exposure. |
| 12 | "AI vs FIFO" claims | `Navbar.jsx:8`; `BenchmarkPage.jsx:9` | Specification §10 says it is not machine learning. Integrity-penalty risk. |

---

## 6. Repository hygiene and security

| Check | Result | Evidence |
|---|---|---|
| Tracked files | 6,916 | `git ls-files | wc -l` |
| `node_modules` tracked | 6,573 | `git ls-files | grep -c node_modules` |
| `.pio` build artifacts tracked | 295 | `git ls-files | grep -c '.pio/'` |
| `frontend/dist` tracked | 3 | `git ls-files | grep -c 'frontend/dist/'` |
| `__pycache__` tracked | 5 | `git ls-files | grep -c __pycache__` |
| `.gitignore` | Absent at repo root, `KODIKOS/`, and `backend/` | `ls` returned "No such file" |
| Root README / LICENSE | Absent | Directory listing |
| `frontend/.env` tracked | Yes; contains only `VITE_API_BASE_URL`, no secret value, but must still be untracked | `git show HEAD:KODIKOS/frontend/.env` |
| Automated tests | None | `find` found no `test_*`, `*_test.py`, `*.test.*`, `*.spec.*` |
| Secrets in source | No API key found; public broker and wildcard CORS are the security issues | Source scan |

---

## 7. Pool 3 / Kodikos compliance

| Rule | Status | Evidence |
|---|---|---|
| Decision support, not refrigeration control | **BROKEN** | Control endpoint and relay firmware exist. |
| No custom authentication | **BROKEN / MISSING** | There is no authentication at all, custom or hosted. Hosted auth must be added; do not build passwords. |
| Human controls consequential steps | **BROKEN** | Dispatch is one unauthenticated click. |
| Synthetic or anonymised data only | PARTIAL | Data is synthetic, but supplier names look real; convert to codes. |
| No food-safety certification claim | **AT RISK** | "Certificate" currently means a text string; the UI must state it is a loading record, not a safety certificate. |
| No pesticide testing / marketplace / chatbot / hardware dependency | COMPLIANT | None of these are product features; Wokwi is optional. |
| Honest AI claim | **BROKEN** | "AI vs FIFO Proof" labels. |

---

## 8. Evidence commands

Reproduce the audit:

```bash
cd "KODIKOS"
git ls-files | wc -l
git ls-files | grep -c node_modules
grep -n "@app\." backend/main.py
grep -n "^def \|^async def " backend/main.py backend/fefo_engine.py
grep -n "USE_MOCK" frontend/src/api/coldchain.js
grep -n "Value Protected" frontend/src/pages/DispatchPage.jsx
grep -n "broker.hivemq.com\|MQTT_PORT" backend/mqtt_bridge.py
grep -rn "AI vs FIFO" frontend/src
python3 simulation/fefo_vs_fifo_sim.py
python3 -m py_compile backend/*.py
```

---

## 9. Limits of this audit

- The API was not executed, so request/response behaviour is inferred from source, not observed.
- The specification was imported from `SPECIFICATION.md` after it was found empty; the raw imported copy is in `docs/_archive/SPECIFICATION.raw.md`. Every FR/NFR claim above is traceable to the rebuilt specification.
- No customer calls, quotes, or commitments have been verified. The evidence log is empty by design.
- "COMPLETE" means the code path exists and matches the requirement's shape; it does not mean the acceptance test has passed unless stated.
