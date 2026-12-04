# SmartStock Agro — Front Page Specification

**Screen:** “Today” overview — the first screen after sign-in (route `/`).
**Purpose:** answer three questions in under five seconds: what needs attention, which lot should ship first, and what value is at risk.
**Design status:** specification for T51–T52. The front page binds to the P0-A APIs in `08_P0_SYSTEM_DESIGN.md`.
**Assumption:** “front page” means the authenticated home screen, not a public marketing page. The product is an internal decision tool; a marketing landing page is out of scope for the demo.

---

## 1. Page copy

| Element | Text |
|---|---|
| Product mark | **SmartStock Agro** |
| H1 | **Today at the cold store** |
| Subtitle | “See which lot to ship first, which room needs attention, and what is at risk.” |
| Helper line | “Estimates use intake quality and temperature history. Decision support only — the system does not control equipment.” |
| Primary CTA | **Open dispatch queue** |
| Secondary CTA | **New intake** |
| Data-source label | “Simulator” / “Offline dataset” / “Live sensors” |
| Last-updated label | “Updated 12 s ago” |

The helper line is mandatory: it prevents the two most damaging misreads — that the product controls refrigeration, and that the remaining-life estimate is a guarantee.

---

## 2. Layout

Desktop (≥ 1024 px):

```
┌──────────────────────────────────────────────────────────────────────┐
│ SmartStock Agro        Today   Queue   Intake   Proof     [Manager]  │
├──────────────────────────────────────────────────────────────────────┤
│ Today at the cold store                                              │
│ See which lot to ship first, which room needs attention, and what    │
│ is at risk.                                                          │
│ Estimates use intake quality and temperature history. Decision       │
│ support only — the system does not control equipment.                │
│                                                                      │
│ Transit hours [ 18 ]   Room [ All ▾ ]   [Refresh]   [Open queue]     │
├──────────────────────────────────────────────────────────────────────┤
│ ┌──────────┐ ┌──────────┐ ┌──────────┐ ┌──────────┐                  │
│ │ Rooms    │ │ Lots at  │ │ Value at │ │ Next     │                  │
│ │ 3 live   │ │ risk     │ │ risk     │ │ dispatch │                  │
│ │          │ │ 5        │ │ 1.24M DZD│ │ LOT-103  │                  │
│ └──────────┘ └──────────┘ └──────────┘ └──────────┘                  │
├──────────────────────────────────┬───────────────────────────────────┤
│ ROOMS                            │ NEEDS ATTENTION                   │
│ ┌──────────────────────────────┐ │ ┌───────────────────────────────┐ │
│ │ ROOM-1  Citrus   LIVE        │ │ │ ROOM-2 stale sensor           │ │
│ │ 4.5 °C · 88% RH              │ │ │ opened 11:02 · inspect room   │ │
│ │ ███████░░░ 72% of 120 m³     │ │ │ [Acknowledge]                 │ │
│ │ last reading 4 s ago         │ │ └───────────────────────────────┘ │
│ └──────────────────────────────┘ │ ┌───────────────────────────────┐ │
│ ┌──────────────────────────────┐ │ │ ROOM-3 excursion +8 °C        │ │
│ │ ROOM-2  Tomato   STALE       │ │ │ 38 min · peak 18.4 °C         │ │
│ │ 12.1 °C · 86% RH             │ │ │ [Acknowledge] [Inspect]       │ │
│ │ █████░░░░░ 48% of 90 m³      │ │ └───────────────────────────────┘ │
│ │ no reading for 18 s          │ │                                   │
│ └──────────────────────────────┘ │ NEXT TO SHIP                      │
│ ┌──────────────────────────────┐ │ 1 LOT-103 Tomato 1.2 d CRITICAL   │
│ │ ROOM-3  Potato   LIVE        │ │   280,000 DZD · why ▸             │
│ │ 6.2 °C · 91% RH              │ │ 2 LOT-101 Citrus 3.4 d WARNING    │
│ │ ████░░░░░░ 38% of 150 m³     │ │   350,000 DZD · why ▸             │
│ └──────────────────────────────┘ │ 3 LOT-104 Citrus 6.1 d OK         │
│                                  │   308,000 DZD · why ▸             │
└──────────────────────────────────┴───────────────────────────────────┘
```

Mobile (360 px): one column, KPI strip scrolls horizontally, room cards stack, “Needs attention” before “Next to ship”.

---

## 3. Inputs and controls

| Control | Type | Default | Validation | Effect |
|---|---|---|---|---|
| **Transit hours** | number | 18 | integer 1–72; inline error if invalid | Recomputes status classes and queue order; updates “Next to ship” |
| **Room filter** | select | All | one of the three room IDs | Filters room cards and queue; KPIs stay global |
| **Refresh** | button | — | — | Refetches rooms, queue, alerts, value |
| **Open dispatch queue** | link/button | — | — | Navigates to `/queue` with the current `transit_h` |
| **New intake** | link/button | — | — | Navigates to `/intake` |
| **Acknowledge** | button per alert | — | manager/supervisor only | `POST /alerts/{id}/ack`; removes alert from open list |
| **Inspect room** | button per stale room | — | signed-in user | Opens room detail; logs an inspection event (P1) |
| **Why ▸** | expander per queue row | collapsed | — | Shows the five life components |
| **Demo: advance 6 h** | button | hidden unless `DEMO_MODE` | — | `POST /demo/clock`; refreshes data |
| **Demo: inject excursion** | button | hidden unless `DEMO_MODE` | confirms room | `POST /demo/excursion`; refreshes data |
| **Demo: reset** | button | hidden unless `DEMO_MODE` | typed confirmation | `POST /demo/reset` |

