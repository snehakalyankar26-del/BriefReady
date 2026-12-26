# Product Roadmap & Future Development Plan

Derived directly from the verified gaps and limits in [04-TESTING_DETAILS.md](04-TESTING_DETAILS.md) and [06-CHANGES_FROM_PLAN_AND_SELF_SCORE.md](06-CHANGES_FROM_PLAN_AND_SELF_SCORE.md).

## Phase 1 — Live Deployment, Persistent Approvals & Live AI Benchmarking (Immediate)

1. **Complete Render Web Service & Durable Approval Storage**
   - Deploy `render.yaml` on Render ([project `prj-dcn8alqvcj2c73ctqd50`](https://dashboard.render.com/project/prj-dcn8alqvcj2c73ctqd50)) or resolve Netlify billing credits on `briefready-review-app`.
   - Replace the single-node `/tmp/briefready-approvals` fallback in `src/lib/approval-store.ts` with a persistent database (e.g. Render PostgreSQL) so shared `/approve/[id]` links and `approvalOwnerKey` hashes survive container restarts and horizontal scaling.
2. **Distributed Rate Limiting**
   - Move `src/lib/rate-limit.ts` from in-memory sliding windows to shared Redis/KV backing so limits hold across serverless cold starts and multi-instance workers.
3. **Live Gemini Benchmark Evaluation**
   - Run `npm run benchmark` with a configured `GEMINI_API_KEY` (`gemini-3.8-flash`) to measure precision, recall, and latency of AI + `verifyItemsAgainstSource` against the offline rule baseline on all `304` cases (`Held-out 2` & `Held-out 3`).

## Phase 2 — Extraction Accuracy & Multilingual Polish (Near-Term)

1. **Native-Speaker Corpus Audit**
   - Have native Hindi, Hinglish, and Spanish speakers review and expand the `Held-out 2` and `Held-out 3` phrasing sets, targeting Spanish (`40.9%` blind recall) and Hindi (`47.8%` blind recall) idioms, currency/date expressions, and implicit ownership patterns.
2. **Full UI Localization (i18n)**
   - Translate navigation labels, step guidance, and deterministic Markdown brief headers into Hindi and Spanish alongside the existing multilingual rule packs.
3. **Direct Devanagari Font Embedding in PDF Exports**
   - Bundle a Unicode TTF font (e.g. Noto Sans Devanagari) in `jsPDF` so direct one-click PDF downloads render Hindi/Devanagari cleanly without falling back to the browser's Print → Save as PDF workflow.

## Phase 3 — Verification, Accessibility & Real-World Validation (Mid-Term)

1. **Cross-Browser & Real-Device Testing**
   - Expand Playwright CI beyond Chromium to Firefox, WebKit/Safari, and physical iOS/Android mobile devices.
2. **Assistive Technology Audit & Freelancer Trials**
   - Conduct keyboard + screen-reader (NVDA/VoiceOver) audits across all 6 stages and `/approve/[id]`, and run usability sessions with working freelancers on real client chat threads.

## Phase 4 — Team Collaboration & Verified Sign-Off (Long-Term)

1. **Optional Workspace Sync & Authentication**
   - Add optional account sign-in (preserving local-first offline mode by default) so multi-person agencies can sync versions, change requests, and milestone plans across devices instead of staying tied to single-browser `localStorage`.
2. **Verifiable Client Identity & Webhook Integrations**
   - Support email OTP / identity verification for client sign-offs and optional exports to project trackers (e.g., Linear/Notion/GitHub Issues) once user workflows stabilize.
