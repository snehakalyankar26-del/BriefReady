import { conceptIdsIn, toAsciiDigits } from "./lexicon";
import type { Item } from "./schema";

export interface Contradiction {
  id: string;
  topic: string;
  itemA: Item;
  itemB: Item;
  summary: string;
  clarifyingQuestion: string;
  whyItMatters: string;
}

const TOPIC_KEYWORDS = [
  "blog",
  "shop",
  "ecommerce",
  "e-commerce",
  "menu",
  "crm",
  "booking",
  "timer",
  "wearable",
  "social",
  "vercel",
  "netlify",
  "shopify",
  "wordpress",
];

function extractNumericSignature(text: string): string | null {
  const match = /\d[\d,]*(?:\.\d+)?/.exec(toAsciiDigits(text));
  return match ? match[0].replace(/,/g, "") : null;
}

function getNormalizedValue(item: Item): string {
  return (item.quote ?? item.text).toLowerCase().replace(/\s+/g, " ").trim();
}

function isExclusionItem(item: Item): boolean {
  return (
    item.category === "constraint" &&
    item.text.toLowerCase().startsWith("excluded:")
  );
}

function findSharedTopicKeyword(a: Item, b: Item): string | null {
  const textA = `${a.text} ${a.quote ?? ""}`.toLowerCase();
  const textB = `${b.text} ${b.quote ?? ""}`.toLowerCase();
  const conceptsB = new Set(conceptIdsIn(textB));
  const concept = conceptIdsIn(textA).find((id) => conceptsB.has(id));
  if (concept && concept !== "website" && concept !== "app") {
    return concept.replace(/_/g, " ");
  }
  for (const kw of TOPIC_KEYWORDS) {
    if (textA.includes(kw) && textB.includes(kw)) {
      return kw;
    }
  }
  return null;
}

function formatMessageRef(item: Item): string {
  return item.messageLabel ? ` (${item.messageLabel})` : "";
}

/**
 * Detects contradictions across extracted requirements (dates, budgets, page counts,
 * revision counts, hosting targets, and inclusion vs. exclusion of the same feature).
 */
export function detectContradictions(items: Item[]): Contradiction[] {
  const active = items.filter((i) => i.status === "confirmed");
  const contradictions: Contradiction[] = [];
  const seenPairs = new Set<string>();

  for (let i = 0; i < active.length; i += 1) {
    for (let j = i + 1; j < active.length; j += 1) {
      const a = active[i];
      const b = active[j];

      const pairKey = [a.id, b.id].sort().join("::");
      if (seenPairs.has(pairKey)) continue;

      const valA = getNormalizedValue(a);
      const valB = getNormalizedValue(b);

      // 1. Exclusion vs Inclusion on the same topic (e.g., "No blog needed" vs "blog")
      const exclA = isExclusionItem(a);
      const exclB = isExclusionItem(b);
      if (exclA !== exclB) {
        const shared = findSharedTopicKeyword(a, b);
        if (shared) {
          seenPairs.add(pairKey);
          const qA = a.quote ?? a.text;
          const qB = b.quote ?? b.text;
          contradictions.push({
            id: `conflict-${contradictions.length + 1}`,
            topic: `Scope conflict (${shared})`,
            itemA: a,
            itemB: b,
            summary: `"${qA}"${formatMessageRef(a)} conflicts with "${qB}"${formatMessageRef(b)}.`,
            clarifyingQuestion: `One message says "${qA}"${formatMessageRef(a)} while another mentions "${qB}"${formatMessageRef(b)} — should ${shared} be included or excluded in this version?`,
            whyItMatters:
              "Conflicting scope statements cause rework and disagreement at delivery.",
          });
          continue;
        }
      }

      // 2. Conflicting deadlines / dates
      if (
        (a.category === "date" || a.decisionKey === "deadline") &&
        (b.category === "date" || b.decisionKey === "deadline") &&
        valA !== valB
      ) {
        seenPairs.add(pairKey);
        const qA = a.quote ?? a.text;
        const qB = b.quote ?? b.text;
        contradictions.push({
          id: `conflict-${contradictions.length + 1}`,
          topic: "Conflicting deadline",
          itemA: a,
          itemB: b,
          summary: `"${qA}"${formatMessageRef(a)} conflicts with "${qB}"${formatMessageRef(b)}.`,
          clarifyingQuestion: `You mentioned "${qA}"${formatMessageRef(a)} and "${qB}"${formatMessageRef(b)} — which target date should we commit to?`,
          whyItMatters:
            "Two different dates prevent locking milestones and delivery commitments.",
        });
        continue;
      }

      // 3. Conflicting budgets
      if (
        a.decisionKey === "budget" &&
        b.decisionKey === "budget" &&
        extractNumericSignature(valA) !== extractNumericSignature(valB)
      ) {
        seenPairs.add(pairKey);
        const qA = a.quote ?? a.text;
        const qB = b.quote ?? b.text;
        contradictions.push({
          id: `conflict-${contradictions.length + 1}`,
          topic: "Conflicting budget",
          itemA: a,
          itemB: b,
          summary: `"${qA}"${formatMessageRef(a)} conflicts with "${qB}"${formatMessageRef(b)}.`,
          clarifyingQuestion: `We saw two budget numbers ("${qA}"${formatMessageRef(a)} vs "${qB}"${formatMessageRef(b)}) — which budget cap applies?`,
          whyItMatters:
            "Budget mismatches change what scope and revision rounds fit in v1.",
        });
        continue;
      }

      // 4. Conflicting page counts or revision counts
      if (
        a.decisionKey &&
        a.decisionKey === b.decisionKey &&
        (a.decisionKey === "pages_screens" ||
          a.decisionKey === "revisions" ||
          a.decisionKey === "hosting_domain") &&
        valA !== valB
      ) {
        const numA = extractNumericSignature(valA);
        const numB = extractNumericSignature(valB);
        if (
          a.decisionKey === "hosting_domain" ||
          (numA && numB && numA !== numB)
        ) {
          seenPairs.add(pairKey);
          const qA = a.quote ?? a.text;
          const qB = b.quote ?? b.text;
          contradictions.push({
            id: `conflict-${contradictions.length + 1}`,
            topic: `Conflicting ${a.decisionKey.replace(/_/g, " ")}`,
            itemA: a,
            itemB: b,
            summary: `"${qA}"${formatMessageRef(a)} conflicts with "${qB}"${formatMessageRef(b)}.`,
            clarifyingQuestion: `Earlier you mentioned "${qA}"${formatMessageRef(a)} and later "${qB}"${formatMessageRef(b)} — which one should we use?`,
            whyItMatters:
              "Resolving this ensures the build and deployment plan match your expectations.",
          });
        }
      }
    }
  }

  return contradictions;
}

/** Keeps one side of a conflict. The other stays visible as replaced, never confirmed. */
export function resolveConflict(items: Item[], keepId: string, dropId: string): Item[] {
  const keep = items.find((i) => i.id === keepId);
  if (!keep) return items;
  const wording = keep.quote ?? keep.text;
  return items.map((i) =>
    i.id === dropId
      ? {
          ...i,
          status: "assumed" as const,
          supersededBy: wording,
          reason: `You chose the other wording: "${wording}".`,
          question: "",
        }
      : i
  );
}
