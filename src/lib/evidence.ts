import { findVerifiedQuote } from "./quote-verifier";
import type { ClientMessage, Item } from "./schema";

/**
 * Re-checks every client quote against the message it came from. An item whose
 * quote is gone (the message was edited or removed) loses its Confirmed status
 * and keeps the old wording only as labelled history.
 */
export function reverifyItems(
  items: Item[],
  sources: ClientMessage[],
  reviewed: Record<string, string> = {}
): Item[] {
  return items.map((item) => {
    if (!item.quote || item.source === "user") return item;
    const message = item.messageId
      ? sources.find((m) => m.id === item.messageId)
      : sources[0];
    // "blog" is still a substring of "no blog": any edit means the meaning needs re-checking.
    const before = message ? reviewed[message.id] : undefined;
    const edited = before !== undefined && before !== message!.text;
    const match =
      message && !edited ? findVerifiedQuote(message.text, item.quote, item.start) : null;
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

export type ManualKind = "deliverable" | "feature" | "exclusion" | "date" | "budget" | "revisions" | "responsibility";

const MANUAL: Record<ManualKind, Pick<Item, "category" | "decisionKey">> = {
  deliverable: { category: "deliverable" },
  feature: { category: "feature", decisionKey: "features" },
  exclusion: { category: "constraint" },
  date: { category: "date", decisionKey: "deadline" },
  budget: { category: "constraint", decisionKey: "budget" },
  revisions: { category: "constraint", decisionKey: "revisions" },
  responsibility: { category: "responsibility", decisionKey: "content_owner" },
};

/**
 * Adds a point the automatic review missed. It is only accepted when the words
 * are really in the chosen message, so it stays as traceable as any other item.
 */
export function addFromQuote(
  items: Item[],
  message: ClientMessage,
  words: string,
  kind: ManualKind
): Item[] | null {
  const match = findVerifiedQuote(message.text, words.trim());
  if (!match) return null;
  const { category, decisionKey } = MANUAL[kind];
  const item: Item = {
    id: `manual-${Date.now()}-${items.length}`,
    category,
    decisionKey,
    text: kind === "exclusion" ? `Excluded: ${match.quote}` : match.quote,
    status: "confirmed",
    quote: match.quote,
    start: match.start,
    end: match.end,
    source: "request",
    reason: "Added by you from the client's words.",
    question: "",
    impact: "high",
    messageId: message.id,
    messageLabel: `${message.label} (${message.channel})`,
    confirmedByUser: true,
  };
  return [
    ...items.filter((i) => !(i.status === "missing" && decisionKey && i.decisionKey === decisionKey)),
    item,
  ];
}
