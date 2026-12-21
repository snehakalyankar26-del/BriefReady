import { describe, expect, it } from "vitest";
import { detectContradictions } from "@/lib/contradictions";
import { rankAskFirstQuestions } from "@/lib/ask-first";
import { runRuleEngineOnMessages } from "@/lib/rule-engine";

describe("contradictions and clarifying questions", () => {
  it("detects conflicting deadlines and budgets across messages and ranks contradiction questions first", () => {
    const res = runRuleEngineOnMessages([
      {
        id: "msg-1",
        label: "Message 1",
        channel: "WhatsApp",
        text: "We need a 5-page website launching by 30 May. Budget is $2,500 fixed. No blog needed.",
      },
      {
        id: "msg-2",
        label: "Message 2",
        channel: "Email",
        text: "Actually launch date is 15 June. Budget is $4,000 fixed. We want a blog.",
      },
    ]);

    const conflicts = detectContradictions(res.items);
    expect(conflicts.length).toBeGreaterThanOrEqual(3);

    const topics = conflicts.map((c) => c.topic.toLowerCase());
    expect(topics.some((t) => t.includes("deadline"))).toBe(true);
    expect(topics.some((t) => t.includes("budget"))).toBe(true);
    expect(topics.some((t) => t.includes("blog"))).toBe(true);

    const ranked = rankAskFirstQuestions(res.items, 5, conflicts);
    expect(ranked[0].tier).toBe("Contradiction");
    expect(ranked[0].question).toContain("Message 1");
    expect(ranked[0].question).toContain("Message 2");
  });

  it("does not report false contradictions when messages do not conflict", () => {
    const res = runRuleEngineOnMessages([
      {
        id: "msg-1",
        label: "Message 1",
        channel: "WhatsApp",
        text: "Need a 5-page website. No blog needed.",
      },
      {
        id: "msg-2",
        label: "Message 2",
        channel: "Email",
        text: "Budget is $3,500 fixed launching by 30 May.",
      },
    ]);

    expect(detectContradictions(res.items)).toHaveLength(0);
  });
});
