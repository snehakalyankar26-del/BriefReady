import { findVerifiedQuote } from "./quote-verifier";
import type { ClientMessage, Item } from "./schema";

/**
 * Re-checks every client quote against the message it came from. An item whose
 * quote is gone (the message was edited or removed) loses its Confirmed status
 * and keeps the old wording only as labelled history.
 */
export function reverifyItems(items: Item[], sources: ClientMessage[]): Item[] {
  return items.map((item) => {
    if (!item.quote || item.source === "user") return item;
    const message = item.messageId
      ? sources.find((m) => m.id === item.messageId)
      : sources[0];
    const match = message ? findVerifiedQuote(message.text, item.quote, item.start) : null;
    if (match) {
      return { ...item, quote: match.quote, start: match.start, end: match.end };
    }
    return {
      ...item,
      status: "assumed",
      quote: null,
      start: null,
      end: null,
      needsCheck: true,
      originalQuote: item.quote,
      originalMessageLabel: item.messageLabel,
      reason: "The source message changed, so this quote can no longer be verified.",
      question: item.question || `Can you confirm this in writing: "${item.text}"?`,
    };
  });
}
