import type { Item, ProjectType } from "./schema";

const PROJECT_TYPE_LABELS: Record<ProjectType, string> = {
  website: "Website Project",
  app: "Mobile / Software App Project",
  design: "Design Project",
  other: "Client Project",
};

function formatConfirmedLine(item: Item): string {
  if (item.source === "user") {
    return `- ${item.text} *(Edited by you)*`;
  }
  if (item.quote) {
    return `- "${item.quote}"${item.confirmedByUser ? " *(Confirmed by you)*" : ""}`;
  }
  return `- ${item.text}`;
}

function formatSectionLines(items: Item[]): string[] {
  if (items.length === 0) {
    return ["- To be confirmed"];
  }
  return items.map(formatConfirmedLine);
}

/**
 * Produces the project brief strictly via a deterministic template (never AI-generated).
 * Confirmed lines show the client's quoted wording unless edited by the user ("Edited by you").
 * Unresolved sections and open items read "To be confirmed".
 */
export function generateBriefMarkdown(
  items: Item[],
  projectType: ProjectType
): string {
  const confirmed = items.filter((i) => i.status === "confirmed");
  const unresolved = items.filter(
    (i) => !i.supersededBy && (i.status === "assumed" || i.status === "missing")
  );

  const scopeItems = confirmed.filter(
    (i) => i.category === "deliverable" || i.category === "feature"
  );
  const constraintItems = confirmed.filter((i) => i.category === "constraint");
  const dateItems = confirmed.filter((i) => i.category === "date");
  const responsibilityItems = confirmed.filter(
    (i) => i.category === "responsibility"
  );
  const decisionItems = confirmed.filter((i) => i.category === "decision");

  const lines: string[] = [
    `# Project Brief — ${PROJECT_TYPE_LABELS[projectType]}`,
    "",
    "## 1. Confirmed Scope & Deliverables",
    ...formatSectionLines(scopeItems),
    "",
    "## 2. Exclusions & Constraints",
    ...formatSectionLines(constraintItems),
    "",
    "## 3. Target Dates & Milestones",
    ...formatSectionLines(dateItems),
    "",
    "## 4. Responsibilities & Handoff",
    ...formatSectionLines(responsibilityItems),
    "",
    "## 5. Confirmed Decisions",
    ...formatSectionLines(decisionItems),
    "",
    "## 6. Unresolved Items (To be confirmed)",
  ];

  if (unresolved.length === 0) {
    lines.push("- None — all reviewed items are confirmed.");
  } else {
    for (const item of unresolved) {
      const tag = item.status === "assumed" ? "Assumed" : "Missing";
      const quoteNote =
        item.quote && item.source !== "user" ? ` (Quote: "${item.quote}")` : "";
      lines.push(`- **${tag} — ${item.text}**${quoteNote}: To be confirmed`);
    }
  }

  lines.push("", "## 7. Confirmed Deliverables Checklist");
  if (scopeItems.length === 0) {
    lines.push("- To be confirmed");
  } else {
    for (const item of scopeItems) {
      const label =
        item.source === "user"
          ? `${item.text} (Edited by you)`
          : item.quote
          ? `"${item.quote}"`
          : item.text;
      lines.push(`- [ ] ${label}`);
    }
  }

  return lines.join("\n");
}
