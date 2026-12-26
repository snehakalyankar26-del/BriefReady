# Technical Architecture & Implementation Summary

## Tech Stack

| Layer | Choice | Details |
|---|---|---|
| Framework | Next.js `16.5.3` (App Router, Turbopack), React `19.3.1` | `src/app/` routes + API handlers (`next.config.ts` with `cacheComponents: true`, `partialPrefetching: true`) |
| Language & Validation | TypeScript (`strict: true`), Zod `^4.6.7` | Runtime validation across API inputs, AI outputs, `localStorage` drafts, and approval records (`src/lib/schema.ts`) |
| Styling & Icons | Tailwind CSS `4.3.3`, `lucide-react` | Responsive mobile-first (`360px+`) layout with neutral stone/slate document aesthetic |
| Offline Rules Engine | Custom Unicode-aware clause parser & lexicon | `src/lib/lexicon.ts`, `src/lib/rule-engine.ts`, `src/lib/requests.ts`, `src/lib/contradictions.ts` |
| Optional AI Extraction | `@google/genai` (`^3.11.1`), default `gemini-3.8-flash` | Server-only (`src/app/api/analyze/route.ts` → `src/lib/gemini.ts`), `20s` timeout, 1 JSON retry, rule-based downgrade safety net |
| Export & Offline PWA | `jspdf` (`^4.2.1`), custom Service Worker | `src/lib/pdf-export.ts`, `src/lib/plan-pdf.ts`, `public/sw.js` |
| Testing | Vitest `^5.1.2` (`jsdom`), Playwright `^1.66.0` | Unit tests, 5-dataset multilingual extraction benchmark, production E2E + `360px` accessibility checks |
| Deployment | Render (`render.yaml`, Node `22`) & Netlify (`netlify.toml`, `@netlify/plugin-nextjs`) | Supports standard Node server (`npm run start`) or Netlify serverless runtime |

## System Architecture

BriefReady deliberately uses **no autonomous agent loops**: offline extraction runs locally on the device, and optional AI extraction is a single bounded server call followed by deterministic verification against the exact client wording.

```mermaid
flowchart LR
  U["Client Messages<br/>(EN / Hinglish / HI / ES)"] --> P["Step 1: StagePaste<br/>(localStorage draft)"]
  P -->|"Rules-only OR Offline"| RE["Browser Rule Engine<br/>(lexicon.ts + rule-engine.ts + requests.ts)"]
  P -->|"Online + Rules-only OFF"| API["POST /api/analyze<br/>(Zod + 30/min IP rate limit)"]
  API -->|"GEMINI_API_KEY set"| GEM["Gemini API (gemini-3.8-flash)<br/>20s timeout, untrusted XML tags"]
  API -->|"Missing key / error / timeout"| RE
  GEM --> VER["verifyItemsAgainstSource<br/>+ Rule Safety Downgrade"]
  RE --> ST["Verified Item[] + Offsets"]
  VER --> ST
  ST --> R["Step 2: Review & Evidence Lock"]
  R --> B["Step 3: Budget, Questions & Brief Template<br/>(generateBriefMarkdown + Reply Loop)"]
  B --> C["Step 4: Compare Versions / Change Requests<br/>(compare.ts, explicit approval)"]
  C --> PL["Step 5: Milestone Plan & Sign-Off<br/>(plan.ts DFS cycle check + Acknowledge PDF)"]
  PL --> AP["Step 6: Approval Record & Exports<br/>(/api/approvals -> Blobs or local tmp fallback)"]
```

## Core Implementation Modules

### 1. Client vs. Server Data Boundaries
- **Browser-only paths:** Rules-only review (`analyzeClient` in `src/lib/analyze-client.ts`), offline reloads (`public/sw.js`), comparison (`compare.ts`), planner (`plan.ts`), PDF generation (`pdf-export.ts`, `plan-pdf.ts`), and `localStorage` draft persistence (`storage.ts` under key `briefready.draft.v2`).
- **Server paths:**
  - `POST /api/analyze` (`src/app/api/analyze/route.ts`): Validates input (`MAX_INPUT_CHARS = 5000`), enforces IP rate limits, invokes Gemini if `GEMINI_API_KEY` is present, falls back to `runRuleEngineOnMessages` on missing key/error/timeout/invalid JSON, and never logs request bodies.
  - `POST /api/approvals` and `GET`/`POST /api/approvals/[id]`: Creates and updates shared `/approve/[id]` records. Writes require matching `ownerKey` whose SHA-256 hash (`owner-${id}`) is stored separately from the public record (`src/lib/approval-store.ts`).

