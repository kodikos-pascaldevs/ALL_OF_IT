# SmartStock Agro — Implementation Roadmap

**Plan date:** Friday 4 December 2026
**Deadline:** Saturday 5 December 2026, 08:00 — feature freeze 01:00, submit 07:00.
**Rule:** implement only the task the user names (`IMPLEMENT TASK-XX`). One task, its test, run, report, stop.
**Frontend rule:** after any backend task that changes an API shape, update `10_FRONTEND_CONTRACT.md` in the same commit — inputs, outputs, status.
**P0-A first slice:** the 13 features approved as first priority are designed in `08_P0_SYSTEM_DESIGN.md`; they map to T06–T22, T27–T37, T47–T50, T57. Build those before P1/P2.
**Source:** `docs/SPECIFICATION.md` §5 (FR-01…FR-37), §6 (NFR-01…NFR-19), §13 (T01…T18), §14 (build plan).

---

## 0. How to read this plan

- **P0** = must work in the final demo. **P1** = should work. **P2** = only if time remains.
- Every task is small enough to finish, test, and report in one sitting.
- `Depends` lists only hard blockers. Documentation and reading can happen in parallel.
- The **demo spine** is: intake → queue with explanation → excursion → propose → approve → certificate → receipt/write-off.
- If the clock reaches 19:00 Friday and the spine is not working, cut P1/P2 immediately (see §13).

### Critical path

```
T02 → T03 → T05 → T06 → T07 → T08 → T09 → T12 → T13 → T15
    → T19 → T20 → T22 → T24 → T27 → T34 → T36 → T37 → T41 → T42 → T51 → T57 → T64 → T68
```

Everything else hangs off that path. `T37` (hosted auth) is on the critical path because FR-18 requires a named signed-in approver.

---

## Phase 0 — Repository safety and stabilisation

**Goal:** make the repository safe to submit and remove the out-of-scope control path before adding anything.

| Task | Feature | Req | Pri | Depends | Backend | Frontend | DB | Tests | Completion criteria |
|---|---|---|---|---|---|---|---|---|---|
| T01 | Rebuild specification in order and create docs index | NFR-18 | P0 | — | — | — | — | Link check | Sections 1–16 appear once in order; FR-01…FR-37 and NFR-01…NFR-19 present; `00_INDEX.md` links resolve |
| T02 | Repository hygiene: `.gitignore`, untrack generated files and `.env` | NFR-08, NFR-18 | P0 | T01 | — | Remove `dist/` from index | — | `git ls-files` scan | No `node_modules/`, `.pio/`, `dist/`, `__pycache__/`, `.env` tracked; `.env.example` present |
| T03 | Delete refrigeration control: route, model, MQTT command, relay toggles | FR-11 | P0 | T02 | Delete `POST /rooms/{id}/command`, `RoomCommand`, `publish_command` | Remove cooling/vent/manual controls | — | T07 | No route, UI control, or live firmware path can switch cooling, vent or relays |
| T04 | Simulator is the default telemetry source; MQTT becomes opt-in and private | FR-06, NFR-08 | P0 | T03 | Simulator loop on by default; broker from env, disabled if unset | Show `simulator` source | — | Boot with no network | Demo runs with no broker and no public network |
| T05 | Test harness, README skeleton, `.env.example`, dev requirements | NFR-16, NFR-19 | P0 | T02 | `pytest`, `httpx`, fixture DB | — | Test DB fixture | One smoke test | `pytest` runs and passes from a clean shell |

**Exit gate:** a fresh clone contains no generated files, no control endpoint, and a passing empty test harness.

---

## Phase 1 — Persistence, rooms, clock

**Goal:** survive restart, show three rooms with capacity and occupancy, and make simulated time real.

