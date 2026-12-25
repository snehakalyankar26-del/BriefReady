import { parseCount, REVISIONS, toAsciiDigits } from "./lexicon";
import type { Item, Milestone, Plan, SignOff } from "./schema";

/*
 * The planner only arranges what the client confirmed. It never fills in a cost,
 * a duration or a date that was not stated: those stay null ("missing").
 */

const MONTHS: string[][] = [
  ["january", "jan", "enero", "जनवरी"],
  ["february", "feb", "febrero", "फरवरी", "फ़रवरी"],
  ["march", "mar", "marzo", "मार्च"],
  ["april", "apr", "abril", "अप्रैल"],
  ["may", "mayo", "मई"],
  ["june", "jun", "junio", "जून"],
  ["july", "jul", "julio", "जुलाई"],
  ["august", "aug", "agosto", "अगस्त"],
  ["september", "sept", "sep", "septiembre", "setiembre", "सितंबर", "सितम्बर"],
  ["october", "oct", "octubre", "अक्टूबर", "अक्तूबर"],
  ["november", "nov", "noviembre", "नवंबर", "नवम्बर"],
  ["december", "dec", "diciembre", "दिसंबर", "दिसम्बर"],
];

const monthNumber = (name: string) =>
  MONTHS.findIndex((names) => names.includes(name.toLowerCase())) + 1;

export function isIsoDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().startsWith(value);
}

function iso(year: string, month: number, day: string): string | null {
  const value = `${year}-${String(month).padStart(2, "0")}-${day.padStart(2, "0")}`;
  return month > 0 && isIsoDate(value) ? value : null;
}

/** Returns a date only when day, month and year were all stated. */
export function parseStatedDate(text: string): string | null {
  const t = toAsciiDigits(text);
  const direct = /\d{4}-\d{2}-\d{2}/.exec(t);
  if (direct) return isIsoDate(direct[0]) ? direct[0] : null;
  const word = "([\\p{L}\\p{M}]+)";
  const dayFirst = new RegExp(`(\\d{1,2})(?:st|nd|rd|th)?\\s+(?:de\\s+|of\\s+)?${word}\\s+(?:de\\s+)?(\\d{4})`, "u").exec(t);
  if (dayFirst) return iso(dayFirst[3], monthNumber(dayFirst[2]), dayFirst[1]);
  const monthFirst = new RegExp(`${word}\\s+(\\d{1,2})(?:st|nd|rd|th)?,?\\s+(\\d{4})`, "u").exec(t);
  if (monthFirst) return iso(monthFirst[3], monthNumber(monthFirst[1]), monthFirst[2]);
  return null;
}

export function parseAmount(text: string): { amount: number; currency: string } | null {
  const t = toAsciiDigits(text).toLowerCase();
  const match = /(\d[\d,]*(?:\.\d+)?)\s*(k(?![a-z])|lakh|lac|hazaar|hazar|thousand|mil(?![a-z])|लाख|हज़ार|हजार)?/u.exec(t);
  if (!match) return null;
  const unit = match[2] ?? "";
  const factor = !unit ? 1 : /^(lakh|lac|लाख)$/.test(unit) ? 100_000 : 1000;
  const amount = Number(match[1].replace(/,/g, "")) * factor;
  if (!Number.isFinite(amount)) return null;
  const currency = /₹|inr|rupe|rupa|\brs\b|रुपये|रुपए|रूपये|रुपया/u.test(t)
    ? "INR"
    : /€|eur|euro/.test(t)
      ? "EUR"
      : /£|gbp/.test(t)
        ? "GBP"
        : /\$|usd|dollar|dólar|dolar|डॉलर/u.test(t)
          ? "USD"
          : "";
  return { amount, currency };
}

const confirmed = (items: Item[]) =>
  items.filter((i) => i.status === "confirmed" && !i.supersededBy);

const wording = (item: Item) => item.quote ?? item.originalQuote ?? null;

const isRevision = (item: Item) =>
  item.decisionKey === "revisions" ||
  (item.category === "constraint" && REVISIONS.test(wording(item) ?? item.text));

export const budgetItems = (items: Item[]) =>
  confirmed(items).filter((i) => i.decisionKey === "budget");

function title(item: Item): string {
  return item.text.replace(
    /^(Scope specified|Feature mentioned|Deliverable mentioned|Core features stated|Optional \/ future idea):\s*/,
    ""
  );
}

function revisionCount(item: Item): number {
  const source = wording(item) ?? item.text;
  for (const token of source.split(/[\s-]+/)) {
    const value = parseCount(token.replace(/[^\p{L}\p{M}\p{N}]/gu, ""));
    if (value !== null) return Math.min(value, 10);
  }
  return 0;
}

