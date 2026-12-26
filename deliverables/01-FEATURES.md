# Complete Feature List — BriefReady

BriefReady is a 6-step client brief verification, comparison, planning, and acknowledgement workspace designed for freelancers and small teams.

## End-to-End 6-Step Workflow

1. **Step 1 — Paste messages (`src/components/StagePaste.tsx`)**
   - Multi-message client intake (`1–6` messages in the UI; up to `5,000` combined characters, channel tags: `WhatsApp`, `Email`, `Slack`, `Call notes`, `Chat`).
   - One-click **Judge demo (one click)** and **Try a sample project** buttons plus 6 single-message presets across English (Vague bakery site, Mobile app MVP, Detailed B2B site) and multilingual scenarios (Hinglish voice note, Hindi Devanagari request, Spanish request).
   - **Rules only (no AI)** switch ensuring zero pasted text leaves the browser when enabled or offline.
   - Inline validation (`5,000` char cap), loading skeleton (`AnalysisSkeleton.tsx`), and inline error alert with **Retry** and **Use Rules-only** fallback buttons.
   - Browser-local draft persistence (`localStorage` key `briefready.draft.v2` wrapped in `try/catch`) plus Zod-validated **Export backup (.json)** and **Restore backup** for transferring or backing up workspaces offline.

2. **Step 2 — Review requirements & evidence (`src/components/StageReview.tsx`, `SourceQuoteViewer.tsx`, `ItemCard.tsx`, `AddMissedPoint.tsx`)**
   - Groups extracted items under **Confirmed**, **Assumed**, and **Missing** using distinct color, icon, and text labels (`StatusBadge.tsx`).
   - **Evidence Lock:** Hovering, focusing, or clicking **Locate** highlights the exact character offsets (`start`..`end`) in the originating client message and scrolls to it.
   - Links every extracted point back to its exact message label (`Message 1 (WhatsApp)`, `Message 2 (Email)`, etc.).
   - **Quote re-verification on message edit (`reverifyItems`):** Editing any source message automatically checks stored quotes and drops invalidated items back to **Assumed**.
   - **One-click Confirm:** Promote an **Assumed** item to **Confirmed** while keeping its original client quote intact (`confirmedByUser`).
   - **Manual edits & missed points:** Inline edit (`"Edited by you"` badge while preserving `originalQuote`), manual resolution of missing items, and **Add a point the review missed** (accepted only when the pasted wording is an exact slice of a client message).
   - **One-click conflict settlement:** When separate messages state different budgets, dates, or revision counts, clicking **Keep** retains the chosen value and marks the superseded item (`supersededBy`).

3. **Step 3 — Budget, timeline, brief & Reply Loop (`src/components/StageBudgetTimeline.tsx`, `ReplyLoopPanel.tsx`)**
   - Dedicated **Budget & commercial terms** and **Timeline & target dates** views separating confirmed values from gaps (`"To be confirmed"`).
   - **Ask-First Ranking (`src/lib/ask-first.ts`, `contradictions.ts`):** Detects cross-message contradictions and ranks the top 5 clarifying questions ordered by impact (`Contradictions → Scope → Deadline → Responsibility & Budget → Style & Polish`) in plain WhatsApp-ready wording, with **Copy questions**.
   - **Deterministic Editable Markdown Brief (`src/lib/brief-template.ts`):** Generated strictly by code template (never free-form LLM text), paired with a **Confirmed deliverables checklist**, **Copy brief**, and **Clear all**.
   - **Reply Loop (`src/lib/reply-diff.ts`):** Paste follow-up client replies, verify quotes against the reply text, review before/after diffs and conflicts, and apply only checked changes without silently overwriting confirmed points or user edits.

4. **Step 4 — Compare (`src/components/StageCompare.tsx`, `src/lib/compare.ts`)** *(Improvement 1)*
   - Save named snapshots of the brief (`v1`, `v2`, …; up to 30 versions stored).
   - Compare any two brief versions (`v1` vs `v2` or `Current brief`), or compare a new/logged Change Request against a brief version.
   - Displays row-by-row differences marked with symbol + color + text (`+ Added`, `− Removed`, `~ Edited`, `⇄ Status changed`, `= Unchanged`), plus line-by-line brief text diffs (`diffLines`).
   - Shows source quotes and message attribution on both sides; requires checking **Approve** before pressing **Apply approved**.

5. **Step 5 — Plan & sign-off (`src/components/StagePlan.tsx`, `src/lib/plan.ts`, `src/lib/plan-pdf.ts`)** *(Improvement 2)*
   - Generates editable milestones strictly from **Confirmed** deliverables, features, revision rounds, and target dates (`generatePlan`).
   - Never invents dates or prices: unstated costs and target dates are explicitly flagged **missing** (and partial dates without a year are not fabricated into ISO dates).
   - Tracks durations, editable dependencies, cost totals, client-stated budget comparison, and over-budget / missing-field warnings.
   - **Dependency & deadline validation (`validatePlan`):** Depth-first search detects circular dependencies, impossible ordering (milestone due before dependency finishes), and insufficient time before a deadline.
   - **Scope-change staleness tracking (`scopeSignature`):** Flags the plan and any prior acknowledgement as **Outdated** when confirmed scope changes, while retaining custom edits/renames on update.
   - **Client acknowledgement & lock (`SignOff`):** Locks an immutable copy of the plan with client name and date, explicitly disclosed as a recorded acknowledgement (*not* a legal e-signature).
   - Exports directly via browser `jsPDF` download (**Download PDF**) across both Latin and Devanagari/Hindi scripts (rendered cleanly via offline HTML5 Canvas pages in `renderUnicodeDocumentToPdf`), plus browser **Print / Save as PDF**.

6. **Step 6 — Client approval (`src/components/StageApproval.tsx`, `ClientApprovalView.tsx`, `VersionHistoryPanel.tsx`)**
   - Creates a shareable `/approve/[id]` link backed by `@netlify/blobs` on Netlify or `/tmp` + memory fallback on Node/Render (`src/lib/approval-store.ts`), protected against unauthorized overwrites by a SHA-256 `approvalOwnerKey` hash.
   - Clients review the brief snapshot and linked evidence quotes on `/approve/[id]`, post item-specific or general comments, and click **Approve brief** or **Request changes**.
   - Freelancers inspect **Version history** (with non-destructive **Restore**), log/accept/reject **Change requests**, refresh remote client feedback, and download a multi-page `.pdf` summary (`src/lib/pdf-export.ts`).

## Cross-Cutting Features

- **Multilingual offline extraction (`src/lib/lexicon.ts`, `rule-engine.ts`, `requests.ts`)** *(Improvement 3)*: Handles English, Hinglish, Hindi (Devanagari), and Spanish — including negations, optional/later phrasing, self-corrections, voice-note fillers, relative dates, and word-form numbers — with zero API key or network requirement.
- **Offline PWA caching (`public/sw.js`, `OfflineStatus.tsx`):** Works offline and reloads without network after first production page visit.
- **Accessibility & Mobile-First UI:** Works at `360px` viewport width; color + icon + text status cues; contrast, control names, and unique IDs verified by automated Playwright accessibility checks.