| Task | Feature | Req | Pri | Depends | Backend | Frontend | DB | Tests | Completion criteria |
|---|---|---|---|---|---|---|---|---|---|
| T06 | SQLite schema and session | FR-32, NFR-05 | P0 | T05 | `db/session.py`, `db/models.py` | — | 10 spec tables + `app_setting` + `certificate.snapshot_json` | Schema create test | Fresh DB creates all tables; app starts |
| T07 | Repository layer | FR-32 | P0 | T06 | One repository per aggregate; services own transactions | — | Queries only in repositories | Repo CRUD test | Routes never touch the ORM directly |
| T08 | Three rooms with m³ capacity and derived occupancy | FR-04 | P0 | T07 | Seed 3 rooms; occupancy service | Rooms lists 3 rooms, m³, used/available, % | `room.capacity_m3` | T03 | Adding a lot raises its room's occupancy |
| T09 | Simulated clock and demo mode | FR-13, FR-33 | P0 | T07 | Clock service; advance endpoint; `app_setting` | Show simulated time | `app_setting` | Clock advance test | Clock survives restart; 24 h advance is deterministic |
| T10 | Seed and global reset | FR-33 | P0 | T08, T09 | `POST /demo/reset`, deterministic seed | Reset button in demo mode | Reseed all tables | T18 | Same seed produces the same lots and numbers |
| T11 | Health endpoint | FR-35, NFR-05 | P0 | T06 | `GET /api/v1/health`: API, DB, simulator | Connection badge | `SELECT 1` | Health test | Health reports DB and simulator state |

**Exit gate:** restart loses no lot; three rooms render with occupancy; reset is deterministic.

---

## Phase 2 — Telemetry, history, excursions, stale sensors

**Goal:** turn the simulator into a validated, historical, time-based telemetry path.

| Task | Feature | Req | Pri | Depends | Backend | Frontend | DB | Tests | Completion criteria |
|---|---|---|---|---|---|---|---|---|---|
| T12 | Telemetry ingestion with validation and machine key | FR-06, NFR-09 | P0 | T07, T09 | `POST /api/v1/telemetry`; range checks; telemetry key | — | `reading` | T04 | 500 °C rejected with 422; valid reading visible < 3 s |
| T13 | Room reading history | FR-07 | P0 | T12 | `GET /rooms/{id}/readings?from&to` | Chart placeholder | `reading(room_id, ts)` unique/index | Range filter test | 24 simulated hours return in < 1 s |
| T14 | Excursion records with start, end, peak, duration | FR-08 | P0 | T12 | Excursion detector over readings; summary persisted in event payload | Excursion card | Reading + `lot_event` payload | T05 | +8 °C for 3 h creates exactly one record with all four fields |
| T15 | Stale-sensor detection and pessimistic aging | FR-09, NFR-06 | P0 | T12, T14 | Interval check; `room.status=STALE`; age at max(last, T_max+5) | "Inspect room" flag | `room.status` | T06 | Stopping the simulator flags room and lots within one interval |
| T16 | Alert log, acknowledgement and escalation | FR-10, FR-11 | P1 | T15 | Create alert, ack with actor/time, escalation timer | Acknowledge on Rooms | `alert` | Ack test | Alert stays open until acked; escalation appears after N minutes |
| T17 | Simulator writes through the telemetry service, never relays | FR-06, FR-11 | P0 | T12 | Refactor `simulator_loop`; delete relay mutation | Source badge | `reading` | T07 | Telemetry changes readings only; no equipment state changes |
| T18 | Room contract: latest reading, status, capacity, occupancy | FR-04, FR-09 | P0 | T08, T13 | `GET /rooms` aggregate | Rooms table | Join query | Contract test | One response carries latest reading, status, capacity, occupancy |

**Exit gate:** readings are stored and queryable; excursions and stale rooms are records, not booleans; no equipment path exists.

---

## Phase 3 — Shelf-life engine, queue, intake

**Goal:** make remaining life correct, explainable, and rankable.

| Task | Feature | Req | Pri | Depends | Backend | Frontend | DB | Tests | Completion criteria |
|---|---|---|---|---|---|---|---|---|---|
| T19 | Editable crop profiles with source notes | FR-12 | P0 | T06 | `GET/PUT /crops/{key}`; `source_note` required | Crop admin later | `crop_profile` | Range-change test | Changing a range changes excursion thresholds without code changes |
| T20 | Q10 remaining-life engine with breakdown | FR-13, FR-14, NFR-12 | P0 | T09, T13, T19 | `domain/shelf_life.py`: L0, f(T), R, components | Breakdown on queue/detail | Reads `reading` | T08, T09 | 24 in-range hours cost exactly 1 day; components sum to R |
| T21 | Status classes and transit margin | FR-15 | P1 | T20 | `domain/status.py`: OK/WARNING/CRITICAL/EXPIRED | Status badge | — | Transit-change test | Changing transit time moves a lot between classes |
| T22 | Ranked queue with value tie-break | FR-16 | P0 | T20, T21 | `GET /queue?transit_h=` | Queue page | Query | T10 | Lowest life rank 1; equal life ranks higher value first |
| T23 | Assisted grading suggestion and override reason | FR-02 | P1 | T19 | `POST /grading/suggest`; override requires reason | Intake grade card | `lot` fields | T02 | Override without reason refused; reason appears in timeline |
| T24 | Lot intake with harvest date, value and validation | FR-01 | P0 | T19, T23 | `POST /lots`; reject unknown crop; range checks | Intake form | `lot` | T01 | Valid lot in queue < 2 s; bad weight/crop rejected |
| T25 | Lot detail API: life breakdown and timeline shell | FR-14, FR-22 | P0 | T20, T24 | `GET /lots/{id}` | Detail later | Join lot/readings/events | Breakdown test | Response contains R, components, state, events |
| T26 | Printable QR label | FR-03 | P1 | T24 | `GET /lots/{id}/label` | Print action | — | Scan test | Scanning opens the lot page |

