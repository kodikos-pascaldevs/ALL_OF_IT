# SmartStock Agro — Architecture Decisions

**Status:** design baseline, Friday 4 December 2026
**Source of truth:** `docs/SPECIFICATION.md` §7–§12
**Scope:** single cold-store or packhouse site, one recurring workflow: intake → storage → dispatch proposal → named approval → loading record → receipt.
**Implementation detail:** `08_P0_SYSTEM_DESIGN.md` maps the 13 P0-A features to components, tables, APIs, flows and acceptance checks.

---

## 1. Product boundary

SmartStock Agro is **decision support**. It answers two questions and records the human decision:

1. Which lot should leave first, and why?
2. Which room needs a person to inspect it now?

It is **not**: a refrigeration controller, a food-safety certification body, a pesticide-testing service, a marketplace, a chatbot, or a hardware-dependent IoT product.

Hard consequences of that boundary:

- No API route, UI control, or live firmware path may switch cooling, ventilation, or relays.
- The Python simulator is the default telemetry source. MQTT and ESP32/Wokwi are optional and outside the live demo path.
- The loading certificate is a **record-integrity document**, not a legal signature, not an independent notarisation, and not proof of food safety.
- The remaining-life model is a transparent rule-based heuristic. It is never described as AI or machine learning.

---

## 2. Current architecture (as-is)

```
┌──────────────────────────────────────────────┐
│ React + Vite + Tailwind                      │
│ 4 tab pages, no router, axios, 2.5 s polling │
│ USE_MOCK = false → error when API is down    │
└───────────────────────┬──────────────────────┘
                        │ HTTP, CORS *
┌───────────────────────▼──────────────────────┐
│ FastAPI, one flat main.py                    │
│ rooms / lots / alerts in Python dicts        │
│ 11 routes; one route controls relays         │
│ background asyncio simulator every 2.5 s     │
└───────┬───────────────────────────┬──────────┘
        │                           │
┌───────▼─────────┐        ┌────────▼──────────────┐
│ In-memory state │        │ MQTT bridge           │
│ no database     │        │ public hivemq:1883    │
│ no audit        │        │ no TLS, no auth       │
└─────────────────┘        └────────┬──────────────┘
                                    │
                           ┌────────▼──────────┐
                           │ ESP32 / Wokwi     │
                           │ DHT22 + relays    │
                           │ auto-controls     │
                           └───────────────────┘
```

**Problems that force a redesign, not a patch:**

- Restart loses every lot; no `lot_event`, so no timeline, certificate or audit.
- `days_in_storage` never increments; excursion penalty runs per 2.5-second tick.
- Only ROOM-1 exists; no capacity or occupancy.
- Dispatch immediately mutates the lot; there is no pending proposal or approver.
- The certificate is a string.
- The only "AI" is a hardcoded formula; the UI labels it AI.
- There are no tests and no offline fallback.

---

## 3. Target architecture

```
┌────────────────────────────────────────────────────────────┐
│ React + Vite + Tailwind + React Router                     │
│ 8 screens · role-aware actions · offline dataset · FR/AR    │
│ later · approvals disabled when offline                    │
└───────────────────────────┬────────────────────────────────┘
                            │ HTTPS /api/v1, bearer token
┌───────────────────────────▼────────────────────────────────┐
│ FastAPI — the only writer                                  │
│ routers → services → repositories                          │
│ no route controls refrigeration                            │
└──────┬──────────────────┬──────────────────┬───────────────┘
       │                  │                  │
┌──────▼───────┐  ┌───────▼────────┐  ┌──────▼──────────────┐
│ SQLite       │  │ Domain engine  │  │ Hosted auth         │
│ 10 spec      │  │ Q10 shelf life │  │ Supabase JWT        │
│ tables +     │  │ status, FEFO   │  │ name + role         │
│ app_setting  │  │ excursions     │  └─────────────────────┘
│ + snapshot   │  │ grading, value │
└──────┬───────┘  └────────────────┘
       │
┌──────▼─────────────────────────────────────────────────────┐
│ Telemetry: built-in simulator (default)                    │
│ optional private MQTT + TLS (disabled unless configured)   │
└────────────────────────────────────────────────────────────┘
```

