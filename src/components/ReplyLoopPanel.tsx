"use client";

import { useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Loader2,
  MessageSquareReply,
  PlusCircle,
  ArrowRightLeft,
} from "lucide-react";
import {
  AnalyzeResponseSchema,
  MAX_INPUT_CHARS,
  type AnalysisEngine,
  type Item,
} from "@/lib/schema";
import {
  applyAcceptedReplyProposals,
  buildReplyProposals,
  type ReplyProposal,
} from "@/lib/reply-diff";
import { StatusBadge } from "./StatusBadge";

interface ReplyLoopPanelProps {
  replyText: string;
  onChangeReplyText: (value: string) => void;
  rulesOnly: boolean;
  existingItems: Item[];
  onApplyUpdates: (nextItems: Item[], appliedCount: number) => void;
}

export function ReplyLoopPanel({
  replyText,
  onChangeReplyText,
  rulesOnly,
  existingItems,
  onApplyUpdates,
}: ReplyLoopPanelProps) {
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [replyEngine, setReplyEngine] = useState<AnalysisEngine | null>(null);
  const [replyFallbackReason, setReplyFallbackReason] = useState<string | null>(null);
  const [proposals, setProposals] = useState<ReplyProposal[]>([]);
  const [hasAnalyzedReply, setHasAnalyzedReply] = useState(false);
  const [appliedMessage, setAppliedMessage] = useState<string | null>(null);

  async function handleAnalyzeReply() {
    const trimmed = replyText.trim();
    if (!trimmed) {
      setErrorMsg("Paste the client's reply before checking for updates.");
      return;
    }
    if (replyText.length > MAX_INPUT_CHARS) {
      setErrorMsg(
        `Reply exceeds the ${MAX_INPUT_CHARS.toLocaleString()} character limit.`
      );
      return;
    }

    setErrorMsg(null);
    setAppliedMessage(null);
    setIsAnalyzing(true);
    try {
      const res = await fetch("/api/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          text: replyText,
          rulesOnly,
          mode: "reply",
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
            : "Could not review the client reply.";
        setErrorMsg(msg);
        return;
      }

      const parsed = AnalyzeResponseSchema.safeParse(json);
      if (!parsed.success) {
        setErrorMsg("Received an unexpected reply review format.");
        return;
      }

      const nextProposals = buildReplyProposals(existingItems, parsed.data.items);
      setReplyEngine(parsed.data.engine);
      setReplyFallbackReason(parsed.data.fallbackReason);
      setProposals(nextProposals);
      setHasAnalyzedReply(true);
    } catch {
      setErrorMsg("Network error while checking the client reply.");
    } finally {
      setIsAnalyzing(false);
    }
  }

  function toggleProposal(id: string) {
    setProposals((prev) =>
      prev.map((p) => (p.id === id ? { ...p, accepted: !p.accepted } : p))
    );
  }

  function handleApplyAccepted() {
    const acceptedCount = proposals.filter((p) => p.accepted).length;
    if (acceptedCount === 0) return;

    const updatedItems = applyAcceptedReplyProposals(existingItems, proposals);
    onApplyUpdates(updatedItems, acceptedCount);
    setProposals((prev) => prev.filter((p) => !p.accepted));
    setAppliedMessage(
      `Applied ${acceptedCount} accepted change${acceptedCount === 1 ? "" : "s"} to your brief.`
    );
  }

  const acceptedCount = proposals.filter((p) => p.accepted).length;

  return (
    <section
      aria-labelledby="reply-loop-heading"
      className="rounded-xl border border-stone-200 bg-white p-4 shadow-xs sm:p-5"
    >
      <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h3
            id="reply-loop-heading"
            className="flex items-center gap-2 text-base font-semibold text-stone-900"
          >
            <MessageSquareReply className="h-4 w-4 text-blue-700" aria-hidden="true" />
            <span>Reply Loop — Review client&apos;s follow-up</span>
          </h3>
          <p className="mt-0.5 text-xs text-stone-600">
            Paste the client&apos;s reply. Every detail is verified against the reply text,
            conflicts are flagged, and nothing overwrites confirmed items or your edits unless you accept.
          </p>
        </div>
      </div>

      <div className="mt-3">
        <label htmlFor="client-reply-input" className="sr-only">
          Client reply message
        </label>
        <textarea
          id="client-reply-input"
          rows={4}
          value={replyText}
          onChange={(e) => {
            setErrorMsg(null);
            onChangeReplyText(e.target.value);
          }}
          maxLength={MAX_INPUT_CHARS + 500}
          placeholder="Example: Launch date is 15 June. We will provide photos and copy. Also we want a blog now."
          className="w-full rounded-lg border border-stone-300 bg-stone-50/50 p-3 text-sm text-stone-900 placeholder:text-stone-400 focus:border-blue-700 focus:bg-white"
        />

        <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
          <span className="font-mono text-xs text-stone-500">
            {replyText.length.toLocaleString()} / {MAX_INPUT_CHARS.toLocaleString()} chars
          </span>
          <button
            type="button"
            onClick={handleAnalyzeReply}
            disabled={isAnalyzing || !replyText.trim() || replyText.length > MAX_INPUT_CHARS}
            className="inline-flex items-center gap-1.5 rounded-lg bg-stone-900 px-4 py-2 text-xs font-semibold text-white hover:bg-stone-800 disabled:bg-stone-300 disabled:text-stone-600"
          >
            {isAnalyzing ? (
              <>
                <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                <span>Checking reply...</span>
              </>
            ) : (
              <span>Check reply for updates</span>
            )}
          </button>
        </div>
      </div>

      {errorMsg && (
        <div
          role="alert"
          className="mt-3 rounded-lg border border-rose-300 bg-rose-50 px-3 py-2 text-xs text-rose-950"
        >
          {errorMsg}
        </div>
      )}

      {appliedMessage && (
        <div
          role="status"
          className="mt-3 flex items-center gap-2 rounded-lg border border-emerald-300 bg-emerald-50 px-3 py-2 text-xs font-medium text-emerald-950"
        >
          <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-700" aria-hidden="true" />
          <span>{appliedMessage}</span>
        </div>
      )}

      {replyEngine === "rules" && hasAnalyzedReply && (
        <p className="mt-3 text-xs text-amber-900">
          <strong>Rules-only review</strong>
          {replyFallbackReason ? ` — ${replyFallbackReason}` : ""}
        </p>
      )}

      {hasAnalyzedReply && proposals.length === 0 && !appliedMessage && (
        <div className="mt-3 rounded-lg border border-stone-200 bg-stone-50 p-3 text-xs text-stone-700">
          No new updates or conflicts detected in this reply.
        </div>
      )}

      {proposals.length > 0 && (
        <div className="mt-4 space-y-3 border-t border-stone-200 pt-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h4 className="text-sm font-semibold text-stone-900">
              Proposed changes &amp; conflicts ({proposals.length})
            </h4>
            <button
              type="button"
              onClick={handleApplyAccepted}
              disabled={acceptedCount === 0}
              className="inline-flex items-center gap-1.5 rounded-lg bg-blue-700 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-blue-800 disabled:bg-stone-300 disabled:text-stone-600"
            >
              Apply accepted ({acceptedCount})
            </button>
          </div>

          <ul className="space-y-2.5">
            {proposals.map((prop) => {
              const isConflict = prop.kind === "conflict";
              return (
                <li
                  key={prop.id}
                  className={`rounded-lg border p-3 ${
                    isConflict
                      ? "border-amber-400 bg-amber-50/70"
                      : "border-stone-200 bg-stone-50/70"
                  }`}
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                      {isConflict ? (
                        <span className="inline-flex items-center gap-1 rounded-full border border-amber-400 bg-amber-100 px-2 py-0.5 text-xs font-semibold text-amber-950">
                          <AlertTriangle className="h-3 w-3" aria-hidden="true" />
                          Conflict
                        </span>
                      ) : prop.kind === "new" ? (
                        <span className="inline-flex items-center gap-1 rounded-full border border-blue-300 bg-blue-50 px-2 py-0.5 text-xs font-semibold text-blue-900">
                          <PlusCircle className="h-3 w-3" aria-hidden="true" />
                          New detail
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 rounded-full border border-emerald-300 bg-emerald-50 px-2 py-0.5 text-xs font-semibold text-emerald-900">
                          <ArrowRightLeft className="h-3 w-3" aria-hidden="true" />
                          Resolves gap
                        </span>
                      )}
                      <StatusBadge status={prop.after.status} compact />
                    </div>

                    <label className="inline-flex cursor-pointer items-center gap-2 rounded-md border border-stone-300 bg-white px-2.5 py-1 text-xs font-semibold text-stone-900">
                      <input
                        type="checkbox"
                        checked={prop.accepted}
                        onChange={() => toggleProposal(prop.id)}
                        className="h-3.5 w-3.5 rounded border-stone-300 text-blue-700"
                      />
                      <span>Accept</span>
                    </label>
                  </div>

                  {prop.conflictReason && (
                    <p className="mt-2 text-xs font-medium text-amber-950">
                      {prop.conflictReason}
                    </p>
                  )}

                  <div className="mt-2 grid gap-2 sm:grid-cols-2">
                    <div className="rounded-md border border-stone-200 bg-white p-2 text-xs">
                      <span className="block font-semibold uppercase tracking-wide text-stone-500">
                        Before
                      </span>
                      {prop.before ? (
                        <p className="mt-1 text-stone-800">
                          {prop.before.text}
                          {prop.before.quote && prop.before.source !== "user"
                            ? ` ("${prop.before.quote}")`
                            : ""}
                        </p>
                      ) : (
                        <p className="mt-1 italic text-stone-500">Not in brief yet</p>
                      )}
                    </div>

                    <div className="rounded-md border border-stone-200 bg-white p-2 text-xs">
                      <span className="block font-semibold uppercase tracking-wide text-stone-500">
                        After (from reply)
                      </span>
                      <p className="mt-1 font-medium text-stone-900">
                        {prop.after.text}
                      </p>
                      {prop.after.quote && (
                        <p className="mt-0.5 italic text-stone-600">
                          &ldquo;{prop.after.quote}&rdquo;
                        </p>
                      )}
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </section>
  );
}
