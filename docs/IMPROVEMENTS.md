# Completed improvements

All three promised improvements are built. Automated tests exercise each area; gaps are listed in [TEST_LOG.md](TEST_LOG.md).

## 1. Side-by-side comparison
- Save the current brief as a named version; reviews, edits, replies and approvals also save one.
- Compare any two versions, or a change request (pasted, or already logged) against a version.
- Rows are labelled **Added**, **Removed**, **Edited** or **Status changed** (for example Missing → Confirmed), with a symbol and a colour.
- Each side shows the source quote and which message it came from.
- Nothing changes until you tick **Approve** and press **Apply approved**. Unticked rows stay as they were.
- Line-by-line diff of the brief text (version-to-version), covered by both Vitest and Playwright E2E.
- Two columns on desktop, stacked on a phone.

## 2. Milestone schedule builder
- Built only from Confirmed deliverables, revision rounds and target dates.
- Editable titles, dates, durations, costs, done flags and dependencies.
- Costs and dates nobody stated are marked **missing**. A date without a year is not turned into a date.
- Totals, client-stated budget, over-budget warning.
- Errors for circular dependencies, impossible order, and durations that cannot meet a date. Warnings for missed deadlines.
- "Plan outdated" when confirmed scope changes; updating keeps your entries.
- Acknowledgement with name and date locks a copy. It is labelled as **not** a legal e-signature.
- Direct PDF download for Latin and Devanagari/Unicode scripts (via Canvas page rendering in `pdf-export.ts`), plus Print / Save as PDF.

## 3. Multilingual offline extraction
- Rules for English, Hinglish, Hindi (Devanagari) and Spanish: negations, maybe/later ideas, self-corrections, voice-note run-ons.
- Requested things outside a fixed list are found by their head word; dates such as "next Tuesday" and amounts written in words are read.
- Conflicting messages can be settled with one click; the other value stays visible as replaced.
- Runs in the browser. After the first load the app reloads and reviews with no network.
- Labelled benchmark with rule and AI paths scored separately. See [BENCHMARK.md](BENCHMARK.md). **AI was not run** (no API key).

## Also fixed
- "We don't want a blog" / "Blog nahi chahiye" were saved as a confirmed blog feature.
- "No blog needed but we need a contact form" lost the contact form.
- "Rules only" still sent text to the server.
- Editing an item dropped the client's wording; reply items highlighted the wrong message.
- Quotes stayed Confirmed after the source message was edited.
- Anyone with an approval link could overwrite the shared brief.
- PDF export garbled Devanagari (fixed with offline Canvas-backed Unicode PDF pages).

## Added beyond the brief
- One-click judge demo and Hinglish, Hindi and Spanish presets.
- "Add a point the review missed", accepted only if the words are in the client's message.
- One-click **Confirm** on assumed items that keeps the quote.
