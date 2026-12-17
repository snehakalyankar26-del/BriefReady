import { describe, expect, it } from "vitest";
import {
  formatWhatsAppQuestions,
  rankAskFirstQuestions,
} from "@/lib/ask-first";
import { runRuleEngine } from "@/lib/rule-engine";

describe("ask-first ranking", () => {
  it("ranks at most 5 questions ordered by scope, deadline, responsibility/budget, then style", () => {
    const res = runRuleEngine("Build a modern website quickly");
    const ranked = rankAskFirstQuestions(res.items, 5);

    expect(ranked).toHaveLength(5);
    expect(ranked.map((q) => q.rank)).toEqual([1, 2, 3, 4, 5]);

    // Scope questions come before Deadline, which come before Responsibility & Budget
    const tiers = ranked.map((q) => q.tier);
    expect(tiers[0]).toBe("Scope");
    expect(tiers).toContain("Deadline");
    const lastScopeIdx = tiers.lastIndexOf("Scope");
    const firstDeadlineIdx = tiers.indexOf("Deadline");
    expect(lastScopeIdx).toBeLessThan(firstDeadlineIdx);

    for (const q of ranked) {
      expect(q.whyItMatters.trim().length).toBeGreaterThan(10);
      expect(q.question.trim().length).toBeGreaterThan(10);
    }

    const whatsapp = formatWhatsAppQuestions(ranked);
    expect(whatsapp).toContain("1. ");
    expect(whatsapp).toContain("5. ");
  });
});