**Exit gate:** the queue is correct on seeded data and every row explains why it is ranked there.

---

## Phase 4 — Traceability, audit chain, losses

**Goal:** every state change is an append-only event; losses and value are honest.

| Task | Feature | Req | Pri | Depends | Backend | Frontend | DB | Tests | Completion criteria |
|---|---|---|---|---|---|---|---|---|---|
| T27 | Append-only `lot_event` with SHA-256 hash chain | FR-22, FR-32, NFR-10 | P0 | T07 | Event service; canonical JSON; `prev_hash`/`hash` | — | `lot_event` | T17 | Editing one event breaks the chain check |
| T28 | Chain verification endpoint | FR-32 | P0 | T27 | `GET /audit/verify` | Owner action | Chain scan | T17 | Reports first broken link, or "valid" |
| T29 | Hold and release with reason and role | FR-19 | P1 | T24, T27 | Hold/release; manager-only release | Lot detail | `lot.state=HELD` | Held-not-proposed test | Held lot cannot be proposed; release is logged |
| T30 | Write-off and cumulative loss | FR-21, FR-27 | P0 | T24, T27 | `POST /lots/{id}/writeoff`; `GET /losses` | Lot detail, Losses | `loss_record` | T16 | Stock falls, loss total rises, lot becomes WRITTEN_OFF |
| T31 | Value at risk and estimated value saved | FR-28 | P0 | T20, T30 | `/value`; FIFO replay for saved | Losses page | Queries | Two-figure test | Two separate figures, each with its definition on the page |
| T32 | Lot timeline UI | FR-22 | P0 | T25, T27 | Event list in detail | Timeline component | Query | Ordered-event test | Events appear in time order with actor |
| T33 | Actor attribution on every event | FR-18, NFR-10 | P0 | T27, T37 | Actor from session (temporary stub allowed) | — | `lot_event.actor` | Actor test | No anonymous state change in the demo |

**Exit gate:** the timeline, certificate and audit chain all read from the same event record.

---

## Phase 5 — Pending orders and named approval

**Goal:** the product spine's human-control step. A proposal moves nothing; a named person approves.

| Task | Feature | Req | Pri | Depends | Backend | Frontend | DB | Tests | Completion criteria |
|---|---|---|---|---|---|---|---|---|---|
| T34 | Pending dispatch proposal | FR-17 | P0 | T22, T24 | `POST /orders` → `201 PENDING`; no lot mutation | Queue selection, buyer, truck, date | `dispatch_order` | T11 | Proposal returns PENDING; every lot state is unchanged |
| T35 | Out-of-order reason | FR-20 | P1 | T34 | Detect skipped lower-life lots; `409 REASON_REQUIRED` | Reason field | `reason_if_out_of_order` | T13 | Order without reason refused; reason appears on certificate |
| T36 | Approve and reject with state checks | FR-18, FR-21 | P0 | T34, T27 | `POST /orders/{id}/approve|reject`; stale, expired, held checks; transaction | Orders page | Update lot + events + certificate | T12, T14 | Expired/held lots refused; approval moves lots atomically |
| T37 | Hosted authentication | FR-18, FR-36, NFR-08 | P0 | T05 | Verify Supabase JWT; read name and role | Sign-in screen | — | T12 | Anonymous approve returns 401; no custom password flow |
| T38 | Role guards | FR-36 | P1 | T37 | clerk/supervisor/manager/owner guard | Hide forbidden actions | — | T12 | Clerk cannot approve dispatch |
| T39 | Orders and approval UI | FR-17, FR-18 | P0 | T36 | — | Orders list, approve/reject | — | Browser smoke | A manager can propose then approve in ≤ 3 clicks |
| T40 | Order concurrency and rollback | FR-17, FR-18, FR-23 | P0 | T36 | Re-check state inside transaction; `409 ORDER_STALE` | Show stale message | Transaction | Stale-order test | A lot changed after proposal makes approval fail cleanly |

