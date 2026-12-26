# Changes from the original plan

The Round 1 and Round 2 PDFs are not in the repository (they are git-ignored), so this is written against the README and demo script of the earlier build and the improvement brief.

| Planned or previous | Now | Why |
|---|---|---|
| Four steps | Six: Paste, Review, Budget & time, Compare, Plan & sign-off, Approval | The two new features need their own screens |
| Rules ran on the server | Rules run in the browser | Offline use and privacy |
| Non-English only got a warning | Rules for Hinglish, Hindi and Spanish | Improvement 3 |
| Diff was a count ("+1 added") | Row-by-row comparison with quotes and approval | Improvement 1 |
| Timeline was a list of dates | Milestones with costs, dependencies and checks | Improvement 2 |
| One PDF export | Direct `jsPDF` vector export for Latin + Canvas-backed Unicode PDF export for Hindi/Devanagari + Print option | Built-in `jsPDF` fonts lack Devanagari, so non-Latin pages render cleanly via browser Canvas |
| Legal-style sign-off was never possible | Labelled acknowledgement only | No identity verification |
| Compare AI and rules accuracy | Rules measured; AI not measured | No API key available |
| Multilingual recall expected to be high | 51% to 68% on unseen text | Pattern rules have a limited vocabulary; reported as measured |
