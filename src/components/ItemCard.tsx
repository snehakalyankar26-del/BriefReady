"use client";

import { useState } from "react";
import { Check, Crosshair, MessageSquare, Pencil, X } from "lucide-react";
import type { Item, ItemStatus } from "@/lib/schema";
import {
  EditedByUserBadge,
  NeedsCheckBadge,
  StatusBadge,
} from "./StatusBadge";

interface ItemCardProps {
  item: Item;
  isHighlighted?: boolean;
  onHighlight?: (item: Item) => void;
  onLocateInSource?: (item: Item) => void;
  onUpdateItem: (updated: Item) => void;
}

export function ItemCard({
  item,
  isHighlighted = false,
  onHighlight,
  onLocateInSource,
  onUpdateItem,
}: ItemCardProps) {
  const [isEditing, setIsEditing] = useState(false);
  const [draftText, setDraftText] = useState(item.text);
  const [draftStatus, setDraftStatus] = useState<ItemStatus>(item.status);

  const hasQuote = Boolean(
    item.quote && item.start !== null && item.end !== null
  );

  function startEdit() {
    setDraftText(item.text);
    setDraftStatus(item.status);
    setIsEditing(true);
  }

  function cancelEdit() {
    setIsEditing(false);
    setDraftText(item.text);
    setDraftStatus(item.status);
  }

  function saveEdit(e: React.FormEvent) {
    e.preventDefault();
    const cleaned = draftText.trim();
    if (!cleaned) return;

    onUpdateItem({
      ...item,
      text: cleaned,
      status: draftStatus,
      source: "user",
      originalQuote: item.originalQuote ?? item.quote ?? undefined,
      originalMessageLabel: item.originalMessageLabel ?? item.messageLabel,
      quote: null,
      start: null,
      end: null,
      needsCheck: false,
      reason: "Updated manually by you.",
      question: draftStatus === "confirmed" ? "" : item.question,
    });
    setIsEditing(false);
  }

  return (
    <li
      onMouseEnter={() => {
        if (hasQuote && onHighlight) onHighlight(item);
      }}
      onClick={() => {
        if (hasQuote && onHighlight && !isEditing) onHighlight(item);
      }}
      className={`rounded-lg border p-3 transition-colors ${
        isHighlighted
          ? "border-blue-600 bg-blue-50/50 ring-1 ring-blue-600"
          : "border-stone-200 bg-stone-50/60"
      } ${hasQuote && onHighlight ? "cursor-pointer" : ""}`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          <StatusBadge status={item.status} compact />
          <span className="rounded-md bg-stone-200/70 px-2 py-0.5 text-[11px] font-medium uppercase tracking-wide text-stone-700">
            {item.category}
          </span>
          {item.messageLabel && item.source !== "user" && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                if (hasQuote && onLocateInSource) onLocateInSource(item);
              }}
              className="inline-flex items-center gap-1 rounded-md border border-stone-300 bg-white px-2 py-0.5 text-[11px] font-medium text-stone-700 hover:border-blue-400 hover:text-blue-900"
            >
              <MessageSquare className="h-3 w-3" aria-hidden="true" />
              <span>{item.messageLabel}</span>
            </button>
          )}
          {item.needsCheck && <NeedsCheckBadge />}
          {item.source === "user" && <EditedByUserBadge />}
        </div>

        {!isEditing && (
          <div className="flex items-center gap-1.5">
            {item.status === "assumed" && hasQuote && !item.supersededBy && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onUpdateItem({
                    ...item,
                    status: "confirmed",
                    confirmedByUser: true,
                    question: "",
                    reason: "You confirmed this with the client.",
                  });
                }}
                aria-label={`Confirm item: ${item.text}`}
                className="inline-flex items-center gap-1 rounded-md border border-emerald-300 bg-emerald-50 px-2 py-1 text-xs font-medium text-emerald-900 hover:bg-emerald-100"
              >
                <Check className="h-3 w-3" aria-hidden="true" />
                <span>Confirm</span>
              </button>
            )}
            {hasQuote && onLocateInSource && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onLocateInSource(item);
                }}
                aria-label={`Locate quote for: ${item.text}`}
                className="inline-flex items-center gap-1 rounded-md border border-blue-200 bg-blue-50 px-2 py-1 text-xs font-medium text-blue-900 hover:bg-blue-100"
              >
                <Crosshair className="h-3 w-3" aria-hidden="true" />
                <span>Locate</span>
              </button>
            )}
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                startEdit();
              }}
              aria-label={`Edit item: ${item.text}`}
              className="inline-flex items-center gap-1 rounded-md border border-stone-300 bg-white px-2 py-1 text-xs font-medium text-stone-700 hover:bg-stone-100"
            >
              <Pencil className="h-3 w-3" aria-hidden="true" />
              <span>Edit</span>
            </button>
          </div>
        )}
      </div>

      {isEditing ? (
        <form
          onSubmit={saveEdit}
          onClick={(e) => e.stopPropagation()}
          className="mt-2.5 space-y-2.5 rounded-md border border-stone-300 bg-white p-2.5"
        >
          <div>
            <label
              htmlFor={`edit-text-${item.id}`}
              className="block text-xs font-medium text-stone-700"
            >
              Item wording (marked as Edited by you)
            </label>
            <input
              id={`edit-text-${item.id}`}
              type="text"
              value={draftText}
              onChange={(e) => setDraftText(e.target.value)}
              className="mt-1 w-full rounded-md border border-stone-300 px-2.5 py-1.5 text-sm text-stone-900"
              required
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <label className="flex items-center gap-2 text-xs font-medium text-stone-700">
              <span>Status:</span>
              <select
                value={draftStatus}
                onChange={(e) => setDraftStatus(e.target.value as ItemStatus)}
                className="rounded-md border border-stone-300 bg-white px-2 py-1 text-xs text-stone-900"
              >
                <option value="confirmed">Confirmed</option>
                <option value="assumed">Assumed</option>
                <option value="missing">Missing</option>
              </select>
            </label>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={cancelEdit}
                className="inline-flex items-center gap-1 rounded-md border border-stone-300 bg-white px-2.5 py-1 text-xs font-medium text-stone-700 hover:bg-stone-50"
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Cancel</span>
              </button>
              <button
                type="submit"
                className="inline-flex items-center gap-1 rounded-md bg-stone-900 px-2.5 py-1 text-xs font-semibold text-white hover:bg-stone-800"
              >
                <Check className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Save</span>
              </button>
            </div>
          </div>
        </form>
      ) : (
        <>
          <p className="mt-2 text-sm font-medium text-stone-900">{item.text}</p>

          {item.quote && item.source !== "user" && (
            <blockquote className="mt-2 border-l-2 border-stone-300 pl-2.5 text-xs italic text-stone-700">
              &ldquo;{item.quote}&rdquo;
            </blockquote>
          )}

          {item.originalQuote && (
            <p className="mt-2 border-l-2 border-stone-300 pl-2.5 text-xs text-stone-700">
              Original client wording
              {item.originalMessageLabel ? ` (${item.originalMessageLabel})` : ""}:{" "}
              <q>{item.originalQuote}</q>
            </p>
          )}

          {item.supersededBy && (
            <p className="mt-1.5 text-xs font-semibold text-stone-800">Replaced by a later correction</p>
          )}

          {item.reason && (
            <p className="mt-1.5 text-xs text-stone-600">{item.reason}</p>
          )}

          {item.status !== "confirmed" && item.question && (
            <p className="mt-1.5 text-xs font-medium text-stone-800">
              Ask client: {item.question}
            </p>
          )}
        </>
      )}
    </li>
  );
}
