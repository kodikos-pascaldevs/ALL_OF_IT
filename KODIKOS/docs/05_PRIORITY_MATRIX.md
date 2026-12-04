# SmartStock Agro — Priority Matrix

**Date:** Friday 4 December 2026
**Rule:** P0 must work in the final demo; P1 should; P2 only if time remains.
**Source:** `docs/SPECIFICATION.md` §5–§6 and §13–§14.
**Current status:** from `docs/02_IMPLEMENTATION_AUDIT.md`.

---

## 1. Counts

| Priority | Requirements | Meaning |
|---|---:|---|
| P0 | 24 | Must work in the demo. Never cut named approval, expired block, offline fallback, or customer calls. |
| P1 | 10 | Should work; first candidates to cut if the spine slips. |
| P2 | 3 | Only if the P0 spine is green and time remains. |
| **Total** | **37** | |

### P0-A — user-approved first slice (implement these first)

These 13 features are the agreed first implementation slice. The detailed design is in `08_P0_SYSTEM_DESIGN.md`.

| # | Feature | FR | Task(s) | Current | Slice |
|---|---|---|---:|---|---|---|
| 1 | Multiple cold rooms and capacity | FR-04 | T08, T18 | BROKEN | 1 |
| 2 | Temperature history | FR-07 | T12, T13 | MISSING | 2 |
| 3 | Excursion records | FR-08 | T14 | BROKEN | 2 |
| 4 | Stale sensor detection | FR-09 | T15, T18 | MISSING | 2 |
| 5 | Dynamic remaining-life estimate | FR-13 | T20 | BROKEN | 3 |
| 6 | Explainable shelf-life calculation | FR-14 | T20, T25 | MISSING | 3 |
| 7 | Improved FEFO dispatch queue | FR-16 | T22 | PARTIAL | 3 |
| 8 | Human-approved dispatch | FR-17, FR-18 | T34, T36, T37, T39 | BROKEN | 5 |
| 9 | Lot event timeline | FR-22 | T27, T32 | MISSING | 4 |
| 10 | Persistent database | FR-32 | T06, T07 | MISSING | 1 |
| 11 | Write-off and loss records | FR-27 | T30 | MISSING | 4 |
| 12 | Corrected benchmark | FR-30, FR-31 | T47–T50 | PARTIAL | 6 |
| 13 | Offline demo fallback | FR-35 | T57 | BROKEN | 7 |

**Implicit prerequisites:** T02–T05 (safety/test harness), T10 (seed/reset), T12 (validated telemetry), T19 (crop profiles), T24 (intake). These are P0 because the 13 features cannot work without them.

**P0-B — same demo, immediately after P0-A:** certificate PDF/QR/SHA-256 (FR-23, T41–T46), audit verification (FR-32, T28), expired-lot block (FR-21, T30/T36), status classes (FR-15, T21), seed/reset (FR-33, T10), evidence log (FR-34, T60). Do not cut these from the pitch; they complete the human-control and traceability story.

---

## 2. Full matrix

