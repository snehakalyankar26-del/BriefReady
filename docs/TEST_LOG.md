# Testing notes

Last verified on 26 December 2026 (Windows, Node.js v24.14.0), against a production build.

## Results

| Check | Result |
|---|---|
| Unit tests (Vitest) | 71 of 71 pass |
| Browser tests (Playwright, Chromium only) | 18 of 18 pass |
| Type check and lint | No errors |
| Accessibility checks at 360px (contrast, control names, duplicate ids) | Pass on all six screens |
| Demo script replayed step by step | Works, including reload while offline |
| Live Render deployment (`https://briefready-oghr.onrender.com`) | Home + Review + Compare + Plan sign-off + `/approve/[id]` pass (`200 OK`) |

The browser tests cover the full flow (paste, review, confirm, compare, plan, sign off, export), offline reload with Hindi, no text sent in rules-only mode, circular dependencies, a 360px phone and bad input.

## Extraction accuracy (offline rules)

| Set | How it was used | Precision before | Recall before | Precision now | Recall now |
|---|---|---|---|---|---|
| Development 1, 64 cases | Tuning | 100.0% | 98.8% | 100.0% | 98.8% |
| Development 2, 100 cases | Tuning | 79.5% | 36.3% | 90.9% | 77.7% |
| Former held-out 1, 40 cases | Tuning, in the latest round | 84.1% | 56.6% | 90.3% | 83.6% |
| Held-out 2, 40 cases | Errors never used for tuning | 88.4% | 53.9% | 90.5% | 67.4% |
| Held-out 3, 60 cases | Written and scored after tuning | 56.3% | 26.5% | 73.5% | 49.0% |

- "Before" is the rules as they were before the latest accuracy work.
- Quote the held-out rows: **73.5% to 90.5% precision, 49% to 67.4% recall**. Depending on the wording, a third to half of requests are missed, so a person must read the review and complete it.
- Held-out 3 is the hardest set: there, about one extracted point in four is wrong. Spanish is weakest (66.7% precision, 45.5% recall).
- The one development 1 miss is deliberate: "Can you have it ready in 3 weeks?" is a question, so it is now Assumed.
- The test messages were written by AI, not by native speakers, and have not been checked by one.
- Held-out 3 was written by an AI agent that was not shown the code or other cases, and the rules were not changed after it was scored.
- **AI extraction was not benchmarked.** No `GEMINI_API_KEY` was available. The AI path is tested only with a mocked model.

## Failures found and fixed

| Found | Problem |
|---|---|
| Original app | Refusals saved as confirmed features; Hindi returned nothing; rules-only mode still called the server |
| Original app | Editing an item dropped the client quote; anyone with an approval link could overwrite it |
| Code review | Over-long text made the saved draft, including signed plans, vanish on reload |
| Code review | "We cannot" and "never" were confirmed; "do not forget" was read as a refusal |
| Code review | Withdrawn values and questions were confirmed; edited messages kept their old confirmations |
| Code review | Change requests removed too little or too much; plan updates lost renames and left stale dependencies |
| Later checks | The AI path could confirm a value the rules knew was withdrawn; one caption failed contrast |

## Known limits

- A correction in a **separate message** never replaces the earlier value by itself. A conflict is raised, and one click keeps the value you choose.
- The rules match patterns and word lists. Unusual phrasing is missed, and requests found by their head word ("price list") can be cut short.
- Sign-off is an acknowledgement typed into one browser. Identity is not verified and it is not a legal e-signature.
- Data is held in one browser's storage. Clearing it deletes everything. 30 versions are kept.
- The app's own text is English only.

## Not tested

- Container-restart persistence of Render `/tmp/briefready-approvals` shared links (ephemeral filesystem).
- A live Gemini response.
- Firefox, Safari and real phones.
- Screen readers, a full accessibility audit, or any real users.
