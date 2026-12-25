import { beforeEach, describe, expect, it } from "vitest";
import { applyApprovedChanges, compareChange } from "@/lib/compare";
import { addFromQuote, reverifyItems } from "@/lib/evidence";
import { generatePlan } from "@/lib/plan";
import { runRuleEngine } from "@/lib/rule-engine";
import { JUDGE_DEMO_CHANGE, JUDGE_DEMO_MESSAGES } from "@/lib/samples";
import { DraftStateSchema, EMPTY_DRAFT_STATE } from "@/lib/schema";
import { loadDraft } from "@/lib/storage";
import { createChangeRequestRecord } from "@/lib/versions";

const items = (text: string) => runRuleEngine(text).items;
const change = (text: string) => runRuleEngine(text, { mode: "reply" }).items;
const quotes = (text: string, status = "confirmed") =>
  items(text).filter((i) => i.status === status).map((i) => i.quote);
const approveAll = (base: ReturnType<typeof items>, text: string) => {
  const rows = compareChange(base, change(text));
  return applyApprovedChanges(base, rows, new Set(rows.map((r) => r.key)));
};
const scope = (list: ReturnType<typeof items>) =>
  list.filter(
    (i) => i.status !== "missing" && (i.category === "feature" || i.category === "deliverable")
  );

describe("saved data is never lost", () => {
  beforeEach(() => window.localStorage.clear());

  it("loads drafts holding over-long text, quotes and change requests", () => {
    const message = { id: "msg-1", label: "Message 1", channel: "Chat", text: "a".repeat(5200) };
    const long = addFromQuote([], message, "a".repeat(300), "feature")!;
    const draft = {
      ...EMPTY_DRAFT_STATE,
      messages: [message],
      replyText: "b".repeat(5200),
      items: long,
      plan: generatePlan(long),
      changeRequests: [
        createChangeRequestRecord({ title: "t".repeat(500), description: "d".repeat(3000), category: "feature" }),
      ],
    };
    expect(DraftStateSchema.safeParse(draft).success).toBe(true);
  });

  it("backs up an unreadable draft instead of silently overwriting it", () => {
    window.localStorage.setItem("briefready.draft.v2", '{"version":2,"broken":true}');
    loadDraft();
    expect(window.localStorage.getItem("briefready.draft.unreadable")).toContain("broken");
  });
});

describe("refusals, corrections and questions", () => {
  it.each(["We cannot do a blog.", "We never want payments.", "I can't pay $5000."])(
    "does not confirm: %s",
    (text) =>
      expect(items(text).filter((i) => i.status === "confirmed" && !i.text.startsWith("Excluded:"))).toHaveLength(0)
  );

  it("reads 'do not forget' and 'no less than' as requests", () => {
    expect(quotes("Please do not forget the contact form.")).toEqual(["contact form"]);
    expect(quotes("We need no less than 3 rounds of revisions.")).toEqual(["3 rounds of revisions"]);
    expect(quotes("We need a blog with no ads.")).toEqual([]);
  });

  it("keeps the corrected value and drops the withdrawn one", () => {
    expect(quotes("Budget is not $5000, it is $3000.")).toContain("$3000");
    expect(quotes("Budget is not $5000, it is $3000.").join()).not.toContain("5000");
    expect(quotes("We don't have a budget of $5000, only $2000.").join()).not.toContain("5000");
    expect(scope(items("I want a blog. Actually, I don't want a blog.")).filter((i) => i.status === "confirmed")).toEqual([]);
    expect(quotes("Launch in 3 weeks. Actually make it 5 weeks.")).toEqual(["5 weeks"]);
    expect(quotes("Don't launch on 15 June 2027, launch by 30 June 2027.").join()).not.toContain("15 June");
  });

  it("never confirms something only asked about", () => {
    expect(quotes("Is $500 enough? Can you launch by 15 June 2027?")).toEqual([]);
  });

  it("downgrades items when their source message is edited", () => {
    const before = "We need a blog. Budget is $2000.";
    const found = items(before);
    const message = { id: "msg-1", label: "Message 1", channel: "Chat", text: "We do NOT need a blog. Budget is $20000." };
    const after = reverifyItems(found, [message], { "msg-1": before });
    expect(after.filter((i) => i.status === "confirmed")).toHaveLength(0);
  });
});

describe("comparison and plan updates", () => {
  it("removes every item a change refuses", () => {
    const next = approveAll(items("We need a contact form and a gallery."), "Remove the gallery and contact form.");
    expect(scope(next).map((i) => i.quote)).toEqual([]);
    expect(next.filter((i) => i.text.startsWith("Excluded:"))).toHaveLength(1);
  });

  it("keeps the rest of an exclusion when one thing is added back", () => {
    const base = items("No blog or CRM integration required.");
    const rows = compareChange(base, change("We need a blog now."));
    expect(rows[0].note).toContain("crm");
    expect(approveAll(base, "We need a blog now.").some((i) => i.quote?.includes("CRM"))).toBe(true);
  });

  it("links new milestones and keeps renamed ones when the plan is updated", () => {
    const base = runRuleEngine(JUDGE_DEMO_MESSAGES.map((m) => m.text).join("\n")).items;
    const plan = generatePlan(base);
    const gallery = plan.milestones.find((m) => m.title === "photo gallery")!;
    gallery.title = "Gallery (12 photos)";
    gallery.cost = 250;

    const updated = generatePlan(approveAll(base, JUDGE_DEMO_CHANGE), plan);
    const by = (title: string) => updated.milestones.find((m) => m.title === title)!;
    expect(by("Gallery (12 photos)").cost).toBe(250);
    expect(by("Revision round 1").dependsOn).toContain(by("blog").id);
    expect(updated.milestones.find((m) => m.kind === "date")!.dependsOn).toContain("ms-revision-3");
  });
});
