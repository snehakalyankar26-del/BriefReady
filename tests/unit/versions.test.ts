import { describe, expect, it } from "vitest";
import {
  acceptChangeRequest,
  createChangeRequestRecord,
  createVersionSnapshot,
  rejectChangeRequest,
  restoreVersionSnapshot,
  summarizeVersionDiff,
} from "@/lib/versions";
import { runRuleEngine } from "@/lib/rule-engine";

describe("version history and change requests", () => {
  it("creates immutable version snapshots, computes diffs, and restores non-destructively", () => {
    const initial = runRuleEngine("We need a 3-page website.");
    const v1List = createVersionSnapshot([], {
      label: "Initial review",
      items: initial.items,
      briefMarkdown: "# Brief v1",
    });
    expect(v1List).toHaveLength(1);
    expect(v1List[0].versionNumber).toBe(1);

    const updatedItems = [
      ...initial.items,
      {
        id: "user-1",
        category: "deliverable" as const,
        text: "Added FAQ section",
        status: "confirmed" as const,
        quote: null,
        source: "user" as const,
        start: null,
        end: null,
        reason: "Updated manually by you.",
        question: "",
        impact: "medium" as const,
      },
    ];
    const v2List = createVersionSnapshot(v1List, {
      label: "Manual edit",
      items: updatedItems,
      briefMarkdown: "# Brief v2",
    });
    expect(v2List).toHaveLength(2);
    expect(summarizeVersionDiff(v2List[0], v2List[1])).toContain("+1 added");

    const restored = restoreVersionSnapshot(v2List, v1List[0].id);
    expect(restored).not.toBeNull();
    expect(restored?.versions).toHaveLength(3);
    expect(restored?.versions[2].versionNumber).toBe(3);
    expect(restored?.versions[2].label).toContain("Restored from v1");
    expect(restored?.briefMarkdown).toBe("# Brief v1");
  });

  it("applies accepted change requests into a new version and keeps rejected ones unchanged", () => {
    const initial = runRuleEngine("We need a 3-page website.");
    const v1 = createVersionSnapshot([], {
      label: "Initial review",
      items: initial.items,
      briefMarkdown: "# Brief v1",
    });

    const crAccept = createChangeRequestRecord({
      title: "Add bilingual menu toggle",
      description: "Client wants English and Hindi toggle on menu page.",
      category: "feature",
      impactSummary: "+4 days, +$300",
      requestedBy: "Priya",
    });
    const crReject = createChangeRequestRecord({
      title: "Full mobile app",
      description: "Out of scope for website phase.",
      category: "deliverable",
      requestedBy: "Priya",
    });

    const afterAccept = acceptChangeRequest({
      changeRequests: [crAccept, crReject],
      changeRequestId: crAccept.id,
      items: initial.items,
      projectType: "website",
      versions: v1,
    });

    expect(afterAccept.versions).toHaveLength(2);
    expect(afterAccept.briefMarkdown).toContain("Add bilingual menu toggle");
    expect(
      afterAccept.changeRequests.find((c) => c.id === crAccept.id)?.status
    ).toBe("accepted");

    const afterReject = rejectChangeRequest(
      afterAccept.changeRequests,
      crReject.id
    );
    expect(afterReject.find((c) => c.id === crReject.id)?.status).toBe(
      "rejected"
    );
  });
});