**Exit gate:** the demo can show a pending order that moves nothing, then a named approval that moves lots and writes events.

---

## Phase 6 — Certificate, QR, public verification, receipt

**Goal:** replace the text string with a real, verifiable loading record.

| Task | Feature | Req | Pri | Depends | Backend | Frontend | DB | Tests | Completion criteria |
|---|---|---|---|---|---|---|---|---|---|
| T41 | Canonical certificate snapshot and SHA-256 | FR-23 | P0 | T36 | Canonical JSON (sorted keys); `hashlib.sha256` | — | `certificate.snapshot_json`, `sha256` | T15 | Changing one field changes the hash |
| T42 | Server-side PDF | FR-23, NFR-03 | P0 | T41 | ReportLab PDF: lot, kg, grade, storage, excursions, approver, hash, QR | Download button | `pdf_path` | Timed test | PDF under 5 s; fields match snapshot |
| T43 | QR code on the PDF | FR-03, FR-23 | P1 | T42 | `qrcode` → public verify URL | Print label | — | Scan test | QR opens the verification page |
| T44 | Public read-only verification | FR-24 | P1 | T41 | `GET /verify/{sha256}`; never returns audit log | Verify page | Snapshot lookup | Match/mismatch test | Valid hash shows record; modified record shows mismatch |
| T45 | Receiver acknowledgement | FR-25 | P1 | T44 | `POST /verify/{sha256}/receipt`; lot → RECEIVED | Name + typed confirmation | `received_by`, `received_at` | Custody test | Custody closes; further edits blocked |
| T46 | Certificate issuance transaction | FR-23 | P0 | T42 | Commit only after PDF succeeds; rollback otherwise | Error message | Transaction | PDF-failure rollback test | No lot moves if PDF generation fails |

**Exit gate:** a judge can scan the QR, see the record, and understand that the hash proves record integrity, not food safety.

---

## Phase 7 — Honest benchmark and held-out evaluation

**Goal:** replace the superseded 50-lot benchmark with the specification's multi-world evaluation.

| Task | Feature | Req | Pri | Depends | Backend | Frontend | DB | Tests | Completion criteria |
|---|---|---|---|---|---|---|---|---|---|
| T47 | `smartstock_benchmark.py` | FR-30, NFR-17 | P0 | T19, T20 | 1,000 worlds × 60 lots × 45 days; FIFO, static FEFO, model; 95% CI; stored seed | — | Optional stored result | T18 | Reproduces §10 table, or the mismatch is reported honestly |
| T48 | Held-out ordering test | FR-31 | P0 | T47 | 200 unseen worlds × 25 lots; pair-order accuracy | — | — | Metric output | FIFO, static FEFO and model compared side by side |
| T49 | Benchmark API | FR-30, FR-31 | P0 | T47, T48 | `/benchmark`, `/benchmark/holdout`; seed in response | — | Stored seed/results | Determinism test | Re-running returns the same table |
| T50 | Proof page | FR-30, FR-31, NFR-12 | P0 | T49 | — | Intervals, methodology, "not ML" note | — | Browser smoke | Table and limitations are visible |

**Exit gate:** no old 3.86% / 1,842,500 DZD number is mixed with the new table; the page says the model is a rule-based spoilage model.

---

## Phase 8 — Frontend: routes, screens, offline fallback

**Goal:** make the product navigable and resilient on stage.

