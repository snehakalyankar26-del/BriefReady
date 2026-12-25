"use client";

import { useState } from "react";
import { AlertTriangle, ArrowRight, FileText, Info, ListChecks } from "lucide-react";
import type { AnalysisEngine, ClientMessage, Item, ItemStatus } from "@/lib/schema";
import { detectContradictions, resolveConflict } from "@/lib/contradictions";
import { hasCorrection } from "@/lib/lexicon";
import { StatusBadge } from "./StatusBadge";
import { AddMissedPoint } from "./AddMissedPoint";
import { ItemCard } from "./ItemCard";
import { SourceQuoteViewer } from "./SourceQuoteViewer";

interface StageReviewProps {
  messages: ClientMessage[];
  items: Item[];
  engine: AnalysisEngine | null;
  fallbackReason: string | null;
  notice: string | null;
  onUpdateItem: (updated: Item) => void;
  onReplaceItems: (items: Item[], label?: string) => void;
  onGoToPaste: () => void;
  onGoToBudgetTimeline: () => void;
  onRunReview?: () => void;
}

const GROUP_ORDER: { status: ItemStatus; title: string; emptyCopy: string }[] = [
  {
    status: "confirmed",
    title: "Confirmed",
    emptyCopy: "No confirmed items with verified quotes yet.",
  },
  {
    status: "assumed",
    title: "Assumed",
    emptyCopy: "No vague, tentative, or unverified items flagged.",
  },
  {
    status: "missing",
    title: "Missing",
    emptyCopy: "All key project decisions appear addressed.",
  },
];

