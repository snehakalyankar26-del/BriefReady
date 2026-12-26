"use client";

import { useState } from "react";
import {
  ArrowRight,
  CalendarClock,
  Check,
  Copy,
  FileText,
  ListOrdered,
  MessageSquare,
  RefreshCw,
  RotateCcw,
  Wallet,
} from "lucide-react";
import type { ClientMessage, Item } from "@/lib/schema";
import { detectContradictions } from "@/lib/contradictions";
import { formatWhatsAppQuestions, rankAskFirstQuestions } from "@/lib/ask-first";
import { EditedByUserBadge, StatusBadge } from "./StatusBadge";
import { ReplyLoopPanel } from "./ReplyLoopPanel";

interface StageBudgetTimelineProps {
  items: Item[];
  briefMarkdown: string;
  briefEditedByUser: boolean;
  onChangeBrief: (value: string) => void;
  onResetBriefFromItems: () => void;
  checkedDeliverables: Record<string, boolean>;
  onToggleDeliverable: (id: string) => void;
  replyText: string;
  onChangeReplyText: (value: string) => void;
  rulesOnly: boolean;
  onApplyReplyUpdates: (nextItems: Item[], source: ClientMessage) => void;
  onClearAll: () => void;
  onGoToPaste: () => void;
  onGoToCompare?: () => void;
  onGoToApproval: () => void;
  onRunReview?: () => void;
  hasInputText?: boolean;
}

