"use client";

import { useEffect, useRef } from "react";
import { Crosshair, MessageSquare, X } from "lucide-react";
import type { ClientMessage, Item } from "@/lib/schema";

interface SourceQuoteViewerProps {
  messages: ClientMessage[];
  activeItem: Item | null;
  onClearHighlight: () => void;
}

export function SourceQuoteViewer({
  messages,
  activeItem,
  onClearHighlight,
}: SourceQuoteViewerProps) {
  const markRef = useRef<HTMLElement | null>(null);
  const nonEmptyMessages = messages.filter((m) => m.text.trim().length > 0);
  const targetMessageId =
    activeItem?.messageId ?? nonEmptyMessages[0]?.id ?? null;

  const targetMsg = nonEmptyMessages.find((m) => m.id === targetMessageId) ?? null;

  const hasValidRange =
    activeItem !== null &&
    targetMsg !== null &&
    activeItem.source !== "user" &&
    activeItem.start !== null &&
    activeItem.end !== null &&
    activeItem.start >= 0 &&
    activeItem.end > activeItem.start &&
    activeItem.end <= targetMsg.text.length;

  useEffect(() => {
    if (!hasValidRange || !markRef.current) return;
    markRef.current.scrollIntoView({
      behavior: "smooth",
      block: "center",
      inline: "nearest",
    });
  }, [hasValidRange, activeItem?.id, activeItem?.start, activeItem?.end]);

  const totalChars = nonEmptyMessages.reduce((s, m) => s + m.text.length, 0);

  return (
    <div className="rounded-xl border border-stone-200 bg-white p-4 shadow-xs lg:sticky lg:top-6">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-stone-200 pb-2.5">
        <div className="flex items-center gap-2">
          <h3 className="text-sm font-semibold text-stone-900">
            Client messages ({nonEmptyMessages.length})
          </h3>
          {hasValidRange && (
            <span className="inline-flex items-center gap-1 rounded-full border border-blue-200 bg-blue-50 px-2 py-0.5 text-[11px] font-medium text-blue-900">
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
            {totalChars.toLocaleString()} chars
          </span>
        </div>
      </div>

      <div
        aria-live="polite"
        className="mt-3 max-h-[65vh] space-y-3 overflow-y-auto pr-0.5"
      >
        {nonEmptyMessages.map((msg) => {
          const isTarget = hasValidRange && msg.id === targetMessageId;
          const start =
            isTarget && activeItem?.start !== null ? activeItem!.start : 0;
          const end = isTarget && activeItem?.end !== null ? activeItem!.end : 0;

          return (
            <div
              key={msg.id}
              data-testid={`source-message-${msg.id}`}
              className={`rounded-lg border p-3 ${
                isTarget
                  ? "border-blue-400 bg-blue-50/30"
                  : "border-stone-200 bg-stone-50"
              }`}
            >
              <div className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-stone-700">
                <MessageSquare className="h-3.5 w-3.5 text-stone-500" aria-hidden="true" />
                <span>
                  {msg.label} • {msg.channel}
                </span>
              </div>
              <div className="whitespace-pre-wrap break-words text-sm leading-relaxed text-stone-800">
                {isTarget ? (
                  <>
                    <span>{msg.text.slice(0, start)}</span>
                    <mark
                      ref={markRef}
                      data-testid="evidence-lock-mark"
                      className={`rounded-sm px-0.5 font-medium ring-2 ${
                        activeItem?.status === "confirmed"
                          ? "bg-emerald-200/80 text-emerald-950 ring-emerald-500"
                          : "bg-amber-200/80 text-amber-950 ring-amber-500"
                      }`}
                    >
                      {msg.text.slice(start, end)}
                    </mark>
                    <span>{msg.text.slice(end)}</span>
                  </>
                ) : (
                  msg.text
                )}
              </div>
            </div>
          );
        })}
      </div>

      <p className="mt-2 text-xs text-stone-500">
        {hasValidRange && activeItem
          ? `Highlighting evidence in ${targetMsg?.label}: ${activeItem.text}`
          : "Hover or tap any requirement on the right to jump to its exact quote."}
      </p>
    </div>
  );
}
