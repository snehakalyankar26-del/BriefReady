import { describe, expect, it } from "vitest";
import {
  applyAcceptedReplyProposals,
  buildReplyProposals,
} from "@/lib/reply-diff";
import { runRuleEngine } from "@/lib/rule-engine";
import type { Item } from "@/lib/schema";

describe("reply-diff (Reply Loop)", () => {
  it("proposes a launch date update and applies it only when accepted", () => {
    const initial = runRuleEngine("Build a 3-page website. No blog needed.");
    const reply = runRuleEngine("Launch date is 15 June.", { mode: "reply" });

    const proposals = buildReplyProposals(initial.items, reply.items);
    const dateProposal = proposals.find(
      (p) => p.after.category === "date" && p.kind === "resolve"
    );
    expect(dateProposal).toBeDefined();
    expect(dateProposal?.accepted).toBe(false);
    expect(dateProposal?.after.quote).toContain("15 June");

    // Before accepting: nothing changes
    const unchanged = applyAcceptedReplyProposals(initial.items, proposals);
    expect(
      unchanged.find((i) => i.decisionKey === "deadline")?.status
    ).toBe("missing");

    // After accepting: deadline resolves with reply quote
    const acceptedProposals = proposals.map((p) =>
      p.id === dateProposal?.id ? { ...p, accepted: true } : p
    );
    const updated = applyAcceptedReplyProposals(initial.items, acceptedProposals);
    const deadlineItem = updated.find((i) => i.decisionKey === "deadline");
    expect(deadlineItem?.status).toBe("confirmed");
    expect(deadlineItem?.source).toBe("reply");
    expect(deadlineItem?.quote).toContain("15 June");
  });

  it("flags a conflict when a reply contradicts an earlier confirmed exclusion or date", () => {
    const initial = runRuleEngine(
      "We need a 5-page website launching by 30 May. No blog needed."
    );
    const reply = runRuleEngine(
      "Actually, we do need a blog now, and launch date is 15 June.",
      { mode: "reply" }
    );

    const proposals = buildReplyProposals(initial.items, reply.items);
    const blogConflict = proposals.find((p) =>
      p.after.text.toLowerCase().includes("blog")
    );
    const dateConflict = proposals.find((p) => p.after.category === "date");

    expect(blogConflict?.kind).toBe("conflict");
    expect(blogConflict?.conflictReason).toBeTruthy();
    expect(dateConflict?.kind).toBe("conflict");
    expect(dateConflict?.conflictReason).toBeTruthy();

    // Unaccepted conflicts never overwrite confirmed items
    const unchanged = applyAcceptedReplyProposals(initial.items, proposals);
    expect(
      unchanged.find((i) => i.category === "date")?.quote
    ).toContain("30 May");
  });

  it("flags a conflict and never silently overwrites a user-edited item", () => {
    const userEdited: Item = {
      id: "rule-missing-deadline",
      category: "date",
      text: "Agreed on call: 10 June",
      status: "confirmed",
      quote: null,
      source: "user",
      start: null,
      end: null,
      reason: "Updated manually by you.",
      question: "",
      impact: "high",
      decisionKey: "deadline",
    };

    const reply = runRuleEngine("Launch date is 25 June.", { mode: "reply" });
    const proposals = buildReplyProposals([userEdited], reply.items);

    expect(proposals).toHaveLength(1);
    expect(proposals[0].kind).toBe("conflict");
    expect(proposals[0].conflictReason).toContain("manual edit");
    expect(proposals[0].accepted).toBe(false);

    const stillUserEdit = applyAcceptedReplyProposals([userEdited], proposals);
    expect(stillUserEdit[0].source).toBe("user");
    expect(stillUserEdit[0].text).toBe("Agreed on call: 10 June");
  });
});