### Layering rule

| Layer | May do | May not do |
|---|---|---|
| Router | Parse request, validate schema, call one service, map errors | Contain business rules, touch the ORM, write files |
| Service | Own a transaction, call domain + repositories, emit events | Know HTTP status codes |
| Domain | Pure calculation: Q10, status, FEFO, grading, value | Read the database, read the clock directly |
| Repository | Query and persist one aggregate | Contain business decisions |
| DB | Constraints and indexes | Business logic in triggers |

---

## 4. Component responsibilities

### Backend layout

```
backend/
├── app/
│   ├── main.py                  # app factory, router mounting, CORS allow-list
│   ├── core/
│   │   ├── config.py            # env, demo mode, seed, broker switch
│   │   ├── clock.py             # simulated clock, persisted in app_setting
│   │   ├── security.py          # hosted-token verification, role guard
│   │   └── errors.py            # {code, detail} error envelope
│   ├── db/
│   │   ├── session.py           # SQLite engine + session dependency
│   │   ├── models.py            # 10 spec tables + app_setting
│   │   └── seed.py              # deterministic demo dataset
│   ├── schemas/                 # Pydantic request/response models
│   ├── api/v1/                  # health, rooms, telemetry, crops, grading,
│   │                            # lots, queue, orders, certificates, verify,
│   │                            # alerts, losses, benchmark, audit, demo,
│   │                            # evidence
│   ├── domain/
│   │   ├── shelf_life.py        # L0, f(T), R, component breakdown
│   │   ├── status.py            # OK / WARNING / CRITICAL / EXPIRED
│   │   ├── grading.py           # assisted grade
│   │   ├── fefo.py              # ranking + value tie-break
│   │   ├── excursions.py        # start, end, peak, duration
│   │   └── value.py             # at-risk, saved, ROI
│   ├── services/                # transactions across aggregates
│   └── repositories/            # per-table queries
├── tests/                       # T01–T18
├── requirements.txt
├── requirements-dev.txt
└── Dockerfile
```

### Frontend routes

| Route | Screen | Human action |
|---|---|---|
| `/rooms` | Rooms | Acknowledge alert, mark inspected, hold lot |
| `/queue` | Dispatch queue | Select lots, propose order |
| `/orders` | Orders and approval | Approve or reject |
| `/intake` | Lot intake | Accept or override grade |
| `/lots/:id` | Lot detail | Hold, release, write off, print QR |
| `/proof` | Benchmark | Re-run with stored seed |
| `/losses` | Losses and ROI | Enter manager numbers, export evidence |
| `/verify/:sha256` | Public verify | Confirm receipt |

Shared: offline banner, demo reset (demo mode only), language toggle (P2), role guard.

---

## 5. Request data flow

```
Browser
  → HTTPS /api/v1/...
  → router validates Pydantic schema
  → auth dependency verifies hosted token, resolves {name, role}
  → service opens one DB transaction
      → repository reads current state
      → domain computes (pure)
      → repository writes state + one lot_event (hash-chained)
  → commit
  → response schema
```

Rules:

- The API is the only writer. The browser never computes authoritative remaining life.
- A service either commits all effects or none.
- Every state change writes exactly one `lot_event` with `actor`, `ts`, `type`, `payload`, `prev_hash`, `hash`.
- Errors use one envelope: `{"code": "...", "detail": "..."}`. HTTP status carries the class: 401, 403, 404, 409, 422.

---

## 6. Database relationships

The specification lists ten tables; the corrections section says keep all ten. Two additions are required and recorded in §15.

