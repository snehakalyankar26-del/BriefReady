"use client";

import { useState } from "react";
import { addFromQuote, type ManualKind } from "@/lib/evidence";
import type { ClientMessage, Item } from "@/lib/schema";

const KINDS: [ManualKind, string][] = [
  ["deliverable", "Deliverable"],
  ["feature", "Feature"],
  ["exclusion", "Exclusion (not wanted)"],
  ["date", "Date or deadline"],
  ["budget", "Budget"],
  ["revisions", "Revision rounds"],
  ["responsibility", "Who provides content"],
];

const field = "mt-1 w-full rounded-md border border-stone-300 bg-white px-2 py-1.5 text-sm text-stone-900";

export function AddMissedPoint({
  items,
  messages,
  onAdd,
}: {
  items: Item[];
  messages: ClientMessage[];
  onAdd: (items: Item[]) => void;
}) {
  const sources = messages.filter((m) => m.text.trim());
  const [messageId, setMessageId] = useState("");
  const [words, setWords] = useState("");
  const [kind, setKind] = useState<ManualKind>("feature");
  const [status, setStatus] = useState<{ error: boolean; text: string } | null>(null);

  function submit(event: React.FormEvent) {
    event.preventDefault();
    const message = sources.find((m) => m.id === messageId) ?? sources[0];
    const next = message && words.trim() ? addFromQuote(items, message, words, kind) : null;
    if (!next) {
      setStatus({ error: true, text: "Those words are not in that message. Copy them exactly." });
      return;
    }
    onAdd(next);
    setWords("");
    setStatus({ error: false, text: "Added with its quote." });
  }

  return (
    <details className="rounded-xl border border-stone-200 bg-white p-4">
      <summary className="cursor-pointer text-sm font-semibold text-stone-900">
        Add a point the review missed
      </summary>
      <form onSubmit={submit} className="mt-3 grid gap-2 sm:grid-cols-2">
        <label className="text-xs font-semibold text-stone-800">
          From message
          <select value={messageId} onChange={(e) => setMessageId(e.target.value)} className={field}>
            {sources.map((m) => (
              <option key={m.id} value={m.id}>
                {m.label} ({m.channel})
              </option>
            ))}
          </select>
        </label>
        <label className="text-xs font-semibold text-stone-800">
          What is it?
          <select value={kind} onChange={(e) => setKind(e.target.value as ManualKind)} className={field}>
            {KINDS.map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </label>
        <label className="text-xs font-semibold text-stone-800 sm:col-span-2">
          The client&apos;s exact words
          <input value={words} onChange={(e) => setWords(e.target.value)} className={field} />
        </label>
        <button type="submit" className="rounded-lg bg-stone-900 px-4 py-2 text-xs font-semibold text-white sm:justify-self-start">
          Add point
        </button>
        {status && (
          <p role={status.error ? "alert" : "status"} className={`self-center text-xs font-semibold ${status.error ? "text-rose-800" : "text-emerald-800"}`}>
            {status.text}
          </p>
        )}
      </form>
    </details>
  );
}