| Task | Feature | Req | Pri | Depends | Backend | Frontend | DB | Tests | Completion criteria |
|---|---|---|---|---|---|---|---|---|---|
| T51 | React Router and app shell | NFR-13, NFR-14 | P0 | T39 | — | 8 routes, shared nav, offline banner slot | — | Smoke test | Every screen has a URL |
| T52 | Rooms screen | FR-04, FR-07, FR-09, FR-10 | P0 | T18, T13, T16 | — | 3 rooms, occupancy, 24 h chart, stale, alerts | — | Browser test | Acknowledge and inspect actions work |
| T53 | Queue screen | FR-13, FR-14, FR-15, FR-16 | P0 | T22 | — | Rank, days left, status, why | — | Browser test | Row explains its rank |
| T54 | Lot detail screen | FR-03, FR-14, FR-19, FR-22, FR-27 | P0 | T25, T29, T30, T32 | — | Timeline, breakdown, hold, write-off, QR | — | Browser test | Actions update state and timeline |
| T55 | Losses and value screen | FR-27, FR-28, FR-29 | P1 | T31 | — | Loss total, value at risk, value saved, ROI | — | Browser test | At-risk and saved are visibly separate |
| T56 | Verify screen | FR-24, FR-25 | P1 | T44, T45 | — | Record, match/mismatch, receipt form | — | Browser test | Receipt closes custody |
| T57 | Labelled offline fallback | FR-35, NFR-07 | P0 | T51 | — | Bundled dataset, banner, approvals disabled | — | Stop API | UI still renders with a clear "offline dataset" label |
| T58 | Phone layout and touch targets | NFR-14 | P0 | T51 | — | 360 px layout, 44 px targets | — | Device emulation | No horizontal scroll on 360 px |

**Exit gate:** the demo spine can be performed on a phone-sized viewport with the backend stopped and the offline banner visible.

---

## Phase 9 — P1/P2 extras (only after the spine works)

| Task | Feature | Req | Pri | Depends | Backend | Frontend | DB | Tests | Completion criteria |
|---|---|---|---|---|---|---|---|---|---|
| T59 | ROI calculator | FR-29 | P1 | T31, T55 | `POST /roi` with the §10 formula | Losses form | — | Formula test | Output matches the formula; inputs are manager-supplied |
| T60 | Evidence log and export | FR-34 | P0 | T05 | `GET/POST /evidence`, `/evidence/export` | Losses form | `evidence_entry` | 3-entry export | Required fields enforced; export lists 3+ entries |
| T61 | EPCIS 2.0 export | FR-26 | P2 | T27 | `GET /lots/{id}/epcis` | Detail action | — | Schema check | JSON has what/when/where/why/how |
| T62 | 7-day occupancy forecast | FR-05 | P2 | T34 | `GET /rooms/forecast?days=7` | Rooms chart | — | Approval-lowers test | Approving lowers predicted occupancy on its date |
| T63 | French/Arabic labels and RTL | FR-37 | P2 | T51 | — | Resource files, language toggle, RTL | — | Toggle test | All labels switch; Arabic mirrors the layout |

---

## Phase 10 — Verification, packaging, submission

| Task | Feature | Req | Pri | Depends | Backend | Frontend | DB | Tests | Completion criteria |
|---|---|---|---|---|---|---|---|---|---|
| T64 | Implement and run T01–T18 | NFR-16 | P0 | all P0 | — | — | Test DB | 18 tests | `pytest` green; ≥ 15 automated tests |
| T65 | Docker Compose and one-command run | NFR-19 | P0 | T05 | Backend Dockerfile | Frontend build | Volume | Fresh-machine run | One command starts API + UI + seeded DB |
| T66 | README in ≤ 5 setup steps; declare reused/AI code | NFR-16, NFR-18 | P0 | T65 | — | — | — | Read-through | A new machine can run it from the README alone |
| T67 | Measure and record NFR numbers | NFR-01…NFR-19 | P0 | T64 | Load script, timings | — | — | Measurements | Every NFR has a measured number or an honest "not measured" |
| T68 | Demo rehearsal, backup video, submission checklist | NFR-18 | P0 | T64, T66 | — | — | — | 3 rehearsals | 3-minute demo under time; backup video recorded; checklist complete |

---

## 11. Cut ladder (from specification §14)

If the spine is not working by 19:00 Friday, cut in this order:

1. Held-out test page — show the script output instead (FR-31).
2. Evidence screen — export a spreadsheet instead (FR-34).
3. Room history chart — show a table instead (FR-07).
4. Crop profile editing — edit the seed file instead (FR-12).
5. Chain-check screen — run it as a test instead (FR-32).

**Never cut:** named approval (FR-18), expired-lot block (FR-21), offline fallback (FR-35), or real customer calls (FR-34 / business case).

---

## 12. Definition of done (every task)

- The acceptance test in `SPECIFICATION.md` §5 passes.
- The new automated test passes, and the full suite still passes.
- The app still starts with one command.
- No control endpoint, no public broker, no secret, and no real personal data is introduced.
- The change is reported with files touched and the exact test command/output.
- No commit or push without explicit permission.