```
crop_profile 1 ─── n lot
room         1 ─── n reading
room         1 ─── n lot
room         1 ─── n alert
lot          1 ─── n lot_event
lot          1 ─── n loss_record
dispatch_order n ─── n lot        (via dispatch_order.lot_ids)
dispatch_order 1 ─── 1 certificate
certificate  1 ─── 1 dispatch_order
evidence_entry (standalone, anonymised)
app_setting    (key/value; technical, not domain)
```

### Constraints that matter

| Table | Constraint |
|---|---|
| `crop_profile` | `source_note` required; ranges valid; `base_days > 0` |
| `room` | `capacity_m3 > 0`; occupancy derived, never stored |
| `reading` | `temp_c` in [-30, 80], `rh` in [0, 100]; unique `(room_id, ts)`; never edited |
| `lot` | `quantity_kg > 0`, `value_dzd ≥ 0`; state in the allowed set |
| `lot_event` | Append-only; `hash` unique; no update or delete in application code |
| `dispatch_order` | `PENDING` until a named approver; approver always recorded |
| `certificate` | `sha256` unique; snapshot immutable; PDF path nullable until generated |
| `alert` | Open until acknowledged; escalation timestamp optional |
| `loss_record` | One per write-off; links to lot and value |
| `evidence_entry` | No names; required date, role code, quote, number, unit |

### Lot state versus status class

This resolves a contradiction in the specification:

- **`lot.state`** (stored): `IN_STORAGE`, `HELD`, `DISPATCHED`, `RECEIVED`, `WRITTEN_OFF`.
- **`status_class`** (computed, never stored): `OK`, `WARNING`, `CRITICAL`, `EXPIRED`.

`PROPOSED` is **not** a lot state. FR-17 says a proposal moves no lot. "In a pending order" is derived from `dispatch_order.lot_ids` and `status = PENDING`. A lot can be in a pending order while remaining `IN_STORAGE`.

---

## 7. API organisation

All paths under `/api/v1`. Proposed groups:

| Group | Endpoints | Writer? |
|---|---|---|
| Health | `GET /health` | No |
| Rooms | `GET /rooms`, `GET /rooms/{id}/readings`, `GET /rooms/forecast` | No |
| Telemetry | `POST /telemetry` | Yes (readings only) |
| Crops | `GET /crops`, `GET /crops/{key}`, `PUT /crops/{key}` | Manager |
| Grading | `POST /grading/suggest` | No (suggestion) |
| Lots | `POST /lots`, `GET /lots/{id}`, `GET /lots/{id}/label`, `GET /lots/{id}/epcis`, `POST /lots/{id}/hold|release|writeoff` | Yes |
| Queue | `GET /queue?transit_h=` | No |
| Orders | `POST /orders`, `POST /orders/{id}/approve|reject` | Yes |
| Certificates | `GET /certificates/{id}.pdf` | No |
| Verify | `GET /verify/{sha256}`, `POST /verify/{sha256}/receipt` | Receipt only |
| Alerts | `GET /alerts`, `POST /alerts/{id}/ack` | Ack only |
| Losses/value | `GET /losses`, `GET /value`, `POST /roi` | ROI calculation only |
| Benchmark | `GET /benchmark`, `GET /benchmark/holdout` | No |
| Audit | `GET /audit/verify` | No |
| Demo | `POST /demo/reset`, `POST /demo/excursion`, `POST /demo/clock` | Demo mode only |
| Evidence | `GET/POST /evidence`, `GET /evidence/export` | Yes |

**Critical contracts**

```http
POST /api/v1/orders
{"lot_ids":["LOT-0012"],"buyer_code":"B-03","truck":"T-01",
 "planned_date":"2026-12-05","transit_h":18,"out_of_order_reason":null}

201 {"id":"ORD-0007","status":"PENDING"}
409 {"code":"REASON_REQUIRED","skipped_lots":["LOT-0004"]}
409 {"code":"LOT_EXPIRED","lot_id":"LOT-0012"}
```

