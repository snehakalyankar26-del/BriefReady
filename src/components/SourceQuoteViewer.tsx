"use client";

import { useEffect, useRef } from "react";
import { Crosshair, X } from "lucide-react";
import type { Item } from "@/lib/schema";

interface SourceQuoteViewerProps {
  requestText: string;
  activeItem: Item | null;
  onClearHighlight: () => void;
}

export function SourceQuoteViewer({
  requestText,
  activeItem,
  onClearHighlight,
}: SourceQuoteViewerProps) {
  const markRef = useRef<HTMLElement | null>(null);

  const hasValidRange =
    activeItem !== null &&
    activeItem.source !== "user" &&
    activeItem.start !== null &&
    activeItem.end !== null &&
    activeItem.start >= 0 &&
    activeItem.end > activeItem.start &&
    activeItem.end <= requestText.length;

  useEffect(() => {
    if (!hasValidRange || !markRef.current) return;
    markRef.current.scrollIntoView({
      behavior: "smooth",
      block: "center",
      inline: "nearest",
    });
  }, [hasValidRange, activeItem?.id, activeItem?.start, activeItem?.end]);

  const start = hasValidRange && activeItem?.start !== null ? activeItem!.start : 0;
  const end = hasValidRange && activeItem?.end !== null ? activeItem!.end : 0;

  return (
    <div className="rounded-xl border border-stone-200 bg-white p-4 shadow-xs lg:sticky lg:top-6">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-stone-200 pb-2.5">
        <div className="flex items-center gap-2">
          <h3 className="text-sm font-semibold text-stone-900">
            Original client request
          </h3>
          {hasValidRange && (
            <span className="inline-flex items-center gap-1 rounded-full bg-blue-50 px-2 py-0.5 text-[11px] font-medium text-blue-900 border border-blue-200">
              <Crosshair className="h-3 w-3" aria-hidden="true" />
              Evidence Lock
            </span>
          )}
        </div>

        <div className="flex items-center gap-2">
          {hasValidRange && (
            <button
              type="button"
              onClick={onClearHighlight}
              className="inline-flex items-center gap-1 rounded-md border border-stone-300 bg-white px-2 py-0.5 text-[11px] font-medium text-stone-700 hover:bg-stone-50"
            >
              <X className="h-3 w-3" aria-hidden="true" />
              Clear
            </button>
          )}
          <span className="text-xs text-stone-500">
            {requestText.length.toLocaleString()} chars
          </span>
        </div>
      </div>

      <div
        aria-live="polite"
        className="mt-3 max-h-[65vh] overflow-y-auto whitespace-pre-wrap break-words rounded-lg bg-stone-50 p-3.5 text-sm leading-relaxed text-stone-800"
      >
        {hasValidRange ? (
          <>
            <span>{requestText.slice(0, start)}</span>
            <mark
              ref={markRef}
              data-testid="evidence-lock-mark"
              className={`rounded-sm px-0.5 font-medium ring-2 ${
                activeItem?.status === "confirmed"
                  ? "bg-emerald-200/80 text-emerald-950 ring-emerald-500"
                  : "bg-amber-200/80 text-amber-950 ring-amber-500"
              }`}
            >
              {requestText.slice(start, end)}
            </mark>
            <span>{requestText.slice(end)}</span>
          </>
        ) : (
          requestText
        )}
      </div>

      <p className="mt-2 text-xs text-stone-500">
        {hasValidRange && activeItem
          ? `Highlighting evidence for: ${activeItem.text}`
          : "Hover or tap any quoted item on the right to lock onto its exact quote here."}
      </p>
    </div>
  );
}
