SmartStock Agro: Specification Book (SRS and System Design)
4 déc. 2026 · @ilyes
1. Purpose, scope and Kodikos rule alignment
SmartStock Agro tells a cold-store or packhouse manager which lot to ship first and which room needs a person to inspect it now, then produces a human-approved loading record for that lot. It is a decision tool for one facility and one recurring workflow: intake, storage, dispatch order, loading.
Buyer and payer: packhouse or cold-storage manager (uses), owner or operations director (pays; budget line: spoilage losses and quality claims).
One measurable result: share of lot value lost to spoilage, measured against today's workaround (first-in-first-out or whoever calls first) and against a no-sensor spreadsheet rule. Targets come from the manager's own numbers, not from this document.
Kodikos rule or pool scope
How this design meets it
Synthetic or anonymized data only
All demo lots, suppliers and temperatures are generated; the evidence pack holds only anonymized call notes
No custom authentication
Hosted auth provider issues the session; the app only reads the user's name and role
Human controls consequential steps
The system proposes dispatch orders and holds; a named person approves before any lot changes state
AI must beat a simple baseline
Evaluated against FIFO and a no-sensor static FEFO rule on 20-30 held-out lots (section 10)
No dashboard without an action
Every screen ends in an action: dispatch, hold, inspect, accept or override a grade
No two-sided marketplace, no generic chatbot
Buyers get at most a read-only verification link; no listings, no bidding, no chat
Pool 3 in scope
Lot intake, traceability, temperature and excursion log, lot-level spoilage and dispatch, assisted grading, loading certificate and chain of custody, capacity visibility
Pool 3 out of scope
No refrigeration control (alerts and recommendations only; the relay and cooling toggles are removed), no sensor hardware as a deliverable (readings are simulated or imported), no food-safety or pesticide claims, no defect-detection model as the only grade, no real company data
Judging weights: Business 55, Marketing and Communication 20, Product and Engineering 25. Evidence (3+ real conversations, a named buyer, a measured cost) is the tie-breaker, so the spec treats it as a requirement, not an extra (FR-34).
2. As-is baseline: what the repo already does
The repo is a working prototype of about 1,100 lines (backend 500, frontend 700, simulation 190, ESP32 firmware 150), one commit on main. This section comes from the team's own audit of the code; I have not seen the repo myself, so treat details as unverified until a teammate confirms them.
Area
Implemented today
Backend (FastAPI)
11 REST endpoints (health, rooms, room command, excursion, reset, dispatch queue, lots, create lot, dispatch lot, benchmark, crops); in-memory state with no database; MQTT bridge to a public HiveMQ broker; background simulator every 2.5 s
Spoilage logic
Formula: base life x quality - delay x 0.18 - days stored - excursion penalty; classes CRITICAL (up to 2.5 d) and WARNING (up to 5.5 d); 3 crop profiles (citrus, tomato, potato)
Dispatch
Marks a lot DISPATCHED and returns a text string used as a certificate number
Frontend (React, Vite, Tailwind)
Cold Rooms page (temperature, humidity, ethylene, door, manual override, simulate excursion); FEFO Dispatch Queue; Lot Intake form; AI vs FIFO proof page
IoT demo (ESP32 on Wokwi)
DHT22 temperature and humidity, potentiometer as ethylene stand-in, door switch, 2 relay LEDs, MQTT every 2.5 s, auto cooling and vent logic
Simulation
50 synthetic lots over 35 days, 3 strategies, seed 42; reported 25.75% / 17.17% / 3.86% loss for ad-hoc / FIFO / dynamic FEFO
Known defects to fix first (from the audit):
1.  Only one room is created, though the UI and simulator imply three.
2.  Days in storage never increments; only excursions reduce shelf life.
3.  The excursion penalty is applied every 2.5 s, not per simulated hour, so a one-minute demo excursion can erase about 8 days.
4.  Manual cooling and vent toggles do not change the simulated temperature, and they also conflict with the Pool 3 out-of-scope rule on refrigeration control.
5.  The "certificate" is a text string: no document, QR code, signature or custody chain.
6.  No capacity (m3 or occupancy), no per-lot event history, no write-off or loss record, no assisted grading.
7.  "Value protected" sums the value of all non-safe lots, which is value at risk, not value protected.
8.  No database, no audit log, no tests, no roles; the frontend shows an error instead of data when the backend is down.
9.  Repo hygiene: node_modules, build output, dist, .env and __pycache__ are committed, and there is no root README or .gitignore. Rotate anything that was in .env and delete it from history before the repo goes public.
Pool 3 coverage today: roughly half. Lot intake and dispatch exist; traceability, capacity visibility, assisted grading, a real chain-of-custody certificate and a loss record do not.
Caveat on the reported benchmark: the 3.86% figure compares against FIFO and ad-hoc, which are weak baselines, and the loss comes from the same formula that ranks the lots. My own benchmark (separate files, section 10) found that a no-sensor static FEFO rule already captures most of the gain. Do not present 17.17% to 3.86% as the product's effect.
3. Landscape: similar products and what we borrow
The closest existing product is Coldtivate, an open-source cold-room app for smallholder produce; the closest commercial one is Zest Labs. Neither targets Algerian packhouses, and neither is a simple per-lot dispatch order with a human approval step, which is the niche here. Rows marked "checked" were opened for this spec; rows marked "team research" come from the team's catalogue and I have not verified them.
Product
What it does
Evidence
Borrowed as
Coldtivate (BASE Foundation and Empa)
Cold-room monitoring with occupancy, sensor data, in-app and SMS alerts, farmer registration, revenue sharing
Checked
Occupancy view (FR-04, FR-05), SMS-style alert log (FR-10)
Coldtivate Time-to-Pick-Up model
Recomputes remaining storage days per crate from room temperature, crop type and harvest date; defines storage life so the crop still lasts 12 h at 30 C after removal
Checked
Remaining-days recomputation (FR-13), a "leaves room with enough life to reach market" margin (FR-15)
Zest Labs Zest Fresh
Pallet sensors recompute remaining shelf life and route short-life pallets to nearer stores; claims 50% less retailer waste (company statement, no method given)
Checked
Route-by-remaining-life rule (FR-16, FR-17); never quote their 50% as ours
GS1 EPCIS 2.0
Standard event format for status, location, movement and chain of custody; adds JSON-LD, a REST API and sensor data
Checked
Per-lot event timeline and export (FR-22, FR-26)
SINMEC-style certificates
Public QR verification, SHA-256 evidence hash, PDF certificate
Team research
Certificate with hash and QR (FR-23, FR-24)
Receiver-signature products (Neurobird, TransFollow)
Receiver signature closes custody
Team research
Receiver acknowledgement (FR-25)
Warehouse systems (Datex, Fast WMS, others)
FEFO enforced at pick, quarantine or hold, full audit trail, buyer read-only portal
Team research
FEFO block with reason (FR-20, FR-21), hold (FR-19), audit log (FR-32), read-only link (FR-24)
Export-document tools (Sighthem, Banao)
Phytosanitary, origin and health document sets
Team research
Export-ready data fields only, no document generation (FR-26); this is the scaling path, not the demo
Modelling caution from the literature. A dynamic predictive-microbiology study (octopus, not produce) found that a Q10 rule did not predict shelf life well under fluctuating temperatures, and that stepping the model through the actual temperature record and using a kinetic mean temperature fitted better than a plain mean. That supports our approach of integrating aging over the logged temperature series, and it is a reason to describe our constants as estimates until pilot data calibrates them.
What to say about novelty: the idea is not new. The differentiator is the combination: lot-level remaining life from the facility's own temperature log, a ranked dispatch order, a named human approving it, and a verifiable loading record, packaged for a single Algerian packhouse with FR/AR support.
4. Users, buyer and use cases
Four roles use the system; one person pays. Role names are working assumptions until the customer calls confirm them.
Role
Does what
Needs from the system
Authority
Intake clerk
Registers each arriving lot, grades it
A 60-second form, a suggested grade
Create lot; accept or override grade
Cold-room supervisor
Watches rooms, reacts to alerts
Which room to inspect first, alert history
Acknowledge alerts, place a lot on hold
Loading or sales manager
Decides what ships today
A ranked queue and a ready dispatch order
Approve or reject dispatch orders
Owner or operations director (payer)
Judges whether it pays
Loss record, ROI view
Read-only plus approvals above a value threshold
Buyer or receiver (external)
Confirms goods received
A verification link and acknowledgement button
Read-only, one action: acknowledge receipt
Primary use cases
1.  Morning dispatch. The manager opens the queue, sees lots ranked by safe days remaining and why, adjusts the order for a real customer constraint, and approves.
2.  Excursion response. A room reading leaves its crop range or goes silent; the supervisor gets an alert with the affected lots and the days lost, inspects the room, and acknowledges. The system never touches the refrigeration.
3.  Intake and grading. The clerk enters a lot; the system suggests a grade and starting life; the clerk accepts or overrides with a reason.
4.  Loading and custody. The approved order produces a certificate with a hash and QR; the receiver confirms receipt and the custody chain closes.
5.  Loss review. At month end the owner sees what was written off, why, and what an earlier dispatch would have saved, using the manager's own prices.
Beachhead customer: a packhouse or cold store with several rooms, daily dispatch and paper intake sheets. The brief's 2,984 recorded cold rooms (Commerce Minister, Oct 2021) is the outer population, not the first market.
5. Functional requirements
There are 37 requirements. P0 must work in the final demo, P1 should, P2 only if time remains. Each has an acceptance test a teammate can run in under a minute.
ID
Requirement
Pri
Acceptance test
FR-01
Lot intake: crop, room, supplier code, weight (kg), value (DZD), harvest date, pre-arrival delay (h)
P0
Submit form; lot appears in queue within 2 s; invalid weight or crop is rejected with a message
FR-02
Assisted grading: system suggests a grade and starting life from quality inputs; user accepts or overrides with a reason
P1
Override without a reason is refused; override and reason appear in the lot timeline
FR-03
Unique lot ID and printable label with QR
P1
Scanning the QR opens the lot page
FR-04
Multiple rooms, each with capacity (m3 or pallet slots) and live occupancy %
P0
Three rooms shown; adding a lot raises the occupancy of its room
FR-05
Predicted occupancy for the next 7 days from planned dispatches
P2
Approving a dispatch lowers the predicted occupancy on its date
FR-06
Telemetry ingestion (temperature, humidity, ethylene, door) from MQTT or a simulator, validated and timestamped
P0
A reading of 500 C is rejected; a valid one updates the room within 3 s
FR-07
Room history log: time series per room, filterable by range
P0
Chart of the last 24 simulated hours loads in under 1 s
FR-08
Excursion detection against each crop's range and tolerance, with start, end, peak and duration
P0
Injecting +8 C for 3 h creates one excursion record with those fields
FR-09
Stale-sensor detection: a room silent for more than 3 reporting intervals is flagged, and its lots show "inspect room"
P0
Stopping the simulator flags the room and its lots within one interval
FR-10
Alert log with acknowledgement, who and when; simulated SMS or WhatsApp outbox for the demo; escalation if unacknowledged after N minutes
P1
Alert stays "open" until acknowledged; escalation entry appears after N minutes
FR-11
Each alert carries a recommended human action (check door, call technician); the system issues no control command
P0
No endpoint or UI element can switch cooling, vent or relays
FR-12
Crop profiles (range, base life, aging rate, source note) stored as editable data
P0
Changing a crop's range changes its excursion threshold without code changes
FR-13
Remaining safe days per lot, recomputed on the simulated clock from the room's temperature log
P0
Advancing the clock 24 h with in-range readings lowers every lot by 1 day
FR-14
Explanation per lot: days lost to delay, storage, excursions, quality
P0
Components sum to the displayed remaining days
FR-15
Status classes (OK, WARNING, CRITICAL, EXPIRED) with a market-margin rule: a lot is CRITICAL if it cannot reach the buyer with a configured margin
P1
Changing transit time moves a lot between classes
FR-16
Ranked dispatch queue by remaining life, with value and room; ties by higher value
P0
Lowest remaining life is rank 1; order matches the model on the test set
FR-17
Dispatch order proposal: lots, buyer name, truck, planned date, generated by the system or built by the user
P0
Proposal is created in PENDING and moves no lot
FR-18
Approval by a named signed-in user; approval changes lot state and writes the audit log
P0
Anonymous approve returns 403; approved lots leave the queue
FR-19
Hold or quarantine a lot with a reason; released only by a manager
P1
Held lot cannot be proposed; release is logged
FR-20
Out-of-order dispatch (skipping a lower-life lot) requires a typed reason
P1
Order without reason is refused; reason shows on certificate
FR-21
An EXPIRED lot cannot be dispatched; it can only be written off
P0
Dispatch call on an expired lot returns an error
FR-22
Per-lot timeline of events: intake, grade, room moves, excursions, holds, dispatch, receipt
P0
Timeline lists each event with time and actor, in order
FR-23
Loading certificate as a PDF: lot, quantity, grade, storage summary,SmartStock Agro: Specification Book, Part 2
Dec 4, 2026 · @lyou
Continues Part 1 (sections 1 to 8). Requirement IDs (FR, NFR) refer to Part 1.
9. API specification
The API is the only writer, and no endpoint controls refrigeration. Paths are proposed; map the 11 existing endpoints onto them and delete the room command endpoint (FR-11). All paths start with /api/v1.
Method and path
Who
Does
FR
GET /health
public
API, database and broker status
35
GET /rooms
signed in
Rooms with latest reading, status, capacity, occupancy
04, 09
GET /rooms/{id}/readings?from&to
signed in
Temperature history
07
GET /rooms/forecast?days=7
signed in
Predicted occupancy
05
POST /telemetry
simulator or bridge key
Validate and store one reading
06, 08
GET, PUT /crops/{key}
PUT: manager
Crop profile with source note
12
POST /grading/suggest
clerk
Suggested score, grade, starting life
02
POST /lots
clerk
Create lot, accept or override grade
01, 02
GET /lots/{id}
signed in
Lot, life breakdown, timeline
14, 22
GET /lots/{id}/label
clerk
Printable QR label
03
GET /queue?transit_h=
signed in
Ranked lots with status class
13, 15, 16
POST /lots/{id}/hold, /release
hold: supervisor; release: manager
Quarantine with reason
19
POST /lots/{id}/writeoff
manager
Loss record
21, 27
POST /orders
manager
Create PENDING dispatch proposal
17, 20, 21
POST /orders/{id}/approve, /reject
manager
Named decision; approval moves lots and issues certificate
18, 23
GET /certificates/{id}.pdf
signed in
Loading certificate
23
GET /verify/{sha256}
public
Read-only record check
24
POST /verify/{sha256}/receipt
holder of the link
Receiver acknowledgement
25
GET /lots/{id}/epcis
manager
EPCIS 2.0 JSON export
26
GET /alerts; POST /alerts/{id}/ack
ack: supervisor
Alert log and acknowledgement
10, 11
GET /losses; GET /value; POST /roi
manager, owner
Loss total, value at risk, value saved, ROI
27, 28, 29
GET /benchmark; GET /benchmark/holdout
signed in
Stored-seed results
30, 31
GET /audit/verify
owner
Recompute the hash chain
32
POST /demo/reset, /demo/excursion, /demo/clock
manager, demo mode only
Seed, inject failure, advance clock
33, 08, 13
GET, POST /evidence; GET /evidence/export
owner
Anonymized call log
34
Contracts for the two critical calls
POST /api/v1/orders
{"lot_ids": ["LOT-0012"], "buyer_code": "B-03", "truck": "T-01",
 "planned_date": "2026-12-05", "transit_h": 18, "out_of_order_reason": null}

