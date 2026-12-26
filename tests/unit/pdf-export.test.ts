import { describe, expect, it } from "vitest";
import {
  buildApprovedBriefPdfBytes,
  getPdfFilename,
  isPdfSafe,
} from "@/lib/pdf-export";
import { EMPTY_DRAFT_STATE } from "@/lib/schema";
import { exportDraftJson, importDraftJson } from "@/lib/storage";
import { runRuleEngine } from "@/lib/rule-engine";

describe("pdf-export", () => {
  it("generates a valid PDF document buffer and filename for an approved brief", () => {
    const res = runRuleEngine(
      "We need a 5-page website launching by 30 May. Budget is ₹50,000."
    );
    const bytes = buildApprovedBriefPdfBytes({
      briefMarkdown: "# Project Brief\n\n## 1. Scope\n- \"5-page website\"",
      items: res.items,
      approvalRecord: {
        id: "abc12345",
        createdAt: "2026-12-21T10:00:00.000Z",
        updatedAt: "2026-12-21T10:05:00.000Z",
        status: "approved",
        clientName: "Priya Sharma",
        projectType: "website",
        briefMarkdown: "# Project Brief",
        items: res.items,
        comments: [
          {
            id: "c1",
            authorName: "Priya Sharma",
            authorRole: "client",
            itemId: null,
            text: "Looks great — approved!",
            createdAt: "2026-12-21T10:05:00.000Z",
          },
        ],
        versionNumber: 2,
      },
    });

    const header = new TextDecoder().decode(bytes.slice(0, 8));
    expect(header).toContain("%PDF-");
    expect(bytes.byteLength).toBeGreaterThan(1000);
    expect(
      getPdfFilename({
        briefMarkdown: "",
        items: [],
        approvalRecord: {
          id: "abc12345",
          createdAt: "2026-12-21T10:00:00.000Z",
          updatedAt: "2026-12-21T10:05:00.000Z",
          status: "approved",
          clientName: "Priya",
          projectType: "website",
          briefMarkdown: "",
          items: [],
          comments: [],
          versionNumber: 2,
        },
      })
    ).toBe("briefready-approved-brief-v2.pdf");
  });

  it("detects non-Latin scripts accurately and validates workspace JSON backup roundtrips", () => {
    expect(isPdfSafe("Simple ASCII + ₹50,000 brief")).toBe(true);
    expect(isPdfSafe("हमें 5 पेज की वेबसाइट चाहिए")).toBe(false);

    const backup = exportDraftJson({
      ...EMPTY_DRAFT_STATE,
      replyText: "Need it by 20 June 2027",
    });
    const restored = importDraftJson(backup);
    expect(restored.ok).toBe(true);
    if (restored.ok) {
      expect(restored.draft.replyText).toBe("Need it by 20 June 2027");
    }

    expect(importDraftJson("not json").ok).toBe(false);
    expect(importDraftJson(JSON.stringify({ version: 99 })).ok).toBe(false);
  });
});