```http
POST /api/v1/orders/ORD-0007/approve
(no body; approver comes from the hosted session)

200 {"status":"APPROVED","certificate_id":"CERT-0007","sha256":"<64 hex>"}
403 {"code":"NOT_ALLOWED"}
409 {"code":"ORDER_STALE","detail":"a lot changed state since the proposal"}
```

---

## 8. Telemetry flow

```
Simulator (default) ──┐
                      ├──► POST /api/v1/telemetry ──► validate range/timestamp
Private MQTT (opt-in)─┘                                  │
                                                         ▼
                                              insert reading (room_id, ts)
                                                         │
                                                         ▼
                                    excursion detector (start/end/peak/duration)
                                                         │
                                                         ▼
                                    re-age affected lots from the hourly series
                                                         │
                                                         ▼
                                    open/refresh alert; set room status
```

Rules:

- The simulator writes through the same service as MQTT. No second write path.
- Values outside the allowed ranges are rejected with 422 and logged; they never enter the series.
- Missing readings are never treated as normal.
- After more than three intervals without a reading, the room becomes `STALE`; affected lots age pessimistically at `max(last_reading, T_max + 5)` and their estimate is marked unconfirmed.
- The simulator must run with no network. MQTT is disabled unless `MQTT_URL` and credentials are set.

---

## 9. Remaining-life and aging flow

```
L0 = B × (0.5 + 0.5s) − (d / 24) × f(28)
R  = L0 − Σ_h f(T_h) / 24
f(T) = Q10^((T − T_max)/10)      T > T_max
     = 1                          T_min ≤ T ≤ T_max
     = 1 + 0.15 × (T_min − T)     T < T_min
```

Explanation components, which must sum to `R`:

```
R = base_life
  − quality_loss      B × (1 − s) / 2
  − delay_loss        (d / 24) × f(28)
  − storage_days      elapsed in-range days
  − temperature_loss  Σ(f(T_h) − 1) / 24
```

Rules:

- Aging uses the **hourly mean** of readings; excursion **peak** uses the maximum reading in the window.
- The simulated clock, not wall time, drives elapsed days.
- Constants are stored in `crop_profile` with `source_note`. Every constant is either sourced or marked `estimate`.
- No ML, no learned weights, no "prediction" language.

---

## 10. Audit and event flow

Every consequential change produces one hash-chained event:

```
event = {id, lot_id, ts, type, actor, payload}
prev_hash = hash of the previous event in the chain
hash = SHA-256(canonical_json(event) + prev_hash)
```

Canonical JSON: sorted keys, no extra whitespace, UTF-8, numbers serialised deterministically.

Event types:

```
LOT_RECEIVED, GRADE_SUGGESTED, GRADE_ACCEPTED, GRADE_OVERRIDDEN,
ROOM_MOVED, EXCURSION_STARTED, EXCURSION_ENDED, SENSOR_STALE,
HELD, RELEASED, DISPATCH_PROPOSED, DISPATCH_APPROVED,
CERTIFICATE_ISSUED, RECEIVED, WRITTEN_OFF
```

Verification:

- `GET /audit/verify` recomputes the chain from the first event and reports the first broken link.
- The latest chain hash is printed on each certificate.
- A valid chain proves the stored record has not been edited since issuance. It does **not** prove the events were true, and it is not a legal signature.

---

## 11. Dispatch approval flow

```
1. Manager opens /queue. The API returns lots ranked by R, with status class and explanation.
2. Manager selects lots, enters buyer code, truck, planned date, transit hours.
3. POST /orders
   - validate lots exist and are IN_STORAGE (not HELD, not EXPIRED)
   - if a lower-R lot is skipped, require out_of_order_reason
   - create dispatch_order with status=PENDING
   - write DISPATCH_PROPOSED event(s)
   - RETURN 201 {"id","status":"PENDING"}
   - NO lot state changes
4. A named signed-in manager opens /orders and approves.
5. POST /orders/{id}/approve, inside one transaction:
   - re-read order and lots; reject if ORDER_STALE
   - reject EXPIRED or HELD lots
   - set lots DISPATCHED, write DISPATCH_APPROVED events
   - build canonical certificate snapshot
   - compute SHA-256
   - generate PDF
   - write certificate row and CERTIFICATE_ISSUED event
   - commit
6. If PDF generation fails, roll back: no lot moves.
```