export function StageBudgetTimeline({
  items,
  briefMarkdown,
  briefEditedByUser,
  onChangeBrief,
  onResetBriefFromItems,
  checkedDeliverables,
  onToggleDeliverable,
  replyText,
  onChangeReplyText,
  rulesOnly,
  onApplyReplyUpdates,
  onClearAll,
  onGoToPaste,
  onGoToCompare,
  onGoToApproval,
  onRunReview,
  hasInputText = false,
}: StageBudgetTimelineProps) {
  const [copiedType, setCopiedType] = useState<"brief" | "questions" | null>(null);

  const budgetItems = items.filter(
    (i) =>
      i.decisionKey === "budget" ||
      i.decisionKey === "revisions" ||
      (i.category === "constraint" &&
        /\b(budget|cost|price|revision|fixed|\$|₹|€|£)\b/i.test(i.text))
  );
  const timelineItems = items.filter(
    (i) => i.category === "date" || i.decisionKey === "deadline"
  );

  const deliverables = items.filter(
    (item) =>
      item.status === "confirmed" &&
      (item.category === "deliverable" || item.category === "feature")
  );
  const contradictions = detectContradictions(items);
  const rankedQuestions = rankAskFirstQuestions(items, 5, contradictions);
  const rankedIds = new Set(rankedQuestions.map((q) => q.id));
  const otherQuestionItems = items.filter(
    (item) =>
      (item.status === "assumed" || item.status === "missing") &&
      item.question.trim().length > 0 &&
      !rankedIds.has(item.id)
  );

  const questionsText = formatWhatsAppQuestions(rankedQuestions);

  async function handleCopy(kind: "brief" | "questions", text: string) {
    if (!text.trim()) return;
    try {
      await navigator.clipboard.writeText(text);
      setCopiedType(kind);
      window.setTimeout(() => setCopiedType(null), 2000);
    } catch {
      // Clipboard API unavailable
    }
  }

  if (items.length === 0 && !briefMarkdown.trim()) {
    return (
      <section className="mx-auto max-w-3xl rounded-xl border border-stone-200 bg-white p-6 text-center shadow-xs">
        <FileText className="mx-auto h-8 w-8 text-stone-400" aria-hidden="true" />
        <h2 className="mt-3 text-base font-semibold text-stone-900">
          Your brief, budget &amp; timeline are empty
        </h2>
        <p className="mt-1 text-sm text-stone-600">
          Paste and review client messages first to populate budget constraints, timelines, and deliverables.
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

  return (
    <section
      aria-labelledby="stage-budget-heading"
      className="mx-auto max-w-6xl space-y-6"
    >
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 id="stage-budget-heading" className="text-lg font-semibold text-stone-900">
            3. Budget, timeline &amp; editable brief
          </h2>
          <p className="text-sm text-stone-600">
            Review confirmed commercial constraints and dates alongside the deterministic brief.
            Unresolved fields read &ldquo;To be confirmed&rdquo;.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => handleCopy("brief", briefMarkdown)}
            disabled={!briefMarkdown.trim()}
            className="inline-flex items-center gap-1.5 rounded-lg bg-stone-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-stone-800 disabled:bg-stone-300 disabled:text-stone-600"
          >
            {copiedType === "brief" ? (
              <>
                <Check className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Copied brief</span>
              </>
            ) : (
              <>
                <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Copy brief</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={() => handleCopy("questions", questionsText)}
            disabled={!questionsText.trim()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-stone-300 bg-white px-3.5 py-2 text-xs font-semibold text-stone-800 hover:bg-stone-50 disabled:opacity-50"
          >
            {copiedType === "questions" ? (
              <>
                <Check className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Copied questions</span>
              </>
            ) : (
              <>
                <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Copy questions</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={onClearAll}
            className="inline-flex items-center gap-1.5 rounded-lg border border-rose-300 bg-white px-3.5 py-2 text-xs font-semibold text-rose-800 hover:bg-rose-50"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Clear all</span>
          </button>

          {onGoToCompare && (
            <button
              type="button"
              onClick={onGoToCompare}
              className="inline-flex items-center gap-1.5 rounded-lg border border-stone-300 bg-white px-3.5 py-2 text-xs font-semibold text-stone-800 hover:bg-stone-50"
            >
              <span>Compare changes</span>
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          )}

          <button
            type="button"
            onClick={onGoToApproval}
            className="inline-flex items-center gap-1.5 rounded-lg bg-blue-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-blue-800"
          >
            <span>Client approval</span>
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>
      </div>

      {/* Budget & Timeline Summary Cards */}
      <div className="grid gap-4 md:grid-cols-2">
        <div className="rounded-xl border border-stone-200 bg-white p-4 shadow-xs">
          <div className="flex items-center gap-2 border-b border-stone-100 pb-2.5">
            <Wallet className="h-4 w-4 text-emerald-700" aria-hidden="true" />
            <h3 className="text-sm font-semibold text-stone-900">
              Budget &amp; commercial terms
            </h3>
          </div>
          {budgetItems.length === 0 ? (
            <p className="mt-3 text-xs text-stone-600">To be confirmed</p>
          ) : (
            <ul className="mt-3 space-y-2">
              {budgetItems.map((item) => (
                <li
                  key={item.id}
                  className="rounded-lg border border-stone-200 bg-stone-50/70 p-2.5 text-xs"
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
                  <p className="mt-1.5 text-sm font-medium text-stone-900">
                    {item.status === "confirmed" ? item.text : `${item.text} — To be confirmed`}
                  </p>
                  {item.quote && item.source !== "user" && (
                    <p className="mt-1 italic text-stone-600">&ldquo;{item.quote}&rdquo;</p>
                  )}
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="rounded-xl border border-stone-200 bg-white p-4 shadow-xs">
          <div className="flex items-center gap-2 border-b border-stone-100 pb-2.5">
            <CalendarClock className="h-4 w-4 text-blue-700" aria-hidden="true" />
            <h3 className="text-sm font-semibold text-stone-900">
              Timeline &amp; target dates
            </h3>
          </div>
          {timelineItems.length === 0 ? (
            <p className="mt-3 text-xs text-stone-600">To be confirmed</p>
          ) : (
            <ul className="mt-3 space-y-2">
              {timelineItems.map((item) => (
                <li
                  key={item.id}
                  className="rounded-lg border border-stone-200 bg-stone-50/70 p-2.5 text-xs"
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
                  <p className="mt-1.5 text-sm font-medium text-stone-900">
                    {item.status === "confirmed" ? item.text : `${item.text} — To be confirmed`}
                  </p>
                  {item.quote && item.source !== "user" && (
                    <p className="mt-1 italic text-stone-600">&ldquo;{item.quote}&rdquo;</p>
                  )}
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>

      <div className="grid gap-5 lg:grid-cols-12">
        {/* Editable Markdown brief */}
        <div className="rounded-xl border border-stone-200 bg-white p-4 shadow-xs lg:col-span-7">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <label
                htmlFor="editable-brief-markdown"
                className="text-sm font-semibold text-stone-900"
              >
                Markdown brief (editable)
              </label>
              {briefEditedByUser && <EditedByUserBadge />}
            </div>

            {briefEditedByUser && (
              <button
                type="button"
                onClick={onResetBriefFromItems}
                className="inline-flex items-center gap-1 rounded-md border border-stone-300 bg-white px-2.5 py-1 text-xs font-medium text-stone-700 hover:bg-stone-50"
              >
                <RefreshCw className="h-3 w-3" aria-hidden="true" />
                <span>Sync from review</span>
              </button>
            )}
          </div>

          <textarea
            id="editable-brief-markdown"
            rows={18}
            value={briefMarkdown}
            onChange={(e) => onChangeBrief(e.target.value)}
            className="mt-2.5 w-full rounded-lg border border-stone-300 bg-stone-50/50 p-3.5 font-mono text-xs leading-relaxed text-stone-900 focus:border-blue-700 focus:bg-white sm:text-sm"
          />
        </div>

        {/* Checklist & Ask-First Ranked Questions */}
        <div className="space-y-5 lg:col-span-5">
          <div
            data-testid="deliverables-checklist"
            className="rounded-xl border border-stone-200 bg-white p-4 shadow-xs"
          >
            <h3 className="text-sm font-semibold text-stone-900">
              Confirmed deliverables checklist ({deliverables.length})
            </h3>
            {deliverables.length === 0 ? (
              <p className="mt-2 text-xs text-stone-500">
                No confirmed deliverables yet. Assumed or excluded items stay off this checklist.
              </p>
            ) : (
              <ul className="mt-3 space-y-2">
                {deliverables.map((item) => {
                  const checked = !!checkedDeliverables[item.id];
                  const label =
                    item.source === "user"
                      ? item.text
                      : item.quote
                      ? `"${item.quote}"`
                      : item.text;
                  return (
                    <li key={item.id}>
                      <label className="flex cursor-pointer items-start gap-2.5 rounded-lg border border-stone-200 bg-stone-50/60 p-2.5 text-sm">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => onToggleDeliverable(item.id)}
                          className="mt-0.5 h-4 w-4 rounded border-stone-300 text-stone-900"
                        />
                        <span className="flex-1 space-y-1">
                          <span
                            className={`block ${
                              checked
                                ? "text-stone-500 line-through"
                                : "text-stone-900"
                            }`}
                          >
                            {label}
                          </span>
                          <span className="flex flex-wrap items-center gap-1.5">
                            {item.messageLabel && item.source !== "user" && (
                              <span className="text-[11px] text-stone-500">
                                {item.messageLabel}
                              </span>
                            )}
                            {item.source === "user" && <EditedByUserBadge />}
                          </span>
                        </span>
                      </label>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>

          <div className="rounded-xl border border-stone-200 bg-white p-4 shadow-xs">
            <div className="flex items-center justify-between gap-2">
              <h3 className="flex items-center gap-1.5 text-sm font-semibold text-stone-900">
                <ListOrdered className="h-4 w-4 text-blue-700" aria-hidden="true" />
                <span>Clarifying questions — gaps &amp; contradictions (Top {rankedQuestions.length})</span>
              </h3>
              <span className="text-[11px] font-medium text-stone-500">
                WhatsApp-ready
              </span>
            </div>
            <p className="mt-1 text-xs text-stone-600">
              Ordered by impact: Contradictions → Scope → Deadline → Responsibility &amp; Budget → Style.
            </p>

            {rankedQuestions.length === 0 ? (
              <p className="mt-2 text-xs text-stone-500">
                No open questions remaining.
              </p>
            ) : (
              <ol className="mt-3 space-y-2.5">
                {rankedQuestions.map((q) => (
                  <li
                    key={q.id}
                    className="rounded-lg border border-stone-200 bg-stone-50/70 p-2.5"
                  >
                    <div className="flex items-center gap-2">
                      <span className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-stone-900 text-[11px] font-bold text-white">
                        {q.rank}
                      </span>
                      <span className="rounded-md border border-blue-200 bg-blue-50 px-2 py-0.5 text-[11px] font-semibold text-blue-900">
                        {q.tier}
                      </span>
                    </div>
                    <p className="mt-1.5 text-sm font-medium text-stone-900">
                      {q.question}
                    </p>
                    <p className="mt-1 text-xs text-stone-600">
                      Why it matters: {q.whyItMatters}
                    </p>
                  </li>
                ))}
              </ol>
            )}

            {otherQuestionItems.length > 0 && (
              <details className="mt-3 border-t border-stone-200 pt-2.5">
                <summary className="cursor-pointer text-xs font-medium text-stone-700 hover:text-stone-900">
                  +{otherQuestionItems.length} lower-priority question
                  {otherQuestionItems.length === 1 ? "" : "s"}
                </summary>
                <ol className="mt-2 list-decimal space-y-1.5 pl-5 text-xs text-stone-700">
                  {otherQuestionItems.map((item) => (
                    <li key={item.id}>{item.question}</li>
                  ))}
                </ol>
              </details>
            )}
          </div>
        </div>
      </div>

      <ReplyLoopPanel
        replyText={replyText}
        onChangeReplyText={onChangeReplyText}
        rulesOnly={rulesOnly}
        existingItems={items}
        onApplyUpdates={onApplyReplyUpdates}
      />
    </section>
  );
}