| FR | Requirement | Pri | Phase | Task(s) | Acceptance test | Current | Demo spine |
|---|---|:---:|:---:|---|---|---|---|
| FR-01 | Lot intake with crop, room, supplier, kg, value, harvest date, delay | P0 | 3 | T24 | T01 | PARTIAL | Yes |
| FR-02 | Assisted grading; override requires reason | P1 | 3 | T23 | T02 | MISSING | Optional |
| FR-03 | Unique lot ID and printable QR label | P1 | 3/6 | T26, T43 | Scan | MISSING | Yes (QR) |
| FR-04 | Multiple rooms with capacity and live occupancy | P0 | 1 | T08, T18 | T03 | BROKEN | Yes |
| FR-05 | Predicted occupancy for 7 days | P2 | 9 | T62 | Manual | MISSING | No |
| FR-06 | Validated, timestamped telemetry | P0 | 2 | T12, T17 | T04 | PARTIAL | Yes |
| FR-07 | Room history, filterable by range | P0 | 2 | T13 | Manual | MISSING | Yes |
| FR-08 | Excursion record with start, end, peak, duration | P0 | 2 | T14 | T05 | BROKEN | Yes |
| FR-09 | Stale sensor detection and inspect flag | P0 | 2 | T15, T18 | T06 | MISSING | Yes |
| FR-10 | Alert log, acknowledgement, escalation | P1 | 2 | T16 | Ack test | MISSING | Yes (ack) |
| FR-11 | Recommended action only; no control command | P0 | 0 | T03, T17 | T07 | BROKEN | Yes |
| FR-12 | Editable crop profiles with source note | P0 | 3 | T19 | Range test | PARTIAL | Yes |
| FR-13 | Remaining safe days from the temperature log | P0 | 3 | T20 | T08 | BROKEN | Yes |
| FR-14 | Explanation of days lost | P0 | 3/8 | T20, T25, T32 | T09 | MISSING | Yes |
| FR-15 | Status classes with transit margin | P1 | 3 | T21 | Transit test | PARTIAL | Yes (badge) |
| FR-16 | Ranked queue with value tie-break | P0 | 3 | T22 | T10 | PARTIAL | Yes |
| FR-17 | PENDING dispatch proposal moves no lot | P0 | 5 | T34, T39 | T11 | BROKEN | Yes |
| FR-18 | Named signed-in approval | P0 | 5 | T36, T37, T39 | T12 | MISSING | Yes |
| FR-19 | Hold/quarantine with reason; manager release | P1 | 4 | T29, T54 | Held test | MISSING | Optional |
| FR-20 | Out-of-order dispatch requires reason | P1 | 5 | T35 | T13 | MISSING | Optional |
| FR-21 | EXPIRED lot cannot be dispatched | P0 | 4/5 | T30, T36 | T14 | MISSING | Yes |
| FR-22 | Per-lot timeline | P0 | 4/8 | T27, T32, T54 | Ordered test | MISSING | Yes |
| FR-23 | Certificate PDF with hash and QR | P0 | 6 | T41, T42, T43, T46 | T15 | BROKEN | Yes |
| FR-24 | Public verify by hash | P1 | 6 | T44, T56 | Match test | MISSING | Yes (pull in) |
| FR-25 | Receiver acknowledgement closes custody | P1 | 6 | T45, T56 | Custody test | MISSING | Yes (pull in) |
| FR-26 | EPCIS 2.0 export | P2 | 9 | T61 | Schema check | MISSING | No |
| FR-27 | Write-off and cumulative loss | P0 | 4 | T30, T54 | T16 | MISSING | Yes |
| FR-28 | Value at risk separate from value saved | P0 | 4/8 | T31, T55 | Two-figure test | BROKEN | Yes |
| FR-29 | ROI calculator | P1 | 9 | T59 | Formula test | MISSING | Optional |
| FR-30 | Benchmark: FIFO, static FEFO, model + 95% CI | P0 | 7 | T47, T49, T50 | T18 | PARTIAL | Yes |
| FR-31 | Held-out ordering test | P0 | 7 | T48, T50 | Metric output | MISSING | Yes |
| FR-32 | Persistence and hash-chained audit | P0 | 1/4 | T06, T27, T28 | T17 | MISSING | Yes |
| FR-33 | Seed and reset in one action | P0 | 1 | T10 | T18 | BROKEN | Yes |
| FR-34 | Anonymised evidence log with export | P0 | 9 | T60 | 3-entry export | MISSING | Yes (business) |
| FR-35 | Labelled offline fallback | P0 | 8 | T57 | Stop API | BROKEN | Yes |
| FR-36 | Roles from hosted auth | P1 | 5 | T37, T38 | T12 | MISSING | Optional |
| FR-37 | French/Arabic labels and RTL | P2 | 9 | T63 | Toggle test | MISSING | No |

---

## 3. P0 build order (demo spine)

Build in this order. Do not start a later item while an earlier one is red.

```
1.  T02–T05        safety, no control path, simulator default, test harness
2.  T06–T11        SQLite, repositories, 3 rooms, clock, reset, health
3.  T12–T15        telemetry, history, excursions, stale
4.  T19–T22        crop profiles, Q10 life + breakdown, status, queue
5.  T24, T27–T32   intake, event log, timeline, write-off, value
6.  T34–T37        PENDING order, named approval, hosted auth
7.  T47–T50        corrected benchmark + held-out + Proof
8.  T51–T54, T57   router, rooms, queue, detail, offline
9.  T41–T43, T28, T60  P0-B: certificate, audit, evidence
10. T64–T68        tests, Docker, README, NFR numbers, demo
```

---

## 4. Never cut

| Item | Why |
|---|---|
| FR-18 named approval | The product's human-control promise and a Pool 3 rule. |
| FR-21 expired-lot block | Prevents a visibly unsafe dispatch in the demo. |
| FR-35 offline fallback | The stage network cannot be trusted. |
| FR-34 real customer evidence | Business is 55 of 100 points. |
| FR-11 no control command | Disqualification risk. |

---

## 5. First cut order (if the spine slips)

1. FR-31 held-out page → show script output.
2. FR-34 evidence screen → export a spreadsheet.
3. FR-07 room chart → show a table.
4. FR-12 crop editing → edit the seed file.
5. FR-32 chain-check screen → run it as a test.
6. All P1 and P2.

---

## 6. Honesty gates

Before any demo or submission, all must be true:

- No slide or screen says "AI", "machine learning", "predicts spoilage", "certified", "export compliant", or "food safe".
- The old 3.86% / 1,842,500 DZD figures are not presented as the product's effect.
- The benchmark page states that truth and model come from the same synthetic generator family.
- Every constant is sourced or marked `estimate`.
- Every customer number is in the evidence log with a date and role code, or is labelled `estimate`.
