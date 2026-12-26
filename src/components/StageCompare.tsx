"use client";

import { useState } from "react";
import { analyze } from "@/lib/analyze-client";
import {
  applyApprovedChanges,
  compareChange,
  compareItems,
  diffLines,
  type ChangeKind,
  type DiffRow,
} from "@/lib/compare";
import { JUDGE_DEMO_CHANGE } from "@/lib/samples";
import {
  MAX_INPUT_CHARS,
  type BriefVersion,
  type ChangeRequest,
  type ClientMessage,
  type Item,
} from "@/lib/schema";
import { StatusBadge } from "./StatusBadge";

interface StageCompareProps {
  items: Item[];
  briefMarkdown: string;
  versions: BriefVersion[];
  changeRequests: ChangeRequest[];
  onSaveVersion: (label: string) => void;
  onApply: (nextItems: Item[], source: ClientMessage, changeRequestId: string | null) => void;
  onGoToPaste: () => void;
  onGoToPlan?: () => void;
}

const KIND_META: Record<ChangeKind, { label: string; mark: string; className: string }> = {
  added: { label: "Added", mark: "+", className: "border-emerald-500 bg-emerald-50" },
  removed: { label: "Removed", mark: "−", className: "border-rose-500 bg-rose-50" },
  edited: { label: "Edited", mark: "~", className: "border-blue-500 bg-blue-50" },
  status: { label: "Status changed", mark: "⇄", className: "border-amber-500 bg-amber-50" },
  unchanged: { label: "Unchanged", mark: "=", className: "border-stone-200 bg-white" },
};

const STATUS_LABEL = { confirmed: "Confirmed", assumed: "Assumed", missing: "Missing" };

const CURRENT = "current";

const newSourceId = () => `change-${Date.now()}`;

const button =
  "rounded-lg border border-stone-300 bg-white px-3 py-2 text-xs font-semibold text-stone-800 hover:bg-stone-50 disabled:opacity-50";
const primary =
  "rounded-lg bg-stone-900 px-4 py-2 text-xs font-semibold text-white hover:bg-stone-800 disabled:bg-stone-300 disabled:text-stone-600";
const field =
  "mt-1 w-full rounded-md border border-stone-300 bg-white px-2.5 py-2 text-sm text-stone-900";

function Side({ item, title, removed }: { item: Item | null; title: string; removed?: boolean }) {
  return (
    <div className="min-w-0 rounded-md border border-stone-200 bg-white p-2.5 text-xs">
      <p className="font-semibold uppercase tracking-wide text-stone-600">{title}</p>
      {item ? (
        <>
          <div className="mt-1">
            <StatusBadge status={item.status} compact />
          </div>
          <p className={`mt-1 break-words text-sm text-stone-900 ${removed ? "line-through" : ""}`}>
            {item.text}
          </p>
          {item.quote ? (
            <p className="mt-1 break-words text-stone-700">
              Source{item.messageLabel ? ` (${item.messageLabel})` : ""}: <q>{item.quote}</q>
            </p>
          ) : item.originalQuote ? (
            <p className="mt-1 break-words text-stone-700">
              Edited by you. Client originally wrote: <q>{item.originalQuote}</q>
            </p>
          ) : (
            <p className="mt-1 text-stone-600">
              {item.status === "missing" ? "Not stated by the client." : "No client quote."}
            </p>
          )}
        </>
      ) : (
        <p className="mt-1 italic text-stone-600">Not present</p>
      )}
    </div>
  );
}

