import { describe, expect, it } from "vitest";
import {
  findVerifiedQuote,
  verifyItemAgainstSource,
} from "@/lib/quote-verifier";
import type { Item } from "@/lib/schema";

describe("quote-verifier", () => {
  it("matches exact substrings normalizing only whitespace and curly quotes and maps offsets back", () => {
    const source = "Hi!\nWe  want  “a   modern”  site\twith ‘daily menu’.";
    const match1 = findVerifiedQuote(source, '"a modern" site');
    expect(match1).not.toBeNull();
    expect(match1?.quote).toBe("“a   modern”  site");
    expect(source.slice(match1!.start, match1!.end)).toBe("“a   modern”  site");

    const match2 = findVerifiedQuote(source, "with 'daily menu'");
    expect(match2).not.toBeNull();
    expect(match2?.quote).toBe("with ‘daily menu’");
    expect(source.slice(match2!.start, match2!.end)).toBe("with ‘daily menu’");
  });

  it("downgrades a mocked AI confirmed item with an invented quote to assumed + Needs your check", () => {
    const source = "Build a modern website quickly.";
    const inventedItem: Item = {
      id: "ai-1",
      category: "deliverable",
      text: "5-page website with CMS",
      status: "confirmed",
      quote: "we need a 5-page website with CMS",
      source: "request",
      start: 0,
      end: 20,
      reason: "Extracted by AI.",
      question: "",
      impact: "high",
    };

    const verified = verifyItemAgainstSource(inventedItem, source);
    expect(verified.status).toBe("assumed");
    expect(verified.quote).toBeNull();
    expect(verified.start).toBeNull();
    expect(verified.end).toBeNull();
    expect(verified.needsCheck).toBe(true);
    expect(verified.reason).toContain("Needs your check");
  });

  it("strips quotes from missing items and blocks negated or optional deliverables from staying confirmed", () => {
    const source = "No blog needed, and maybe an online shop later.";
    const negatedDeliverable: Item = {
      id: "ai-neg",
      category: "deliverable",
      text: "Blog",
      status: "confirmed",
      quote: "No blog needed",
      source: "request",
      start: 0,
      end: 14,
      reason: "AI misclassified negation.",
      question: "",
      impact: "medium",
    };
    const verifiedNeg = verifyItemAgainstSource(negatedDeliverable, source);
    expect(verifiedNeg.category).toBe("constraint");
    expect(verifiedNeg.text).toContain("Excluded");

    const optionalDeliverable: Item = {
      id: "ai-opt",
      category: "feature",
      text: "Online shop",
      status: "confirmed",
      quote: "maybe an online shop later",
      source: "request",
      start: 20,
      end: 46,
      reason: "AI confirmed optional feature.",
      question: "",
      impact: "high",
    };
    const verifiedOpt = verifyItemAgainstSource(optionalDeliverable, source);
    expect(verifiedOpt.status).toBe("assumed");
  });
});
