# Self-score

Judged by the builder against its own tests, so treat it as an estimate.

| Area | Out of | After first build | After fixes |
|---|---|---|---|
| Three improvements | 30 | 22 | 24 |
| End-to-end reliability | 25 | 15 | 21 |
| Technical implementation | 20 | 15 | 17 |
| Usability and practicality | 15 | 10 | 11 |
| Documentation and testing | 10 | 6 | 9 |
| **Total** | **100** | **68** | **82** |

## Gaps closed between the two scores

- Saved data could be lost on reload: fixed, with a test.
- Refusals, corrections and questions could be confirmed: fixed in the rules and in the AI path.
- Change requests and plan updates gave wrong results: fixed.
- No accessibility check: added for contrast, names and ids; one failure fixed.
- No testing notes or project document: written.

## Evidence for each mark

| Area | Evidence | Why not full marks |
|---|---|---|
| Improvements, 24 | All three built; unit and browser tests; 4 languages with 36 labelled cases each | Offline recall is 54%; AI never measured |
| Reliability, 21 | 17 browser tests on a production build; offline reload; bad input | Not deployed; Chromium only; shared links untested live |
| Technical, 17 | Quotes re-verified; strict types; downgrade-only AI check; no key in the client | Pattern rules; in-memory rate limit; local storage only |
| Usability, 11 | One-click demo; 360px layout; labels as well as colour | No user testing; six stages to learn; English interface |
| Documentation and testing, 9 | README, technical notes, testing notes, benchmark with every error | Labels not checked by native speakers |

## Biggest remaining gaps

1. Deploy to Netlify and test the shared approval link there.
2. Run the AI benchmark with a real key.
3. Have a Hindi speaker and a Spanish speaker check the cases and add more phrasing.
4. Try the flow with two or three real freelancers.