201 {"id": "ORD-0007", "status": "PENDING"}
409 {"code": "REASON_REQUIRED", "skipped_lots": ["LOT-0004"]}
409 {"code": "LOT_EXPIRED", "lot_id": "LOT-0012"}
POST /api/v1/orders/ORD-0007/approve
(no body; the approver comes from the hosted session)

200 {"status": "APPROVED", "certificate_id": "CERT-0007", "sha256": "<64 hex>"}
403 {"code": "NOT_ALLOWED"}
409 {"code": "ORDER_STALE", "detail": "a lot changed state since the proposal"}
Common errors: 401 no session, 403 wrong role, 404 unknown ID, 409 state conflict, 422 invalid or unknown field (NFR-09). Every error returns code and a readable detail.
FR-18 (P0) needs a signed-in user, so hosted sign-in is P0. Only the role restrictions (FR-36) are P1.
10. Spoilage model, AI evaluation and ROI
Ranking lots by estimated expiry cuts simulated loss from about 20% to about 2% when loading capacity is tight. The temperature log adds only a little on top of that, so the pitch must not credit sensors or "AI" with the whole gain.
Remaining-life model
s is the intake score (0 to 1), B the crop base life in days, d the pre-arrival delay in hours, T(h) the room temperature in hour h.
L_0 = B\,(0.5 + 0.5s) - \frac{d}{24}\,f(28)
R = L_0 - \sum_{h} \frac{f(T_h)}{24}
f(T) = \begin{cases} Q_{10}^{(T - T_{max})/10} & T > T_{max} \\ 1 & T_{min} \le T \le T_{max} \\ 1 + 0.15\,(T_{min} - T) & T < T_{min} \end{cases}
Crop
Range (°C)
Base life (days)
Q10
Source
Citrus
4 to 8
35
2.5
estimate
Tomato
10 to 13
14
2.5
estimate
Potato
4 to 10
60
2.0
estimate
The 28 °C pre-arrival temperature and the 0.15 chilling penalty are estimates too. Check these constants against the repo's crop profiles before coding.
• Explanation (FR-14): remaining = base − quality loss B(1−s)/2 − delay loss − days stored − temperature loss Σ(f−1)/24.
• Sensor gap (FR-09, NFR-06): age the lot as if the room were at the higher of the last reading and T_max + 5. Mark the estimate unconfirmed.
• Status (FR-15): need = transit days + margin (default 1). EXPIRED if R ≤ 0; CRITICAL if R ≤ max(2.5, need); WARNING if R ≤ max(5.5, need + 3); otherwise OK.
• Assisted grade (FR-02): s = 1 − 0.5 × damaged share − 0.1 if soft − 0.1 if overripe, kept within 0.5 to 1. A if s ≥ 0.85, B if s ≥ 0.70, else C. The clerk accepts or overrides.
• Demo check: a tomato room at 27 °C for 48 h has f = 3.61, so each lot loses 7.2 days of life: 2 normal and 5.2 extra.
Benchmark results
Policies: FIFO (oldest first), static FEFO (expiry from intake data, no sensor), model (static FEFO plus the temperature log). Loss is the share of lot value that expired or shipped with under 1 day of true life. Each scenario uses 1,000 synthetic worlds of 60 lots over 45 days; ± is a 95% interval.
Scenario
FIFO loss
Static FEFO loss
Model loss
Model better / tie / worse vs static
A. One room per crop, 1 lot shipped a day
22.43 ± 0.37%
2.46 ± 0.24%
2.31 ± 0.23%
14 / 82 / 5%
B. Two rooms per crop, 1 a day
21.77 ± 0.37%
1.82 ± 0.19%
1.68 ± 0.18%
12 / 83 / 5%
C. Two rooms, spare capacity (2 a day)
0.50 ± 0.09%
0.13 ± 0.04%
0.13 ± 0.04%
0 / 100 / 0%
D. Two rooms, no excursions
20.60 ± 0.38%
1.17 ± 0.15%
1.17 ± 0.15%
0 / 100 / 0%
E. Two rooms, truth follows a different aging law
20.49 ± 0.34%
1.42 ± 0.14%
1.21 ± 0.13%
13 / 84 / 3%
Held-out ordering (FR-31): on 200 unseen worlds of 25 lots, pair-order accuracy in scenario B is 50.1% for FIFO, 90.5% for static FEFO and 90.9% for the model.
Room failure test: one room runs 15 °C hotter for 48 h, with no other excursions, over 1,000 worlds. "At risk" means under 5 days of true life left.
Truth law
Static FEFO: at-risk lots found
Static FEFO: flags correct
Model: at-risk lots found
Model: flags correct
Q10
74.8%
100.0%
79.4%
95.3%
Square-root
72.8%
100.0%
78.8%
97.1%
What you can claim
• Against today's FIFO habit, expiry-based ordering with graded intake loses far less in simulation, when shipping capacity is tight. With spare capacity, the difference is under half a point.
• The temperature log finds 4.6 to 6.0 points more of the at-risk lots after a room failure, with a few more false flags. This is the honest case for the sensor-aware model.
• It is not machine learning. If the rules require AI to beat the simple rule, ask a mentor today whether that rule is FIFO or static FEFO. Against static FEFO the margin is thin.
• Truth and model come from the same synthetic generator family, so none of this proves field accuracy.
The script smartstock_benchmark.py (sent with this doc, standard library only, fixed seeds) reproduces every number here. It is new work, so do not mix its figures with the repo's 3.86% result or the earlier benchmark cited in Part 1.
Value and ROI
• Value at risk (FR-28): value of lots in storage or on hold at WARNING or worse.
• Value saved (FR-28): value shipped in time that a FIFO replay of the same arrivals and shipment counts would have lost. Label it "estimated".
• ROI (FR-29): V yearly stock value, l current loss share, r relative reduction, P yearly price.
\text{Benefit} = V \times l \times r \qquad \text{Net} = \text{Benefit} - P \qquad r_{breakeven} = \frac{P}{V \times l}
Illustration with invented inputs: V = 50,000,000 DZD, l = 10%, r = 15%, P = 240,000 DZD gives a benefit of 750,000 DZD, net 510,000 DZD, breakeven r = 4.8% and payback in 3.8 months. Replace all four with a manager's numbers before showing it.
11. Screens and user flows
Every screen ends in a human action. Four screens exist in the repo; extend them and add four.
Screen
State
Shows
Action
FR
Rooms
extend
3 rooms, occupancy, 24 h chart, stale flag, alerts
Acknowledge, mark inspected, hold lot
04 to 11
Dispatch queue
extend
Ranked lots, days left, status, why
Select lots, propose order
13 to 17, 20, 21
Orders and approval
new
Pending orders, skipped-lot reasons
Approve or reject
17, 18, 23
Lot intake
extend
Form, suggested grade, starting life
Accept or override
01 to 03
Lot detail
new
Timeline, life breakdown, QR
Hold, release, write off
14, 19, 22, 26, 27
Proof (benchmark)
extend
FIFO, static FEFO, model with intervals
Re-run with stored seed
30, 31
Losses and ROI
new
Loss total, value at risk, value saved
Enter own numbers, export
27 to 29, 34
Verify (public)
new
Certificate record, match or mismatch
Confirm receipt
24, 25
Shared on all screens: offline banner (FR-35), reset button in demo mode (FR-33), FR/AR toggle (FR-37). Roles follow FR-36.
Lot states
Each arrow writes one lot_event with actor and time, so the timeline, certificate and audit chain share one record.
Main flows
1.  Morning dispatch: open queue, read why lot 1 is first, select lots, add buyer and transit time, propose. A manager approves; the certificate appears.
2.  Room failure: alert opens, affected lots show days lost, supervisor acknowledges, inspects, holds damaged lots. The system sends no equipment command.
3.  Intake: enter lot, see suggested grade, accept or override with reason, print QR label.
4.  Receipt: receiver scans QR, checks the record, types name and confirmation. Custody closes.
12. Security, privacy and failure handling
The rule for every failure is the same: show it, never assume the cold chain is fine.
Area
Control
Requirement
Sign-in
Hosted provider; the API verifies the session token and reads name and role
FR-18, FR-36
Machine access
Separate key for telemetry; it can write readings only
NFR-08
Input
Typed models, value ranges, unknown fields rejected
NFR-09
Secrets
Environment variables; commit .env.example only; rotate anything already committed
NFR-08
Broker
Private broker with TLS and credentials, or simulator only; remove the public broker
NFR-08
Audit
Hash-chained events; the latest chain hash is printed on each certificate
FR-32, NFR-10
Public page
Shows lot, quantity, grade, storage summary and approver pseudonym; rate limited
FR-24, NFR-11
Data
Synthetic lots; supplier and buyer codes; no names in evidence entries
NFR-11
Demo endpoints
Disabled unless demo mode is set
FR-33
Failure
System behaviour
What the person does
Sensor silent for over 3 intervals
Room STALE, pessimistic aging, lots show "inspect room"
Inspect and acknowledge
Impossible reading
Rejected with 422 and logged
Check the sensor
Broker down
Simulator or manual reading keeps working
Nothing urgent
API unreachable
UI shows an offline banner and the labelled dataset; approvals disabled
Restart the API
Lot changed after proposal
Approval returns ORDER_STALE
Propose again
Lot expired while proposed
Approval refused
Reject order, write off
PDF generation fails
Approval rolls back; no lot moves
Retry
Server restart
State reloads from the database
Nothing
Chain check fails
First broken event is reported
Owner investigates
Limit to state honestly: a hash shows that a certificate matches the stored record. It is not a legal signature or independent notarization.
13. Test plan and requirement traceability
Eighteen automated tests meet the 15-test target in NFR-16; write the P0 ones with the feature, not after. NFR checks are listed in section 6.
Test
Checks
FR
T01
Valid lot saved; bad weight or crop rejected
01
T02
Override without reason refused
02
T03
Occupancy rises with a new lot
04
T04
500 °C reading rejected
06
T05
+8 °C for 3 h makes one excursion with start, end, peak, duration
08
T06
Silent room becomes STALE and flags its lots
09
T07
No route can switch equipment
11
T08
24 in-range hours cost exactly 1 day
13
T09
Life components sum to remaining days
14
T10
Queue order and value tie-break
16
T11
Proposal moves no lot
17
T12
Anonymous or clerk approval returns 401 or 403
18, 36
T13
Skipping a shorter-life lot without reason refused
20
T14
Expired lot cannot be dispatched
21
T15
Changing one certificate field changes the hash
23
T16
Write-off adds to the loss total
27
T17
Editing an event breaks the chain check
32
T18
Reset and same seed give the same numbers
30, 33
Traceability
FR
Pri
Built in
Verified by
01 Intake
P0
Intake, POST /lots
T01
02 Assisted grade
P1
Intake, /grading/suggest
T02
03 QR label
P1
Intake, /label
scan
04 Rooms and occupancy
P0
Rooms, /rooms
T03
05 Predicted occupancy
P2
Rooms, /rooms/forecast
manual
06 Telemetry
P0
/telemetry
T04
07 Room history
P0
Rooms, /readings
manual
08 Excursions
P0
Engine
T05
09 Stale sensor
P0
Engine, Rooms
T06
10 Alerts and escalation
P1
Rooms, /alerts
manual
11 No control commands
P0
Alerts
T07
12 Crop profiles
P0
/crops
manual
13 Remaining days
P0
Engine
T08
14 Explanation
P0
Queue, Lot detail
T09
15 Status classes
P1
Queue
manual
16 Ranked queue
P0
Queue, /queue
T10
17 Proposal
P0
Queue, /orders
T11
18 Named approval
P0
Orders
T12
19 Hold
P1
Lot detail
manual
20 Out-of-order reason
P1
Queue, /orders
T13
21 Expired block
P0
/orders
T14
22 Timeline
P0
Lot detail
manual
23 Certificate
P0
Orders, PDF
T15
24 Public verify
P1
Verify
manual
25 Receipt
P1
Verify
manual
26 EPCIS export
P2
Lot detail, /epcis
schema check
27 Write-off
P0
Lot detail, Losses
T16
28 Risk and saved value
P0
Losses, /value
manual
29 ROI
P1
Losses, /roi
manual
30 Benchmark
P0
Proof
T18
31 Held-out test
P0
Proof
script output
32 Storage and audit
P0
Database, /audit/verify
T17
33 Seed and reset
P0
/demo/reset
T18
34 Evidence log
P0
Losses, /evidence
export
35 Offline fallback
P0
All screens
stop API
36 Roles
P1
API
T12
37 FR and AR
P2
All screens
toggle
14. Build plan, team roles and cut list
Freeze features at 01:00 Saturday and submit at 07:00, one hour before the deadline. There are 24 P0 requirements, which is tight for this window, so build the demo spine first: intake, queue with explanation, excursion, approval, certificate, write-off.
Roles are by seat until the team assigns names: A backend, B engine and tests, C frontend, D business and pitch.
Time (Fri to Sat)
A backend
B engine and tests
C frontend
D business
Done when
10:30 to 11:30
SQLite schema, remove control endpoint
Repo cleanup, rotate secrets
Remove relay toggles
List of cold stores to call
Clean repo runs
11:30 to 15:00
Rooms, lots, events, seed and reset
Clock, aging model, T04 to T09
3 rooms, occupancy, intake
3 or more calls, evidence log
Queue is correct on seeded data
15:00 to 19:00
Orders, approval, hosted sign-in
Expired and order rules, write-off, T10 to T16
Approval, lot detail, losses
ROI with real inputs
Full flow works end to end
19:00 to 23:00
Certificate PDF, QR, hash chain
Benchmark endpoint, T17, T18
Proof page, offline fallback
Deck draft
Demo spine done
23:00 to 01:00
Fix bugs, Docker or setup script
Run all tests, measure NFRs
Phone layout, polish
Script and Q&A
Feature freeze
01:00 to 05:00
Sleep in two shifts
Sleep in two shifts
Sleep in two shifts
Sleep in two shifts
Everyone slept 2 h
05:00 to 07:00
README, declare reused and AI code
Fresh-machine run
Record backup video
Rehearse 3 times
Submitted at 07:00
Cut order
If the spine is not working at 19:00, drop all P1 and P2 work. If it still slips, simplify these P0 items in this order:
1.  Held-out test page: show the script output (FR-31).
2.  Evidence screen: export a spreadsheet (FR-34).
3.  Room history chart: show a table (FR-07).
4.  Crop profile editing: edit a seed file (FR-12).
5.  Chain check screen: run it as a test (FR-32).
Never cut named approval, the expired-lot block, the offline fallback or the customer calls.
Definition of done
• The acceptance test in section 5 passes.
• The change is merged to main and main still starts with one command.
• Anything unfinished is hidden, not shown broken.
15. Business case, pitch and demo script
Business is 55 of 100 points, so real conversations matter more than any extra feature.
Business case
Question
Position
Proof still needed
Who pays
Owner or operations director of a packhouse or cold store
A named role from a call
What it replaces
FIFO, memory, paper intake sheets
Their description of today's rule
Cost of the problem
Lots written off and quality claims
One number in DZD or tonnes
Offer
Yearly subscription per site; price not set
Reaction to a stated price
First market
One multi-room site with daily dispatch
One agreement to try it
Expansion
More sites, then export traceability data
An exporter's document list
Call script (about 5 minutes)
1.  How do you decide which lot leaves first today?
2.  When did you last lose a lot? How many kg, and what was it worth?
3.  What happens when a room warms up at night?
4.  Who pays for that loss, and who would approve buying a tool?
5.  What do buyers ask you to prove at loading?
6.  Would you try it on one room for two weeks? At what yearly price is it an easy yes?
Record date, role, exact quote and number in the evidence log, without names. Never fill in a call that did not happen.
Pitch outline
Slide
Message
Judging area
1 Problem
One real quote and its cost
Business
2 Today
The current rule and why it loses lots
Business
3 Buyer
Who pays, from which budget
Business
4 Demo
Rank, explain, approve, certify
Product and Engineering
5 Proof
FIFO, static FEFO, model, with limits
Product and Engineering
6 Value
ROI on the manager's numbers
Business
7 Go to market
One site pilot, then sites, then export data
Marketing and Communication
8 Ask and limits
Pilot partner; what is not yet proven
Business
Demo script (assumes 3 minutes; check the real slot)
Time
Show
Say
0:00
Queue
"Lot 1 leaves first, and here is why."
0:30
Intake with grade override
"The clerk decides; the system records the reason."
1:00
Inject a 48 h failure in the tomato room
"7.2 days of life gone in 2 days. The order may change."
1:30
Propose and approve
"Nothing ships without a named person."
2:00
Certificate and QR on a phone
"The receiver checks the record and confirms."
2:30
Proof page
"Expiry order beats FIFO; sensors add a smaller, specific gain."
Likely judge questions
Question
Answer
Is this AI?
A transparent spoilage model, not machine learning. We show it against two baselines.
Why not a spreadsheet?
A good expiry sheet gets most of the ordering gain. We add the temperature history, approval, audit and certificate.
Where is your data from?
Synthetic, as the rules require. Constants are estimates until a pilot.
Do you control the fridge?
No. We alert, and a person acts.
Is it new?
No. Coldtivate and others exist; our focus is one Algerian packhouse workflow with approval and proof.
Do not say: 3.86% loss or 1,842,500 DZD saved as the product's effect, "certified", "export compliant", or "our AI predicts spoilage".
16. Risks, open questions and submission checklist
The two largest risks are missing customer evidence and a thin margin over the static expiry rule.
Risk
Effect
Response
Owner seat
No real conversations
Weak Business score, lost tie-breaks
Call before 15:00; try packhouses, wholesalers, family contacts
D
Judges see static FEFO as the baseline
"AI beats rule" looks weak
Ask a mentor today; show the room failure test
B
Too many P0 items
Broken demo
Spine first, cut list in section 14
All
Hosted sign-in takes too long
Approval has no named user
Timebox to 90 minutes with the provider's ready-made component
A
Venue network fails
Demo stops
Run locally; offline dataset; backup video
C
Secrets in repo history
Integrity and security problem
Rotate first, then clean history
B
Overclaiming
Integrity penalty
Use the "do not say" list
D
Open questions
[ ] Did the team pass the Problem Gate (Friday 06:00), and what did the mentor change?
[ ] Does "beat a simple rule baseline" mean FIFO or static FEFO?
[ ] How many real calls are done, with what numbers?
[ ] Who holds seats A, B, C and D?
[ ] How long are the pitch and demo slots?
[ ] Do the repo's crop constants match section 10?
Corrections to Part 1
• Section 8 says seven tables but lists ten. Keep all ten.
• Hosted sign-in is needed at P0 because FR-18 depends on it.
• Section 10 here replaces the earlier benchmark that Part 1 mentions.
Submission checklist
[ ] README with setup in 5 steps or fewer
[ ] Reused boilerplate and AI-assisted code declared
[ ] No .env, node_modules, build output or real data in the repo
[ ] All automated tests pass on a fresh machine
[ ] Benchmark re-run matches the deck
[ ] Every figure in the deck has a source or says "estimate"
[ ] Measured NFR numbers written down
[ ] Backup demo video recorded
[ ] Submission rules checked against the Kodikos problem document excursions, approver, SHA-256 hash, QR
P0
PDF generates in under 5 s; changing one field changes the hash
FR-24
Public read-only verification page by hash: shows the record, never the audit log or customer data
P1
Valid hash shows the record; a modified record shows "does not match"
FR-25
Receiver acknowledgement closes custody (name and a typed confirmation in the demo)
P1
Custody status changes to RECEIVED; further edits are blocked
FR-26
Export of a lot's events as EPCIS 2.0 JSON
P2
File validates against the standard's JSON structure
FR-27
Write-off record: lot, kg, DZD, reason, date; cumulative loss view
P0
Write-off reduces stock and adds to the loss total
FR-28
Value at risk (lots at WARNING or worse) shown separately from value saved (lots dispatched before expiry that the FIFO rule would have lost)
P0
Two figures, each with its definition on the page
FR-29
ROI calculator with manager-supplied stock value, loss %, reduction %, price
P1
Output matches the formula in section 10
FR-30
Benchmark page: FIFO, static FEFO and the model, with mean loss and 95% interval over many random worlds
P0
Re-running reproduces the table with the stored seed
FR-31
Held-out test: ordering accuracy on 20-30 lots against hidden ground truth
P0
Page shows the metric and the baseline side by side
FR-32
Persistent storage and a tamper-evident audit log of every state change
P0
Restarting the server loses no lot; editing a log line breaks the chain check
FR-33
Seed and reset: restore the demo dataset in one action
P0
Reset returns to the same lots and numbers
FR-34
Evidence log: anonymized record of customer conversations (date, role, quote, number given) with export
P0
Entry fields required; export lists 3+ entries
FR-35
Demo fallback: if the backend is unreachable, the UI switches to a labelled offline dataset
P0
Stopping the backend shows a banner and still renders
FR-36
Roles (clerk, supervisor, manager, owner) from the hosted auth provider; no custom login
P1
Clerk cannot approve dispatch
FR-37
French and Arabic UI labels, right-to-left layout for Arabic
P2
Language toggle changes all labels; layout mirrors
6. Non-functional requirements
Targets below are design goals for the demo environment. Measure each one and report the number, not the target.
ID
Category
Requirement
How to verify
NFR-01
Performance
Dispatch queue for 500 lots returns in under 500 ms (p95)
Load script, 100 requests
NFR-02
Performance
Telemetry to visible update in under 3 s
Timestamp diff in a test
NFR-03
Performance
Certificate PDF in under 5 s
Timed test
NFR-04
Scalability
Supports 20 rooms, 5,000 active lots and 1 reading per room every 15 s on one small server
Seeded load test
NFR-05
Reliability
No data loss on restart; state lives in the database, not memory
Kill and restart test
NFR-06
Reliability
Silent sensors are detected and shown; a missing reading is never treated as normal
Unit test (stale case)
NFR-07
Availability for demo
UI renders from the offline dataset if the API or broker is down
Stop each service in turn
NFR-08
Security
TLS everywhere; secrets only in environment variables; none in the repo; broker uses credentials, not the public test broker
Repo scan, broker config check
NFR-09
Security
Server-side validation on every input; ranges enforced; unknown fields rejected
API tests with bad payloads
NFR-10
Security
Every state change is attributed to a signed-in user and written to a hash-chained audit log
Chain verification test
NFR-11
Privacy
No real personal or company data; supplier and buyer names are codes; roles use pseudonyms
Data review before submission
NFR-12
Explainability
Every ranked lot shows the components of its remaining life; constants are listed with their source or marked as estimates
UI check
NFR-13
Usability
Intake in under 60 s by a new user; dispatch approval in 3 clicks or fewer
Timed trial with a teammate
NFR-14
Usability
Works on a 360 px phone screen and on a desktop; touch targets at least 44 px
Browser device emulation
NFR-15
Localization
UI text in resource files for French and Arabic; dates and DZD formatted by locale
Language toggle test
NFR-16
Maintainability
One command starts everything; README lists setup in 5 steps or fewer; at least 15 automated tests pass
CI run
NFR-17
Reproducibility
Benchmark and demo data are deterministic from a stored seed
Run twice, compare output
NFR-18
Compliance
Declared boilerplate and AI-assisted code in the README; sources for every figure in the deck
Checklist before submission
NFR-19
Portability
Runs from Docker Compose or a documented local setup; no paid services required
Fresh-machine test
Honest limits to state in the pitch: accuracy of remaining-life estimates depends on the intake quality input and on constants not yet calibrated with real pilot data; simulated sensors prove the software path, not hardware accuracy.
7. System architecture
Sensors, people and the hosted login all reach one API; the API alone writes to the database, so every change can be checked and logged. Dispatch is the only step that changes a lot's fate, and it needs a named approver.
Technology choices. Items marked (existing) are in the repo today.
Layer
Choice
Reason
Web app
React, Vite, Tailwind (existing)
Already built; add routes, not a rewrite
API
FastAPI (existing)
Typed models give input validation for free
Database
SQLite for the demo, Postgres-compatible SQL
Survives restarts today; moves to Postgres without code change
Sensor path
Built-in simulator by default; private MQTT broker with TLS as an option
The demo cannot depend on a network or a public broker
Auth
One hosted provider (Clerk, Supabase or Auth0; pick one)
Rule: no custom authentication
Documents
Server-side PDF (for example ReportLab), qrcode, hashlib SHA-256
No paid service
Tests
pytest for API and engine, one browser smoke test
Gives the 15-test target in NFR-16
Run
Docker Compose, one command
NFR-19
Architecture decisions
1.  Simulator first, hardware optional. Hardware is out of scope and fragile on stage. The ESP32 and Wokwi demo stays as a backup clip, not the live path.
2.  Alerts and recommendations only. No endpoint sends a cooling, vent or relay command (FR-11). The existing relay toggles and auto-cooling logic are removed from the web app and the API.
3.  Rule-based engine, honestly named. Remaining life is a transparent aging model over the logged temperature series (section 10). Call it a spoilage model, not machine learning. A learned component is justified only if real labelled data exists.
4.  Append-only events. A lot's state is derived from its event timeline (FR-22), which also feeds the certificate and the audit chain.
5.  Single writer. Only the API writes state; the web app and the broker bridge call it.
6.  Offline dataset. The UI carries a labelled copy of the demo data and switches to it if the API is unreachable (FR-35).
8. Data model and event model
Seven tables hold the state; one append-only event table is the source of truth for each lot's history. Field names are suggestions; keep the constraints.
Table
Key fields
Constraints and notes
crop_profile
key, name, t_min, t_max, rh_min, rh_max, base_days, aging_rate, chilling_sensitive, source_note
Editable data (FR-12); source_note is required so every constant has a source or says "estimate"
room
id, name, capacity_m3, crop_group, status (LIVE, STALE, NO_DATA)
Capacity above 0; occupancy is derived, not stored
reading
id, room_id, ts, temp_c, rh, ethylene_ppm, door_open
Temperature -30 to 80, humidity 0 to 100; unique (room_id, ts); never edited
lot
id, crop_key, room_id, supplier_code, quantity_kg, value_dzd, harvest_date, delay_hours, intake_score, grade, start_life_days, state
State: IN_STORAGE, HELD, PROPOSED, DISPATCHED, RECEIVED, WRITTEN_OFF
lot_event
id, lot_id, ts, type, actor, payload, prev_hash, hash
Append-only; the lot timeline and the audit chain (FR-22, FR-32)
dispatch_order
id, lot_ids, buyer_code, truck, planned_date, status, proposed_by, approved_by, approved_at, reason_if_out_of_order
PENDING until a named approver; approver differs from nobody in the demo, but is always recorded
certificate
id, order_id, pdf_path, sha256, issued_at, received_by, received_at
Hash covers the record fields; any edit changes it (FR-23)
alert
id, room_id, kind, opened_at, acknowledged_by, acknowledged_at, escalated_at, recommended_action
Open until acknowledged (FR-10)
loss_record
id, lot_id, kg, value_dzd, reason, ts
One per write-off (FR-27)
evidence_entry
id, date, role_code, quote, number_given, unit, anonymized
Feeds the evidence pack (FR-34); no names
Event types: LOT_RECEIVED, GRADE_SUGGESTED, GRADE_ACCEPTED, GRADE_OVERRIDDEN, ROOM_MOVED, EXCURSION_STARTED, EXCURSION_ENDED, SENSOR_STALE, HELD, RELEASED, DISPATCH_PROPOSED, DISPATCH_APPROVED, CERTIFICATE_ISSUED, RECEIVED, WRITTEN_OFF.
Mapping to EPCIS 2.0 (P2, FR-26): each event carries what (lot ID), when (timestamp), where (room or truck), why (business step, such as storing, shipping, receiving) and how (a disposition such as in storage or expired). Excursions export as sensor data on the same event. The standard's JSON structure is documented at GS1 EPCIS.
Hash chain: each lot_event.hash = SHA-256 of the event fields plus prev_hash. A verifier recomputes the chain and reports the first broken link.
SmartStock Agro: Specification Book, Part 2
Dec 4, 2026 · @lyou
Continues Part 1 (sections 1 to 8). Requirement IDs (FR, NFR) refer to Part 1.
9. API specification
The API is the only writer, and no endpoint controls refrigeration. Paths are proposed; map the 11 existing endpoints onto them and delete the room command endpoint (FR-11). All paths start with /api/v1.
Method and path
Who
Does
FR
GET /health
public
API, database and broker status
35
GET /rooms
signed in
Rooms with latest reading, status, capacity, occupancy
04, 09
GET /rooms/{id}/readings?from&to
signed in
Temperature history
07
GET /rooms/forecast?days=7
signed in
Predicted occupancy
05
POST /telemetry
simulator or bridge key
Validate and store one reading
06, 08
GET, PUT /crops/{key}
PUT: manager
Crop profile with source note
12
POST /grading/suggest
clerk
Suggested score, grade, starting life
02
POST /lots
clerk
Create lot, accept or override grade
01, 02
GET /lots/{id}
signed in
Lot, life breakdown, timeline
14, 22
GET /lots/{id}/label
clerk
Printable QR label
03
GET /queue?transit_h=
signed in
Ranked lots with status class
13, 15, 16
POST /lots/{id}/hold, /release
hold: supervisor; release: manager
Quarantine with reason
19
POST /lots/{id}/writeoff
manager
Loss record
21, 27
POST /orders
manager
Create PENDING dispatch proposal
17, 20, 21
POST /orders/{id}/approve, /reject
manager
Named decision; approval moves lots and issues certificate
18, 23
GET /certificates/{id}.pdf
signed in
Loading certificate
23
GET /verify/{sha256}
public
Read-only record check
24
POST /verify/{sha256}/receipt
holder of the link
Receiver acknowledgement
25
GET /lots/{id}/epcis
manager
EPCIS 2.0 JSON export
26
GET /alerts; POST /alerts/{id}/ack
ack: supervisor
Alert log and acknowledgement
10, 11
GET /losses; GET /value; POST /roi
manager, owner
Loss total, value at risk, value saved, ROI
27, 28, 29
GET /benchmark; GET /benchmark/holdout
signed in
Stored-seed results
30, 31
GET /audit/verify
owner
Recompute the hash chain
32
POST /demo/reset, /demo/excursion, /demo/clock
manager, demo mode only
Seed, inject failure, advance clock
33, 08, 13
GET, POST /evidence; GET /evidence/export
owner
Anonymized call log
34
Contracts for the two critical calls
POST /api/v1/orders
{"lot_ids": ["LOT-0012"], "buyer_code": "B-03", "truck": "T-01",
 "planned_date": "2026-12-05", "transit_h": 18, "out_of_order_reason": null}

