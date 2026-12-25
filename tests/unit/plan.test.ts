import { describe, expect, it } from "vitest";
import { isPdfSafe } from "@/lib/pdf-export";
import { createSignOff, findCycle, generatePlan, parseAmount, parseStatedDate, totals, validatePlan } from "@/lib/plan";
import { createSignOffPdfDoc, signOffLines } from "@/lib/plan-pdf";
import { runRuleEngine } from "@/lib/rule-engine";
import type { Item } from "@/lib/schema";

const items = runRuleEngine(
  "We need a contact form and a photo gallery. No blog needed. Budget is $2,800. 2 rounds of revisions. Launch by 15 June 2027. Maybe an online shop later."
).items;
const today = "2026-12-25";
const sign = (plan: ReturnType<typeof generatePlan>, list: Item[] = items) =>
  createSignOff({ plan, items: list, name: "Priya", today, previous: [] });

describe("milestone planner", () => {
  it("plans only confirmed work and leaves costs and durations missing", () => {
    const plan = generatePlan(items);
    expect(plan.milestones.map((m) => m.title)).toEqual([
      "contact form", "photo gallery", "Revision round 1", "Revision round 2", "Target delivery: by 15 June 2027",
    ]);
    expect(plan.milestones.every((m) => m.cost === null && m.durationDays === null)).toBe(true);
    expect(plan.milestones.filter((m) => m.targetDate).map((m) => m.targetDate)).toEqual(["2027-06-15"]);
    expect(totals(plan)).toEqual({ total: 0, priced: 0, unpriced: 5 });
  });

  it("never guesses a year", () => {
    expect(parseStatedDate("15 June")).toBeNull();
    expect(parseStatedDate("15 de junio de 2027")).toBe("2027-06-15");
    expect(parseStatedDate("१५ जून २०२७")).toBe("2027-06-15");
    expect(parseStatedDate("31 February 2027")).toBeNull();
    expect(parseAmount("बजट ₹४०,०००")).toEqual({ amount: 40000, currency: "INR" });
    expect(parseAmount("25 hazaar rupaye")).toEqual({ amount: 25000, currency: "INR" });
  });

  it("flags circular and impossible ordering, missed deadlines and budget overrun", () => {
    const plan = generatePlan(items);
    const [a, b] = plan.milestones;
    a.dependsOn = [b.id];
    b.dependsOn = [a.id];
    expect(findCycle(plan.milestones)).not.toBeNull();
    expect(validatePlan(plan, items, today).some((i) => i.message.startsWith("Circular"))).toBe(true);
    expect(sign(plan).ok).toBe(false);

    const late = generatePlan(items);
    late.milestones[0].targetDate = "2027-07-01";
    late.milestones[2].targetDate = "2027-06-01";
    expect(validatePlan(late, items, today).some((i) => i.message.startsWith("Impossible order"))).toBe(true);

    const slow = generatePlan(items);
    slow.startDate = "2027-06-01";
    slow.milestones.forEach((m) => (m.durationDays = 10));
    expect(validatePlan(slow, items, today).some((i) => i.message.startsWith("Impossible timing"))).toBe(true);

    const missed = generatePlan(items);
    missed.milestones[0].targetDate = "2026-01-01";
    missed.milestones[0].cost = 5000;
    const messages = validatePlan(missed, items, today).map((i) => i.message).join(" ");
    expect(messages).toContain("Missed deadline");
    expect(messages).toContain("exceed");
  });

  it("flags a plan as outdated, keeps entries on update, and locks a signed copy", () => {
    const plan = generatePlan(items);
    plan.milestones[0].cost = 300;
    const changed = [...items, { ...items.find((i) => i.quote === "photo gallery")!, id: "x", text: "booking", quote: "booking" }];
    expect(sign(plan, changed)).toMatchObject({ ok: false, error: /Scope changed/ });
    expect(generatePlan(changed, plan).milestones[0].cost).toBe(300);

    const outcome = sign(plan);
    if (!outcome.ok) throw new Error(outcome.error);
    plan.milestones[0].cost = 999;
    expect(outcome.signOff.plan.milestones[0].cost).toBe(300);

    const text = signOffLines(outcome.signOff).join("\n");
    expect(text).toContain("not a legal electronic signature");
    expect(text).toContain("Cost: Not stated");
    expect(createSignOffPdfDoc(outcome.signOff).getNumberOfPages()).toBeGreaterThan(0);
    expect(isPdfSafe(text)).toBe(true);
    expect(isPdfSafe("ब्लॉग नहीं")).toBe(false);
  });
});
