# Changes From Original Plan & Honest Self-Score

## Changes From the Original Plan

*(Written against the earlier build docs and the Round 3 improvement brief; `BriefReady_Problem_Statement.pdf`, `BriefReady_Round1_Proposal.pdf`, and `BriefReady_Round2_Summary.pdf` remain untracked/separate from the core code docs.)*

| Earlier / Planned | Current Implementation | Reason for Change |
|---|---|---|
| 4 workflow steps | 6 steps: Paste, Review, Budget & time, Compare, Plan & sign-off, Approval | Comparison (Improvement 1) and Milestone Planning/Sign-off (Improvement 2) needed dedicated screens |
| Rules ran on `/api/analyze` server | Rules run inside the browser (`analyze-client.ts`) | True zero-network offline operation + privacy guarantee in Rules-only mode |
| Non-English inputs only showed a warning | Deterministic rule extraction for English, Hinglish, Hindi (Devanagari), and Spanish | Delivers Improvement 3 with measurable benchmarks |
| Version diff was only a summary count | Side-by-side comparison with client quotes, status changes, and explicit approval gate | Delivers Improvement 1 safely without accidental overwrites |
| Simple list of target dates | Milestone schedule builder with costs, totals, DFS dependency cycle checks, and staleness tracking | Delivers Improvement 2 grounded strictly in confirmed scope |
| Single `jsPDF` export | Direct `jsPDF` vector export for Latin + offline Canvas-backed Unicode PDF export for Hindi/Devanagari + Print option | Built-in Helvetica fonts lacked Devanagari; Canvas rendering ensures direct PDF downloads work in Hindi too |
| Legal e-signature ambiguity | Honest recorded **Client acknowledgement** with explicit non-e-signature notice | App has no client identity verification |
| Measure AI vs. offline rules | Offline rules measured on `304` cases; AI benchmark marked **Not run** | No `GEMINI_API_KEY` available during evaluation |
| Expected high recall across languages | `51%–68%` recall (`73.2%–89.7%` precision) reported openly on unseen sets | Fixed pattern rules miss unseen phrasing; compensated by **Add a point the review missed** |
| Netlify-only deploy | Deployed live on Render (`https://briefready-oghr.onrender.com`, `render.yaml`, Node `22`) | Netlify Free credits were exhausted (`403 Forbidden`); Render Web Service hosts the Round 3 build live |

## Self-Score (Out of 100)

Estimated strictly against observed code and verified test runs.

| Rubric Area | Max | Score | Evidence | Why Not Full Marks |
|---|---|---|---|---|
| **Three improvements** | 30 | **25** | All 3 built and covered by unit + E2E tests across 4 languages and labelled/unseen benchmarks (including browser line-by-line brief diff & Hindi PDF download) | Unseen rule recall is `51%–68%`; live AI accuracy unmeasured without API key |
| **End-to-end reliability** | 25 | **21** | `19/19` Playwright E2E tests pass on production build (including offline reload, JSON backup/restore, live Render smoke test) | Chromium-only testing; Render `/tmp` approval fallback resets on container restart |
| **Technical implementation** | 20 | **17** | Substring quote verifier, downgrade-only AI check, strict TS + Zod boundaries, no client key exposure, SHA-256 owner key | Pattern rules have finite vocabulary; rate limit & Render `/tmp` approval fallback are ephemeral in-memory/temp |
| **Usability and practicality** | 15 | **11** | One-click Judge demo, presets, `360px` responsive layout, icon+color+text badges | No user study with external freelancers yet; 6 stages to learn; English UI chrome only |
| **Documentation and testing** | 10 | **9** | Complete deliverables suite, technical architecture, testing log, and error-transparent benchmarks | AI-generated non-English test cases not yet audited by native speakers |
| **Total** | **100** | **83** | — | — |

## Biggest Remaining Gaps
1. Replace ephemeral Render `/tmp/briefready-approvals` storage with a persistent database (e.g. Render PostgreSQL).
2. Benchmark live Gemini extraction with a configured `GEMINI_API_KEY`.
3. Have native Hindi and Spanish speakers audit the unseen benchmark cases and expand phrasing coverage.
4. Run live usability testing with 2–3 real freelancers.
