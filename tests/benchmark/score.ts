import { isOptionalText } from "@/lib/quote-verifier";
import { findVerifiedQuote } from "@/lib/quote-verifier";
import { REVISIONS, MONEY } from "@/lib/lexicon";
import type { Item } from "@/lib/schema";

export type Kind =
  | "scope"
  | "exclude"
  | "optional"
  | "date"
  | "budget"
  | "revisions"
  | "owner";

export interface Case {
  id: string;
  lang: "en" | "hinglish" | "hi" | "es";
  text: string;
  expected: { kind: Kind; evidence: string }[];
}

/**
 * Maps an extracted item to a benchmark kind using only fields that both the
 * rule engine and the AI path fill in (status, category, quote).
 * Vague-word flags and "missing" placeholders are not scored.
 */
export function kindOf(item: Item): Kind | null {
  if (!item.quote || item.status === "missing" || item.supersededBy) return null;
  if (item.status === "assumed") return isOptionalText(item.quote) ? "optional" : null;
  if (item.category === "date") return "date";
  if (REVISIONS.test(item.quote)) return "revisions";
  if (item.category === "responsibility") return "owner";
  if (item.category === "constraint") {
    if (MONEY.test(item.quote) || /^budget stated:/i.test(item.text)) return "budget";
    return item.text.toLowerCase().startsWith("excluded") ? "exclude" : null;
  }
  if (item.category === "deliverable" || item.category === "feature") return "scope";
  return null;
}

export interface Score {
  tp: number;
  fp: number;
  fn: number;
}

export interface CaseResult extends Score {
  id: string;
  lang: Case["lang"];
  missed: string[];
  wrong: string[];
}

/** A prediction matches when the kind is equal and the quoted spans overlap. */
export function scoreCase(testCase: Case, items: Item[]): CaseResult {
  const open = testCase.expected.map((e) => {
    const match = findVerifiedQuote(testCase.text, e.evidence);
    if (!match) throw new Error(`${testCase.id}: evidence not in text: ${e.evidence}`);
    return { ...e, start: match.start, end: match.end, hit: false };
  });
  const wrong: string[] = [];
  let tp = 0;

  for (const item of items) {
    const kind = kindOf(item);
    if (!kind) continue;
    const span = findVerifiedQuote(testCase.text, item.quote, item.start);
    const target = span
      ? open.find((e) => !e.hit && e.kind === kind && span.start < e.end && e.start < span.end)
      : undefined;
    if (target) {
      target.hit = true;
      tp += 1;
    } else {
      wrong.push(`${kind}: ${item.quote}`);
    }
  }

  const missed = open.filter((e) => !e.hit).map((e) => `${e.kind}: ${e.evidence}`);
  return { id: testCase.id, lang: testCase.lang, tp, fp: wrong.length, fn: missed.length, missed, wrong };
}

export function totals(results: Score[]) {
  const sum = results.reduce(
    (a, r) => ({ tp: a.tp + r.tp, fp: a.fp + r.fp, fn: a.fn + r.fn }),
    { tp: 0, fp: 0, fn: 0 }
  );
  return {
    ...sum,
    precision: sum.tp + sum.fp === 0 ? 1 : sum.tp / (sum.tp + sum.fp),
    recall: sum.tp + sum.fn === 0 ? 1 : sum.tp / (sum.tp + sum.fn),
  };
}