export function StageReview({
  messages,
  items,
  engine,
  fallbackReason,
  notice,
  onUpdateItem,
  onReplaceItems,
  onGoToPaste,
  onGoToBudgetTimeline,
  onRunReview,
}: StageReviewProps) {
  const [mobileTab, setMobileTab] = useState<"items" | "source">("items");
  const [activeItemId, setActiveItemId] = useState<string | null>(null);

  const hasText = messages.some((m) => m.text.trim().length > 0);

  if (!hasText) {
    return (
      <section className="mx-auto max-w-3xl rounded-xl border border-stone-200 bg-white p-6 text-center shadow-xs">
        <FileText className="mx-auto h-8 w-8 text-stone-400" aria-hidden="true" />
        <h2 className="mt-3 text-base font-semibold text-stone-900">
          No client messages yet
        </h2>
        <p className="mt-1 text-sm text-stone-600">
          Paste client messages first so BriefReady can verify quotes and highlight missing decisions.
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

  const activeItem = items.find((i) => i.id === activeItemId) ?? null;
  const contradictions = detectContradictions(items);

  const grouped: Record<ItemStatus, Item[]> = {
    confirmed: items.filter((item) => item.status === "confirmed"),
    assumed: items.filter((item) => item.status === "assumed"),
    missing: items.filter((item) => item.status === "missing"),
  };

  // Only a suggestion: the message that says "actually …" is offered first.
  const isCorrection = (item: Item) =>
    hasCorrection(messages.find((m) => m.id === item.messageId)?.text ?? "");

  function handleLocateInSource(item: Item) {
    setActiveItemId(item.id);
    setMobileTab("source");
  }

  return (
    <section aria-labelledby="stage-review-heading" className="mx-auto max-w-6xl space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 id="stage-review-heading" className="text-lg font-semibold text-stone-900">
            2. Review requirements &amp; evidence
          </h2>
          <p className="text-sm text-stone-600">
            Every requirement is linked to the client message it came from. Hover or tap to highlight its quote.
          </p>
        </div>
        <button
          type="button"
          onClick={onGoToBudgetTimeline}
          className="inline-flex items-center justify-center gap-2 rounded-lg bg-stone-900 px-4 py-2 text-sm font-semibold text-white hover:bg-stone-800"
        >
          <span>Budget and timeline</span>
          <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>

      {engine === "rules" && (
        <div
          role="status"
          className="flex items-start gap-2.5 rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-950"
        >
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-amber-800" aria-hidden="true" />
          <div>
            <strong className="font-semibold">Rules-only review</strong>
            {fallbackReason
              ? ` — ${fallbackReason}`
              : " — Running deterministic rule checks without AI."}
          </div>
        </div>
      )}

      {notice && (
        <div
          role="status"
          className="flex items-start gap-2.5 rounded-xl border border-stone-300 bg-stone-100 px-4 py-3 text-sm text-stone-800"
        >
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-stone-700" aria-hidden="true" />
          <span>{notice}</span>
        </div>
      )}

      {contradictions.length > 0 && (
        <div
          data-testid="contradictions-panel"
          role="region"
          aria-label="Contradictions detected"
          className="rounded-xl border border-rose-300 bg-rose-50/80 p-4 text-sm text-rose-950"
        >
          <div className="flex items-center gap-2 font-semibold">
            <AlertTriangle className="h-4 w-4 shrink-0 text-rose-700" aria-hidden="true" />
            <span>
              {contradictions.length} Contradiction{contradictions.length === 1 ? "" : "s"} detected across messages
            </span>
          </div>
          <ul className="mt-2.5 space-y-2">
            {contradictions.map((c) => (
              <li
                key={c.id}
                className="rounded-lg border border-rose-200 bg-white p-3 text-xs"
              >
                <p className="font-semibold text-rose-950">
                  {c.topic}: <span className="font-normal text-stone-800">{c.summary}</span>
                </p>
                <p className="mt-1 font-medium text-stone-900">
                  Clarifying question: {c.clarifyingQuestion}
                </p>
                <div className="mt-2 flex flex-col gap-1.5 sm:flex-row sm:flex-wrap">
                  {[
                    [c.itemA, c.itemB],
                    [c.itemB, c.itemA],
                  ].map(([keep, drop]) => (
                    <button
                      key={keep.id}
                      type="button"
                      onClick={() =>
                        onReplaceItems(
                          resolveConflict(items, keep.id, drop.id),
                          "Settled a contradiction"
                        )
                      }
                      className="rounded-md border border-stone-300 bg-white px-2.5 py-1.5 text-left text-xs font-semibold text-stone-900 hover:bg-stone-100"
                    >
                      Keep “{keep.quote ?? keep.text}”
                      {isCorrection(keep) && !isCorrection(drop) && (
                        <span className="font-normal text-emerald-800"> · worded as a correction</span>
                      )}
                    </button>
                  ))}
                </div>
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* Mobile tab switcher */}
      <div
        role="tablist"
        aria-label="Review view"
        className="grid grid-cols-2 gap-1 rounded-lg border border-stone-200 bg-stone-100 p-1 lg:hidden"
      >
        <button
          type="button"
          role="tab"
          aria-selected={mobileTab === "items"}
          onClick={() => setMobileTab("items")}
          className={`flex items-center justify-center gap-1.5 rounded-md px-3 py-2 text-xs font-semibold transition-colors ${
            mobileTab === "items"
              ? "bg-white text-stone-900 shadow-xs"
              : "text-stone-600 hover:text-stone-900"
          }`}
        >
          <ListChecks className="h-3.5 w-3.5" aria-hidden="true" />
          Requirements ({items.length})
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={mobileTab === "source"}
          onClick={() => setMobileTab("source")}
          className={`flex items-center justify-center gap-1.5 rounded-md px-3 py-2 text-xs font-semibold transition-colors ${
            mobileTab === "source"
              ? "bg-white text-stone-900 shadow-xs"
              : "text-stone-600 hover:text-stone-900"
          }`}
        >
          <FileText className="h-3.5 w-3.5" aria-hidden="true" />
          Client messages
        </button>
      </div>

      {/* Desktop split / Mobile tabbed layout */}
      <div className="grid gap-5 lg:grid-cols-12">
        <div
          className={`lg:col-span-5 ${
            mobileTab === "source" ? "block" : "hidden lg:block"
          }`}
        >
          <SourceQuoteViewer
            messages={messages}
            activeItem={activeItem}
            onClearHighlight={() => setActiveItemId(null)}
          />
        </div>

        <div
          className={`space-y-4 lg:col-span-7 ${
            mobileTab === "items" ? "block" : "hidden lg:block"
          }`}
        >
          <AddMissedPoint items={items} messages={messages} onAdd={onReplaceItems} />

          {items.length === 0 ? (
            <div className="rounded-xl border border-dashed border-stone-300 bg-white p-6 text-center text-sm text-stone-600">
              <p>No extracted items yet for these messages.</p>
              {onRunReview && (
                <button
                  type="button"
                  onClick={onRunReview}
                  className="mt-3 inline-flex items-center gap-2 rounded-lg bg-stone-900 px-4 py-2 text-xs font-semibold text-white hover:bg-stone-800"
                >
                  Review messages now
                </button>
              )}
            </div>
          ) : (
            GROUP_ORDER.map(({ status, title, emptyCopy }) => {
              const groupItems = grouped[status];
              return (
                <div
                  key={status}
                  className="rounded-xl border border-stone-200 bg-white p-4 shadow-xs"
                >
                  <div className="flex items-center justify-between border-b border-stone-100 pb-2.5">
                    <div className="flex items-center gap-2">
                      <StatusBadge status={status} />
                      <h3 className="text-sm font-semibold text-stone-900">{title}</h3>
                    </div>
                    <span className="rounded-full bg-stone-100 px-2 py-0.5 text-xs font-semibold text-stone-700">
                      {groupItems.length}
                    </span>
                  </div>

                  {groupItems.length === 0 ? (
                    <p className="mt-3 text-xs text-stone-500">{emptyCopy}</p>
                  ) : (
                    <ul className="mt-3 space-y-2.5">
                      {groupItems.map((item) => (
                        <ItemCard
                          key={item.id}
                          item={item}
                          isHighlighted={item.id === activeItemId}
                          onHighlight={(it) => setActiveItemId(it.id)}
                          onLocateInSource={handleLocateInSource}
                          onUpdateItem={onUpdateItem}
                        />
                      ))}
                    </ul>
                  )}
                </div>
              );
            })
          )}
        </div>
      </div>
    </section>
  );
}