### 2. Data Model (`src/lib/schema.ts`)
- `ClientMessage`: `{ id, label, channel, text }`
- `Item`: `{ id, category, text, status ("confirmed" | "assumed" | "missing"), quote, source ("request" | "reply" | "user"), start, end, reason, question, impact, decisionKey?, needsCheck?, messageId?, messageLabel?, supersededBy?, originalQuote?, originalMessageLabel?, confirmedByUser? }`
- `BriefVersion`: Immutable snapshot (`versionNumber`, `createdAt`, `label`, `items`, `briefMarkdown`), capped at latest `30` versions in `DraftState`.
- `Plan` & `SignOff`: Milestones with `autoTitle`, `quote`, `targetDate`, `durationDays`, `cost`, `dependsOn`, `done`, `scopeSignature`, and locked `SignOff` copies (never trimmed).

### 3. Code-Enforced Traceability & Safety Guarantees
- **Substring Quote Verification (`src/lib/quote-verifier.ts`):** Every `confirmed` or `assumed` item from AI must match a real substring of the pasted text (normalizing only whitespace and curly quotes and mapping offsets back to the original). Unverified quotes drop to `assumed`, clear the quote, and set `needsCheck = true` (`"Needs your check"`).
- **Downgrade-Only AI Check (`src/lib/gemini.ts`):** Even when an AI quote exists verbatim, if the deterministic rules detect that the same span was negated, withdrawn by a correction, asked as a question, or marked optional, the AI status is downgraded to `assumed`.
- **Re-verification on Edit (`src/lib/evidence.ts`):** Leaving an edit screen triggers `reverifyItems` so quotes invalidated by text edits are downgraded automatically.
- **Deterministic Brief Template (`src/lib/brief-template.ts`):** The brief Markdown document is constructed purely from verified `Item[]` state in TypeScript, marking gaps `"To be confirmed"` and manual edits `"Edited by you"`.

### 4. Multilingual Clause Parsing (`src/lib/lexicon.ts`, `rule-engine.ts`, `requests.ts`)
- Splits text on punctuation (including Devanagari danda `।`), contrast conjunctions (`but`, `par`, `lekin`, `pero`, `sin embargo`, `लेकिन`, `पर`), spoken fillers (`umm`, `matlab`, `अरे`, `bueno`), and verb-final endings.
- Uses Unicode-aware boundaries (because JS `\b` fails on non-ASCII Devanagari characters).
- Processes negation before optionals before positive deliverables/features/dates/budgets/revisions/ownership; self-corrections mark earlier items of the same kind as superseded.

### 5. Comparison & Milestone Graph Validation (`compare.ts`, `plan.ts`)
- `compareItems` & `compareChange` align items across versions or change requests and never mutate active `items` until `applyApprovedChanges` receives explicitly ticked approvals.
- `validatePlan` checks graph cycles via depth-first search (DFS), flags impossible topological deadlines, verifies duration sums against target dates when known, and flags `outdated` plans via `scopeSignature`.

### 6. Deployment Notes (Render & Netlify)
- **Render (`render.yaml`, Node `>=20.9.0`):** Runs standard Next.js production server (`npm run build` → `npm run start`) with `NODE_VERSION=22`. Shared `/approve/[id]` falls back seamlessly from `@netlify/blobs` to filesystem `/tmp/briefready-approvals` + in-memory cache (`approval-store.ts`), though `/tmp` resets on ephemeral container restarts until a managed DB is attached.
- **Netlify (`netlify.toml`):** Configured for `@netlify/plugin-nextjs` on Node `22` with `@netlify/blobs` storage for `/api/approvals`. Currently blocked by Netlify Free credit exhaustion (`403 Forbidden`).
