"use client";

import { useState } from "react";
import { ArrowRight, FileText, Info, ListChecks } from "lucide-react";
import type { AnalysisEngine, Item, ItemStatus } from "@/lib/schema";
import {
  EditedByUserBadge,
  NeedsCheckBadge,
  StatusBadge,
} from "./StatusBadge";

interface StageReviewProps {
  requestText: string;
  items: Item[];
  engine: AnalysisEngine | null;
  fallbackReason: string | null;
  notice: string | null;
  onGoToPaste: () => void;
  onGoToBrief: () => void;
}

const GROUP_ORDER: { status: ItemStatus; title: string; emptyCopy: string }[] = [
  {
    status: "confirmed",
    title: "Confirmed",
    emptyCopy: "No confirmed items with verified quotes yet.",
  },
  {
    status: "unclear",
    title: "Unclear",
    emptyCopy: "No vague or unverified items flagged.",
  },
  {
    status: "missing",
    title: "Missing",
    emptyCopy: "All key project decisions appear addressed.",
  },
];

export function StageReview({
  requestText,
  items,
  engine,
  fallbackReason,
  notice,
  onGoToPaste,
  onGoToBrief,
}: StageReviewProps) {
  const [mobileTab, setMobileTab] = useState<"items" | "source">("items");

  if (!requestText.trim()) {
    return (
      <section className="mx-auto max-w-3xl rounded-xl border border-stone-200 bg-white p-6 text-center shadow-xs">
        <FileText className="mx-auto h-8 w-8 text-stone-400" aria-hidden="true" />
        <h2 className="mt-3 text-base font-semibold text-stone-900">
          No client request yet
        </h2>
        <p className="mt-1 text-sm text-stone-600">
          Paste a client request first so BriefReady can verify quotes and highlight missing decisions.
        </p>
        <button
          type="button"
          onClick={onGoToPaste}
          className="mt-4 inline-flex items-center gap-2 rounded-lg bg-stone-900 px-4 py-2 text-sm font-medium text-white hover:bg-stone-800"
        >
          Go to Paste
        </button>
      </section>
    );
  }

  const grouped: Record<ItemStatus, Item[]> = {
    confirmed: items.filter((item) => item.status === "confirmed"),
    unclear: items.filter((item) => item.status === "unclear"),
    missing: items.filter((item) => item.status === "missing"),
  };

  return (
    <section aria-labelledby="stage-review-heading" className="mx-auto max-w-6xl space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 id="stage-review-heading" className="text-lg font-semibold text-stone-900">
            2. Review evidence &amp; gaps
          </h2>
          <p className="text-sm text-stone-600">
            Every confirmed point is backed by an exact quote from the client&apos;s words.
          </p>
        </div>
        <button
          type="button"
          onClick={onGoToBrief}
          className="inline-flex items-center justify-center gap-2 rounded-lg bg-stone-900 px-4 py-2 text-sm font-semibold text-white hover:bg-stone-800"
        >
          <span>Continue to Brief</span>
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
            {fallbackReason ? ` — ${fallbackReason}` : " — Running deterministic rule checks without AI."}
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
          Review items ({items.length})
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
          Original text
        </button>
      </div>

      {/* Desktop split / Mobile tabbed layout */}
      <div className="grid gap-5 lg:grid-cols-12">
        {/* Left: Original Request */}
        <div
          className={`lg:col-span-5 ${
            mobileTab === "source" ? "block" : "hidden lg:block"
          }`}
        >
          <div className="rounded-xl border border-stone-200 bg-white p-4 shadow-xs lg:sticky lg:top-6">
            <div className="flex items-center justify-between border-b border-stone-200 pb-2.5">
              <h3 className="text-sm font-semibold text-stone-900">
                Original client request
              </h3>
              <span className="text-xs text-stone-500">
                {requestText.length.toLocaleString()} chars
              </span>
            </div>
            <div className="mt-3 max-h-[65vh] overflow-y-auto whitespace-pre-wrap break-words rounded-lg bg-stone-50 p-3.5 text-sm leading-relaxed text-stone-800">
              {requestText}
            </div>
          </div>
        </div>

        {/* Right: Grouped Items */}
        <div
          className={`space-y-4 lg:col-span-7 ${
            mobileTab === "items" ? "block" : "hidden lg:block"
          }`}
        >
          {items.length === 0 ? (
            <div className="rounded-xl border border-dashed border-stone-300 bg-white p-6 text-center text-sm text-stone-600">
              No extracted items yet. Click &ldquo;Review request&rdquo; on the Paste step once analysis is enabled.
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
                        <li
                          key={item.id}
                          className="rounded-lg border border-stone-200 bg-stone-50/60 p-3"
                        >
                          <div className="flex flex-wrap items-center gap-1.5">
                            <StatusBadge status={item.status} compact />
                            <span className="rounded-md bg-stone-200/70 px-2 py-0.5 text-[11px] font-medium uppercase tracking-wide text-stone-700">
                              {item.category}
                            </span>
                            {item.needsCheck && <NeedsCheckBadge />}
                            {item.source === "user" && <EditedByUserBadge />}
                          </div>
                          <p className="mt-2 text-sm font-medium text-stone-900">
                            {item.text}
                          </p>
                          {item.quote && (
                            <blockquote className="mt-2 border-l-2 border-stone-300 pl-2.5 text-xs italic text-stone-700">
                              &ldquo;{item.quote}&rdquo;
                            </blockquote>
                          )}
                          {item.reason && (
                            <p className="mt-1.5 text-xs text-stone-600">{item.reason}</p>
                          )}
                        </li>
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
