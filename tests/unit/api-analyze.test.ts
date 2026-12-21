import { beforeEach, describe, expect, it } from "vitest";
import { NextRequest } from "next/server";
import { analyzeClientText } from "@/lib/gemini";
import { POST } from "@/app/api/analyze/route";
import { resetRateLimitForTests } from "@/lib/rate-limit";
import { MAX_INPUT_CHARS } from "@/lib/schema";

describe("Phase 3 AI analysis, verification, and /api/analyze route", () => {
  beforeEach(() => {
    resetRateLimitForTests();
  });

  it("falls back to rules-only review when GEMINI_API_KEY is missing", async () => {
    const res = await analyzeClientText(
      { text: "Build a modern website quickly", rulesOnly: false },
      { apiKey: "" }
    );
    expect(res.engine).toBe("rules");
    expect(res.fallbackReason).toContain("No GEMINI_API_KEY");
  });

  it("downgrades a mocked AI response with an invented quote to assumed + Needs your check", async () => {
    const res = await analyzeClientText(
      { text: "Need a bakery site with a daily menu." },
      {
        apiKey: "test-key",
        caller: async () =>
          JSON.stringify({
            projectType: "website",
            items: [
              {
                category: "deliverable",
                text: "10-page e-commerce platform",
                status: "confirmed",
                quote: "10-page e-commerce platform with Stripe",
                reason: "Claimed by AI.",
                question: "",
                impact: "high",
              },
              {
                category: "feature",
                text: "Daily menu section",
                status: "confirmed",
                quote: "daily menu",
                reason: "Explicitly stated.",
                question: "",
                impact: "high",
              },
            ],
          }),
      }
    );

    expect(res.engine).toBe("ai");
    const invented = res.items.find((i) => i.text.includes("10-page"));
    expect(invented).toBeDefined();
    expect(invented?.status).toBe("assumed");
    expect(invented?.quote).toBeNull();
    expect(invented?.needsCheck).toBe(true);
    expect(invented?.reason).toContain("Needs your check");

    const verified = res.items.find((i) => i.text === "Daily menu section");
    expect(verified?.status).toBe("confirmed");
    expect(verified?.quote).toBe("daily menu");
  });

  it("retries once on invalid JSON and falls back to rules if retry also fails", async () => {
    let calls = 0;
    const retrySuccess = await analyzeClientText(
      { text: "Need a 3-page site by 30 May." },
      {
        apiKey: "test-key",
        caller: async () => {
          calls += 1;
          if (calls === 1) return "{not valid json";
          return JSON.stringify({
            projectType: "website",
            items: [
              {
                category: "date",
                text: "Launch by 30 May",
                status: "confirmed",
                quote: "by 30 May",
                reason: "Concrete date.",
                question: "",
                impact: "high",
              },
            ],
          });
        },
      }
    );
    expect(calls).toBe(2);
    expect(retrySuccess.engine).toBe("ai");

    let failCalls = 0;
    const fallback = await analyzeClientText(
      { text: "Need a 3-page site by 30 May." },
      {
        apiKey: "test-key",
        caller: async () => {
          failCalls += 1;
          return "still not json";
        },
      }
    );
    expect(failCalls).toBe(2);
    expect(fallback.engine).toBe("rules");
    expect(fallback.fallbackReason).toContain("invalid JSON");
  });

  it("falls back to rules when the AI call times out", async () => {
    const res = await analyzeClientText(
      { text: "Need a simple website soon." },
      {
        apiKey: "test-key",
        timeoutMs: 25,
        caller: async () =>
          new Promise((resolve) => {
            setTimeout(() => resolve("{}"), 200);
          }),
      }
    );
    expect(res.engine).toBe("rules");
    expect(res.fallbackReason).toContain("timed out");
  });

  it("validates empty and oversized input on POST /api/analyze and returns rules-only review", async () => {
    const emptyReq = new NextRequest("http://localhost:3000/api/analyze", {
      method: "POST",
      body: JSON.stringify({ text: "   " }),
      headers: { "content-type": "application/json", "x-forwarded-for": "1.2.3.4" },
    });
    const emptyRes = await POST(emptyReq);
    expect(emptyRes.status).toBe(400);

    const longReq = new NextRequest("http://localhost:3000/api/analyze", {
      method: "POST",
      body: JSON.stringify({ text: "x".repeat(MAX_INPUT_CHARS + 1) }),
      headers: { "content-type": "application/json", "x-forwarded-for": "1.2.3.4" },
    });
    const longRes = await POST(longReq);
    expect(longRes.status).toBe(400);

    const okReq = new NextRequest("http://localhost:3000/api/analyze", {
      method: "POST",
      body: JSON.stringify({
        text: "Build a modern website quickly",
        rulesOnly: true,
      }),
      headers: { "content-type": "application/json", "x-forwarded-for": "1.2.3.5" },
    });
    const okRes = await POST(okReq);
    expect(okRes.status).toBe(200);
    const data = await okRes.json();
    expect(data.engine).toBe("rules");

    const multiReq = new NextRequest("http://localhost:3000/api/analyze", {
      method: "POST",
      body: JSON.stringify({
        messages: [
          {
            id: "msg-1",
            label: "Message 1",
            channel: "WhatsApp",
            text: "Need a 5-page website.",
          },
          {
            id: "msg-2",
            label: "Message 2",
            channel: "Email",
            text: "Budget is $2,500 fixed launching by 15 June.",
          },
        ],
        rulesOnly: true,
      }),
      headers: { "content-type": "application/json", "x-forwarded-for": "1.2.3.6" },
    });
    const multiRes = await POST(multiReq);
    expect(multiRes.status).toBe(200);
    const multiData = await multiRes.json();
    expect(
      multiData.items.some((i: { messageLabel?: string }) =>
        i.messageLabel?.includes("Message 2")
      )
    ).toBe(true);
  });
});
