# Testing Details, Benchmarks & Known Limits

Verified against the current repository state (`HEAD`) on Windows (`Node.js v24.14.0`) against a Next.js `16.5.3` production build (`npm run build && npm run start`).

## Automated Test & Quality Results

| Check | Command | Result | Scope & Notes |
|---|---|---|---|
| Type check | `npm run typecheck` (`next typegen && tsc --noEmit`) | **Pass** (0 errors) | Strict TypeScript across `src/` and Next.js routes |
| Lint | `npm run lint` (`eslint`) | **Pass** (0 errors) | Next.js Core Web Vitals + TypeScript rules |
| Unit tests | `npm test` (`vitest run`) | **Pass** (`15` files, `71/71` tests) | Covers rule engine, multilingual EN/Hinglish/HI/ES, quote verifier, AI mock fallback/downgrade, contradictions, ask-first ranking, reply diff, compare, planner/cycles, approvals, PDF export, versions, schemas |
| End-to-End & Accessibility | `npm run test:e2e` (`playwright test`) | **Pass** (`18/18` tests) | Chromium against live production build; covers 6-step judge flow, version-to-version line diff, `360px` mobile layout, offline service-worker reload + Hindi, zero network in Rules-only mode, circular dependencies, missed points, approval links, change requests, reload persistence, and contrast/label/unique-id checks on all 6 screens |
| Live Render Smoke Check | Playwright Chromium vs. `https://briefready-oghr.onrender.com` | **Pass** (`200 OK`) | Verified home load (`200`), Judge demo → Review, Compare (`4` diffs), Plan & Sign-off lock, and live `/api/approvals` → `/approve/[id]` (`200 OK`) |
| Benchmark runner | `npm run benchmark` | **Pass** (`1` file, `304` cases total) | Scores offline rule extraction across 5 datasets (`dev`, `dev2`, `heldout`, `heldout2`, `heldout3`) |

## Multilingual Extraction Benchmark (`npm run benchmark`)

A prediction counts as correct (`TP`) when its normalized kind (`scope`, `exclude`, `optional`, `date`, `budget`, `revisions`, `owner`) matches a labelled span and its quoted character offsets overlap. Vague-word flags and missing-decision prompts are not scored.

### Offline Rules Performance by Set & Language

| Dataset | Purpose | Language | Cases | TP | FP | FN | Precision | Recall |
|---|---|---|---|---|---|---|---|---|
| Development 1 | Tuning | all (16 each) | 64 | 83 | 0 | 1 | **100.0%** | **98.8%** |
| Development 2 | Tuning | en | 25 | 44 | 3 | 9 | 93.6% | 83.0% |
| Development 2 | Tuning | hinglish | 25 | 40 | 6 | 12 | 87.0% | 76.9% |
| Development 2 | Tuning | hi | 25 | 31 | 4 | 9 | 88.6% | 77.5% |
| Development 2 | Tuning | es | 25 | 35 | 2 | 13 | 94.6% | 72.9% |
| **Development 2 Total** | **Tuning** | **all** | **100** | **150** | **15** | **43** | **90.9%** | **77.7%** |
| Former Held-out 1 | Retuned | all (10 each) | 40 | 102 | 11 | 20 | **90.3%** | **83.6%** |
| Held-out 2 | Unseen errors | en | 10 | 28 | 3 | 9 | 90.3% | 75.7% |
| Held-out 2 | Unseen errors | hinglish | 10 | 23 | 1 | 12 | 95.8% | 65.7% |
| Held-out 2 | Unseen errors | hi | 10 | 19 | 4 | 15 | 82.6% | 55.9% |
| Held-out 2 | Unseen errors | es | 10 | 25 | 2 | 10 | 92.6% | 71.4% |
| **Held-out 2 Total** | **Unseen errors** | **all** | **40** | **95** | **10** | **46** | **90.5%** | **67.4%** |
| Held-out 3 (Blind) | Unseen post-tuning | en | 15 | 15 | 5 | 13 | 75.0% | 53.6% |
| Held-out 3 (Blind) | Unseen post-tuning | hinglish | 15 | 14 | 5 | 15 | 73.7% | 48.3% |
| Held-out 3 (Blind) | Unseen post-tuning | hi | 15 | 11 | 3 | 12 | 78.6% | 47.8% |
| Held-out 3 (Blind) | Unseen post-tuning | es | 15 | 10 | 5 | 12 | 66.7% | 45.5% |
| **Held-out 3 Total** | **Blind unseen** | **all** | **60** | **50** | **18** | **52** | **73.5%** | **49.0%** |

Full per-case error logs are preserved transparently in [`../docs/BENCHMARK.md`](../docs/BENCHMARK.md).

### AI Extraction Benchmark Status
- **Not run:** No `GEMINI_API_KEY` was available during test runs, so there are no live AI benchmark metrics. The `/api/analyze` → Gemini path is verified via unit tests with a mocked model caller (`tests/unit/api-analyze.test.ts` and `review-fixes.test.ts`).

## Bugs Found During Verification & Fixed

1. **Negation & compound clause loss:** `"Blog nahi chahiye"` / `"We don't want a blog"` confirmed unwanted deliverables, and `"No blog needed but we need a contact form"` dropped the contact form. Fixed by splitting on contrast conjunctions and handling negations before inclusions.
2. **Rules-only network leakage:** Rules-only mode previously posted text to `/api/analyze`; moved offline rule execution purely client-side (`analyze-client.ts`).
3. **Quote preservation & source edits:** Editing an item lost the original client quote (`originalQuote`), reply items highlighted the wrong source box, and editing source messages kept outdated confirmations (`reverifyItems` added).
4. **Refusals/questions confirmed by AI or draft truncation:** Added rule-based AI downgrade (`gemini.ts`), fixed long-draft truncation losing signed plans, and stopped unauthenticated callers from overwriting `/approve/[id]` records (`approvalOwnerKey`).
5. **Change request diffing & plan sync:** Fixed overly broad/narrow CR replacements, preserved renamed milestone `autoTitle` values on plan rebuild, and cleared stale dependencies.
6. **Devanagari PDF garbling & contrast:** Disabled broken `jsPDF` output when non-Latin scripts appear (`canDownloadSignOffPdf`), offered browser Print/Save as PDF, and fixed caption contrast caught by Playwright accessibility checks.

## Known Limits & Not Tested

- **Known limits:**
  - Unseen rule recall ranges from `49.0%` (`Held-out 3`) to `67.4%` (`Held-out 2`) — freelancers must still inspect the Review tab and use **Add a point the review missed** for unusual phrasing.
  - Benchmark sentences were AI-authored rather than reviewed by native Hindi/Spanish speakers.
  - Cross-message corrections raise conflicts for one-click manual selection rather than auto-overwriting.
  - Local drafts live in browser `localStorage` (up to `30` versions); clearing site storage removes them.
  - Sign-off locks an acknowledgement record in browser storage; it is not identity-verified and not a legal e-signature.
  - App chrome/labels are English only (`Ready to work offline`, etc.).
- **Not tested:**
  - Container-restart durability of Render `/tmp/briefready-approvals` shared links (ephemeral disk resets when a Render instance restarts).
  - Live Gemini (`gemini-3.8-flash`) responses and AI-vs-rules comparison numbers.
  - Firefox, WebKit/Safari, real mobile handsets, screen readers, and live user studies with freelancers.
