# SmartStock Agro — Submission Checklist

**Deadline:** Saturday 5 December 2026, 08:00
**Feature freeze:** 01:00
**Submit:** 07:00 (one hour buffer)
**Source:** `docs/SPECIFICATION.md` §16, plus the Kodikos submission rules.

---

## 1. Hard gates (all must be YES)

| # | Gate | Evidence required | Status |
|---|---|---|---|
| G01 | No `.env`, `node_modules`, build output, `dist`, `__pycache__`, or real data in the repo | `git ls-files` scan output | TODO |
| G02 | Working `.gitignore` at repo root | File exists; `git status` clean of generated files | TODO |
| G03 | `frontend/.env` untracked and rotated if it ever held a secret | Git history check; `.env.example` only | TODO |
| G04 | No refrigeration/relay control endpoint, UI control, or live firmware path | Code search; T07 test passes | TODO |
| G05 | No public MQTT broker in the demo path; simulator is default | Boot with network disabled | TODO |
| G06 | Hosted auth; anonymous approval returns 401; clerk approval returns 403 | T12 test output | TODO |
| G07 | Pending proposal moves no lot | T11 test output | TODO |
| G08 | Expired lot cannot be dispatched | T14 test output | TODO |
| G09 | Certificate PDF + SHA-256 + QR + public verify | Manual scan + T15 | TODO |
| G10 | Hash chain detects an edited event | T17 test output | TODO |
| G11 | Reset with the same seed produces the same numbers | T18 test output | TODO |
| G12 | At least 15 automated tests pass on a fresh machine | `pytest` output; CI log | TODO |
| G13 | Offline fallback renders with a labelled dataset | Stop API; screenshot | TODO |
| G14 | Benchmark re-run matches the deck, or the mismatch is disclosed | Script output + deck number | TODO |
| G15 | Every deck figure has a source or says "estimate" | `docs/evidence/SOURCES.md` | TODO |
| G16 | Evidence log has 3+ real, anonymised entries, or the pitch says none yet | `docs/evidence/CALL_LOG.md` | TODO |
| G17 | No claim of AI/ML, certification, food safety, or export compliance | Search slides/screens for banned words | TODO |
| G18 | README setup in ≤ 5 steps; one command starts everything | Fresh-machine run | TODO |
| G19 | Reused boilerplate and AI-assisted code declared | README section | TODO |
| G20 | NFR numbers measured and written down | `NFR` table in README or audit | TODO |
| G21 | Backup demo video recorded and playable offline | Video file + phone test | TODO |
| G22 | Demo rehearsed three times under the real slot | `06_DEMO_SCRIPT.md` rehearsal log | TODO |
| G23 | Submission rules checked against the Kodikos problem document | Signed checklist | TODO |
| G24 | No commit or push without explicit owner permission | Git log | TODO |

---

## 2. Repository hygiene commands

```bash
cd "KODIKOS"
git ls-files | wc -l
git ls-files | grep -c node_modules
git ls-files | grep -c '\.pio/'
git ls-files | grep -c '__pycache__'
git ls-files | grep -c 'frontend/dist/'
git ls-files | grep -E '(^|/)\.env$'
```

Expected after cleanup: `node_modules`, `.pio`, `__pycache__`, `frontend/dist` and `.env` all return `0` or no output.

---

## 3. Test gate

| Suite | Command | Requirement |
|---|---|---|
| Backend unit + API | `cd backend && pytest -q` | T01–T18, all green |
| Frontend build | `cd frontend && npm run build` | No errors |
| Browser smoke | documented command | Rooms, queue, order, approve, verify |
| Fresh machine | Docker Compose or README | Starts and seeds without manual steps |

---

## 4. Honesty gate

Before submitting, confirm all are **NO**:

- Do we say "AI" or "machine learning" anywhere?
- Do we say "certified", "food safe", "export compliant", or "legal proof"?
- Do we present the old 3.86% / 1,842,500 DZD as the product's effect?
- Do we show a customer quote or number that is not in the evidence log?
- Do we show a benchmark number not produced by the current script?
- Do we claim hardware accuracy from the simulator?
- Do we hide a broken feature instead of removing it from the demo?

---

## 5. Final 60 minutes

| Time | Action |
|---|---|
| 06:00 | Freeze code. Run full test suite. |
| 06:10 | Fresh-machine start from README. |
| 06:20 | Verify repo scan is clean. |
| 06:30 | Record/confirm backup video. |
| 06:40 | Rehearse the 3-minute demo once. |
| 06:50 | Upload submission. |
| 07:00 | Submit. Stop touching the repo. |

---

## 6. Sign-off

| Role | Name | Confirmed |
|---|---|---|
| Technical lead | | |
| Demo presenter | | |
| Business evidence owner | | |
| Submission owner | | |

Submission is not complete until every hard gate above is marked **DONE** with evidence, or explicitly disclosed as missing in the pitch.