/** Changes whenever confirmed work, dates, revisions, budget or exclusions change. */
export function scopeSignature(items: Item[]): string {
  return confirmed(items)
    .filter(
      (i) =>
        i.category === "deliverable" ||
        i.category === "feature" ||
        i.category === "date" ||
        i.decisionKey === "budget" ||
        isRevision(i) ||
        i.text.startsWith("Excluded:")
    )
    .map((i) => `${i.category}|${i.text}|${wording(i) ?? ""}`.toLowerCase().replace(/\s+/g, " "))
    .sort()
    .join("\n");
}

export function generatePlan(items: Item[], previous: Plan | null = null): Plan {
  const list = confirmed(items);
  const blank = { targetDate: null, durationDays: null, cost: null, done: false };
  const milestone = (
    id: string,
    item: Item,
    rest: Pick<Milestone, "title" | "kind" | "dependsOn"> & Partial<Milestone>
  ): Milestone => {
    const name = rest.title.slice(0, 200);
    return {
      ...blank,
      id,
      sourceItemId: item.id,
      quote: wording(item),
      ...rest,
      title: name,
      autoTitle: name,
    };
  };

  const deliverables = list
    .filter((i) => i.category === "deliverable" || i.category === "feature")
    .map((item) =>
      milestone(`ms-${item.id}`, item, { title: title(item), kind: "deliverable", dependsOn: [] })
    );

  const revisions: Milestone[] = [];
  const revisionItem = list.find(isRevision);
  if (revisionItem) {
    for (let round = 1; round <= revisionCount(revisionItem); round += 1) {
      revisions.push(
        milestone(`ms-revision-${round}`, revisionItem, {
          title: `Revision round ${round}`,
          kind: "revision",
          dependsOn: round === 1 ? deliverables.map((d) => d.id) : [`ms-revision-${round - 1}`],
        })
      );
    }
  }

  const last = revisions.length ? [revisions[revisions.length - 1].id] : deliverables.map((d) => d.id);
  const dates = list
    .filter((i) => i.category === "date")
    .map((item) =>
      milestone(`ms-${item.id}`, item, {
        title: `Target delivery: ${title(item).replace(/^Target timeline:\s*/, "")}`,
        kind: "date",
        dependsOn: last,
        targetDate: parseStatedDate(wording(item) ?? item.text),
      })
    );

  // Keep what you already typed for milestones that still exist. Ids restart
  // between reviews, so the client wording has to match too (rounds are numbered).
  const keyOf = (m: Milestone) => (m.kind === "revision" ? m.id : `${m.id}|${m.quote}`);
  const old = new Map((previous?.milestones ?? []).map((m) => [keyOf(m), m]));
  const milestones = [...deliverables, ...revisions, ...dates];
  const ids = new Set(milestones.map((m) => m.id));
  const added = new Set(milestones.filter((m) => !old.has(keyOf(m))).map((m) => m.id));
  const merged = milestones.map((m) => {
    const kept = old.get(keyOf(m));
    if (!kept) return m;
    return {
      ...m,
      title: kept.title === (kept.autoTitle ?? kept.title) ? m.title : kept.title,
      targetDate: kept.targetDate ?? m.targetDate,
      durationDays: kept.durationDays,
      cost: kept.cost,
      done: kept.done,
      // Your ordering, plus the suggested links to anything new.
      dependsOn: [
        ...new Set([
          ...kept.dependsOn.filter((d) => ids.has(d)),
          ...m.dependsOn.filter((d) => added.has(d)),
        ]),
      ],
    };
  });

  return {
    milestones: merged,
    startDate: previous?.startDate ?? null,
    currency:
      previous?.currency || (parseAmount(wording(budgetItems(items)[0] ?? ({} as Item)) ?? "")?.currency ?? ""),
    scopeSignature: scopeSignature(items),
    createdAt: new Date().toISOString(),
  };
}

export interface PlanIssue {
  level: "error" | "warning";
  milestoneId: string | null;
  message: string;
}

export function findCycle(milestones: Milestone[]): string[] | null {
  const byId = new Map(milestones.map((m) => [m.id, m]));
  const state = new Map<string, "open" | "done">();
  const path: string[] = [];

  const visit = (id: string): string[] | null => {
    if (state.get(id) === "done") return null;
    if (state.get(id) === "open") return [...path.slice(path.indexOf(id)), id];
    state.set(id, "open");
    path.push(id);
    for (const dep of byId.get(id)?.dependsOn ?? []) {
      const cycle = byId.has(dep) ? visit(dep) : null;
      if (cycle) return cycle;
    }
    path.pop();
    state.set(id, "done");
    return null;
  };

  for (const m of milestones) {
    const cycle = visit(m.id);
    if (cycle) return cycle;
  }
  return null;
}

const addDays = (date: string, days: number) =>
  new Date(Date.parse(`${date}T00:00:00Z`) + days * 86_400_000).toISOString().slice(0, 10);

