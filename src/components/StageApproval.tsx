"use client";

import { CheckCircle2, FileText, MessageSquare } from "lucide-react";
import type { Item } from "@/lib/schema";
import { StatusBadge, EditedByUserBadge } from "./StatusBadge";

interface StageApprovalProps {
  items: Item[];
  briefMarkdown: string;
  onGoToPaste: () => void;
  onGoToBudgetTimeline: () => void;
}

export function StageApproval({
  items,
  briefMarkdown,
  onGoToPaste,
  onGoToBudgetTimeline,
}: StageApprovalProps) {
  if (items.length === 0 && !briefMarkdown.trim()) {
    return (
      <section className="mx-auto max-w-3xl rounded-xl border border-stone-200 bg-white p-6 text-center shadow-xs">
        <FileText className="mx-auto h-8 w-8 text-stone-400" aria-hidden="true" />
        <h2 className="mt-3 text-base font-semibold text-stone-900">
          Nothing ready for client approval yet
        </h2>
        <p className="mt-1 text-sm text-stone-600">
          Paste client messages and review requirements before preparing an approval record.
        </p>
        <button
          type="button"
          onClick={onGoToPaste}
          className="mt-4 inline-flex items-center gap-2 rounded-lg bg-stone-900 px-4 py-2 text-sm font-medium text-white hover:bg-stone-800"
        >
          Go to Paste messages
        </button>
      </section>
    );
  }

  const confirmedCount = items.filter((i) => i.status === "confirmed").length;
  const assumedCount = items.filter((i) => i.status === "assumed").length;
  const missingCount = items.filter((i) => i.status === "missing").length;

  return (
    <section
      aria-labelledby="stage-approval-heading"
      className="mx-auto max-w-5xl space-y-5"
    >
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 id="stage-approval-heading" className="text-lg font-semibold text-stone-900">
            4. Client approval record
          </h2>
          <p className="text-sm text-stone-600">
            Review the summary of confirmed requirements, open gaps, and source evidence before sharing with the client.
          </p>
        </div>

        <button
          type="button"
          onClick={onGoToBudgetTimeline}
          className="inline-flex items-center justify-center rounded-lg border border-stone-300 bg-white px-4 py-2 text-xs font-semibold text-stone-800 hover:bg-stone-50"
        >
          Back to Budget and timeline
        </button>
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

        <pre className="mt-3 max-h-[360px] overflow-y-auto whitespace-pre-wrap break-words rounded-lg bg-stone-50 p-3.5 font-mono text-xs leading-relaxed text-stone-800">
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
                      <span className="inline-flex items-center gap-1 rounded bg-white px-1.5 py-0.5 text-[11px] font-medium text-stone-600 border border-stone-200">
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
    </section>
  );
}
