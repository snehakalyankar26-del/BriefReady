import { jsPDF } from "jspdf";
import { isPdfSafe, renderUnicodeDocumentToPdf, sanitizePdfText } from "./pdf-export";
import { totals } from "./plan";
import type { SignOff } from "./schema";

export const SIGN_OFF_DISCLAIMER =
  "This is a recorded acknowledgement, not a legal electronic signature. Identity was not verified.";

/** Plain text of a signed plan. The PDF and the printable view both use these lines. */
export function signOffLines(signOff: SignOff): string[] {
  const { plan } = signOff;
  const money = (n: number | null) => (n === null ? "Not stated" : `${plan.currency} ${n}`.trim());
  const sum = totals(plan);
  const title = new Map(plan.milestones.map((m) => [m.id, m.title]));
  return [
    `Acknowledged by ${signOff.name} on ${signOff.signedAt.slice(0, 10)} (plan version ${signOff.version})`,
    SIGN_OFF_DISCLAIMER,
    `Project start: ${plan.startDate ?? "Not stated"}`,
    `Client-stated budget: ${signOff.clientBudget.join("; ") || "Not stated"}`,
    ...plan.milestones.flatMap((m, i) => [
      `${i + 1}. ${m.title}`,
      `   Due: ${m.targetDate ?? "Not stated"} | Duration: ${m.durationDays ? `${m.durationDays} days` : "Not stated"} | Cost: ${money(m.cost)}`,
      `   After: ${m.dependsOn.map((d) => title.get(d)).filter(Boolean).join(", ") || "Nothing"}`,
      m.quote ? `   Client wording: "${m.quote}"` : "   No client quote",
    ]),
    `Total of stated costs: ${money(sum.total)}${sum.unpriced ? ` (${sum.unpriced} milestone(s) without a cost)` : ""}`,
    `Excluded: ${signOff.exclusions.join("; ") || "Nothing stated"}`,
  ];
}

export const canDownloadSignOffPdf = (signOff: SignOff) =>
  typeof document !== "undefined" || isPdfSafe(signOffLines(signOff).join("\n"));

export function createSignOffPdfDoc(signOff: SignOff): jsPDF {
  const doc = new jsPDF({ unit: "pt", format: "a4" });
  const lines = signOffLines(signOff);
  if (
    !isPdfSafe(lines.join("\n")) &&
    renderUnicodeDocumentToPdf(doc, "BriefReady - Acknowledged milestone plan", lines)
  ) {
    return doc;
  }
  const margin = 44;
  const bottom = doc.internal.pageSize.getHeight() - margin;
  const width = doc.internal.pageSize.getWidth() - margin * 2;
  let y = 56;
  doc.setFont("helvetica", "bold");
  doc.setFontSize(15);
  doc.text("BriefReady - Acknowledged milestone plan", margin, y);
  y += 24;
  doc.setFont("helvetica", "normal");
  doc.setFontSize(9.5);
  for (const line of signOffLines(signOff)) {
    for (const part of doc.splitTextToSize(sanitizePdfText(line), width) as string[]) {
      if (y > bottom) {
        doc.addPage();
        y = 56;
      }
      doc.text(part, margin, y);
      y += 14;
    }
  }
  return doc;
}

export function downloadSignOffPdf(signOff: SignOff): void {
  createSignOffPdfDoc(signOff).save(`briefready-signed-plan-v${signOff.version}.pdf`);
}
