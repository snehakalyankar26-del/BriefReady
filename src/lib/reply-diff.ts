import type { Item } from "./schema";

export type ReplyProposalKind = "resolve" | "conflict" | "new";

export interface ReplyProposal {
  id: string;
  kind: ReplyProposalKind;
  targetItemId: string | null;
  before: Item | null;
  after: Item;
  conflictReason: string | null;
  accepted: boolean;
}

function normalizeTopicTokens(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .filter((w) => w.length > 2 && !STOP_WORDS.has(w));
}

const STOP_WORDS = new Set([
  "the",
  "and",
  "for",
  "with",
  "will",
  "need",
  "needed",
  "want",
  "target",
  "stated",
  "excluded",
  "client",
  "explicitly",
  "scope",
  "timeline",
  "budget",
  "date",
  "item",
]);

function inferSemanticBucket(item: Item): string | null {
  if (item.decisionKey) return item.decisionKey;
  const lower = `${item.category} ${item.text}`.toLowerCase();
  if (item.category === "date" || /\b(deadline|launch|date|week|may|june|july)\b/.test(lower)) {
    return "deadline";
  }
  if (/\b(budget|cost|price|\$|₹|€|£)\b/.test(lower)) return "budget";
  if (/\b(revision|rounds?)\b/.test(lower)) return "revisions";
  if (/\b(host|hosting|domain|vercel|netlify|deploy)\b/.test(lower)) {
    return "hosting_domain";
  }
  if (/\b(copy|content|photo|provide|supply)\b/.test(lower)) {
    return "content_owner";
  }
  if (/\b(figma|brand|guideline|reference)\b/.test(lower)) {
    return "design_references";
  }
  if (/\b(page|screen|pages)\b/.test(lower)) return "pages_screens";
  return null;
}

function isSameScopeTopic(a: Item, b: Item): boolean {
  const bucketA = inferSemanticBucket(a);
  const bucketB = inferSemanticBucket(b);
  if (bucketA && bucketB && bucketA === bucketB) {
    return true;
  }

  const tokensA = new Set(normalizeTopicTokens(a.text));
  const tokensB = normalizeTopicTokens(b.text);
  const overlap = tokensB.filter((t) => tokensA.has(t));
  return overlap.length >= 1 && (a.category === b.category || overlap.some((w) => ["blog", "shop", "menu", "crm", "booking", "timer"].includes(w)));
}

function detectContradiction(existing: Item, incoming: Item): string | null {
  if (existing.source === "user") {
    return `Conflicts with your manual edit ("${existing.text}"). Accepting will replace your edit.`;
  }

  if (existing.status === "confirmed") {
    const existingTextNorm = (existing.quote ?? existing.text).toLowerCase().trim();
    const incomingTextNorm = (incoming.quote ?? incoming.text).toLowerCase().trim();

    if (existingTextNorm === incomingTextNorm) {
      return null;
    }

    const existingIsExclusion = existing.text.toLowerCase().startsWith("excluded:");
    const incomingIsExclusion = incoming.text.toLowerCase().startsWith("excluded:");
    if (existingIsExclusion !== incomingIsExclusion) {
      return `Reply contradicts an earlier scope exclusion/inclusion ("${existing.quote ?? existing.text}").`;
    }

    return `Reply changes an already confirmed detail ("${existing.quote ?? existing.text}").`;
  }

  return null;
}

/**
 * Compares verified items extracted from a client's reply against existing items.
 * Never mutates existing items; returns explicit before/after proposals and conflicts.
 */
export function buildReplyProposals(
  existingItems: Item[],
  replyItems: Item[]
): ReplyProposal[] {
  const proposals: ReplyProposal[] = [];

  for (let i = 0; i < replyItems.length; i += 1) {
    const rawIncoming = replyItems[i];
    // Skip pure missing-decision placeholders if any slipped into reply extraction
    if (rawIncoming.status === "missing" || rawIncoming.supersededBy) continue;

    const incoming: Item = {
      ...rawIncoming,
      id: `reply-prop-${i + 1}-${rawIncoming.id}`,
      source: "reply",
    };

    const matched = existingItems.find((ex) => isSameScopeTopic(ex, incoming));

    if (!matched) {
      proposals.push({
        id: `proposal-${i + 1}`,
        kind: "new",
        targetItemId: null,
        before: null,
        after: incoming,
        conflictReason: null,
        accepted: false,
      });
      continue;
    }

    const conflictReason = detectContradiction(matched, incoming);

    if (
      matched.status === "confirmed" &&
      !conflictReason
    ) {
      // Identical restatement of already confirmed item — no change needed
      continue;
    }

    proposals.push({
      id: `proposal-${i + 1}`,
      kind: conflictReason ? "conflict" : "resolve",
      targetItemId: matched.id,
      before: matched,
      after: {
        ...incoming,
        id: matched.id,
        decisionKey: matched.decisionKey ?? incoming.decisionKey,
      },
      conflictReason,
      accepted: false,
    });
  }

  return proposals;
}

/**
 * Applies ONLY proposals explicitly accepted by the user (`accepted === true`).
 * Confirmed items and user edits are never silently overwritten.
 */
export function applyAcceptedReplyProposals(
  existingItems: Item[],
  proposals: ReplyProposal[]
): Item[] {
  const accepted = proposals.filter((p) => p.accepted);
  if (accepted.length === 0) {
    return existingItems;
  }

  const nextItems = [...existingItems];

  for (const prop of accepted) {
    if (prop.targetItemId) {
      const idx = nextItems.findIndex((it) => it.id === prop.targetItemId);
      if (idx !== -1) {
        nextItems[idx] = {
          ...prop.after,
          id: prop.targetItemId,
          source: "reply",
        };
        continue;
      }
    }

    nextItems.push({
      ...prop.after,
      source: "reply",
    });
  }

  return nextItems;
}
