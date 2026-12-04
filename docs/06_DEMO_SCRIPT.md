# SmartStock Agro — Demo Script

**Slot assumed:** 3 minutes (confirm the real slot before rehearsal).
**Rule:** every screen ends in a human action. The system never controls equipment.
**Spine:** queue → intake → excursion → propose → approve → certificate/QR → write-off → proof.

---

## 1. Pre-demo checklist (10 minutes before)

| Check | Done when |
|---|---|
| Backend seeded and healthy | `/api/v1/health` shows API, DB and simulator OK |
| Three rooms visible | ROOM-1, ROOM-2, ROOM-3 with occupancy |
| One lot is clearly rank 1 | Queue shows the reason and days left |
| Demo excursion is rehearsed | Button/path known; recovery known |
| Manager account signed in | Name appears on approval |
| Certificate PDF opens on the demo phone | QR points to `/verify/{sha256}` |
| Offline dataset tested | Stop API, banner appears, UI still renders |
| Backup video ready | Plays without network |
| Laptop power and hotspot | Charged; hotspot tested |
| Screens at 125% zoom | Readable from the back of the room |

---

## 2. Three-minute script

| Time | Show | Say |
|---|---|---|
| 0:00 | Dispatch queue | "This is the morning decision. Lot 1 leaves first — and here is exactly why: base life, delay, days stored, temperature loss." |
| 0:25 | Lot intake, assisted grade, override reason | "The clerk decides the grade. If they override the suggestion, the reason is recorded in the lot timeline." |
| 0:50 | Rooms → inject a 48 h tomato-room failure | "The room warms. The system does not touch the fridge. It alerts a person and re-ranks the lots." |
| 1:15 | Queue after excursion | "7.2 days of life gone in two days. The order may change. The manager can see which lots are now critical." |
| 1:35 | Propose order | "Select lots, add buyer and transit time. This creates a pending proposal. Nothing has moved yet." |
| 1:55 | Orders → approve as named manager | "Nothing ships without a named person. The approval writes the audit event and issues the loading record." |
| 2:15 | Certificate PDF + QR on phone | "The receiver scans the QR, sees the record, and confirms receipt. The hash shows the record was not edited." |
| 2:35 | Proof page | "Expiry order beats FIFO when capacity is tight. The temperature log adds a smaller, specific gain. This is a rule-based spoilage model, not machine learning." |
| 2:50 | Close | "One site pilot. We measure loss share against today's rule. The manager's own numbers decide." |

If the slot is shorter, cut intake (0:25–0:50) and write-off; keep queue, approval, certificate, proof.

---

## 3. Backup plan

| Failure | Fallback |
|---|---|
| API down | Offline banner + labelled dataset; say "this is the bundled dataset" |
| Network down | Backup video, then live offline dataset |
| PDF fails | Show the stored snapshot and hash in the verify page; explain rollback |
| Projector fails | Narrate from the printed one-page flow |
| Auth provider down | Use the pre-authenticated demo session; say so |
| A judge asks for a feature not built | "Not in this build. It is in the roadmap, and here is why we cut it." |

Never fake a live call, a customer quote, or a benchmark run.

---

## 4. Judge questions

| Question | Answer |
|---|---|
| Is this AI? | "No. It is a transparent Q10-style spoilage model over the temperature log. We compare it with FIFO and static FEFO." |
| Why not a spreadsheet? | "A good expiry sheet gets most of the ordering gain. We add temperature history, named approval, an audit chain, and a verifiable loading record." |
| Where is your data from? | "Synthetic, as the rules require. Constants are estimates until a pilot." |
| Do you control the fridge? | "No. We alert, and a person acts. There is no control endpoint in the product." |
| Is it certified / export compliant? | "No. It is a loading record with an integrity hash. It is not food-safety certification and not a legal signature." |
| Is it new? | "Coldtivate and others exist. Our focus is one Algerian packhouse workflow with approval and proof." |
| What is the measurable result? | "Share of lot value lost to spoilage, measured against the site's current FIFO or ad-hoc rule, with the manager's numbers." |
| Who pays? | "The owner or operations director, from the spoilage and quality-claims budget." |
| What is not proven? | "Field accuracy, the constants, and willingness to pay. The demo proves the software path, not hardware or agronomic accuracy." |

---

## 5. Do-not-say list

Never say:

- "AI predicts spoilage" or "machine learning".
- "Certified", "food safe", "export compliant", or "legal proof".
- "3.86% loss" or "1,842,500 DZD saved" as the product's effect. Those are old prototype numbers and are superseded.
- "We control the cooling" or "the system fixes the room".
- Any customer quote or number that is not in the evidence log.
- Any benchmark figure that was not produced by the current script with the stored seed.

---

## 6. Rehearsal log

| Rehearsal | Date | Time | Failed step | Fix | Ready? |
|---|---|---|---:|---|---|
| 1 | | | | | |
| 2 | | | | | |
| 3 | | | | | |

Target: three clean runs under 3:00 before 07:00 Saturday.
