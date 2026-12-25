import { conceptIdsIn } from "./lexicon";
import type { Item } from "./schema";

export type ChangeKind = "added" | "removed" | "edited" | "status" | "unchanged";

export interface DiffRow {
  key: string;
  kind: ChangeKind;
  before: Item | null;
  after: Item | null;
  /** Wording or evidence also differs, on top of a status change. */
  wordingChanged: boolean;
  /** Something the reader must check before approving. */
  note?: string;
}

/** Decisions that hold one value at a time, so two of them mean "changed". */
const SINGLE_VALUE = new Set(["budget", "deadline", "revisions", "pages_screens", "content_owner"]);

const norm = (value: string | null | undefined) =>
  (value ?? "").toLowerCase().replace(/\s+/g, " ").trim();

const evidence = (item: Item) => norm(item.quote ?? item.originalQuote);

export const isExclusion = (item: Item) =>
  item.category === "constraint" && item.text.startsWith("Excluded:");

const isScope = (item: Item) =>
  item.category === "feature" || item.category === "deliverable";

function overlap(a: string, b: string): number {
  const left = new Set(norm(a).split(/[^\p{L}\p{M}\p{N}]+/u).filter(Boolean));
  const right = new Set(norm(b).split(/[^\p{L}\p{M}\p{N}]+/u).filter(Boolean));
  if (left.size === 0 || right.size === 0) return 0;
  const shared = [...left].filter((w) => right.has(w)).length;
  return shared / (left.size + right.size - shared);
}

function sharesConcept(a: Item, b: Item): boolean {
  const ids = new Set(conceptIdsIn(`${a.text} ${a.quote ?? ""}`));
  return conceptIdsIn(`${b.text} ${b.quote ?? ""}`).some((id) => ids.has(id));
}

function toRow(before: Item | null, after: Item | null): DiffRow {
  const key = `${before?.id ?? "-"}>${after?.id ?? "-"}`;
  if (!before) return { key, kind: "added", before, after, wordingChanged: false };
  if (!after) return { key, kind: "removed", before, after, wordingChanged: false };
  const wordingChanged =
    norm(before.text) !== norm(after.text) || evidence(before) !== evidence(after);
  const kind: ChangeKind =
    before.status !== after.status ? "status" : wordingChanged ? "edited" : "unchanged";
  return { key, kind, before, after, wordingChanged };
}

/** Compares two saved versions of a brief, item by item. */
export function compareItems(before: Item[], after: Item[]): DiffRow[] {
  const left = before.filter((i) => !i.supersededBy);
  const right = after.filter((i) => !i.supersededBy);
  const pairs = new Map<Item, Item>();
  const taken = new Set<Item>();

  const pass = (same: (a: Item, b: Item) => boolean) => {
    for (const a of left) {
      if (pairs.has(a)) continue;
      const b = right.find((candidate) => !taken.has(candidate) && same(a, candidate));
      if (b) {
        pairs.set(a, b);
        taken.add(b);
      }
    }
  };

  // Strongest evidence first: ids restart between reviews, so an id alone is not enough.
  pass(
    (a, b) =>
      a.id === b.id &&
      (a.id.startsWith("rule-missing-") ||
        overlap(a.text, b.text) >= 0.5 ||
        (!!evidence(a) && evidence(a) === evidence(b)))
  );
  pass((a, b) => a.category === b.category && !!evidence(a) && evidence(a) === evidence(b));
  pass((a, b) => !!a.decisionKey && a.decisionKey === b.decisionKey && SINGLE_VALUE.has(a.decisionKey));
  pass((a, b) => a.category === b.category && overlap(a.text, b.text) >= 0.5);

  return [
    ...left.map((a) => toRow(a, pairs.get(a) ?? null)),
    ...right.filter((b) => !taken.has(b)).map((b) => toRow(null, b)),
  ];
}

/**
 * Compares what a change request says against a version. A request only speaks
 * about what it mentions, so anything it is silent on is left out.
 */