export function totals(plan: Plan) {
  const priced = plan.milestones.filter((m) => m.cost !== null);
  return {
    total: priced.reduce((sum, m) => sum + (m.cost ?? 0), 0),
    priced: priced.length,
    unpriced: plan.milestones.length - priced.length,
  };
}

export function validatePlan(plan: Plan, items: Item[], today: string): PlanIssue[] {
  const issues: PlanIssue[] = [];
  const byId = new Map(plan.milestones.map((m) => [m.id, m]));
  const name = (id: string) => byId.get(id)?.title ?? id;
  const add = (level: PlanIssue["level"], milestoneId: string | null, message: string) =>
    issues.push({ level, milestoneId, message });

  const cycle = findCycle(plan.milestones);
  if (cycle) add("error", cycle[0], `Circular dependency: ${cycle.map(name).join(" → ")}.`);

  for (const m of plan.milestones) {
    for (const dep of m.dependsOn) {
      const other = byId.get(dep);
      if (!other) add("error", m.id, `${m.title} depends on a milestone that no longer exists.`);
      else if (m.targetDate && other.targetDate && other.targetDate > m.targetDate) {
        add("error", m.id, `Impossible order: ${m.title} is due ${m.targetDate}, before ${other.title} (${other.targetDate}) that it depends on.`);
      }
    }
    if (m.targetDate && plan.startDate && m.targetDate < plan.startDate) {
      add("error", m.id, `${m.title} is due before the project start date.`);
    }
    if (m.targetDate && m.targetDate < today && !m.done) {
      add("warning", m.id, `Missed deadline: ${m.title} was due ${m.targetDate}.`);
    }
  }

  // Earliest finish dates, only where every duration on the way is known.
  if (!cycle && plan.startDate) {
    const memo = new Map<string, string | null>();
    const finish = (id: string): string | null => {
      const cached = memo.get(id);
      if (cached !== undefined) return cached;
      const m = byId.get(id)!;
      let begin: string | null = plan.startDate!;
      for (const dep of m.dependsOn.filter((d) => byId.has(d))) {
        const end = finish(dep);
        if (end === null || begin === null) begin = null;
        else if (end > begin) begin = end;
      }
      // The delivery milestone is a checkpoint and takes no time of its own.
      const days = m.kind === "date" ? 0 : m.durationDays;
      const result = begin === null || days === null ? null : addDays(begin, days);
      memo.set(id, result);
      return result;
    };
    for (const m of plan.milestones) {
      const end = finish(m.id);
      if (end && m.targetDate && end > m.targetDate) {
        add("error", m.id, `Impossible timing: ${m.title} cannot finish before ${end}, but it is due ${m.targetDate}.`);
      }
    }
  }

  const noDate = plan.milestones.filter((m) => !m.targetDate).length;
  if (noDate) add("warning", null, `${noDate} milestone(s) have no target date.`);
  const sum = totals(plan);
  if (sum.unpriced) add("warning", null, `${sum.unpriced} milestone(s) have no cost.`);

  const budgets = budgetItems(items);
  if (budgets.length > 1) {
    add("warning", null, "The client stated more than one budget. Confirm which one applies.");
  } else if (budgets.length === 1) {
    const budget = parseAmount(wording(budgets[0]) ?? budgets[0].text);
    if (budget && budget.currency === plan.currency && sum.total > budget.amount) {
      add("warning", null, `Planned costs (${sum.total}) exceed the client's stated budget (${budget.amount}).`);
    }
  }
  return issues;
}

export function createSignOff(input: {
  plan: Plan;
  items: Item[];
  name: string;
  today: string;
  previous: SignOff[];
}): { ok: true; signOff: SignOff } | { ok: false; error: string } {
  const name = input.name.trim();
  if (!name) return { ok: false, error: "Enter the name of the person acknowledging the plan." };
  if (name.length > 80) return { ok: false, error: "Name is limited to 80 characters." };
  if (input.plan.milestones.length === 0) return { ok: false, error: "The plan has no milestones." };
  if (input.plan.scopeSignature !== scopeSignature(input.items)) {
    return { ok: false, error: "Scope changed. Update the plan before sign-off." };
  }
  if (validatePlan(input.plan, input.items, input.today).some((i) => i.level === "error")) {
    return { ok: false, error: "Fix the plan errors before sign-off." };
  }
  const version = input.previous.length + 1;
  return {
    ok: true,
    signOff: {
      id: `signoff-${version}-${Date.now()}`,
      version,
      name,
      signedAt: new Date().toISOString(),
      plan: structuredClone(input.plan),
      clientBudget: budgetItems(input.items).map((i) => wording(i) ?? i.text),
      exclusions: confirmed(input.items)
        .filter((i) => i.text.startsWith("Excluded:"))
        .map((i) => wording(i) ?? i.text),
    },
  };
}
