import { describe, expect, it } from "vitest";
import { generateBriefMarkdown } from "@/lib/brief-template";
import { runRuleEngine } from "@/lib/rule-engine";
import type { Item } from "@/lib/schema";

describe("brief-template", () => {
  it("shows client quoted wording for confirmed items and 'To be confirmed' for unresolved sections", () => {
    const res = runRuleEngine(
      "We need a 5-page website launching by 30 May. No blog needed."
    );
    const md = generateBriefMarkdown(res.items, res.projectType);

    expect(md).toContain('"5-page website"');
    expect(md).toContain('"launching by 30 May"');
    expect(md).toContain('"No blog needed"');
    expect(md).toContain("To be confirmed");
    // Negated blog must not appear inside the Deliverables Checklist section
    const checklistSection = md.split("## 7. Confirmed Deliverables Checklist")[1];
    expect(checklistSection).not.toContain("No blog needed");
  });

  it("labels user-edited items as 'Edited by you' and never presents them as client quotes", () => {
    const userEdited: Item = {
      id: "u1",
      category: "deliverable",
      text: "Confirmed 4 pages after discovery call",
      status: "confirmed",
      quote: null,
      source: "user",
      start: null,
      end: null,
      reason: "Updated manually by you.",
      question: "",
      impact: "high",
    };

    const md = generateBriefMarkdown([userEdited], "website");
    expect(md).toContain("Confirmed 4 pages after discovery call *(Edited by you)*");
    expect(md).toContain("- [ ] Confirmed 4 pages after discovery call (Edited by you)");
    expect(md).not.toContain('"Confirmed 4 pages');
  });
});
