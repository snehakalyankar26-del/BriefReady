"use client";

import { useState } from "react";
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Download,
  ExternalLink,
  FileText,
  Link2,
  Loader2,
  MessageSquare,
  RefreshCw,
} from "lucide-react";
import type {
  ApprovalRecord,
  ApprovalStatus,
  BriefVersion,
  ChangeRequest,
  Item,
  ItemCategory,
} from "@/lib/schema";
import { EditedByUserBadge, StatusBadge } from "./StatusBadge";
import { VersionHistoryPanel } from "./VersionHistoryPanel";

interface StageApprovalProps {
  items: Item[];
  briefMarkdown: string;
  approvalId: string | null;
  approvalRecord: ApprovalRecord | null;
  versions: BriefVersion[];
  changeRequests: ChangeRequest[];
  isPublishingApproval: boolean;
  isRefreshingApproval: boolean;
  approvalError: string | null;
  onCreateOrUpdateApprovalLink: () => void;
  onRefreshApprovalStatus: () => void;
  onCreateChangeRequest: (input: {
    title: string;
    description: string;
    category: ItemCategory;
    impactSummary: string;
    requestedBy: string;
  }) => void;
  onAcceptChangeRequest: (id: string) => void;
  onRejectChangeRequest: (id: string) => void;
  onRestoreVersion: (versionId: string) => void;
  onGoToPaste: () => void;
  onGoToBudgetTimeline: () => void;
  onRunReview?: () => void;
  hasInputText?: boolean;
}

const APPROVAL_BADGE: Record<
  ApprovalStatus,
  { label: string; className: string }
> = {
  pending: {
    label: "Pending client review",
    className: "border-amber-300 bg-amber-50 text-amber-950",
  },
  approved: {
    label: "Approved by client",
    className: "border-emerald-300 bg-emerald-50 text-emerald-950",
  },
  changes_requested: {
    label: "Changes requested",
    className: "border-rose-300 bg-rose-50 text-rose-950",
  },
};

