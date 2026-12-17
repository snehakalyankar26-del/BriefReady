import { describe, expect, it, vi } from "vitest";
import {
  AnalyzeRequestSchema,
  EMPTY_DRAFT_STATE,
  ItemSchema,
  MAX_INPUT_CHARS,
} from "@/lib/schema";
import { SAMPLE_REQUESTS } from "@/lib/samples";
import { clearDraft, loadDraft, saveDraft } from "@/lib/storage";

describe("Phase 1 schema, samples, and storage", () => {
  it("validates a complete Item matching the required contract", () => {
    const parsed = ItemSchema.safeParse({
      id: "item-1",
      category: "deliverable",
      text: "5-page marketing website",
      status: "confirmed",
      quote: "5-page B2B SaaS marketing website",
      source: "request",
      start: 10,
      end: 42,
      reason: "Explicitly requested by client.",
      question: "",
      impact: "high",
    });

    expect(parsed.success).toBe(true);
  });

  it("rejects empty and over-limit AnalyzeRequest inputs", () => {
    expect(AnalyzeRequestSchema.safeParse({ text: "   " }).success).toBe(false);
    expect(
      AnalyzeRequestSchema.safeParse({ text: "a".repeat(MAX_INPUT_CHARS + 1) }).success
    ).toBe(false);
    expect(
      AnalyzeRequestSchema.safeParse({ text: "Build a website", rulesOnly: true }).success
    ).toBe(true);
  });

  it("provides 3 distinct sample requests within the character limit", () => {
    expect(SAMPLE_REQUESTS).toHaveLength(3);
    for (const sample of SAMPLE_REQUESTS) {
      expect(sample.text.trim().length).toBeGreaterThan(20);
      expect(sample.text.length).toBeLessThanOrEqual(MAX_INPUT_CHARS);
    }
  });

  it("handles localStorage failures gracefully inside try/catch", () => {
    const getSpy = vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
      throw new Error("SecurityError");
    });
    const setSpy = vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new Error("QuotaExceededError");
    });
    const removeSpy = vi.spyOn(Storage.prototype, "removeItem").mockImplementation(() => {
      throw new Error("SecurityError");
    });

    expect(loadDraft()).toEqual(EMPTY_DRAFT_STATE);
    expect(saveDraft(EMPTY_DRAFT_STATE)).toBe(false);
    expect(clearDraft()).toBe(false);

    getSpy.mockRestore();
    setSpy.mockRestore();
    removeSpy.mockRestore();
  });
});
