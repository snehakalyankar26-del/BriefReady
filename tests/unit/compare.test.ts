import { describe, expect, it } from "vitest";
import { applyApprovedChanges, compareChange, compareItems, diffLines } from "@/lib/compare";
import { runRuleEngine } from "@/lib/rule-engine";

const review = (text: string) => runRuleEngine(text).items;
const change = (text: string) => runRuleEngine(text, { mode: "reply" }).items;

describe("comparison", () => {
  const base = review("We need a contact form. No blog needed. Budget is $2,800.");

  it("labels added, removed, edited and status changes", () => {
    const rows = compareChange(base, change("Budget is $3,200. We want a blog. Remove the contact form. 2 rounds of revisions."));
    const by = (quote: string) => rows.find((r) => r.after?.quote?.includes(quote))!;
    expect(by("$3,200").kind).toBe("edited");
    expect(by("blog").kind).toBe("edited"); // replaces the earlier exclusion
    expect(by("contact form").kind).toBe("removed");
    expect(by("2 rounds").kind).toBe("status"); // Missing -> Confirmed
    expect(by("2 rounds").before?.status).toBe("missing");
  });

  it("changes nothing until a row is approved, then changes only that row", () => {
    const rows = compareChange(base, change("Budget is $3,200. 2 rounds of revisions."));
    expect(applyApprovedChanges(base, rows, new Set())).toEqual(base);
    const budgetRow = rows.find((r) => r.after?.decisionKey === "budget")!;
    const next = applyApprovedChanges(base, rows, new Set([budgetRow.key]));
    expect(next.find((i) => i.decisionKey === "budget")?.quote).toContain("$3,200");
    expect(next.find((i) => i.decisionKey === "revisions")?.status).toBe("missing");
  });

  it("does not report a restated point as a change", () => {
    const rows = compareChange(base, change("Budget is $2,800."));
    expect(rows.map((r) => r.kind)).toEqual(["unchanged"]);
  });

  it("compares two versions and does not pair unrelated items that reuse an id", () => {
    expect(compareItems(base, base).every((r) => r.kind === "unchanged")).toBe(true);
    const rows = compareItems(review("We need a contact form."), review("We need a photo gallery."));
    expect(rows.some((r) => r.kind === "added" && r.after?.quote === "photo gallery")).toBe(true);
    expect(rows.some((r) => r.kind === "removed" && r.before?.quote === "contact form")).toBe(true);
  });

  it("diffs brief text line by line", () => {
    expect(diffLines("a\nb\nc", "a\nx\nc").map((l) => l.type)).toEqual(["same", "removed", "added", "same"]);
  });
});