export function compareChange(base: Item[], incoming: Item[]): DiffRow[] {
  const current = base.filter((i) => !i.supersededBy);
  const used = new Set<Item>();

  return incoming
    .filter((i) => i.status !== "missing" && !i.supersededBy && !i.id.includes("vague"))
    .flatMap((item): DiffRow[] => {
      const free = current.filter((i) => !used.has(i));
      let target: Item | undefined;
      let note: string | undefined;

      if (item.decisionKey && SINGLE_VALUE.has(item.decisionKey)) {
        const same = free.filter((i) => i.decisionKey === item.decisionKey);
        target = same.find((i) => i.status === "confirmed") ?? same[0];
      } else if (isExclusion(item)) {
        const refused = free.filter((i) => isScope(i) && sharesConcept(i, item));
        if (refused.length > 0) {
          refused.forEach((i) => used.add(i));
          return refused.map((i) => ({ ...toRow(i, item), kind: "removed" }));
        }
        target = free.find((i) => isExclusion(i) && sharesConcept(i, item));
      } else if (isScope(item)) {
        target = free.find((i) => (isScope(i) || isExclusion(i)) && sharesConcept(i, item));
        if (target && isExclusion(target)) {
          const wanted = new Set(conceptIdsIn(`${item.text} ${item.quote ?? ""}`));
          const others = conceptIdsIn(target.quote ?? target.text).filter((id) => !wanted.has(id));
          if (others.length > 0) {
            note = `The earlier exclusion "${target.quote ?? target.text}" also covers ${others.join(", ").replace(/_/g, " ")}, so it is kept. Check it.`;
            target = undefined;
          }
        }
      }
      target ??= free.find((i) => !!evidence(i) && evidence(i) === evidence(item));

      if (target) used.add(target);
      // Restating the same thing in new words is not a change.
      if (target && target.status === item.status && evidence(target) === evidence(item)) {
        return [{ ...toRow(target, item), kind: "unchanged", wordingChanged: false }];
      }
      return [{ ...toRow(target ?? null, item), note }];
    });
}

/** Applies only the rows the user approved. Everything else stays as it was. */
export function applyApprovedChanges(
  items: Item[],
  rows: DiffRow[],
  approved: ReadonlySet<string>
): Item[] {
  let next = [...items];
  let counter = 0;
  for (const row of rows) {
    if (!approved.has(row.key) || !row.after || row.kind === "unchanged") continue;
    const incoming = row.after;
    const index = row.before ? next.findIndex((i) => i.id === row.before!.id) : -1;
    const fresh = () => `change-${Date.now()}-${counter++}-${incoming.id}`;
    if (row.kind === "removed") {
      // One refusal can remove several items; record the exclusion only once.
      next = next.filter((i) => i.id !== row.before!.id);
      if (!next.some((i) => isExclusion(i) && i.quote === incoming.quote)) {
        next.push({ ...incoming, id: fresh() });
      }
    } else if (index >= 0) {
      next[index] = {
        ...incoming,
        id: next[index].id,
        decisionKey: next[index].decisionKey ?? incoming.decisionKey,
      };
    } else {
      next.push({ ...incoming, id: fresh() });
    }
    // The open question this change answers is no longer "missing".
    if (incoming.decisionKey && incoming.status === "confirmed") {
      next = next.filter(
        (i) => !(i.status === "missing" && i.decisionKey === incoming.decisionKey)
      );
    }
  }
  return next;
}

export interface LineDiff {
  type: "same" | "added" | "removed";
  text: string;
}

/** Longest-common-subsequence diff of two briefs. */
export function diffLines(before: string, after: string): LineDiff[] {
  const a = before.split("\n");
  const b = after.split("\n");
  const lcs = Array.from({ length: a.length + 1 }, () => new Array<number>(b.length + 1).fill(0));
  for (let i = a.length - 1; i >= 0; i -= 1) {
    for (let j = b.length - 1; j >= 0; j -= 1) {
      lcs[i][j] = a[i] === b[j] ? lcs[i + 1][j + 1] + 1 : Math.max(lcs[i + 1][j], lcs[i][j + 1]);
    }
  }
  const out: LineDiff[] = [];
  let i = 0;
  let j = 0;
  while (i < a.length || j < b.length) {
    if (i < a.length && j < b.length && a[i] === b[j]) {
      out.push({ type: "same", text: a[i] });
      i += 1;
      j += 1;
    } else if (i < a.length && (j >= b.length || lcs[i + 1][j] >= lcs[i][j + 1])) {
      out.push({ type: "removed", text: a[i] });
      i += 1;
    } else {
      out.push({ type: "added", text: b[j] });
      j += 1;
    }
  }
  return out;
}