There is **no** cooling, ventilation, target-temperature, relay, or manual-override control anywhere on this page.

### Why transit hours is on the front page

A lot’s status depends on whether it can still reach the buyer with a margin:

```
need = transit_hours / 24 + margin_days (default 1)
EXPIRED  if remaining_days <= 0
CRITICAL if remaining_days <= max(2.5, need)
WARNING  if remaining_days <= max(5.5, need + 3)
OK       otherwise
```

Changing transit hours is the fastest way for a manager to see that a lot which looked fine is now critical. It is a decision input, not a setting.

---

## 4. Data blocks

| Block | Content | Source |
|---|---|---|
| KPI: Rooms | live rooms / total; stale count | `GET /rooms` |
| KPI: Lots at risk | count of WARNING + CRITICAL + EXPIRED | `GET /queue` |
| KPI: Value at risk | sum of value for WARNING or worse, labelled “at risk” | `GET /value` |
| KPI: Next dispatch | rank 1 lot, crop, days, status | `GET /queue` |
| Room cards | name, crop, status, temp, RH, occupancy bar, capacity, last reading age | `GET /rooms` |
| Needs attention | open alerts: kind, room, opened, peak/duration, recommended action | `GET /alerts?status=open` |
| Next to ship | top 3 queue rows: rank, lot, crop, days, status, value, why | `GET /queue?transit_h=` |
| Footer | data source, last updated, demo reset | `GET /health` |

### Status colours and labels

| Class | Colour | Label |
|---|---|---|
| OK | green | “OK” |
| WARNING | amber | “Warning” |
| CRITICAL | red | “Critical” |
| EXPIRED | dark red | “Expired — write off” |
| STALE room | grey/blue | “Stale — inspect” |
| OFFLINE | grey | “Offline dataset” |

Colour is never the only signal: every status has a text label, for accessibility.

---

## 5. API calls and loading order

```
1. GET /health                  → data source, DB, simulator
2. GET /rooms                   → room cards + KPIs
3. GET /queue?transit_h=18      → next to ship + at-risk count
4. GET /alerts?status=open      → needs attention
5. GET /value                   → value at risk
```

Rules:

- Render the shell immediately; show skeletons per block.
- A failed block shows an inline retry, not a blank page.
- If `/health` fails, switch to offline mode and render the bundled dataset.
- Do not block the whole page on `/value`; it is the least critical block.

---

## 6. States

| State | What the user sees |
|---|---|
| Loading | Skeleton cards; “Loading today’s picture…” |
| Empty (no lots) | “No lots yet. Start with an intake.” + **New intake** |
| No alerts | “Nothing needs attention.” |
| Stale room | Room card badge “Stale — inspect”; affected queue rows show “estimate unconfirmed” |
| Offline | Persistent banner: “Offline dataset — not live data”; writes disabled; retry button |
| Error | Inline error with **Retry**; never a red screen |
| Unauthorized | Redirect to sign-in; no data flash |
| Demo mode | Small “Demo” badge; reset/advance/excursion controls visible |

---

## 7. Acceptance criteria

1. With the seeded dataset, the page shows **three rooms** with temperature, humidity, status, capacity and occupancy.
2. The KPI strip shows rooms live, lots at risk, value at risk, and the rank-1 lot.
3. The top queue row is the lowest remaining-life lot; its **Why** expands to the five components.
4. Changing transit hours from 18 to 48 moves at least one lot between status classes without a page reload.
5. A stale room is visibly flagged within one reporting interval, and its lots say “estimate unconfirmed”.
6. An alert can be acknowledged by a supervisor/manager and disappears from the open list.
7. Stopping the API shows the offline banner and a labelled dataset; write actions are disabled.
8. No control for cooling, ventilation, relays or target temperature exists in the DOM.
9. The page has no horizontal scroll at 360 px; all touch targets are at least 44 px.
10. The page contains no “AI”, “machine learning”, “certified”, or “food safe” text.

---

## 8. What the front page must not do

- Do not show the old 3.86% / 1,842,500 DZD figures.
- Do not call the estimate a prediction or an AI result.
- Do not show a “Value protected” number that is actually value at risk.
- Do not allow a write action while offline.
- Do not hide a broken block; show the error and a retry.
- Do not put refrigeration controls behind a “demo” toggle; remove them entirely.

---

## 9. Build dependency

The front page needs `GET /rooms`, `GET /queue`, `GET /alerts` and `GET /value`. Those arrive in slices 1–3. Building the visual shell earlier is possible, but it will be rework. Recommended order:

```
T02–T05  repo safety + test harness
T06–T11  persistence + three rooms + clock
T12–T18  telemetry + history + excursions + stale + alerts
T19–T22  engine + status + queue
T51–T52  router + Today page + Rooms
```

The first implementation step is **T02**: repository hygiene. The first visible screen is **T52**, after the data it needs exists.
