# Technical details

## Stack
Next.js 16, React 19, TypeScript (strict), Tailwind 4, Zod, jsPDF, Netlify Blobs, optional Gemini. Vitest and Playwright.

## Where things run
| Path | Runs | Data leaves the device? |
|---|---|---|
| Rules-only or offline review, change comparison | Browser | No |
| AI-assisted review (Rules-only off, online) | `/api/analyze` → Gemini if a key is set, else rules | Yes, to the server |
| Planner, sign-off, PDF | Browser | No |
| Shared approval link | `/api/approvals` → Netlify Blobs | Yes (the brief) |

## Data model (`src/lib/schema.ts`)
One Zod-validated draft in `localStorage` (`briefready.draft.v2`). New fields have defaults, so older drafts still load.

- `messages`, `sources`: client messages, plus replies and change requests that accepted items quote.
- `items`: category, status, quote with character offsets, source. New: `supersededBy`, `originalQuote`, `confirmedByUser`.
- `versions` (last 30), `changeRequests`.
- `plan`: milestones (title, quote, date, duration, cost, dependencies, done), start date, currency, scope signature.
- `signOffs`: deep copies of acknowledged plans. Never trimmed.
- `approvalId`, `approvalOwnerKey` (only a hash is stored on the server).

## Traceability rule
An item read from the client carries a quote that is an exact slice of a stored message. `reverifyItems` re-checks every quote when you leave the Paste step; a quote that no longer matches drops the item to Assumed. Text you edit is labelled "Edited by you" and keeps the client's original wording beside it.

## Offline rules (`lexicon.ts`, `rule-engine.ts`)
Text is split into clauses (sentence marks including `।`, contrast words, spoken fillers, verb-final endings, correction words). Each clause is checked for negation, then optional wording, then concrete features, pages, dates, money, revisions and content ownership. A correction such as "actually" or "माफ़ कीजिए" marks the earlier value of the same kind as replaced. Word boundaries are Unicode-aware because `\b` fails on Devanagari.

Things outside the fixed feature list are found by their head word in `requests.ts` ("price list", "lista de precios", "सूची").

This is pattern matching. It has a fixed vocabulary and does not understand sentences.

## AI results (`gemini.ts`)
Every AI quote is verified against the message. If the rules see that the same words were withdrawn, asked as a question or optional, the AI item is downgraded to Assumed. This step never upgrades anything.

## Planner (`plan.ts`)
Cycle detection by depth-first search; earliest finish dates only where every duration on the chain is known. The scope signature covers confirmed deliverables, features, dates, revisions, budget and exclusions.

## Offline (`public/sw.js`)
Production only. Network-first for pages, cache-first for hashed assets, `/api/` never cached.

## Security
- `GEMINI_API_KEY` is read only on the server. A scan of the built client files and git history found no key.
- Updating a shared link needs the creator's key (SHA-256 hash stored separately).
- Request bodies are validated; pasted text is not logged; rate limit 30 requests a minute per IP (in memory, resets on cold start).

## Deploy (Render & Netlify)
- **Render (`render.yaml`):** Configured as a Free Node Web Service (`npm install && npm run build` → `npm run start`, `NODE_VERSION=22`, `GEMINI_MODEL=gemini-3.8-flash`) targeting Render project `prj-dcn8alqvcj2c73ctqd50`. Shared approval links fall back from Netlify Blobs to `/tmp/briefready-approvals` + in-memory cache (`approval-store.ts`). **Not yet deployed or tested live on Render.**
- **Netlify (`netlify.toml`):** Builds with `npm run build` on Node 22 with `@netlify/plugin-nextjs`. Set `GEMINI_API_KEY` in the site's environment for AI mode. **This branch has not been deployed on Netlify** (CLI deploy currently returns `403 Forbidden: Account credit usage exceeded`).
