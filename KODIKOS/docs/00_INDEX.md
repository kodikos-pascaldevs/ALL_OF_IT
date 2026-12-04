# SmartStock Agro — Documentation Index

**Status date:** Friday 4 December 2026, 10:50 (Africa/Algiers)
**Deadline:** Saturday 5 December 2026, 08:00 — feature freeze 01:00, submission 07:00.
**Repository:** `KODIKOS/` (React + Vite frontend, FastAPI backend, Python simulator)
**Mode:** design and organisation only. No feature code is changed until the user writes `IMPLEMENT TASK-XX`.

---

## 1. Canonical source of truth

| Document | Role | Status |
|---|---|---|
| [`SPECIFICATION.md`](./SPECIFICATION.md) | SRS and system design: sections 1–16, FR-01…FR-37, NFR-01…NFR-19 | **Canonical.** Rebuilt in correct order; original preserved in `_archive/SPECIFICATION.raw.md`. |
| [`02_IMPLEMENTATION_AUDIT.md`](./02_IMPLEMENTATION_AUDIT.md) | What the repo actually does today, with file/line evidence | Current |
| [`03_IMPLEMENTATION_ROADMAP.md`](./03_IMPLEMENTATION_ROADMAP.md) | Ordered Phase 0–10 task plan with tests and completion criteria | Current |
| [`04_ARCHITECTURE_DECISIONS.md`](./04_ARCHITECTURE_DECISIONS.md) | Target architecture, flows, DB relationships, open decisions, spec inconsistencies | Current |
| [`05_PRIORITY_MATRIX.md`](./05_PRIORITY_MATRIX.md) | P0 / P1 / P2 by requirement and task | Current |
| [`06_DEMO_SCRIPT.md`](./06_DEMO_SCRIPT.md) | 3-minute demo spine and judge Q&A | Current |
| [`07_SUBMISSION_CHECKLIST.md`](./07_SUBMISSION_CHECKLIST.md) | Submission gates and evidence required | Current |
| [`08_P0_SYSTEM_DESIGN.md`](./08_P0_SYSTEM_DESIGN.md) | Concrete design for the 13 P0-A features: components, tables, APIs, flows, acceptance checks | Current |
| [`09_FRONT_PAGE_SPEC.md`](./09_FRONT_PAGE_SPEC.md) | First screen after login: copy, layout, inputs, states, acceptance criteria | Current |
| [`10_FRONTEND_CONTRACT.md`](./10_FRONTEND_CONTRACT.md) | **Living file**: after each backend feature, what the UI needs as input and gives as output | Update every task |
| [`evidence/CALL_LOG.md`](./evidence/CALL_LOG.md) | Anonymised customer conversation record (empty until real calls happen) | Template |
| [`evidence/SOURCES.md`](./evidence/SOURCES.md) | Source register for every number used in the deck | Template |

If any document contradicts `SPECIFICATION.md`, the specification wins.

---

## 2. Reading order

1. `SPECIFICATION.md` §1–§5 — purpose, current baseline, users, FRs.
2. `02_IMPLEMENTATION_AUDIT.md` — what is actually built versus claimed.
3. `03_IMPLEMENTATION_ROADMAP.md` — the only authorised build order.
4. `04_ARCHITECTURE_DECISIONS.md` — target design and decisions still open.
5. `08_P0_SYSTEM_DESIGN.md` — concrete P0-A design and acceptance checks.
6. `09_FRONT_PAGE_SPEC.md` — the first screen, its inputs and states.
7. `05_PRIORITY_MATRIX.md` — what must work for the demo.
8. `06_DEMO_SCRIPT.md` — what the judges will see.
9. `07_SUBMISSION_CHECKLIST.md` — what must be true before 07:00 Saturday.

---

## 3. Status legend

Used everywhere, exactly these five values:

| Status | Meaning |
|---|---|
| **COMPLETE** | Implemented and verified by reading the code and, where possible, running it. |
| **PARTIAL** | Some of the requirement exists, but a stated acceptance test would fail. |
| **BROKEN** | Code exists but produces a wrong or unsafe result, or violates a hard rule. |
| **MISSING** | No implementation exists. |
| **NOT VERIFIED** | Code exists but could not be executed in this environment, or the requirement source is unavailable. |

---

## 4. Golden rules for this build

1. **Decision support only.** No endpoint, UI control, or firmware path may switch cooling, ventilation, or relays. The API is the only writer.
2. **Human control.** A pending dispatch order moves no lot. Only a named signed-in approver changes lot state.
3. **Simulator first.** The built-in Python simulator is the demo path. MQTT and ESP32/Wokwi stay optional and out of the live workflow.
4. **Honest model.** Remaining life is a transparent Q10-style spoilage heuristic over the temperature log. Never call it AI or machine learning. Constants are estimates until a pilot.
5. **No invented evidence.** Customer calls, quotes, and benchmark numbers must be real or clearly labelled synthetic/estimate.
6. **Synthetic data only.** Supplier and buyer names are codes. No real personal or company data.
7. **One task at a time.** Implement only the task the user names, add its test, run it, report files, then stop.
8. **No commit or push without explicit permission.**

---

## 5. Current one-line verdict

The repository is a **working demo prototype**, not a partial product: it has four screens, a live simulator, an in-memory API, and a reproducible 50-lot benchmark. It does **not** yet have persistence, multi-room capacity, correct aging, excursions as records, stale detection, a pending-order/approval workflow, a real certificate, audit history, losses, roles, or tests. Of 37 functional requirements, **0 are complete, 6 partial, 9 broken, 22 missing** (see the audit for the row-by-row evidence).

---

## 6. Folder map

```
KODIKOS/
├── README.md                  ← setup in 5 steps (to be written)
├── .gitignore                 ← to be added
├── .env.example               ← to be added
├── docker-compose.yml         ← Phase 10
├── backend/                   ← active P0 API
├── frontend/                  ← active P0 UI
├── simulation/                ← benchmark (new script in Phase 7)
├── scripts/                   ← seed / reset / run / smoke helpers
├── docs/
│   ├── 00_INDEX.md
│   ├── SPECIFICATION.md
│   ├── 02_IMPLEMENTATION_AUDIT.md
│   ├── 03_IMPLEMENTATION_ROADMAP.md
│   ├── 04_ARCHITECTURE_DECISIONS.md
│   ├── 05_PRIORITY_MATRIX.md
│   ├── 06_DEMO_SCRIPT.md
│   ├── 07_SUBMISSION_CHECKLIST.md
│   ├── 08_P0_SYSTEM_DESIGN.md
│   ├── 09_FRONT_PAGE_SPEC.md
│   ├── 10_FRONTEND_CONTRACT.md
│   ├── evidence/
│   ├── reference/             ← Kodikos and SmartStock PDFs
│   └── _archive/              ← raw imported documents
├── archive/                   ← retired prototype files, kept but unused
└── iot_wokwi/                 ← OPTIONAL backup clip; not in the live demo
```

---

## 7. Next action

Wait for: `IMPLEMENT TASK-01`.

TASK-01 is repository safety: `.gitignore`, untrack generated files, remove the refrigeration-control endpoint and relay toggles, make the simulator the default telemetry path, and add the pytest harness. No feature work starts before that.
