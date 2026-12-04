# Source Register

**Rule:** every figure in the deck, the UI, or the README must map to a row here, or be labelled **estimate** or **synthetic**.
**No invented citations.** If a source cannot be opened and checked, it does not go in the deck.

---

## 1. Types

| Type | Meaning |
|---|---|
| `official` | Government, FAO, World Bank, GS1, or peer-reviewed source that was opened and checked |
| `customer` | A dated, anonymised entry in `CALL_LOG.md` |
| `synthetic` | Produced by the benchmark or simulator with a stored seed |
| `estimate` | A modelling assumption with no external calibration |
| `internal` | Repo evidence, audit, or measurement |

---

## 2. Register

| # | Figure used | Value | Type | Source (path or URL) | Date checked | Used in |
|---|---|---|---|---|---|---|
| S-01 | Benchmark loss table | FIFO 22.43 ± 0.37%, static FEFO 2.46 ± 0.24%, model 2.31 ± 0.23% (scenario A) | synthetic | `SPECIFICATION.md` §10; must be reproduced by `simulation/smartstock_benchmark.py` | 2026-12-04 | Proof page, deck |
| S-02 | Held-out pair-order accuracy | FIFO 50.1%, static FEFO 90.5%, model 90.9% | synthetic | `SPECIFICATION.md` §10; must be reproduced by the held-out script | 2026-12-04 | Proof page, deck |
| S-03 | Old prototype benchmark | ADHOC 25.75%, FIFO 17.17%, DYNAMIC_FEFO 3.86%; 1,842,500 DZD saved vs FIFO | synthetic, superseded | `simulation/fefo_vs_fifo_sim.py` | 2026-12-04 | Audit only; **not** the deck |
| S-04 | Crop constants | Citrus 4–8 °C / 35 d / Q10 2.5; tomato 10–13 °C / 14 d / Q10 2.5; potato 4–10 °C / 60 d / Q10 2.0 | estimate | `SPECIFICATION.md` §10; `crop_profile.source_note` | 2026-12-04 | UI, README |
| S-05 | Pre-arrival temperature | 28 °C | estimate | `SPECIFICATION.md` §10 | 2026-12-04 | Engine |
| S-06 | Chilling penalty | 0.15 per °C below T_min | estimate | `SPECIFICATION.md` §10 | 2026-12-04 | Engine |
| S-07 | ROI illustration | V=50,000,000 DZD, l=10%, r=15%, P=240,000 DZD → benefit 750,000; net 510,000; breakeven 4.8%; payback 3.8 months | synthetic illustration | `SPECIFICATION.md` §10 | 2026-12-04 | Deck, clearly labelled invented inputs |
| S-08 | NFR measurements | to be filled after T67 | internal | `07_SUBMISSION_CHECKLIST.md` | — | README, deck |
| S-09 | Customer loss figure | none yet | customer | `evidence/CALL_LOG.md` | — | Business case |
| S-10 | Willingness to pay | none yet | customer | `evidence/CALL_LOG.md` | — | Business case |

---

## 3. Figures that must not appear without a source

- Any DZD loss or saving.
- Any percentage loss reduction.
- Any tonnes or kg of spoilage.
- Any site count, market size, TAM/SAM/SOM.
- Any customer quote.
- Any price or willingness-to-pay statement.
- Any claim of accuracy, calibration, or field validation.

---

## 4. Honest limits to state

- Remaining-life accuracy depends on intake quality input and constants not calibrated with real pilot data.
- The simulator proves the software path, not hardware accuracy.
- Benchmark truth and model come from the same synthetic generator family; this does not prove field accuracy.
- A hash shows that a certificate matches the stored record. It is not a legal signature or independent notarisation.
- The product is decision support; it does not control refrigeration and does not certify food safety.