function Row({
  row,
  beforeTitle,
  afterTitle,
  approval,
}: {
  row: DiffRow;
  beforeTitle: string;
  afterTitle: string;
  approval?: { checked: boolean; toggle: () => void };
}) {
  const meta = KIND_META[row.kind];
  return (
    <li data-testid={`diff-${row.kind}`} className={`rounded-lg border-l-4 border p-3 ${meta.className}`}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs font-bold text-stone-900">
          <span aria-hidden="true">{meta.mark} </span>
          {meta.label}
          {row.kind === "status" &&
            `: ${STATUS_LABEL[row.before!.status]} → ${STATUS_LABEL[row.after!.status]}`}
          {row.kind === "status" && row.wordingChanged ? " (wording also edited)" : ""}
        </p>
        {approval && row.kind !== "unchanged" && (
          <label className="inline-flex cursor-pointer items-center gap-2 rounded-md border border-stone-400 bg-white px-2.5 py-1.5 text-xs font-semibold text-stone-900">
            <input type="checkbox" checked={approval.checked} onChange={approval.toggle} />
            Approve
            <span className="sr-only"> change: {row.after?.text ?? row.before?.text}</span>
          </label>
        )}
      </div>
      {row.note && <p className="mt-2 text-xs font-semibold text-amber-900">{row.note}</p>}
      <div className="mt-2 grid gap-2 md:grid-cols-2">
        <Side item={row.before} title={beforeTitle} removed={row.kind === "removed"} />
        <Side item={row.after} title={afterTitle} />
      </div>
    </li>
  );
}

