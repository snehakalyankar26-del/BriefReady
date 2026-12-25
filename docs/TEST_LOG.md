# Testing notes

Last run on 25 December 2026, on macOS, against a production build.

## Results

| Check | Result |
|---|---|
| Unit tests (Vitest) | 69 of 69 pass |
| Browser tests (Playwright, Chromium only) | 17 of 17 pass |
| Type check and lint | No errors |
| Accessibility checks at 360px (contrast, control names, duplicate ids) | Pass on all six screens |
| Demo script replayed step by step | Works, including reload while offline |

The browser tests cover the full flow (paste, review, confirm, compare, plan, sign off, export), offline reload with Hindi, no text sent in rules-only mode, circular dependencies, a 360px phone and bad input.

## Extraction accuracy (offline rules)

| Set | When it was scored | Precision | Recall |
|---|---|---|---|
| Development, 64 cases | Used while tuning, so not evidence of accuracy | 100.0% | 98.8% |
| Held-out 1, 40 cases | First run, unseen | 79.3% | 56.6% |
| Held-out 2, 40 cases | First run, unseen | 87.4% | 53.9% |
| Held-out 2, 40 cases | After later safety fixes | 88.4% | 53.9% |

- Quote the unseen row for held-out 2: **87% precision, 54% recall**. About half of what a client asks for is missed, so the review must be read and completed by a person.
- Hindi is weakest (73.7% precision, 41.2% recall on held-out 2).
- The one development miss is deliberate: "Can you have it ready in 3 weeks?" is a question, so it is now Assumed.
- Each language has 36 labelled cases. They were written by AI, not by native speakers, and have not been checked by one.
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

- A correction in a **separate message** does not replace the earlier value, even with "Actually". Both stay and a conflict is raised for you to settle.
- The rules match patterns and a fixed vocabulary. Unusual phrasing is missed.
- Sign-off is an acknowledgement typed into one browser. Identity is not verified and it is not a legal e-signature.
- Data is held in one browser's storage. Clearing it deletes everything. 30 versions are kept.
- The app's own text is English only.

## Not tested

- Deployment on Netlify, and Netlify Blobs for shared approval links.
- A live Gemini response.
- Firefox, Safari and real phones. The browser used was Chromium build 1248, not the build pinned by the installed Playwright (1259).
- Screen readers, a full accessibility audit, or any real users.
