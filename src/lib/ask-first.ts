import type { Item } from "./schema";
import type { Contradiction } from "./contradictions";

export type AskFirstTier =
  | "Contradiction"
  | "Scope"
  | "Deadline"
  | "Responsibility & Budget"
  | "Style & Polish";

export interface RankedQuestion {
  id: string;
  rank: number;
  tier: AskFirstTier;
  question: string;
  whyItMatters: string;
  itemText: string;
}

const TIER_PRIORITY: Record<AskFirstTier, number> = {
  Contradiction: 0,
  Scope: 1,
  Deadline: 2,
  "Responsibility & Budget": 3,
  "Style & Polish": 4,
};

const IMPACT_PRIORITY: Record<Item["impact"], number> = {
  high: 1,
  medium: 2,
  low: 3,
};

function classifyTier(item: Item): { tier: AskFirstTier; whyItMatters: string } {
  if (
    item.decisionKey === "pages_screens" ||
    item.decisionKey === "features" ||
    item.category === "deliverable" ||
    item.category === "feature"
  ) {
    return {
      tier: "Scope",
      whyItMatters: "Locks down what actually needs to be built so scope does not creep.",
    };
  }

  if (item.decisionKey === "deadline" || item.category === "date") {
    return {
      tier: "Deadline",
      whyItMatters: "Turns vague urgency into a real schedule and milestone plan.",
    };
  }

  if (
    item.decisionKey === "content_owner" ||
    item.decisionKey === "hosting_domain" ||
    item.decisionKey === "budget" ||
    item.decisionKey === "revisions" ||
    item.category === "responsibility" ||
    item.category === "constraint"
  ) {
    return {
      tier: "Responsibility & Budget",
      whyItMatters: "Prevents handoff delays, surprise costs, and endless revision loops.",
    };
  }

  return {
    tier: "Style & Polish",
    whyItMatters: "Aligns taste, sign-off criteria, and ongoing expectations before design starts.",
  };
}

function toPoliteWhatsAppQuestion(rawQuestion: string): string {
  const trimmed = rawQuestion.trim();
  if (!trimmed) return "";
  return trimmed;
}

/**
 * Ask-First Ranking: returns up to `limit` open questions ordered by impact:
 * Contradictions -> Scope -> Deadline -> Responsibility & Budget -> Style & Polish.
 */
export function rankAskFirstQuestions(
  items: Item[],
  limit = 5,
  contradictions: Contradiction[] = []
): RankedQuestion[] {
  const ranked: RankedQuestion[] = [];
  const seenQuestions = new Set<string>();

  for (const conflict of contradictions) {
    const q = toPoliteWhatsAppQuestion(conflict.clarifyingQuestion);
    const key = q.toLowerCase();
    if (!q || seenQuestions.has(key)) continue;
    seenQuestions.add(key);

    ranked.push({
      id: conflict.id,
      rank: ranked.length + 1,
      tier: "Contradiction",
      question: q,
      whyItMatters: conflict.whyItMatters,
      itemText: conflict.topic,
    });

    if (ranked.length >= limit) return ranked;
  }

  const openItems = items.filter(
    (item) =>
      (item.status === "assumed" || item.status === "missing") &&
      item.question.trim().length > 0
  );

  const scored = openItems.map((item, originalIndex) => {
    const { tier, whyItMatters } = classifyTier(item);
    return {
      item,
      tier,
      whyItMatters,
      tierOrder: TIER_PRIORITY[tier],
      impactOrder: IMPACT_PRIORITY[item.impact],
      originalIndex,
    };
  });

  scored.sort((a, b) => {
    if (a.tierOrder !== b.tierOrder) return a.tierOrder - b.tierOrder;
    if (a.impactOrder !== b.impactOrder) return a.impactOrder - b.impactOrder;
    return a.originalIndex - b.originalIndex;
  });

  for (const entry of scored) {
    const q = toPoliteWhatsAppQuestion(entry.item.question);
    const key = q.toLowerCase();
    if (seenQuestions.has(key)) continue;
    seenQuestions.add(key);

    ranked.push({
      id: entry.item.id,
      rank: ranked.length + 1,
      tier: entry.tier,
      question: q,
      whyItMatters: entry.whyItMatters,
      itemText: entry.item.text,
    });

    if (ranked.length >= limit) break;
  }

  return ranked;
}

export function formatWhatsAppQuestions(ranked: RankedQuestion[]): string {
  if (ranked.length === 0) return "";
  const lines = [
    "Hi! Thanks for sharing the details. Before I send the final plan, could you quickly confirm these points?",
    "",
    ...ranked.map((q) => `${q.rank}. ${q.question}`),
    "",
    "Once confirmed, I'll lock the brief and timeline!",
  ];
  return lines.join("\n");
}