The approver comes from the hosted session, never from the request body. A clerk gets 403. Anonymous gets 401.

---

## 12. Certificate verification flow

```
Approve
  → snapshot = canonical JSON of {cert id, order id, lot ids, quantities,
      grades, storage summary, excursion summary, approver pseudonym,
      issued_at, prev chain hash}
  → sha256 = SHA-256(snapshot)
  → PDF embeds: readable fields + QR pointing to /verify/{sha256}
  → certificate row stores snapshot_json, sha256, pdf_path

Receiver scans QR
  → GET /verify/{sha256}
  → server recomputes SHA-256(snapshot_json)
  → match: show lot, quantity, grade, storage summary, approver pseudonym
  → mismatch: show "does not match"
  → never expose the audit log or customer data

Receiver acknowledges
  → POST /verify/{sha256}/receipt {name, confirmation}
  → lot state → RECEIVED; certificate.received_by/received_at set
  → write RECEIVED event; further edits blocked
```

The public page is read-only and rate-limited. The receipt name is typed in the demo; it is not an authenticated identity.

---

## 13. Security boundaries

| Boundary | Control |
|---|---|
| Browser → API | HTTPS; hosted-provider bearer token; CORS allow-list, not `*` |
| API → DB | Parameterised ORM queries; transactions; no string SQL |
| Simulator → API | Separate telemetry key; may write readings only |
| MQTT (optional) | Private broker, TLS, credentials; disabled by default |
| Public verify | Read-only; snapshot only; rate-limited; no audit log |
| Demo endpoints | Enabled only when `DEMO_MODE=true` |
| Secrets | Environment variables; `.env.example` only; rotate anything ever committed |
| Personal data | Supplier and buyer codes; evidence entries anonymised |

The current public `broker.hivemq.com:1883`, wildcard CORS, and tracked `frontend/.env` must be removed before submission.

---

## 14. Offline fallback

- The frontend bundles a labelled copy of the seeded demo dataset.
- If `/health` or the first data request fails, show a persistent banner: **"Offline dataset — not live data"**.
- Render rooms, queue and lot detail from the bundle.
- Disable approve, reject, hold, write-off and receipt actions.
- Never silently present stale data as live.

---

## 15. Deviations from the specification's table list

Two additions are necessary. They must be recorded in the final README and in this document.

| Addition | Why | Alternative |
|---|---|---|
| `app_setting(key, value)` | The simulated clock, demo mode, and stored seed must survive restart. The ten spec tables have no place for them. | A JSON file, which breaks the single-writer and transaction rules. **Rejected.** |
| `certificate.snapshot_json` | `GET /verify/{sha256}` must show the record and recompute the hash. The spec's certificate table only stores `pdf_path` and `sha256`. | Rebuild the snapshot from live lots, which would make verification fail after any later state change. **Rejected.** |

A third possible addition is an `excursion` table (room-level start/end/peak/duration). The current plan derives excursions from `reading` and stores per-lot `EXCURSION_STARTED` / `EXCURSION_ENDED` events. If the UI needs a first-class room excursion list, add the table and record it as an 11th deviation. **Open decision O-07.**

---

## 16. Unresolved decisions

