# Improvements Completed After Round 2

Round 3 commits to delivering the three major improvements promised in Round 2, plus closing reliability and accuracy gaps uncovered during verification.

## Improvement 1 — Side-by-Side Brief Diff & Clause Comparison

Implemented in [`src/components/StageCompare.tsx`](../src/components/StageCompare.tsx) and [`src/lib/compare.ts`](../src/lib/compare.ts).

- **Version & change comparison:** Save named snapshots (`v1`, `v2`, …) and compare any two versions or compare a pasted/logged change request against a brief version.
- **Visual + accessible diff labels:** Marks every difference with icon/symbol, border/fill color, and text (**Added** `+`, **Removed** `−`, **Edited** `~`, **Status changed** `⇄` such as `Missing → Confirmed`, and **Unchanged** `=`). Also renders a line-by-line brief text diff (`diffLines`) for version-to-version comparisons (covered by Vitest and Playwright E2E) plus next-step navigation into Planning and Client Approval.
- **Quote-backed approval gate:** Displays client source quotes and message attribution (`Message 1`, `Change request`, etc.) on both sides. Nothing mutates the active brief unless you check **Approve** on specific rows and click **Apply approved**.
- **Responsive design:** Renders side-by-side two-column diffs on desktop (`md:grid-cols-2`) and stacks cleanly on `360px` mobile screens.

![Side-by-side comparison](../docs/screenshots/06-compare.png)

## Improvement 2 — Cost & Milestone Schedule Builder + Client Acknowledgement

Implemented in [`src/components/StagePlan.tsx`](../src/components/StagePlan.tsx), [`src/lib/plan.ts`](../src/lib/plan.ts), and [`src/lib/plan-pdf.ts`](../src/lib/plan-pdf.ts).

- **Confirmed-only generation:** Builds milestones strictly from **Confirmed** deliverables, features, revision rounds, and target dates.
- **Zero invented figures:** Unstated costs, durations, and target dates are explicitly flagged **· missing** in the UI and totals (`incomplete: N missing`); partial dates lacking a year are not turned into synthetic ISO dates.
- **Totals & budget check:** Computes cost totals in the selected currency (`INR`, `USD`, `EUR`, `GBP`) alongside client-stated budgets and raises over-budget or missing-field warnings.
- **Dependency & deadline validation:** Depth-first search flags circular dependencies, impossible dependency finish dates, and durations exceeding target dates.
- **Outdated scope detection (`scopeSignature`):** Automatically warns when confirmed brief scope changes after generating or locking a plan, while preserving manual milestone renames/edits on regeneration.
- **Honest acknowledgement & direct Unicode PDF export:** Locks named, dated `SignOff` records explicitly labelled as a recorded acknowledgement (*not* a legal electronic signature or verified identity), downloadable via **Download PDF** (`jsPDF` vector text for Latin + offline Canvas-backed A4 page rendering for Hindi Devanagari) or **Print / Save as PDF**.

![Milestone plan with missing fields](../docs/screenshots/07-plan.png)

![Locked client acknowledgement and PDF actions](../docs/screenshots/08-plan-signoff.png)

## Improvement 3 — Multilingual Offline Extraction & Verification Benchmarks

Implemented in [`src/lib/lexicon.ts`](../src/lib/lexicon.ts), [`src/lib/rule-engine.ts`](../src/lib/rule-engine.ts), [`src/lib/requests.ts`](../src/lib/requests.ts), [`public/sw.js`](../public/sw.js), and [`tests/benchmark/`](../tests/benchmark/).

- **Four supported languages offline:** English, Hinglish (Latin Hindi-English), Hindi (Devanagari), and Spanish — handling messy voice-note fillers, run-ons, negations, tentative options, self-corrections, head-word requests, relative dates, and number words.
- **100% browser execution when offline / Rules-only:** Sends zero text to the server; paired with `public/sw.js` service worker so production reloads work without network access.
- **Benchmarked honestly:** Evaluated across `304` labelled cases in 5 suites (`Development 1`, `Development 2`, `Former held-out 1`, `Held-out 2`, and blind `Held-out 3`). Unseen held-out rule extraction scores **73.2%–89.7% precision** and **51.0%–68.1% recall** (reported transparently alongside every error in [04-TESTING_DETAILS.md](04-TESTING_DETAILS.md)). AI comparison was not run because no `GEMINI_API_KEY` was available.

![Offline Hindi Devanagari extraction with Evidence Lock](../docs/screenshots/09-multilingual-hindi.png)

## Additional Fixes & Additions Completed Since Round 2

- **Fixed negation/clause bugs:** Prevented `"We don't want a blog"` / `"Blog nahi chahiye"` / `"no blog needed but we need a contact form"` from being misread as confirmed inclusions or dropping subsequent clauses.
- **Fixed withdrawal & AI downgrade safety:** Withdrawn values, self-corrections, and questions can no longer remain confirmed even in AI-merged results (`gemini.ts`).
- **Direct Devanagari PDF download + workspace JSON backup:** Added offline Canvas-backed PDF rendering so **Download PDF** works cleanly in Hindi/Devanagari too, and added **Export backup (.json)** / **Restore backup** on Step 1.
- **Fixed source re-verification & ownership protection:** Editing source messages drops invalidated confirmations automatically; `/api/approvals` protects links with SHA-256 hashed `approvalOwnerKey` secrets; `localStorage` draft truncation bugs on long inputs were resolved.
- **Added usability boosters:** One-click **Judge demo**, Hinglish/Hindi/Spanish presets, **Add a point the review missed** (quote-verified against source text), one-click **Confirm** on assumed items (preserving client wording), and one-click conflict resolution.