export function StageApproval({
  items,
  briefMarkdown,
  approvalId,
  approvalRecord,
  versions,
  changeRequests,
  isPublishingApproval,
  isRefreshingApproval,
  approvalError,
  onCreateOrUpdateApprovalLink,
  onRefreshApprovalStatus,
  onCreateChangeRequest,
  onAcceptChangeRequest,
  onRejectChangeRequest,
  onRestoreVersion,
  onGoToPaste,
  onGoToBudgetTimeline,
  onRunReview,
  hasInputText = false,
}: StageApprovalProps) {
  const [copiedLink, setCopiedLink] = useState(false);
  const [isExportingPdf, setIsExportingPdf] = useState(false);

  if (items.length === 0 && !briefMarkdown.trim()) {
    return (
      <section className="mx-auto max-w-3xl rounded-xl border border-stone-200 bg-white p-6 text-center shadow-xs">
        <FileText className="mx-auto h-8 w-8 text-stone-400" aria-hidden="true" />
        <h2 className="mt-3 text-base font-semibold text-stone-900">
          Nothing ready for client approval yet
        </h2>
        <p className="mt-1 text-sm text-stone-600">
          Paste client messages and review requirements before sharing an approval link.
        </p>
        <div className="mt-4 flex flex-wrap justify-center gap-2">
          {hasInputText && onRunReview && (
            <button
              type="button"
              onClick={onRunReview}
              className="inline-flex items-center gap-2 rounded-lg bg-blue-700 px-4 py-2 text-sm font-medium text-white hover:bg-blue-800"
            >
              Review messages now
            </button>
          )}
          <button
            type="button"
            onClick={onGoToPaste}
            className="inline-flex items-center gap-2 rounded-lg bg-stone-900 px-4 py-2 text-sm font-medium text-white hover:bg-stone-800"
          >
            Go to Paste messages
          </button>
        </div>
      </section>
    );
  }

  const confirmedCount = items.filter((i) => i.status === "confirmed").length;
  const assumedCount = items.filter((i) => i.status === "assumed").length;
  const missingCount = items.filter((i) => i.status === "missing").length;

  const sharePath = approvalId ? `/approve/${approvalId}` : null;
  const fullShareUrl =
    sharePath && typeof window !== "undefined"
      ? `${window.location.origin}${sharePath}`
      : sharePath ?? "";

  async function handleCopyLink() {
    if (!fullShareUrl) return;
    try {
      await navigator.clipboard.writeText(fullShareUrl);
      setCopiedLink(true);
      window.setTimeout(() => setCopiedLink(false), 2000);
    } catch {
      // Clipboard unavailable
    }
  }

  const currentVersionNumber =
    versions.length > 0
      ? versions[versions.length - 1].versionNumber
      : 1;

  async function handleExportPdf() {
    setIsExportingPdf(true);
    try {
      const { downloadApprovedBriefPdf, isPdfSafe } = await import("@/lib/pdf-export");
      const text = briefMarkdown + items.map((i) => `${i.text}${i.quote ?? ""}`).join("");
      if (!isPdfSafe(text)) {
        // The PDF font cannot draw this script; the browser can.
        window.print();
        return;
      }
      downloadApprovedBriefPdf({
        briefMarkdown,
        items,
        approvalRecord,
        versionNumber: currentVersionNumber,
      });
    } finally {
      setIsExportingPdf(false);
    }
  }

  return (
    <section
      aria-labelledby="stage-approval-heading"
      className="mx-auto max-w-5xl space-y-5"
    >
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 id="stage-approval-heading" className="text-lg font-semibold text-stone-900">
            6. Client approval record
          </h2>
          <p className="text-sm text-stone-600">
            Share an approval link with your client, track versions, and export the approved PDF.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => void handleExportPdf()}
            disabled={isExportingPdf}
            className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-stone-900 px-4 py-2 text-xs font-semibold text-white hover:bg-stone-800 disabled:bg-stone-300"
          >
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            <span>
              {isExportingPdf
                ? "Generating PDF..."
                : approvalRecord?.status === "approved"
                ? "Export approved PDF"
                : "Export PDF"}
            </span>
          </button>

          <button
            type="button"
            onClick={onGoToBudgetTimeline}
            className="inline-flex items-center justify-center rounded-lg border border-stone-300 bg-white px-4 py-2 text-xs font-semibold text-stone-800 hover:bg-stone-50"
          >
            Back to Budget and timeline
          </button>
        </div>
      </div>

      {/* Shareable Client Approval Link Box */}
      <div className="rounded-xl border border-stone-200 bg-white p-4 shadow-xs sm:p-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h3 className="flex items-center gap-2 text-sm font-semibold text-stone-900">
              <Link2 className="h-4 w-4 text-blue-700" aria-hidden="true" />
              <span>Shareable client approval link</span>
            </h3>
            <p className="mt-0.5 text-xs text-stone-600">
              Clients can open this link, comment on specific requirements, and click Approve or Request changes.
            </p>
          </div>

          <button
            type="button"
            onClick={onCreateOrUpdateApprovalLink}
            disabled={isPublishingApproval}
            className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-stone-900 px-4 py-2 text-xs font-semibold text-white hover:bg-stone-800 disabled:bg-stone-300"
          >
            {isPublishingApproval ? (
              <>
                <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                <span>Saving link...</span>
              </>
            ) : (
              <span>
                {approvalId ? "Update shared brief" : "Create shareable approval link"}
              </span>
            )}
          </button>
        </div>

        {approvalError && (
          <div
            role="alert"
            className="mt-3 flex items-center justify-between gap-2 rounded-lg border border-rose-300 bg-rose-50 px-3 py-2 text-xs text-rose-950"
          >
            <span className="flex items-center gap-1.5">
              <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-rose-700" aria-hidden="true" />
              {approvalError}
            </span>
            <button
              type="button"
              onClick={onCreateOrUpdateApprovalLink}
              className="rounded border border-rose-400 bg-white px-2.5 py-1 text-xs font-semibold text-rose-900 hover:bg-rose-100"
            >
              Retry
            </button>
          </div>
        )}

        {sharePath && (
          <div className="mt-4 space-y-3 rounded-lg border border-stone-200 bg-stone-50 p-3.5">
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
              <code
                data-testid="shareable-approval-url"
                className="break-all rounded bg-white px-2.5 py-1.5 text-xs text-stone-800 border border-stone-200"
              >
                {fullShareUrl}
              </code>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={handleCopyLink}
                  className="inline-flex items-center gap-1.5 rounded-md border border-stone-300 bg-white px-3 py-1.5 text-xs font-semibold text-stone-800 hover:bg-stone-100"
                >
                  {copiedLink ? (
                    <>
                      <Check className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Copied link</span>
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Copy link</span>
                    </>
                  )}
                </button>
                <a
                  href={sharePath}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-md bg-blue-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-800"
                >
                  <span>Open client view</span>
                  <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                </a>
                <button
                  type="button"
                  onClick={onRefreshApprovalStatus}
                  disabled={isRefreshingApproval}
                  className="inline-flex items-center gap-1.5 rounded-md border border-stone-300 bg-white px-3 py-1.5 text-xs font-semibold text-stone-800 hover:bg-stone-100"
                >
                  <RefreshCw
                    className={`h-3.5 w-3.5 ${isRefreshingApproval ? "animate-spin" : ""}`}
                    aria-hidden="true"
                  />
                  <span>Refresh feedback</span>
                </button>
              </div>
            </div>

            {approvalRecord && (
              <div className="border-t border-stone-200 pt-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span
                    data-testid="approval-record-status"
                    className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-semibold ${
                      APPROVAL_BADGE[approvalRecord.status].className
                    }`}
                  >
                    {approvalRecord.status === "approved" ? (
                      <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                    ) : (
                      <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                    )}
                    <span>{APPROVAL_BADGE[approvalRecord.status].label}</span>
                  </span>

                  {approvalRecord.clientName && (
                    <span className="text-xs text-stone-600">
                      Reviewer: <strong>{approvalRecord.clientName}</strong>
                    </span>
                  )}
                </div>

                {approvalRecord.comments.length > 0 ? (
                  <ul className="mt-3 space-y-2">
                    {approvalRecord.comments.map((cmt) => {
                      const target = cmt.itemId
                        ? items.find((i) => i.id === cmt.itemId)
                        : null;
                      return (
                        <li
                          key={cmt.id}
                          className="rounded-md border border-stone-200 bg-white p-2.5 text-xs"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-semibold text-stone-900">
                              {cmt.authorName} ({cmt.authorRole})
                            </span>
                            <span className="text-[11px] text-stone-500">
                              {new Date(cmt.createdAt).toLocaleString()}
                            </span>
                          </div>
                          {target && (
                            <p className="mt-1 text-[11px] text-stone-600">
                              Re: {target.text}
                            </p>
                          )}
                          <p className="mt-1 text-sm text-stone-800">{cmt.text}</p>
                          {cmt.authorRole === "client" && (
                            <button
                              type="button"
                              onClick={() =>
                                onCreateChangeRequest({
                                  title: `Client feedback: ${cmt.text.slice(0, 60)}`,
                                  description: cmt.text,
                                  category: target?.category ?? "deliverable",
                                  impactSummary: "Needs estimate",
                                  requestedBy: cmt.authorName,
                                })
                              }
                              className="mt-1.5 rounded border border-stone-300 bg-stone-50 px-2 py-0.5 text-[11px] font-medium text-stone-700 hover:bg-stone-100"
                            >
                              Log as change request
                            </button>
                          )}
                        </li>
                      );
                    })}
                  </ul>
                ) : (
                  <p className="mt-2 text-xs text-stone-500">
                    No client comments recorded yet.
                  </p>
                )}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Summary Counts */}
      <div className="grid gap-3 sm:grid-cols-3">
        <div className="rounded-xl border border-emerald-200 bg-emerald-50/60 p-3.5">
          <div className="flex items-center justify-between">
            <StatusBadge status="confirmed" />
            <span className="text-lg font-bold text-emerald-950">{confirmedCount}</span>
          </div>
          <p className="mt-1.5 text-xs text-emerald-900">
            Backed by client quotes or your edits.
          </p>
        </div>

        <div className="rounded-xl border border-amber-200 bg-amber-50/60 p-3.5">
          <div className="flex items-center justify-between">
            <StatusBadge status="assumed" />
            <span className="text-lg font-bold text-amber-950">{assumedCount}</span>
          </div>
          <p className="mt-1.5 text-xs text-amber-900">
            Vague or tentative wording needing confirmation.
          </p>
        </div>

        <div className="rounded-xl border border-rose-200 bg-rose-50/60 p-3.5">
          <div className="flex items-center justify-between">
            <StatusBadge status="missing" />
            <span className="text-lg font-bold text-rose-950">{missingCount}</span>
          </div>
          <p className="mt-1.5 text-xs text-rose-900">
            Unaddressed decisions marked &ldquo;To be confirmed&rdquo;.
          </p>
        </div>
      </div>

      {/* Approval Brief Preview */}
      <div className="rounded-xl border border-stone-200 bg-white p-4 shadow-xs sm:p-5">
        <div className="flex items-center gap-2 border-b border-stone-200 pb-3">
          <CheckCircle2 className="h-4 w-4 text-emerald-700" aria-hidden="true" />
          <h3 className="text-sm font-semibold text-stone-900">
            Evidence-backed brief snapshot
          </h3>
        </div>

        <pre className="print-area mt-3 max-h-[340px] overflow-y-auto whitespace-pre-wrap break-words rounded-lg bg-stone-50 p-3.5 font-mono text-xs leading-relaxed text-stone-800">
          {briefMarkdown}
        </pre>

        <div className="mt-4 space-y-2 border-t border-stone-200 pt-3">
          <h4 className="text-xs font-semibold uppercase tracking-wide text-stone-600">
            Linked requirement sources ({items.filter((i) => i.status !== "missing").length})
          </h4>
          <ul className="grid gap-2 sm:grid-cols-2">
            {items
              .filter((i) => i.status !== "missing")
              .slice(0, 8)
              .map((item) => (
                <li
                  key={item.id}
                  className="rounded-lg border border-stone-200 bg-stone-50/60 p-2.5 text-xs"
                >
                  <div className="flex flex-wrap items-center gap-1.5">
                    <StatusBadge status={item.status} compact />
                    {item.messageLabel && item.source !== "user" && (
                      <span className="inline-flex items-center gap-1 rounded border border-stone-200 bg-white px-1.5 py-0.5 text-[11px] font-medium text-stone-600">
                        <MessageSquare className="h-3 w-3" aria-hidden="true" />
                        {item.messageLabel}
                      </span>
                    )}
                    {item.source === "user" && <EditedByUserBadge />}
                  </div>
                  <p className="mt-1 font-medium text-stone-900">{item.text}</p>
                </li>
              ))}
          </ul>
        </div>
      </div>

      {/* Version History & Change Requests */}
      <VersionHistoryPanel
        versions={versions}
        changeRequests={changeRequests}
        onCreateChangeRequest={onCreateChangeRequest}
        onAcceptChangeRequest={onAcceptChangeRequest}
        onRejectChangeRequest={onRejectChangeRequest}
        onRestoreVersion={onRestoreVersion}
      />
    </section>
  );
}
