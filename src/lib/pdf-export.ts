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
 * Built-in jsPDF Helvetica lacks Devanagari glyphs. When non-Latin text is
 * present in a browser, render crisp text onto offscreen Canvas A4 pages so
 * Hindi and mixed-script PDFs download directly offline without garbling.
 */
export function isPdfSafe(text: string): boolean {
  return /^[\x09\x0A\x0D\x20-\x7E\xA0-\xFF€]*$/.test(sanitizePdfText(text));
}

export function renderUnicodeDocumentToPdf(
  doc: jsPDF,
  heading: string,
  lines: string[],
  subtitle = ""
): boolean {
  if (typeof document === "undefined") return false;
  const pageWidthPt = doc.internal.pageSize.getWidth();
  const pageHeightPt = doc.internal.pageSize.getHeight();
  const canvasW = 1120;
  const canvasH = Math.round((canvasW * pageHeightPt) / pageWidthPt);
  const margin = 76;
  const maxW = canvasW - margin * 2;
  const fontStack = 'system-ui, "Noto Sans Devanagari", "Nirmala UI", sans-serif';

  const makePage = () => {
    const canvas = document.createElement("canvas");
    canvas.width = canvasW;
    canvas.height = canvasH;
    const ctx = canvas.getContext("2d");
    if (!ctx) return null;
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, canvasW, canvasH);
    ctx.fillStyle = "#1c1917";
    return { canvas, ctx };
  };

  const pages: HTMLCanvasElement[] = [];
  let page = makePage();
  if (!page) return false;
  pages.push(page.canvas);

  let y = 92;
  const nextPage = () => {
    const p = makePage();
    if (!p) return null;
    pages.push(p.canvas);
    page = p;
    y = 92;
    return p;
  };

  const drawWrapped = (text: string, size: number, bold: boolean, color: string, gapAfter: number) => {
    if (!page) return;
    const lineHeight = Math.round(size * 1.45);
    page.ctx.font = `${bold ? "700" : "400"} ${size}px ${fontStack}`;
    page.ctx.fillStyle = color;

    const words = text.split(/\s+/);
    let current = "";
    const flush = (str: string) => {
      if (!page) return;
      if (y + lineHeight > canvasH - margin) {
        if (!nextPage() || !page) return;
        page.ctx.font = `${bold ? "700" : "400"} ${size}px ${fontStack}`;
        page.ctx.fillStyle = color;
      }
      page.ctx.fillText(str, margin, y);
      y += lineHeight;
    };

    for (const w of words) {
      const candidate = current ? `${current} ${w}` : w;
      if (page.ctx.measureText(candidate).width > maxW && current) {
        flush(current);
        current = w;
      } else {
        current = candidate;
      }
    }
    if (current || text === "") flush(current);
    y += gapAfter;
  };

  drawWrapped(heading, 30, true, "#0c0a09", 8);
  if (subtitle) drawWrapped(subtitle, 18, false, "#57534e", 14);
  for (const raw of lines) {
    if (!raw.trim()) {
      y += 8;
      continue;
    }
    const isSubheading = raw.startsWith("## ");
    drawWrapped(
      isSubheading ? raw.slice(3) : raw,
      isSubheading ? 22 : 19,
      isSubheading,
      isSubheading ? "#1d4ed8" : "#1c1917",
      isSubheading ? 6 : 4
    );
  }

  pages.forEach((canvas, idx) => {
    if (idx > 0) doc.addPage();
    doc.addImage(canvas.toDataURL("image/png"), "PNG", 0, 0, pageWidthPt, pageHeightPt);
  });
  return true;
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

  const subtitle = `Version: v${versionNum}  |  Approval status: ${statusLabel}${
    input.approvalRecord?.clientName
      ? `  |  Reviewer: ${input.approvalRecord.clientName}`
      : ""
  }  |  Exported: ${new Date().toISOString().slice(0, 10)}`;

  const fullText = [
    input.briefMarkdown,
    ...input.items.map((i) => `${i.text} ${i.quote ?? ""}`),
    ...(input.approvalRecord?.comments.map((c) => c.text) ?? []),
  ].join("\n");

  if (!isPdfSafe(fullText)) {
    const unicodeLines = [
      ...input.briefMarkdown.split(/\r?\n/),
      "",
      "## Linked Requirements & Evidence",
      ...input.items.map((item) => {
        const origin = item.source === "user" ? "Edited by you" : item.messageLabel ?? "Client message";
        const quotePart = item.quote && item.source !== "user" ? ` | Quote: "${item.quote}"` : "";
        return `[${item.status.toUpperCase()}] ${item.text} (${origin}${quotePart})`;
      }),
      ...(input.approvalRecord && input.approvalRecord.comments.length > 0
        ? [
            "",
            "## Client Approval & Comment Log",
            ...input.approvalRecord.comments.map(
              (c) => `${c.authorName} (${c.authorRole}) - ${c.createdAt.slice(0, 16).replace("T", " ")}: ${c.text}`
            ),
          ]
        : []),
    ];
    if (
      renderUnicodeDocumentToPdf(
        doc,
        "BriefReady - Project Brief & Approval Record",
        unicodeLines,
        subtitle
      )
    ) {
      return doc;
    }
  }

  // Header
  writeWrapped("BriefReady - Project Brief & Approval Record", {
    size: 16,
    bold: true,
    color: [12, 10, 9],
    gapAfter: 4,
  });
  writeWrapped(subtitle, { size: 9, color: [87, 83, 78], gapAfter: 8 });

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
