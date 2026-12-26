# Self-score

Judged by the builder against its own tests, so treat it as an estimate.

| Area | Out of | After first build | After fixes | After accuracy work |
|---|---|---|---|---|
| Three improvements | 30 | 22 | 24 | 25 |
| End-to-end reliability | 25 | 15 | 21 | 21 |
| Technical implementation | 20 | 15 | 17 | 17 |
| Usability and practicality | 15 | 10 | 11 | 11 |
| Documentation and testing | 10 | 6 | 9 | 9 |
| **Total** | **100** | **68** | **82** | **83** |

## Gaps closed after the first score

- Saved data could be lost on reload: fixed, with a test.
- Refusals, corrections and questions could be confirmed: fixed in the rules and in the AI path.
- Change requests and plan updates gave wrong results: fixed.
- No accessibility check: added for contrast, names and ids; one failure fixed.
- No testing notes or project document: written.
- Low recall: raised from 54% to 68% on held-out set 2, and from 26% to 51% on the new set 3.
- Unicode PDF download and local backup lock-in: added offline Canvas-backed Hindi/Devanagari PDF export and JSON workspace backup/restore.
- Conflicts between messages had no action: one click now settles them.

## Evidence for each mark

| Area | Evidence | Why not full marks |
|---|---|---|
| Improvements, 25 | All three built; unit and browser tests; 4 languages with labelled tuning and unseen cases; Hindi PDF export | Unseen recall is 51% to 68%; AI never measured |
| Reliability, 21 | 19 browser tests on a production build + live Render smoke test (`https://briefready-oghr.onrender.com`); JSON backup/restore; offline reload; bad input | Chromium only; Render `/tmp` shared links reset on container restart |
| Technical, 17 | Quotes re-verified; strict types; downgrade-only AI check; no key in the client | Pattern rules; in-memory rate limit; local storage only |
| Usability, 11 | One-click demo; 360px layout; labels as well as colour | No user testing; six stages to learn; English interface |
| Documentation and testing, 9 | README, technical notes, testing notes, benchmark with every error | Labels not checked by native speakers |

## Biggest remaining gaps

1. Replace Render `/tmp` approval storage with a persistent database.
2. Run the AI benchmark with a real key.
3. Have a Hindi speaker and a Spanish speaker check the cases and add more phrasing.
4. Try the flow with two or three real freelancers.
