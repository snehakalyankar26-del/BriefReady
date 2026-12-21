"use client";

import { useEffect, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Download,
  FileCheck2,
  Loader2,
  MessageSquare,
  RefreshCw,
  Send,
} from "lucide-react";
import {
  ApprovalRecordSchema,
  type ApprovalRecord,
  type ApprovalStatus,
} from "@/lib/schema";
import { EditedByUserBadge, StatusBadge } from "./StatusBadge";

interface ClientApprovalViewProps {
  approvalId: string;
}

const APPROVAL_STATUS_BADGE: Record<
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

export function ClientApprovalView({ approvalId }: ClientApprovalViewProps) {
  const [record, setRecord] = useState<ApprovalRecord | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [authorName, setAuthorName] = useState("");
  const [commentText, setCommentText] = useState("");
  const [selectedItemId, setSelectedItemId] = useState<string>("");
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submitSuccess, setSubmitSuccess] = useState<string | null>(null);

  const [reloadToken, setReloadToken] = useState(0);

  useEffect(() => {
    const controller = new AbortController();

    async function fetchApproval() {
      try {
        const res = await fetch(`/api/approvals/${encodeURIComponent(approvalId)}`, {
          signal: controller.signal,
        });
        const json: unknown = await res.json();
        if (controller.signal.aborted) return;

        if (!res.ok) {
          const msg =
            typeof json === "object" &&
            json !== null &&
            "error" in json &&
            typeof (json as { error: unknown }).error === "string"
              ? (json as { error: string }).error
              : "Could not load this approval link.";
          setLoadError(msg);
          setIsLoading(false);
          return;
        }

        const parsed = ApprovalRecordSchema.safeParse(
          typeof json === "object" && json !== null && "record" in json
            ? (json as { record: unknown }).record
            : null
        );
        if (!parsed.success) {
          setLoadError("Unexpected approval record format.");
          setIsLoading(false);
          return;
        }

        setRecord(parsed.data);
        setAuthorName((prev) => prev || parsed.data.clientName || "");
        setLoadError(null);
      } catch (err) {
        if (err instanceof DOMException && err.name === "AbortError") return;
        setLoadError("Network error while loading this approval page.");
      } finally {
        if (!controller.signal.aborted) {
          setIsLoading(false);
        }
      }
    }

    void fetchApproval();
    return () => controller.abort();
  }, [approvalId, reloadToken]);

  function handleRetryLoad() {
    setIsLoading(true);
    setLoadError(null);
    setReloadToken((n) => n + 1);
  }

  async function submitAction(decision?: "approved" | "changes_requested") {
    const trimmedName = authorName.trim();
    if (!trimmedName) {
      setSubmitError("Please enter your name before submitting.");
      return;
    }
    if (!decision && !commentText.trim()) {
      setSubmitError("Please enter a comment or choose Approve / Request changes.");
      return;
    }

    setSubmitError(null);
    setSubmitSuccess(null);
    setSubmitting(true);
    try {
      const res = await fetch(`/api/approvals/${encodeURIComponent(approvalId)}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          authorName: trimmedName,
          authorRole: "client",
          commentText: commentText.trim(),
          itemId: selectedItemId || null,
          decision,
        }),
      });
      const json: unknown = await res.json();
      if (!res.ok) {
        const msg =
          typeof json === "object" &&
          json !== null &&
          "error" in json &&
          typeof (json as { error: unknown }).error === "string"
            ? (json as { error: string }).error
            : "Could not save your response. Please try again.";
        setSubmitError(msg);
        return;
      }

      const parsed = ApprovalRecordSchema.safeParse(
        typeof json === "object" && json !== null && "record" in json
          ? (json as { record: unknown }).record
          : null
      );
      if (parsed.success) {
        setRecord(parsed.data);
        setCommentText("");
        setSelectedItemId("");
        setSubmitSuccess(
          decision === "approved"
            ? "Brief marked as Approved."
            : decision === "changes_requested"
            ? "Changes requested recorded."
            : "Comment added."
        );
      }
    } catch {
      setSubmitError("Network error while saving your response.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="min-h-screen bg-[#f7f5f0] text-stone-900">
      <header className="border-b border-stone-200 bg-white">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-3 px-4 py-3.5 sm:px-6">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-stone-900 text-white">
              <FileCheck2 className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <h1 className="text-base font-bold text-stone-900">
                BriefReady — Client Approval
              </h1>
              <p className="text-xs text-stone-600">
                Shared evidence-backed project brief
              </p>
            </div>
          </div>

          {record && (
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  void import("@/lib/pdf-export").then(({ downloadApprovedBriefPdf }) => {
                    downloadApprovedBriefPdf({
                      briefMarkdown: record.briefMarkdown,
                      items: record.items,
                      approvalRecord: record,
                    });
                  });
                }}
                className="inline-flex items-center gap-1.5 rounded-lg border border-stone-300 bg-white px-3 py-1.5 text-xs font-semibold text-stone-800 hover:bg-stone-50"
              >
                <Download className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Export PDF</span>
              </button>
              <span
                data-testid="client-approval-status"
                className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold ${
                  APPROVAL_STATUS_BADGE[record.status].className
                }`}
              >
                {record.status === "approved" ? (
                  <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                ) : (
                  <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                )}
                <span>{APPROVAL_STATUS_BADGE[record.status].label}</span>
              </span>
            </div>
          )}
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-4 py-6 sm:px-6 sm:py-8">
        {isLoading ? (
          <div
            role="status"
            aria-busy="true"
            className="space-y-4 rounded-xl border border-stone-200 bg-white p-6"
          >
            <div className="h-6 w-48 animate-pulse rounded bg-stone-200" />
            <div className="h-40 w-full animate-pulse rounded-lg bg-stone-100" />
            <div className="h-24 w-full animate-pulse rounded-lg bg-stone-100" />
          </div>
        ) : loadError || !record ? (
          <div
            role="alert"
            className="rounded-xl border border-rose-300 bg-rose-50 p-6 text-rose-950"
          >
            <div className="flex items-start gap-2.5">
              <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-rose-700" aria-hidden="true" />
              <div>
                <h2 className="text-base font-semibold">Unable to load approval record</h2>
                <p className="mt-1 text-sm">{loadError ?? "Approval link not found."}</p>
                <button
                  type="button"
                  onClick={handleRetryLoad}
                  className="mt-4 inline-flex items-center gap-1.5 rounded-lg border border-rose-400 bg-white px-3.5 py-2 text-xs font-semibold text-rose-900 hover:bg-rose-100"
                >
                  <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Retry</span>
                </button>
              </div>
            </div>
          </div>
        ) : (
          <div className="grid gap-6 lg:grid-cols-12">
            {/* Brief & Requirements */}
            <div className="space-y-5 lg:col-span-7">
              <div className="rounded-xl border border-stone-200 bg-white p-4 shadow-xs sm:p-5">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-stone-200 pb-3">
                  <h2 className="text-base font-semibold text-stone-900">
                    Project brief (v{record.versionNumber})
                  </h2>
                  <span className="text-xs text-stone-500">
                    Updated {new Date(record.updatedAt).toLocaleDateString()}
                  </span>
                </div>
                <pre className="mt-3 whitespace-pre-wrap break-words rounded-lg bg-stone-50 p-3.5 font-mono text-xs leading-relaxed text-stone-800">
                  {record.briefMarkdown}
                </pre>
              </div>

              <div className="rounded-xl border border-stone-200 bg-white p-4 shadow-xs sm:p-5">
                <h3 className="text-sm font-semibold text-stone-900">
                  Extracted items &amp; evidence ({record.items.length})
                </h3>
                <ul className="mt-3 space-y-2.5">
                  {record.items.map((item) => (
                    <li
                      key={item.id}
                      className="rounded-lg border border-stone-200 bg-stone-50/70 p-3 text-xs"
                    >
                      <div className="flex flex-wrap items-center gap-1.5">
                        <StatusBadge status={item.status} compact />
                        {item.messageLabel && item.source !== "user" && (
                          <span className="inline-flex items-center gap-1 rounded border border-stone-200 bg-white px-2 py-0.5 text-[11px] font-medium text-stone-700">
                            <MessageSquare className="h-3 w-3" aria-hidden="true" />
                            {item.messageLabel}
                          </span>
                        )}
                        {item.source === "user" && <EditedByUserBadge />}
                      </div>
                      <p className="mt-1.5 text-sm font-medium text-stone-900">
                        {item.text}
                      </p>
                      {item.quote && item.source !== "user" && (
                        <p className="mt-1 italic text-stone-600">
                          &ldquo;{item.quote}&rdquo;
                        </p>
                      )}
                    </li>
                  ))}
                </ul>
              </div>
            </div>

            {/* Client Approval & Comments */}
            <div className="space-y-5 lg:col-span-5">
              <div className="rounded-xl border border-stone-200 bg-white p-4 shadow-xs sm:p-5">
                <h2 className="text-base font-semibold text-stone-900">
                  Review &amp; respond
                </h2>
                <p className="mt-1 text-xs text-stone-600">
                  Leave comments on specific requirements or approve the brief so work can begin.
                </p>

                <div className="mt-4 space-y-3">
                  <div>
                    <label
                      htmlFor="client-approval-name"
                      className="block text-xs font-semibold text-stone-800"
                    >
                      Your name *
                    </label>
                    <input
                      id="client-approval-name"
                      type="text"
                      value={authorName}
                      onChange={(e) => setAuthorName(e.target.value)}
                      placeholder="e.g. Priya Sharma"
                      maxLength={80}
                      className="mt-1 w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm text-stone-900"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="client-approval-item"
                      className="block text-xs font-semibold text-stone-800"
                    >
                      Topic / requirement (optional)
                    </label>
                    <select
                      id="client-approval-item"
                      value={selectedItemId}
                      onChange={(e) => setSelectedItemId(e.target.value)}
                      className="mt-1 w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-xs text-stone-900"
                    >
                      <option value="">General brief feedback</option>
                      {record.items.map((it) => (
                        <option key={it.id} value={it.id}>
                          [{it.status}] {it.text.slice(0, 65)}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label
                      htmlFor="client-approval-comment"
                      className="block text-xs font-semibold text-stone-800"
                    >
                      Comment or requested changes
                    </label>
                    <textarea
                      id="client-approval-comment"
                      rows={3}
                      value={commentText}
                      onChange={(e) => setCommentText(e.target.value)}
                      maxLength={1000}
                      placeholder="Looks good! Or mention any dates, budget, or scope adjustments..."
                      className="mt-1 w-full rounded-lg border border-stone-300 bg-stone-50/50 p-2.5 text-sm text-stone-900"
                    />
                  </div>

                  {submitError && (
                    <div
                      role="alert"
                      className="rounded-lg border border-rose-300 bg-rose-50 px-3 py-2 text-xs text-rose-950"
                    >
                      {submitError}
                    </div>
                  )}

                  {submitSuccess && (
                    <div
                      role="status"
                      className="rounded-lg border border-emerald-300 bg-emerald-50 px-3 py-2 text-xs font-medium text-emerald-950"
                    >
                      {submitSuccess}
                    </div>
                  )}

                  <div className="flex flex-wrap gap-2 pt-1">
                    <button
                      type="button"
                      disabled={submitting}
                      onClick={() => void submitAction("approved")}
                      className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-emerald-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-800 disabled:bg-stone-300"
                    >
                      {submitting ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                      ) : (
                        <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                      )}
                      <span>Approve brief</span>
                    </button>

                    <button
                      type="button"
                      disabled={submitting}
                      onClick={() => void submitAction("changes_requested")}
                      className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-amber-400 bg-amber-50 px-3.5 py-2 text-xs font-semibold text-amber-950 hover:bg-amber-100 disabled:opacity-50"
                    >
                      <span>Request changes</span>
                    </button>

                    <button
                      type="button"
                      disabled={submitting || !commentText.trim()}
                      onClick={() => void submitAction(undefined)}
                      className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg border border-stone-300 bg-white px-3.5 py-2 text-xs font-semibold text-stone-800 hover:bg-stone-50 disabled:opacity-50"
                    >
                      <Send className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Post comment only</span>
                    </button>
                  </div>
                </div>
              </div>

              {/* Comments Thread */}
              <div className="rounded-xl border border-stone-200 bg-white p-4 shadow-xs sm:p-5">
                <h3 className="text-sm font-semibold text-stone-900">
                  Comments ({record.comments.length})
                </h3>
                {record.comments.length === 0 ? (
                  <p className="mt-2 text-xs text-stone-500">
                    No comments yet.
                  </p>
                ) : (
                  <ul className="mt-3 space-y-2.5">
                    {record.comments.map((cmt) => {
                      const targetItem = cmt.itemId
                        ? record.items.find((i) => i.id === cmt.itemId)
                        : null;
                      return (
                        <li
                          key={cmt.id}
                          className="rounded-lg border border-stone-200 bg-stone-50 p-3 text-xs"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-semibold text-stone-900">
                              {cmt.authorName}{" "}
                              <span className="font-normal text-stone-500">
                                ({cmt.authorRole})
                              </span>
                            </span>
                            <span className="text-[11px] text-stone-500">
                              {new Date(cmt.createdAt).toLocaleTimeString([], {
                                hour: "2-digit",
                                minute: "2-digit",
                              })}
                            </span>
                          </div>
                          {targetItem && (
                            <p className="mt-1 rounded bg-white px-2 py-0.5 text-[11px] text-stone-600 border border-stone-200">
                              Re: {targetItem.text}
                            </p>
                          )}
                          <p className="mt-1.5 text-sm text-stone-800">{cmt.text}</p>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