201 {"id": "ORD-0007", "status": "PENDING"}
409 {"code": "REASON_REQUIRED", "skipped_lots": ["LOT-0004"]}
409 {"code": "LOT_EXPIRED", "lot_id": "LOT-0012"}
POST /api/v1/orders/ORD-0007/approve
(no body; the approver comes from the hosted session)

200 {"status": "APPROVED", "certificate_id": "CERT-0007", "sha256": "<64 hex>"}
403 {"code": "NOT_ALLOWED"}
409 {"code": "ORDER_STALE", "detail": "a lot changed state since the proposal"}
Common errors: 401 no session, 403 wrong role, 404 unknown ID, 409 state conflict, 422 invalid or unknown field (NFR-09). Every error returns code and a readable detail.
FR-18 (P0) needs a signed-in user, so hosted sign-in is P0. Only the role restrictions (FR-36) are P1.
10. Spoilage model, AI evaluation and ROI
Ranking lots by estimated expiry cuts simulated loss from about 20% to about 2% when loading capacity is tight. The temperature log adds only a little on top of that, so the pitch must not credit sensors or "AI" with the whole gain.
Remaining-life model
s is the intake score (0 to 1), B the crop base life in days, d the pre-arrival delay in hours, T(h) the room temperature in hour h.
L_0 = B\,(0.5 + 0.5s) - \frac{d}{24}\,f(28)
R = L_0 - \sum_{h} \frac{f(T_h)}{24}
f(T) = \begin{cases} Q_{10}^{(T - T_{max})/10} & T > T_{max} \\ 1 & T_{min} \le T \le T_{max} \\ 1 + 0.15\,(T_{min} - T) & T < T_{min} \end{cases}
Crop
Range (°C)
Base life (days)
Q10
Source
Citrus
4 to 8
35
2.5
estimate
Tomato
10 to 13
14
2.5
estimate
Potato
4 to 10
60
2.0
estimate
The 28 °C pre-arrival temperature and the 0.15 chilling penalty are estimates too. Check these constants against the repo's crop profiles before coding.
• Explanation (FR-14): remaining = base − quality loss B(1−s)/2 − delay loss − days stored − temperature loss Σ(f−1)/24.
• Sensor gap (FR-09, NFR-06): age the lot as if the room were at the higher of the last reading and T_max + 5. Mark the estimate unconfirmed.
• Status (FR-15): need = transit days + margin (default 1). EXPIRED if R ≤ 0; CRITICAL if R ≤ max(2.5, need); WARNING if R ≤ max(5.5, need + 3); otherwise OK.
• Assisted grade (FR-02): s = 1 − 0.5 × damaged share − 0.1 if soft − 0.1 if overripe, kept within 0.5 to 1. A if s ≥ 0.85, B if s ≥ 0.70, else C. The clerk accepts or overrides.
• Demo check: a tomato room at 27 °C for 48 h has f = 3.61, so each lot loses 7.2 days of life: 2 normal and 5.2 extra.
Benchmark results
Policies: FIFO (oldest first), static FEFO (expiry from intake data, no sensor), model (static FEFO plus the temperature log). Loss is the share of lot value that expired or shipped with under 1 day of true life. Each scenario uses 1,000 synthetic worlds of 60 lots over 45 days; ± is a 95% interval.
Scenario
FIFO loss
Static FEFO loss
Model loss
Model better / tie / worse vs static
A. One room per crop, 1 lot shipped a day
22.43 ± 0.37%
2.46 ± 0.24%
2.31 ± 0.23%
14 / 82 / 5%
B. Two rooms per crop, 1 a day
21.77 ± 0.37%
1.82 ± 0.19%
1.68 ± 0.18%
12 / 83 / 5%
C. Two rooms, spare capacity (2 a day)
0.50 ± 0.09%
0.13 ± 0.04%
0.13 ± 0.04%
0 / 100 / 0%
D. Two rooms, no excursions
20.60 ± 0.38%
1.17 ± 0.15%
1.17 ± 0.15%
0 / 100 / 0%
E. Two rooms, truth follows a different aging law
20.49 ± 0.34%
1.42 ± 0.14%
1.21 ± 0.13%
13 / 84 / 3%
Held-out ordering (FR-31): on 200 unseen worlds of 25 lots, pair-order accuracy in scenario B is 50.1% for FIFO, 90.5% for static FEFO and 90.9% for the model.
Room failure test: one room runs 15 °C hotter for 48 h, with no other excursions, over 1,000 worlds. "At risk" means under 5 days of true life left.
Truth law
Static FEFO: at-risk lots found
Static FEFO: flags correct
Model: at-risk lots found
Model: flags correct
Q10
74.8%
100.0%
79.4%
95.3%
Square-root
72.8%
100.0%
78.8%
97.1%
What you can claim
• Against today's FIFO habit, expiry-based ordering with graded intake loses far less in simulation, when shipping capacity is tight. With spare capacity, the difference is under half a point.
• The temperature log finds 4.6 to 6.0 points more of the at-risk lots after a room failure, with a few more false flags. This is the honest case for the sensor-aware model.
• It is not machine learning. If the rules require AI to beat the simple rule, ask a mentor today whether that rule is FIFO or static FEFO. Against static FEFO the margin is thin.
• Truth and model come from the same synthetic generator family, so none of this proves field accuracy.
The script smartstock_benchmark.py (sent with this doc, standard library only, fixed seeds) reproduces every number here. It is new work, so do not mix its figures with the repo's 3.86% result or the earlier benchmark cited in Part 1.
Value and ROI
• Value at risk (FR-28): value of lots in storage or on hold at WARNING or worse.
• Value saved (FR-28): value shipped in time that a FIFO replay of the same arrivals and shipment counts would have lost. Label it "estimated".
• ROI (FR-29): V yearly stock value, l current loss share, r relative reduction, P yearly price.
\text{Benefit} = V \times l \times r \qquad \text{Net} = \text{Benefit} - P \qquad r_{breakeven} = \frac{P}{V \times l}
Illustration with invented inputs: V = 50,000,000 DZD, l = 10%, r = 15%, P = 240,000 DZD gives a benefit of 750,000 DZD, net 510,000 DZD, breakeven r = 4.8% and payback in 3.8 months. Replace all four with a manager's numbers before showing it.
11. Screens and user flows
Every screen ends in a human action. Four screens exist in the repo; extend them and add four.
Screen
State
Shows
Action
FR
Rooms
extend
3 rooms, occupancy, 24 h chart, stale flag, alerts
Acknowledge, mark inspected, hold lot
04 to 11
Dispatch queue
extend
Ranked lots, days left, status, why
Select lots, propose order
13 to 17, 20, 21
Orders and approval
new
Pending orders, skipped-lot reasons
Approve or reject
17, 18, 23
Lot intake
extend
Form, suggested grade, starting life
Accept or override
01 to 03
Lot detail
new
Timeline, life breakdown, QR
Hold, release, write off
14, 19, 22, 26, 27
Proof (benchmark)
extend
FIFO, static FEFO, model with intervals
Re-run with stored seed
30, 31
Losses and ROI
new
Loss total, value at risk, value saved
Enter own numbers, export
27 to 29, 34
Verify (public)
new
Certificate record, match or mismatch
Confirm receipt
24, 25
Shared on all screens: offline banner (FR-35), reset button in demo mode (FR-33), FR/AR toggle (FR-37). Roles follow FR-36.
Lot states
Each arrow writes one lot_event with actor and time, so the timeline, certificate and audit chain share one record.
Main flows
1.  Morning dispatch: open queue, read why lot 1 is first, select lots, add buyer and transit time, propose. A manager approves; the certificate appears.
2.  Room failure: alert opens, affected lots show days lost, supervisor acknowledges, inspects, holds damaged lots. The system sends no equipment command.
3.  Intake: enter lot, see suggested grade, accept or override with reason, print QR label.
4.  Receipt: receiver scans QR, checks the record, types name and confirmation. Custody closes.
12. Security, privacy and failure handling
The rule for every failure is the same: show it, never assume the cold chain is fine.
Area
Control
Requirement
Sign-in
Hosted provider; the API verifies the session token and reads name and role
FR-18, FR-36
Machine access
Separate key for telemetry; it can write readings only
NFR-08
Input
Typed models, value ranges, unknown fields rejected
NFR-09
Secrets
Environment variables; commit .env.example only; rotate anything already committed
NFR-08
Broker
Private broker with TLS and credentials, or simulator only; remove the public broker
NFR-08
Audit
Hash-chained events; the latest chain hash is printed on each certificate
FR-32, NFR-10
Public page
Shows lot, quantity, grade, storage summary and approver pseudonym; rate limited
FR-24, NFR-11
Data
Synthetic lots; supplier and buyer codes; no names in evidence entries
NFR-11
Demo endpoints
Disabled unless demo mode is set
FR-33
Failure
System behaviour
What the person does
Sensor silent for over 3 intervals
Room STALE, pessimistic aging, lots show "inspect room"
Inspect and acknowledge
Impossible reading
Rejected with 422 and logged
Check the sensor
Broker down
Simulator or manual reading keeps working
Nothing urgent
API unreachable
UI shows an offline banner and the labelled dataset; approvals disabled
Restart the API
Lot changed after proposal
Approval returns ORDER_STALE
Propose again
Lot expired while proposed
Approval refused
Reject order, write off
PDF generation fails
Approval rolls back; no lot moves
Retry
Server restart
State reloads from the database
Nothing
Chain check fails
First broken event is reported
Owner investigates
Limit to state honestly: a hash shows that a certificate matches the stored record. It is not a legal signature or independent notarization.
13. Test plan and requirement traceability
Eighteen automated tests meet the 15-test target in NFR-16; write the P0 ones with the feature, not after. NFR checks are listed in section 6.
Test
Checks
FR
T01
Valid lot saved; bad weight or crop rejected
01
T02
Override without reason refused
02
T03
Occupancy rises with a new lot
04
T04
500 °C reading rejected
06
T05
+8 °C for 3 h makes one excursion with start, end, peak, duration
08
T06
Silent room becomes STALE and flags its lots
09
T07
No route can switch equipment
11
T08
24 in-range hours cost exactly 1 day
13
T09
Life components sum to remaining days
14
T10
Queue order and value tie-break
16
T11
Proposal moves no lot
17
T12
Anonymous or clerk approval returns 401 or 403
18, 36
T13
Skipping a shorter-life lot without reason refused
20
T14
Expired lot cannot be dispatched
21
T15
Changing one certificate field changes the hash
23
T16
Write-off adds to the loss total
27
T17
Editing an event breaks the chain check
32
T18
Reset and same seed give the same numbers
30, 33
Traceability
FR
Pri
Built in
Verified by
01 Intake
P0
Intake, POST /lots
T01
02 Assisted grade
P1
Intake, /grading/suggest
T02
03 QR label
P1
Intake, /label
scan
04 Rooms and occupancy
P0
Rooms, /rooms
T03
05 Predicted occupancy
P2
Rooms, /rooms/forecast
manual
06 Telemetry
P0
/telemetry
T04
07 Room history
P0
Rooms, /readings
manual
08 Excursions
P0
Engine
T05
09 Stale sensor
P0
Engine, Rooms
T06
10 Alerts and escalation
P1
Rooms, /alerts
manual
11 No control commands
P0
Alerts
T07
12 Crop profiles
P0
/crops
manual
13 Remaining days
P0
Engine
T08
14 Explanation
P0
Queue, Lot detail
T09
15 Status classes
P1
Queue
manual
16 Ranked queue
P0
Queue, /queue
T10
17 Proposal
P0
Queue, /orders
T11
18 Named approval
P0
Orders
T12
19 Hold
P1
Lot detail
manual
20 Out-of-order reason
P1
Queue, /orders
T13
21 Expired block
P0
/orders
T14
22 Timeline
P0
Lot detail
manual
23 Certificate
P0
Orders, PDF
T15
24 Public verify
P1
Verify
manual
25 Receipt
P1
Verify
manual
26 EPCIS export
P2
Lot detail, /epcis
schema check
27 Write-off
P0
Lot detail, Losses
T16
28 Risk and saved value
P0
Losses, /value
manual
29 ROI
P1
Losses, /roi
manual
30 Benchmark
P0
Proof
T18
31 Held-out test
P0
Proof
script output
32 Storage and audit
P0
Database, /audit/verify
T17
33 Seed and reset
P0
/demo/reset
T18
34 Evidence log
P0
Losses, /evidence
export
35 Offline fallback
P0
All screens
stop API
36 Roles
P1
API
T12
37 FR and AR
P2
All screens
toggle
14. Build plan, team roles and cut list
Freeze features at 01:00 Saturday and submit at 07:00, one hour before the deadline. There are 24 P0 requirements, which is tight for this window, so build the demo spine first: intake, queue with explanation, excursion, approval, certificate, write-off.
Roles are by seat until the team assigns names: A backend, B engine and tests, C frontend, D business and pitch.
Time (Fri to Sat)
A backend
B engine and tests
C frontend
D business
Done when
10:30 to 11:30
SQLite schema, remove control endpoint
Repo cleanup, rotate secrets
Remove relay toggles
List of cold stores to call
Clean repo runs
11:30 to 15:00
Rooms, lots, events, seed and reset
Clock, aging model, T04 to T09
3 rooms, occupancy, intake
3 or more calls, evidence log
Queue is correct on seeded data
15:00 to 19:00
Orders, approval, hosted sign-in
Expired and order rules, write-off, T10 to T16
Approval, lot detail, losses
ROI with real inputs
Full flow works end to end
19:00 to 23:00
Certificate PDF, QR, hash chain
Benchmark endpoint, T17, T18
Proof page, offline fallback
Deck draft
Demo spine done
23:00 to 01:00
Fix bugs, Docker or setup script
Run all tests, measure NFRs
Phone layout, polish
Script and Q&A
Feature freeze
01:00 to 05:00
Sleep in two shifts
Sleep in two shifts
Sleep in two shifts
Sleep in two shifts
Everyone slept 2 h
05:00 to 07:00
README, declare reused and AI code
Fresh-machine run
Record backup video
Rehearse 3 times
Submitted at 07:00
Cut order
If the spine is not working at 19:00, drop all P1 and P2 work. If it still slips, simplify these P0 items in this order:
1.  Held-out test page: show the script output (FR-31).
2.  Evidence screen: export a spreadsheet (FR-34).
3.  Room history chart: show a table (FR-07).
4.  Crop profile editing: edit a seed file (FR-12).
5.  Chain check screen: run it as a test (FR-32).
Never cut named approval, the expired-lot block, the offline fallback or the customer calls.
Definition of done
• The acceptance test in section 5 passes.
• The change is merged to main and main still starts with one command.
• Anything unfinished is hidden, not shown broken.
15. Business case, pitch and demo script
Business is 55 of 100 points, so real conversations matter more than any extra feature.
Business case
Question
Position
Proof still needed
Who pays
Owner or operations director of a packhouse or cold store
A named role from a call
What it replaces
FIFO, memory, paper intake sheets
Their description of today's rule
Cost of the problem
Lots written off and quality claims
One number in DZD or tonnes
Offer
Yearly subscription per site; price not set
Reaction to a stated price
First market
One multi-room site with daily dispatch
One agreement to try it
Expansion
More sites, then export traceability data
An exporter's document list
Call script (about 5 minutes)
1.  How do you decide which lot leaves first today?
2.  When did you last lose a lot? How many kg, and what was it worth?
3.  What happens when a room warms up at night?
4.  Who pays for that loss, and who would approve buying a tool?
5.  What do buyers ask you to prove at loading?
6.  Would you try it on one room for two weeks? At what yearly price is it an easy yes?
Record date, role, exact quote and number in the evidence log, without names. Never fill in a call that did not happen.
Pitch outline
Slide
Message
Judging area
1 Problem
One real quote and its cost
Business
2 Today
The current rule and why it loses lots
Business
3 Buyer
Who pays, from which budget
Business
4 Demo
Rank, explain, approve, certify
Product and Engineering
5 Proof
FIFO, static FEFO, model, with limits
Product and Engineering
6 Value
ROI on the manager's numbers
Business
7 Go to market
One site pilot, then sites, then export data
Marketing and Communication
8 Ask and limits
Pilot partner; what is not yet proven
Business
Demo script (assumes 3 minutes; check the real slot)
Time
Show
Say
0:00
Queue
"Lot 1 leaves first, and here is why."
0:30
Intake with grade override
"The clerk decides; the system records the reason."
1:00
Inject a 48 h failure in the tomato room
"7.2 days of life gone in 2 days. The order may change."
1:30
Propose and approve
"Nothing ships without a named person."
2:00
Certificate and QR on a phone
"The receiver checks the record and confirms."
2:30
Proof page
"Expiry order beats FIFO; sensors add a smaller, specific gain."
Likely judge questions
Question
Answer
Is this AI?
A transparent spoilage model, not machine learning. We show it against two baselines.
Why not a spreadsheet?
A good expiry sheet gets most of the ordering gain. We add the temperature history, approval, audit and certificate.
Where is your data from?
Synthetic, as the rules require. Constants are estimates until a pilot.
Do you control the fridge?
No. We alert, and a person acts.
Is it new?
No. Coldtivate and others exist; our focus is one Algerian packhouse workflow with approval and proof.
Do not say: 3.86% loss or 1,842,500 DZD saved as the product's effect, "certified", "export compliant", or "our AI predicts spoilage".
16. Risks, open questions and submission checklist
The two largest risks are missing customer evidence and a thin margin over the static expiry rule.
Risk
Effect
Response
Owner seat
No real conversations
Weak Business score, lost tie-breaks
Call before 15:00; try packhouses, wholesalers, family contacts
D
Judges see static FEFO as the baseline
"AI beats rule" looks weak
Ask a mentor today; show the room failure test
B
Too many P0 items
Broken demo
Spine first, cut list in section 14
All
Hosted sign-in takes too long
Approval has no named user
Timebox to 90 minutes with the provider's ready-made component
A
Venue network fails
Demo stops
Run locally; offline dataset; backup video
C
Secrets in repo history
Integrity and security problem
Rotate first, then clean history
B
Overclaiming
Integrity penalty
Use the "do not say" list
D
Open questions
[ ] Did the team pass the Problem Gate (Friday 06:00), and what did the mentor change?
[ ] Does "beat a simple rule baseline" mean FIFO or static FEFO?
[ ] How many real calls are done, with what numbers?
[ ] Who holds seats A, B, C and D?
[ ] How long are the pitch and demo slots?
[ ] Do the repo's crop constants match section 10?
Corrections to Part 1
• Section 8 says seven tables but lists ten. Keep all ten.
• Hosted sign-in is needed at P0 because FR-18 depends on it.
• Section 10 here replaces the earlier benchmark that Part 1 mentions.
Submission checklist
[ ] README with setup in 5 steps or fewer
[ ] Reused boilerplate and AI-assisted code declared
[ ] No .env, node_modules, build output or real data in the repo
[ ] All automated tests pass on a fresh machine
[ ] Benchmark re-run matches the deck
[ ] Every figure in the deck has a source or says "estimate"
[ ] Measured NFR numbers written down
[ ] Backup demo video recorded
[ ] Submission rules checked against the Kodikos problem document