export function StageCompare({
  items,
  briefMarkdown,
  versions,
  changeRequests,
  onSaveVersion,
  onApply,
  onGoToPaste,
  onGoToPlan,
}: StageCompareProps) {
  const [mode, setMode] = useState<"versions" | "change">("change");
  const [leftId, setLeftId] = useState("");
  const [rightId, setRightId] = useState(CURRENT);
  const [baseId, setBaseId] = useState(CURRENT);
  const [requestId, setRequestId] = useState("");
  const [changeText, setChangeText] = useState("");
  const [versionName, setVersionName] = useState("");
  const [showUnchanged, setShowUnchanged] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [result, setResult] = useState<{ rows: DiffRow[]; source: ClientMessage } | null>(null);
  const [approved, setApproved] = useState<Set<string>>(new Set());

  if (items.length === 0) {
    return (
      <section className="mx-auto max-w-3xl rounded-xl border border-stone-200 bg-white p-6 text-center">
        <h2 className="text-base font-semibold text-stone-900">Nothing to compare yet</h2>
        <p className="mt-1 text-sm text-stone-600">Review some client messages first.</p>
        <button type="button" onClick={onGoToPaste} className={`mt-4 ${primary}`}>
          Go to Paste messages
        </button>
      </section>
    );
  }

  const pick = (id: string) =>
    id === CURRENT
      ? { name: "Current brief", items, brief: briefMarkdown }
      : (() => {
          const v = versions.find((x) => x.id === id) ?? versions[0];
          return v
            ? { name: `v${v.versionNumber} — ${v.label}`, items: v.items, brief: v.briefMarkdown }
            : { name: "Current brief", items, brief: briefMarkdown };
        })();

  const left = pick(leftId || versions[0]?.id || CURRENT);
  const right = pick(rightId);
  const base = pick(baseId);
  const versionRows = compareItems(left.items, right.items);
  const rows = mode === "versions" ? versionRows : result?.rows ?? [];
  const changed = rows.filter((r) => r.kind !== "unchanged");
  const visible = showUnchanged ? rows : changed;
  const canApprove = mode === "change" && baseId === CURRENT;
  const pending = changeRequests.filter((c) => c.status === "pending");

  function resetResult() {
    setResult(null);
    setApproved(new Set());
    setError(null);
    setNotice(null);
  }

  async function handleCompareChange() {
    resetResult();
    const request = pending.find((c) => c.id === requestId);
    const text = request ? request.description : changeText;
    if (!text.trim()) {
      setError("Paste the client's change request first.");
      return;
    }
    if (text.length > MAX_INPUT_CHARS) {
      setError(`Change request is over the ${MAX_INPUT_CHARS.toLocaleString()} character limit.`);
      return;
    }
    const source: ClientMessage = {
      id: newSourceId(),
      label: request ? `Change request from ${request.requestedBy}` : "Change request",
      channel: "Chat",
      text,
    };
    const outcome = await analyze({ messages: [source], rulesOnly: true, mode: "reply" });
    if (!outcome.ok) {
      setError(outcome.error);
      return;
    }
    let incoming = outcome.data.items;
    if (incoming.length === 0 && request) {
      // Keep the request traceable even when the rules cannot classify it.
      incoming = [
        {
          id: request.id,
          category: request.category,
          text: request.title,
          status: "assumed",
          quote: text.trim(),
          source: "reply",
          start: text.indexOf(text.trim()),
          end: text.indexOf(text.trim()) + text.trim().length,
          reason: "Logged change request. The offline rules could not classify it.",
          question: `Can you confirm: "${request.title}"?`,
          impact: "high",
          messageId: source.id,
          messageLabel: source.label,
        },
      ];
    }
    setResult({ rows: compareChange(base.items, incoming), source });
  }

  function toggle(key: string) {
    setApproved((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  }

  function handleApply() {
    if (!result || approved.size === 0) return;
    const count = approved.size;
    onApply(applyApprovedChanges(items, result.rows, approved), result.source, requestId || null);
    resetResult();
    setChangeText("");
    setRequestId("");
    setNotice(`Applied ${count} approved change${count === 1 ? "" : "s"} and saved a new version.`);
  }

  const versionOptions = (
    <>
      <option value={CURRENT}>Current brief</option>
      {[...versions].reverse().map((v) => (
        <option key={v.id} value={v.id}>
          v{v.versionNumber} — {v.label}
        </option>
      ))}
    </>
  );

  return (
    <section aria-labelledby="compare-heading" className="mx-auto max-w-5xl space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 id="compare-heading" className="text-lg font-semibold text-stone-900">
            4. Compare changes
          </h2>
          <p className="text-sm text-stone-600">
            See what differs, with the client&apos;s own words. Nothing updates the brief until you approve it.
          </p>
        </div>
        {onGoToPlan && (
          <button type="button" onClick={onGoToPlan} className={primary}>
            Next: Plan &amp; sign-off →
          </button>
        )}
      </div>

      <div className="rounded-xl border border-stone-200 bg-white p-4">
        <form
          className="flex flex-col gap-2 sm:flex-row sm:items-end"
          onSubmit={(e) => {
            e.preventDefault();
            onSaveVersion(versionName.trim() || "Saved by you");
            setVersionName("");
            setNotice("Version saved.");
          }}
        >
          <label className="flex-1 text-xs font-semibold text-stone-800">
            Save the current brief as a version
            <input
              value={versionName}
              onChange={(e) => setVersionName(e.target.value)}
              maxLength={80}
              placeholder="e.g. Agreed on call"
              className={field}
            />
          </label>
          <button type="submit" className={button}>
            Save version
          </button>
        </form>
      </div>

      <div className="rounded-xl border border-stone-200 bg-white p-4">
        <div className="flex flex-wrap gap-2" role="group" aria-label="What to compare">
          {(
            [
              ["change", "Change request vs version"],
              ["versions", "Two versions"],
            ] as const
          ).map(([value, label]) => (
            <button
              key={value}
              type="button"
              aria-pressed={mode === value}
              onClick={() => {
                setMode(value);
                resetResult();
              }}
              className={mode === value ? primary : button}
            >
              {label}
            </button>
          ))}
        </div>

        {mode === "versions" ? (
          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            <label className="text-xs font-semibold text-stone-800">
              Older
              <select value={leftId || versions[0]?.id || CURRENT} onChange={(e) => setLeftId(e.target.value)} className={field}>
                {versionOptions}
              </select>
            </label>
            <label className="text-xs font-semibold text-stone-800">
              Newer
              <select value={rightId} onChange={(e) => setRightId(e.target.value)} className={field}>
                {versionOptions}
              </select>
            </label>
          </div>
        ) : (
          <div className="mt-3 space-y-3">
            <label className="block text-xs font-semibold text-stone-800">
              Compare against
              <select
                value={baseId}
                onChange={(e) => {
                  setBaseId(e.target.value);
                  resetResult();
                }}
                className={field}
              >
                {versionOptions}
              </select>
            </label>
            {pending.length > 0 && (
              <label className="block text-xs font-semibold text-stone-800">
                Logged change request
                <select
                  value={requestId}
                  onChange={(e) => {
                    setRequestId(e.target.value);
                    resetResult();
                  }}
                  className={field}
                >
                  <option value="">None — paste a message below</option>
                  {pending.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.title}
                    </option>
                  ))}
                </select>
              </label>
            )}
            {!requestId && (
              <label className="block text-xs font-semibold text-stone-800">
                Client&apos;s change request
                <textarea
                  id="change-request-text"
                  rows={4}
                  value={changeText}
                  onChange={(e) => {
                    setChangeText(e.target.value);
                    resetResult();
                  }}
                  placeholder="Example: Actually we need a blog now. Budget is $3,200. 3 rounds of revisions."
                  className={field}
                />
                <span className="font-normal text-stone-600">
                  {changeText.length.toLocaleString()} / {MAX_INPUT_CHARS.toLocaleString()} characters · read on this device
                </span>
              </label>
            )}
            <div className="flex flex-wrap gap-2">
              <button type="button" onClick={() => void handleCompareChange()} className={primary}>
                Show differences
              </button>
              <button
                type="button"
                className={button}
                onClick={() => {
                  setRequestId("");
                  setChangeText(JUDGE_DEMO_CHANGE);
                  resetResult();
                }}
              >
                Use sample change
              </button>
            </div>
          </div>
        )}
      </div>

      {error && (
        <p role="alert" className="rounded-lg border border-rose-300 bg-rose-50 p-3 text-sm text-rose-950">
          {error}
        </p>
      )}
      {notice && (
        <p role="status" className="rounded-lg border border-emerald-300 bg-emerald-50 p-3 text-sm text-emerald-950">
          {notice}
        </p>
      )}

      {(mode === "versions" || result) && (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-sm font-semibold text-stone-900" data-testid="diff-summary">
              {changed.length} difference{changed.length === 1 ? "" : "s"}
            </p>
            <label className="inline-flex items-center gap-2 text-xs text-stone-700">
              <input type="checkbox" checked={showUnchanged} onChange={(e) => setShowUnchanged(e.target.checked)} />
              Show unchanged ({rows.length - changed.length})
            </label>
          </div>

          {mode === "change" && !canApprove && (
            <p className="rounded-lg border border-amber-300 bg-amber-50 p-3 text-xs text-amber-950">
              You are comparing against an older version. Choose “Current brief” to approve changes.
            </p>
          )}

          <ul className="space-y-2.5">
            {visible.map((row) => (
              <Row
                key={row.key}
                row={row}
                beforeTitle={mode === "versions" ? left.name : base.name}
                afterTitle={mode === "versions" ? right.name : "Change request"}
                approval={canApprove ? { checked: approved.has(row.key), toggle: () => toggle(row.key) } : undefined}
              />
            ))}
          </ul>

          {canApprove && changed.length > 0 && (
            <div className="flex flex-wrap gap-2">
              <button type="button" onClick={handleApply} disabled={approved.size === 0} className={primary}>
                Apply approved ({approved.size})
              </button>
              <button type="button" onClick={resetResult} className={button}>
                Discard
              </button>
            </div>
          )}

          {mode === "versions" && left.brief !== right.brief && (
            <details className="rounded-xl border border-stone-200 bg-white p-3">
              <summary className="cursor-pointer text-sm font-semibold text-stone-900">
                Brief text, line by line
              </summary>
              <ol className="mt-2 space-y-0.5 font-mono text-xs">
                {diffLines(left.brief, right.brief).map((line, i) => (
                  <li
                    key={i}
                    className={`whitespace-pre-wrap break-words px-2 py-0.5 ${
                      line.type === "added"
                        ? "bg-emerald-100 text-emerald-950"
                        : line.type === "removed"
                        ? "bg-rose-100 text-rose-950"
                        : "text-stone-700"
                    }`}
                  >
                    {line.type === "added" ? "Added + " : line.type === "removed" ? "Removed − " : ""}
                    {line.text || " "}
                  </li>
                ))}
              </ol>
            </details>
          )}
        </div>
      )}
    </section>
  );
}
