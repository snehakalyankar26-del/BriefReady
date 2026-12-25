import { jsPDF } from "jspdf";
import type { ApprovalRecord, Item } from "./schema";

export interface PdfExportInput {
  briefMarkdown: string;
  items: Item[];
  approvalRecord?: ApprovalRecord | null;
  versionNumber?: number;
}

/**
 * Normalizes Unicode punctuation to clean Latin-1/ASCII equivalents so jsPDF's
 * standard Helvetica font renders cleanly without garbled glyphs.
 */
export function sanitizePdfText(text: string): string {
  return text
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/[\u2013\u2014]/g, "-")
    .replace(/\u2192/g, "->")
    .replace(/\u20B9/g, "INR ")
    .replace(/\u2022/g, "*")
    .replace(/\u2026/g, "...")
    .replace(/\u2212/g, "-");
}

/**
 * The built-in PDF font has no Devanagari (or other non-Latin) glyphs, so such
 * text must go through the browser's print dialog instead of being garbled.
 */
export function isPdfSafe(text: string): boolean {
  return /^[\x09\x0A\x0D\x20-\x7E\xA0-\xFF€]*$/.test(sanitizePdfText(text));
}

export function createApprovedBriefPdfDoc(input: PdfExportInput): jsPDF {
  const doc = new jsPDF({ unit: "pt", format: "a4" });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 44;
  const maxWidth = pageWidth - margin * 2;
  let y = 50;

  const ensureSpace = (needed: number) => {
    if (y + needed > pageHeight - 44) {
      doc.addPage();
      y = 50;
    }
  };

  const writeWrapped = (
    raw: string,
    opts?: { size?: number; bold?: boolean; color?: [number, number, number]; gapAfter?: number }
  ) => {
    const size = opts?.size ?? 10;
    const lineHeight = size * 1.38;
    const color = opts?.color ?? [28, 25, 23];

    doc.setFont("helvetica", opts?.bold ? "bold" : "normal");
    doc.setFontSize(size);
    doc.setTextColor(color[0], color[1], color[2]);

    const clean = sanitizePdfText(raw);
    const lines = doc.splitTextToSize(clean, maxWidth) as string[];
    for (const line of lines) {
      ensureSpace(lineHeight);
      doc.text(line, margin, y);
      y += lineHeight;
    }
    y += opts?.gapAfter ?? 3;
  };

  const versionNum =
    input.approvalRecord?.versionNumber ?? input.versionNumber ?? 1;
  const statusLabel = input.approvalRecord
    ? input.approvalRecord.status === "approved"
      ? "Approved by client"
      : input.approvalRecord.status === "changes_requested"
      ? "Changes requested"
      : "Pending client review"
    : "Draft (not yet shared)";

  // Header
  writeWrapped("BriefReady - Project Brief & Approval Record", {
    size: 16,
    bold: true,
    color: [12, 10, 9],
    gapAfter: 4,
  });
  writeWrapped(
    `Version: v${versionNum}  |  Approval status: ${statusLabel}${
      input.approvalRecord?.clientName
        ? `  |  Reviewer: ${input.approvalRecord.clientName}`
        : ""
    }  |  Exported: ${new Date().toISOString().slice(0, 10)}`,
    { size: 9, color: [87, 83, 78], gapAfter: 8 }
  );

  doc.setDrawColor(214, 211, 209);
  doc.line(margin, y, pageWidth - margin, y);
  y += 14;

  // Brief Markdown body
  const mdLines = input.briefMarkdown.split(/\r?\n/);
  for (const line of mdLines) {
    const trimmed = line.trim();
    if (!trimmed) {
      y += 4;
      continue;
    }
    if (trimmed.startsWith("# ")) {
      writeWrapped(trimmed.slice(2), { size: 13, bold: true, gapAfter: 4 });
    } else if (trimmed.startsWith("## ")) {
      y += 4;
      writeWrapped(trimmed.slice(3), {
        size: 11,
        bold: true,
        color: [29, 78, 216],
        gapAfter: 2,
      });
    } else {
      writeWrapped(trimmed.replace(/\*\*/g, ""), { size: 9.5, gapAfter: 2 });
    }
  }

  // Linked Requirements & Source Quotes
  y += 8;
  ensureSpace(40);
  writeWrapped("Linked Requirements & Evidence", {
    size: 11.5,
    bold: true,
    color: [29, 78, 216],
    gapAfter: 4,
  });

  for (const item of input.items) {
    const tag = item.status.toUpperCase();
    const origin =
      item.source === "user"
        ? "Edited by you"
        : item.messageLabel ?? "Client message";
    const quotePart =
      item.quote && item.source !== "user" ? ` | Quote: "${item.quote}"` : "";
    writeWrapped(`[${tag}] ${item.text} (${origin}${quotePart})`, {
      size: 8.8,
      color: [41, 37, 36],
      gapAfter: 2,
    });
  }

  // Approval Comments Log
  if (input.approvalRecord && input.approvalRecord.comments.length > 0) {
    y += 8;
    ensureSpace(40);
    writeWrapped("Client Approval & Comment Log", {
      size: 11.5,
      bold: true,
      color: [29, 78, 216],
      gapAfter: 4,
    });
    for (const cmt of input.approvalRecord.comments) {
      writeWrapped(
        `${cmt.authorName} (${cmt.authorRole}) - ${cmt.createdAt.slice(0, 16).replace("T", " ")}: ${cmt.text}`,
        { size: 9, color: [41, 37, 36], gapAfter: 3 }
      );
    }
  }

  return doc;
}

export function buildApprovedBriefPdfBytes(input: PdfExportInput): Uint8Array {
  const doc = createApprovedBriefPdfDoc(input);
  return new Uint8Array(doc.output("arraybuffer"));
}

export function getPdfFilename(input: PdfExportInput): string {
  const versionNum =
    input.approvalRecord?.versionNumber ?? input.versionNumber ?? 1;
  const suffix =
    input.approvalRecord?.status === "approved" ? "approved-brief" : "brief";
  return `briefready-${suffix}-v${versionNum}.pdf`;
}

export function downloadApprovedBriefPdf(input: PdfExportInput): string {
  const doc = createApprovedBriefPdfDoc(input);
  const filename = getPdfFilename(input);
  doc.save(filename);
  return filename;
}
