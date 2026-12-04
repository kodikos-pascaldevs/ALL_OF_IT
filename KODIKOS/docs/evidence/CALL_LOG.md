# Evidence Log — Customer Conversations

**Rule:** never fill in a call that did not happen. No names, no company names, no phone numbers.
**Used by:** FR-34, the business case, the pitch, and every number shown to judges.

---

## 1. Entry schema

| Field | Required | Rule |
|---|---|---|
| `date` | Yes | ISO date of the conversation |
| `role_code` | Yes | e.g. `PACKHOUSE_MANAGER`, `COLD_STORE_OWNER`, `QUALITY_LEAD` |
| `site_type` | Yes | e.g. `citrus packhouse`, `multi-crop cold store` |
| `region` | Optional | Governorate only; no address |
| `quote` | Yes | Exact words, translated if needed; no paraphrase presented as a quote |
| `number` | Yes | The figure the person gave, or `none` |
| `unit` | Yes | `kg`, `DZD`, `%`, `tonnes/year`, `days`, `none` |
| `context` | Yes | What the number refers to |
| `consent` | Yes | `anonymised-ok` or `do-not-use` |
| `recorded_by` | Yes | Team seat or initials |

---

## 2. Log

| # | Date | Role code | Site type | Region | Quote (exact) | Number | Unit | Context | Consent | Recorded by |
|---|---|---|---|---|---|---|---|---|---|---|
| — | — | — | — | — | *No verified conversations recorded yet.* | — | — | — | — | — |

**Do not add a row until the conversation actually happened.**

---

## 3. What counts as evidence

| Counts | Does not count |
|---|---|
| A dated call with a named role and an exact quote | "People said..." |
| A loss figure the person gave, with its unit and context | A number copied from a report and presented as a customer's |
| A stated price reaction | A guessed willingness to pay |
| A pilot offer or next-step commitment | "They seemed interested" |

---

## 4. Export format

The product's `GET /evidence/export` must produce the same fields as §1, with no names. Until the product exists, export this Markdown file to CSV manually.

---

## 5. Open questions from the specification

- [ ] Did the team pass the Problem Gate (Friday 06:00), and what did the mentor change?
- [ ] Does "beat a simple rule baseline" mean FIFO or static FEFO?
- [ ] How many real calls are done, with what numbers?
- [ ] Who holds seats A, B, C and D?
- [ ] How long are the pitch and demo slots?
- [ ] Do the repo's crop constants match specification §10?
