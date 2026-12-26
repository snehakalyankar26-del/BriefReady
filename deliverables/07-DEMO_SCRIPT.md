# 2-Minute Judge Demo Script

Start on Step 1 (**Paste messages**) of the live app or local production build (`npm run build && npm run start` → `http://localhost:3000`).

## 0:00 – Problem (10s)
> "Clients send messy chat messages. Freelancers guess the missing parts and argue later. BriefReady separates what the client actually confirmed from assumptions and missing gaps — keeping every confirmed point tied verbatim to the client's words."

## 0:10 – Review & Evidence Lock (30s)
1. Click **Judge demo (one click)** on Step 1.
2. Point out **Message 1 (WhatsApp)** and **Message 2 (Email)** alongside the extracted groups.
3. Click **Locate** on a confirmed item to trigger **Evidence Lock** highlighting and scrolling.
4. Show that `"No blog needed"` is captured as an **Exclusion**, `"maybe an online shop later"` stays **Assumed**, and click **Confirm** on an assumed item: *"I verified this with the client — it promotes to Confirmed while keeping the original quote."*

## 0:40 – Side-by-Side Compare (30s)
1. Open Step **4. Compare** in the header stepper.
2. Click **Use sample change** → **Show differences**.
3. Show the side-by-side comparison (`Budget is $2,800 fixed` vs `Budget is $3,200 fixed`, `up to 2 rounds` vs `3 rounds`), each quoting its exact message.
4. Tick **Approve** on Budget and Revisions only (leave the blog unticked), then click **Apply approved**: *"The blog stays excluded because I did not approve it."*

## 1:10 – Milestone Plan & Acknowledgement (30s)
1. Open Step **5. Plan & sign-off** → click **Generate**.
2. Point out explicit **`· missing`** indicators on unstated costs and dates (*"Nothing is invented"*).
3. Enter a cost on Milestone 1 to watch totals update.
4. Expand **Depends on** on an early milestone and tick a later round to trigger the **circular dependency** error, then untick it.
5. Enter a client name, tick the acknowledgement box, click **Record acknowledgement and lock**, and show **Download PDF**: *"Explicitly recorded as an acknowledgement, not a legal e-signature."*

## 1:40 – Offline & Multilingual Support (20s)
1. Enable offline mode in DevTools (or toggle **Rules only (no AI)**) and reload the production app.
2. Click the **Hindi request** preset (`हिन्दी • Devanagari`) → **Review requirements**.
3. *"Rules run completely on-device without AI or network. On unseen messages our rules catch roughly half to two thirds of requests with 73%–91% precision, so you review the evidence and add anything missed."*
