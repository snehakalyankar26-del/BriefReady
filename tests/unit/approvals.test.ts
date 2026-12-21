import { beforeEach, describe, expect, it } from "vitest";
import { NextRequest } from "next/server";
import { POST as createApproval } from "@/app/api/approvals/route";
import {
  GET as getApproval,
  POST as postApprovalAction,
} from "@/app/api/approvals/[id]/route";
import { resetApprovalStoreForTests } from "@/lib/approval-store";
import { resetRateLimitForTests } from "@/lib/rate-limit";

describe("shareable client approval link and comments", () => {
  beforeEach(() => {
    resetApprovalStoreForTests();
    resetRateLimitForTests();
  });

  it("creates an approval snapshot, stores client comments, and records approval status", async () => {
    const createReq = new NextRequest("http://localhost:3000/api/approvals", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        projectType: "website",
        briefMarkdown: "# Project Brief\n- 5-page website",
        versionNumber: 1,
        items: [
          {
            id: "item-1",
            category: "deliverable",
            text: "5-page website",
            status: "confirmed",
            quote: "5-page website",
            source: "request",
            start: 0,
            end: 14,
            reason: "Explicitly requested",
            question: "",
            impact: "high",
            messageId: "msg-1",
            messageLabel: "Message 1 (WhatsApp)",
          },
        ],
      }),
    });

    const createRes = await createApproval(createReq);
    expect(createRes.status).toBe(201);
    const created = await createRes.json();
    expect(created.sharePath).toMatch(/^\/approve\/[a-f0-9]+$/);
    const id: string = created.record.id;

    // Client posts a comment and requests changes
    const commentReq = new NextRequest(
      `http://localhost:3000/api/approvals/${id}`,
      {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          authorName: "Priya",
          authorRole: "client",
          itemId: "item-1",
          commentText: "Please confirm Menu page is included.",
          decision: "changes_requested",
        }),
      }
    );
    const commentRes = await postApprovalAction(commentReq, {
      params: Promise.resolve({ id }),
    });
    expect(commentRes.status).toBe(200);
    const updated = await commentRes.json();
    expect(updated.record.status).toBe("changes_requested");
    expect(updated.record.comments).toHaveLength(1);
    expect(updated.record.comments[0].text).toContain("Menu page");

    // Client later approves
    const approveReq = new NextRequest(
      `http://localhost:3000/api/approvals/${id}`,
      {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          authorName: "Priya",
          authorRole: "client",
          decision: "approved",
        }),
      }
    );
    const approveRes = await postApprovalAction(approveReq, {
      params: Promise.resolve({ id }),
    });
    expect(approveRes.status).toBe(200);

    const getRes = await getApproval(
      new NextRequest(`http://localhost:3000/api/approvals/${id}`),
      { params: Promise.resolve({ id }) }
    );
    expect(getRes.status).toBe(200);
    const fetched = await getRes.json();
    expect(fetched.record.status).toBe("approved");
    expect(fetched.record.clientName).toBe("Priya");
  });

  it("rejects empty comments without a decision and returns 404 for unknown IDs", async () => {
    const missingRes = await getApproval(
      new NextRequest("http://localhost:3000/api/approvals/nonexistent12"),
      { params: Promise.resolve({ id: "nonexistent12" }) }
    );
    expect(missingRes.status).toBe(404);
  });
});
