"use client";

import { useState } from "react";
import {
  Check,
  FileDiff,
  History,
  PlusCircle,
  RotateCcw,
  X,
} from "lucide-react";
import type { BriefVersion, ChangeRequest, ItemCategory } from "@/lib/schema";
import { summarizeVersionDiff } from "@/lib/versions";

interface VersionHistoryPanelProps {
  versions: BriefVersion[];
  changeRequests: ChangeRequest[];
  onCreateChangeRequest: (input: {
    title: string;
    description: string;
    category: ItemCategory;
    impactSummary: string;
    requestedBy: string;
  }) => void;
  onAcceptChangeRequest: (id: string) => void;
  onRejectChangeRequest: (id: string) => void;
  onRestoreVersion: (versionId: string) => void;
}

export function VersionHistoryPanel({
  versions,
  changeRequests,
  onCreateChangeRequest,
  onAcceptChangeRequest,
  onRejectChangeRequest,
  onRestoreVersion,
}: VersionHistoryPanelProps) {
  const [showForm, setShowForm] = useState(false);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [category, setCategory] = useState<ItemCategory>("deliverable");
  const [impactSummary, setImpactSummary] = useState("");
  const [requestedBy, setRequestedBy] = useState("Client");
  const [previewVersionId, setPreviewVersionId] = useState<string | null>(null);

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!title.trim() || !description.trim()) return;
    onCreateChangeRequest({
      title: title.trim(),
      description: description.trim(),
      category,
      impactSummary: impactSummary.trim(),
      requestedBy: requestedBy.trim() || "Client",
    });
    setTitle("");
    setDescription("");
    setImpactSummary("");
    setShowForm(false);
  }

  const orderedVersions = [...versions].reverse();

  return (
    <div className="grid gap-5 lg:grid-cols-2">
      {/* Change Requests */}
      <section
        aria-labelledby="change-requests-heading"
        className="rounded-xl border border-stone-200 bg-white p-4 shadow-xs sm:p-5"
      >
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-stone-200 pb-3">
          <div>
            <h3
              id="change-requests-heading"
              className="flex items-center gap-2 text-sm font-semibold text-stone-900"
            >
              <FileDiff className="h-4 w-4 text-blue-700" aria-hidden="true" />
              <span>Change requests ({changeRequests.length})</span>
            </h3>
            <p className="mt-0.5 text-xs text-stone-600">
              Log post-brief scope, budget, or timeline changes. Only accepted requests create a new version.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setShowForm((v) => !v)}
            className="inline-flex items-center gap-1 rounded-lg border border-stone-300 bg-white px-3 py-1.5 text-xs font-semibold text-stone-800 hover:bg-stone-50"
          >
            <PlusCircle className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{showForm ? "Cancel" : "Log change request"}</span>
          </button>
        </div>

        {showForm && (
          <form
            onSubmit={handleSubmit}
            className="mt-3 space-y-2.5 rounded-lg border border-stone-200 bg-stone-50 p-3"
          >
            <div>
              <label
                htmlFor="cr-title"
                className="block text-xs font-semibold text-stone-800"
              >
                Change title *
              </label>
              <input
                id="cr-title"
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Add multilingual menu toggle"
                className="mt-1 w-full rounded-md border border-stone-300 bg-white px-2.5 py-1.5 text-xs text-stone-900"
              />
            </div>

            <div>
              <label
                htmlFor="cr-desc"
                className="block text-xs font-semibold text-stone-800"
              >
                Details *
              </label>
              <textarea
                id="cr-desc"
                rows={2}
                required
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Describe what changed and why..."
                className="mt-1 w-full rounded-md border border-stone-300 bg-white p-2 text-xs text-stone-900"
              />
            </div>

            <div className="grid gap-2 sm:grid-cols-3">
              <div>
                <label
                  htmlFor="cr-category"
                  className="block text-xs font-semibold text-stone-800"
                >
                  Category
                </label>
                <select
                  id="cr-category"
                  value={category}
                  onChange={(e) => setCategory(e.target.value as ItemCategory)}
                  className="mt-1 w-full rounded-md border border-stone-300 bg-white px-2 py-1.5 text-xs text-stone-900"
                >
                  <option value="deliverable">Deliverable</option>
                  <option value="feature">Feature</option>
                  <option value="date">Date / timeline</option>
                  <option value="constraint">Budget / constraint</option>
                  <option value="responsibility">Responsibility</option>
                </select>
              </div>
              <div>
                <label
                  htmlFor="cr-impact"
                  className="block text-xs font-semibold text-stone-800"
                >
                  Impact
                </label>
                <input
                  id="cr-impact"
                  type="text"
                  value={impactSummary}
                  onChange={(e) => setImpactSummary(e.target.value)}
                  placeholder="e.g. +1 week, +$300"
                  className="mt-1 w-full rounded-md border border-stone-300 bg-white px-2 py-1.5 text-xs text-stone-900"
                />
              </div>
              <div>
                <label
                  htmlFor="cr-by"
                  className="block text-xs font-semibold text-stone-800"
                >
                  Requested by
                </label>
                <input
                  id="cr-by"
                  type="text"
                  value={requestedBy}
                  onChange={(e) => setRequestedBy(e.target.value)}
                  className="mt-1 w-full rounded-md border border-stone-300 bg-white px-2 py-1.5 text-xs text-stone-900"
                />
              </div>
            </div>

            <button
              type="submit"
              className="inline-flex items-center gap-1.5 rounded-md bg-stone-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-stone-800"
            >
              Save change request
            </button>
          </form>
        )}

        {changeRequests.length === 0 ? (
          <p className="mt-3 text-xs text-stone-500">
            No change requests logged yet.
          </p>
        ) : (
          <ul className="mt-3 space-y-2.5">
            {changeRequests.map((cr) => (
              <li
                key={cr.id}
                data-testid={`change-request-${cr.status}`}
                className="rounded-lg border border-stone-200 bg-stone-50/70 p-3 text-xs"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-semibold text-stone-900">{cr.title}</span>
                  <span
                    className={`rounded-full border px-2 py-0.5 text-[11px] font-semibold capitalize ${
                      cr.status === "accepted"
                        ? "border-emerald-300 bg-emerald-50 text-emerald-900"
                        : cr.status === "rejected"
                        ? "border-rose-300 bg-rose-50 text-rose-900"
                        : "border-amber-300 bg-amber-50 text-amber-950"
                    }`}
                  >
                    {cr.status}
                  </span>
                </div>
                <p className="mt-1 text-stone-700">{cr.description}</p>
                <p className="mt-1 text-[11px] text-stone-500">
                  By {cr.requestedBy}
                  {cr.impactSummary ? ` • Impact: ${cr.impactSummary}` : ""}
                </p>

                {cr.status === "pending" && (
                  <div className="mt-2 flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => onAcceptChangeRequest(cr.id)}
                      className="inline-flex items-center gap-1 rounded-md bg-emerald-700 px-2.5 py-1 text-xs font-semibold text-white hover:bg-emerald-800"
                    >
                      <Check className="h-3 w-3" aria-hidden="true" />
                      <span>Accept &amp; create version</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onRejectChangeRequest(cr.id)}
                      className="inline-flex items-center gap-1 rounded-md border border-stone-300 bg-white px-2.5 py-1 text-xs font-semibold text-stone-700 hover:bg-stone-100"
                    >
                      <X className="h-3 w-3" aria-hidden="true" />
                      <span>Reject</span>
                    </button>
                  </div>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* Version History */}
      <section
        aria-labelledby="version-history-heading"
        className="rounded-xl border border-stone-200 bg-white p-4 shadow-xs sm:p-5"
      >
        <div className="border-b border-stone-200 pb-3">
          <h3
            id="version-history-heading"
            className="flex items-center gap-2 text-sm font-semibold text-stone-900"
          >
            <History className="h-4 w-4 text-blue-700" aria-hidden="true" />
            <span>Version history ({versions.length})</span>
          </h3>
          <p className="mt-0.5 text-xs text-stone-600">
            Every review, accepted reply, edit, or change request creates an immutable snapshot.
          </p>
        </div>

        {orderedVersions.length === 0 ? (
          <p className="mt-3 text-xs text-stone-500">
            No version snapshots recorded yet.
          </p>
        ) : (
          <ul className="mt-3 max-h-[360px] space-y-2.5 overflow-y-auto pr-0.5">
            {orderedVersions.map((ver, idx) => {
              const originalIndex = versions.findIndex((v) => v.id === ver.id);
              const previous =
                originalIndex > 0 ? versions[originalIndex - 1] : undefined;
              const diffText = summarizeVersionDiff(previous, ver);
              const isLatest = idx === 0;
              const isPreviewing = previewVersionId === ver.id;

              return (
                <li
                  key={ver.id}
                  data-testid={`brief-version-v${ver.versionNumber}`}
                  className="rounded-lg border border-stone-200 bg-stone-50/70 p-3 text-xs"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="rounded bg-stone-900 px-1.5 py-0.5 font-mono text-[11px] font-bold text-white">
                        v{ver.versionNumber}
                      </span>
                      <span className="font-semibold text-stone-900">
                        {ver.label}
                      </span>
                      {isLatest && (
                        <span className="rounded-full bg-blue-100 px-2 py-0.5 text-[10px] font-semibold text-blue-900">
                          Current
                        </span>
                      )}
                    </div>
                    <span className="text-[11px] text-stone-500">
                      {new Date(ver.createdAt).toLocaleTimeString([], {
                        hour: "2-digit",
                        minute: "2-digit",
                      })}
                    </span>
                  </div>

                  <p className="mt-1 text-[11px] text-stone-600">{diffText}</p>

                  <div className="mt-2 flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        setPreviewVersionId(isPreviewing ? null : ver.id)
                      }
                      className="rounded border border-stone-300 bg-white px-2 py-1 text-[11px] font-medium text-stone-700 hover:bg-stone-100"
                    >
                      {isPreviewing ? "Hide snapshot" : "Preview"}
                    </button>
                    {!isLatest && (
                      <button
                        type="button"
                        onClick={() => onRestoreVersion(ver.id)}
                        className="inline-flex items-center gap-1 rounded border border-blue-300 bg-blue-50 px-2 py-1 text-[11px] font-semibold text-blue-900 hover:bg-blue-100"
                      >
                        <RotateCcw className="h-3 w-3" aria-hidden="true" />
                        <span>Restore v{ver.versionNumber}</span>
                      </button>
                    )}
                  </div>

                  {isPreviewing && (
                    <pre className="mt-2 max-h-40 overflow-y-auto whitespace-pre-wrap rounded border border-stone-200 bg-white p-2 font-mono text-[11px] text-stone-800">
                      {ver.briefMarkdown}
                    </pre>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}