| # | Decision | Recommendation | Blocks |
|---|---|---|---|
| O-01 | Hosted auth provider | **Supabase Auth** (free, JWT verifiable server-side, simple React SDK). Alternatives: Clerk, Auth0. | T37 |
| O-02 | Capacity unit | **m³ + per-crop `kg_per_m3` estimate** in `crop_profile`. Alternative: pallet slots. | T08 |
| O-03 | Hourly temperature aggregation | **Mean per hour for aging; max for excursion peak.** | T14, T20 |
| O-04 | Hash-chain scope | **One global chain across all `lot_event`s** (stronger tamper evidence). Alternative: per-lot chain. | T27 |
| O-05 | Benchmark script | `smartstock_benchmark.py` is **not in the repo**. Reconstruct it, run it, and either match §10 or report the mismatch. Never invent numbers. | T47 |
| O-06 | Team capacity | Spec assumes four seats (A backend, B engine/tests, C frontend, D business). Confirm actual people. | Scheduling |
| O-07 | Excursion storage | Derive from readings + per-lot events first; add `excursion` table only if the room view needs it. | T14 |
| O-08 | Value-saved computation | Requires a FIFO replay of the same arrivals and shipment counts. Store the replay result with the benchmark run; label it **estimated**. | T31 |
| O-09 | Demo reset policy | Destructive reset allowed only when `DEMO_MODE=true`; confirm with a typed word in the UI. | T10 |
| O-10 | Timezone | Store UTC; display `Africa/Algiers`; dates in DZD locale. | T09, T63 |

---

## 17. Specification inconsistencies found

| # | Inconsistency | Resolution |
|---|---|---|
| S-01 | §8 says "Seven tables" but lists ten; the corrections section says "Keep all ten." | Use all ten, plus the two technical additions in §15. |
| S-02 | `lot.state` includes `PROPOSED`, but FR-17 says a proposal moves no lot. | `PROPOSED` is not a lot state. Derive pending status from `dispatch_order`; keep lot `IN_STORAGE`. |
| S-03 | FR-24 and FR-25 (public verify, receipt) are P1, but the demo script (§15) shows QR verification and receipt. | Pull T43–T45 into the demo spine after the P0 certificate exists. |
| S-04 | FR-18 (named approval) is P0 and needs sign-in, while FR-36 (roles) is P1. | Hosted sign-in is P0; full role matrix is P1. A single manager role is enough for the first demo. |
| S-05 | §10 says `smartstock_benchmark.py` was "sent with this doc", but it is not in the repository. | Reconstruct and verify; report a mismatch rather than copying the table. |
| S-06 | §2 describes the current repo as having "three rooms", but `create_initial_rooms()` returns one. | This is an as-is finding, not a target; the audit records it as BROKEN. |
| S-07 | The certificate is called a "loading certificate"; judges may hear "certified". | UI and pitch must say: record of loading, integrity-checked, not food-safety certification. |
| S-08 | §10 says the old 3.86% result must not be mixed with the new benchmark. | Remove the old figure from the deck and the Proof page; keep it only in the audit as historical evidence. |
| S-09 | §5 FR-15 says status classes are P1, but the queue (P0) needs a status class. | Implement the class computation in T21 as a P0 dependency of the queue; expose the badge as P1 polish. |
| S-10 | §6 NFR-16 asks for 15 tests; §13 defines 18. | Deliver 18; the higher number satisfies both. |

---

## 18. Architecture decision records to write next

Short ADRs, one page each, once the open decisions are answered:

- ADR-001: Hosted auth provider choice.
- ADR-002: SQLite now, PostgreSQL-compatible schema.
- ADR-003: Rule-based Q10 spoilage model, not ML.
- ADR-004: Single global hash chain.
- ADR-005: Pending order never mutates a lot.
- ADR-006: Certificate snapshot stored in the database.
- ADR-007: Simulator default, MQTT opt-in private.
- ADR-008: Offline dataset is labelled and read-only.

---

## 19. Non-goals

- Refrigeration or relay control.
- Food-safety certification, pesticide testing, or legal notarisation.
- Marketplace, payments, or buyer matching.
- Chatbot or generative assistant.
- Hardware-dependent live demo.
- Multi-tenant SaaS billing.
- Real customer data.
