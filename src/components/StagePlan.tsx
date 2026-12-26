"use client";

import { useState } from "react";
import { canDownloadSignOffPdf, SIGN_OFF_DISCLAIMER, signOffLines } from "@/lib/plan-pdf";
import {
  budgetItems,
  createSignOff,
  generatePlan,
  isIsoDate,
  scopeSignature,
  totals,
  validatePlan,
} from "@/lib/plan";
import type { Item, Milestone, Plan, SignOff } from "@/lib/schema";

interface StagePlanProps {
  items: Item[];
  plan: Plan | null;
  signOffs: SignOff[];
  onChangePlan: (plan: Plan) => void;
  onSignOff: (signOff: SignOff) => void;
  onGoToReview: () => void;
  onGoToApproval?: () => void;
}

const card = "rounded-xl border border-stone-200 bg-white p-4";
const button =
  "rounded-lg border border-stone-300 bg-white px-3 py-2 text-xs font-semibold text-stone-800 hover:bg-stone-50 disabled:opacity-50";
const primary =
  "rounded-lg bg-stone-900 px-4 py-2 text-xs font-semibold text-white hover:bg-stone-800 disabled:bg-stone-300 disabled:text-stone-600";
const field =
  "mt-1 w-full rounded-md border border-stone-300 bg-white px-2 py-1.5 text-sm text-stone-900";

const localToday = () => {
  const now = new Date();
  return new Date(now.getTime() - now.getTimezoneOffset() * 60_000).toISOString().slice(0, 10);
};

/** Whole non-negative numbers only; anything else clears the field. */
const toNumber = (value: string, min: number) => {
  const n = Number(value);
  return value.trim() !== "" && Number.isFinite(n) && n >= min && n <= 1e12 ? n : null;
};

function Missing() {
  return <span className="ml-1 font-semibold text-rose-800">· missing</span>;
}

function SignedRecord({ signOff, outdated }: { signOff: SignOff; outdated: boolean }) {
  const [printing, setPrinting] = useState(false);
  const canDownload = canDownloadSignOffPdf(signOff);

  function print() {
    setPrinting(true);
    // Let the print-area class render before the dialog opens.
    window.setTimeout(() => {
      window.print();
      setPrinting(false);
    }, 50);
  }

  return (
    <li data-testid={`signoff-v${signOff.version}`} className="rounded-lg border border-emerald-300 bg-emerald-50 p-3">
      <p className="text-sm font-semibold text-stone-900">
        🔒 Locked plan v{signOff.version} — acknowledged by {signOff.name} on {signOff.signedAt.slice(0, 10)}
      </p>
      {outdated && (
        <p className="mt-1 text-xs font-semibold text-amber-900">
          Outdated: the scope or plan has changed since this acknowledgement.
        </p>
      )}
      <details className="mt-2" open={printing}>
        <summary className="cursor-pointer text-xs font-semibold text-stone-800">View locked record</summary>
        <div className={`mt-2 space-y-1 rounded-md bg-white p-3 text-xs text-stone-900 ${printing ? "print-area" : ""}`}>
          {signOffLines(signOff).map((line, i) => (
            <p key={i} className="whitespace-pre-wrap break-words">
              {line}
            </p>
          ))}
        </div>
      </details>
      <div className="mt-2 flex flex-wrap gap-2">
        <button
          type="button"
          className={primary}
          disabled={!canDownload}
          onClick={() => void import("@/lib/plan-pdf").then((m) => m.downloadSignOffPdf(signOff))}
        >
          Download PDF
        </button>
        <button type="button" className={button} onClick={print}>
          Print / Save as PDF
        </button>
      </div>
      {!canDownload && (
        <p className="mt-1 text-xs text-stone-700">
          This plan contains a script the PDF font cannot draw. Use Print and choose “Save as PDF”.
        </p>
      )}
    </li>
  );
}

export function StagePlan({ items, plan, signOffs, onChangePlan, onSignOff, onGoToReview, onGoToApproval }: StagePlanProps) {
  const [name, setName] = useState("");
  const [agreed, setAgreed] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const today = localToday();
  const signature = scopeSignature(items);
  const outdated = plan !== null && plan.scopeSignature !== signature;
  const issues = plan ? validatePlan(plan, items, today) : [];
  const errors = issues.filter((i) => i.level === "error");
  const warnings = issues.filter((i) => i.level === "warning");
  const sum = plan ? totals(plan) : null;
  const budgets = budgetItems(items);
  const confirmedWork = items.filter(
    (i) => i.status === "confirmed" && !i.supersededBy && ["deliverable", "feature", "date"].includes(i.category)
  );

  const update = (id: string, patch: Partial<Milestone>) => {
    setError(null);
    onChangePlan({ ...plan!, milestones: plan!.milestones.map((m) => (m.id === id ? { ...m, ...patch } : m)) });
  };

  function acknowledge(event: React.FormEvent) {
    event.preventDefault();
    if (!plan) return;
    if (!agreed) {
      setError("Tick the acknowledgement box first.");
      return;
    }
    const outcome = createSignOff({ plan, items, name, today, previous: signOffs });
    if (!outcome.ok) {
      setError(outcome.error);
      return;
    }
    setError(null);
    setName("");
    setAgreed(false);
    onSignOff(outcome.signOff);
  }

  return (
    <section aria-labelledby="plan-heading" className="mx-auto max-w-4xl space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 id="plan-heading" className="text-lg font-semibold text-stone-900">
            5. Milestone plan &amp; sign-off
          </h2>
          <p className="text-sm text-stone-600">
            Built only from Confirmed points. Costs and dates the client did not state stay marked missing until you enter them.
          </p>
        </div>
        {onGoToApproval && (
          <button type="button" onClick={onGoToApproval} className={primary}>
            Next: Client approval →
          </button>
        )}
      </div>

      {!plan && (
        <div className={card}>
          {confirmedWork.length === 0 ? (
            <>
              <p className="text-sm text-stone-700">
                There are no Confirmed deliverables or dates yet, so there is nothing to plan.
              </p>
              <button type="button" onClick={onGoToReview} className={`mt-3 ${primary}`}>
                Confirm items in Review
              </button>
            </>
          ) : (
            <button type="button" onClick={() => onChangePlan(generatePlan(items))} className={primary}>
              Generate plan from confirmed items
            </button>
          )}
        </div>
      )}

      {outdated && (
        <div role="alert" className="rounded-xl border border-amber-400 bg-amber-50 p-3 text-sm text-amber-950">
          <strong>Plan outdated.</strong> Confirmed scope changed after this plan was built.
          <button type="button" className={`ml-2 ${button}`} onClick={() => onChangePlan(generatePlan(items, plan))}>
            Update plan (keeps your entries)
          </button>
        </div>
      )}

      {plan && (
        <>
          <div className={`${card} grid gap-3 sm:grid-cols-2`}>
            <label className="text-xs font-semibold text-stone-800">
              Project start date
              {!plan.startDate && <Missing />}
              <input
                type="date"
                value={plan.startDate ?? ""}
                onChange={(e) => onChangePlan({ ...plan, startDate: isIsoDate(e.target.value) ? e.target.value : null })}
                className={field}
              />
            </label>
            <label className="text-xs font-semibold text-stone-800">
              Currency of your costs
              <select value={plan.currency} onChange={(e) => onChangePlan({ ...plan, currency: e.target.value })} className={field}>
                <option value="">Not set</option>
                {["INR", "USD", "EUR", "GBP"].map((c) => (
                  <option key={c}>{c}</option>
                ))}
              </select>
            </label>
          </div>

          <ol className="space-y-3">
            {plan.milestones.map((m, index) => {
              const own = errors.filter((i) => i.milestoneId === m.id);
              return (
                <li key={m.id} data-testid="milestone" className={`${card} ${own.length ? "border-rose-400" : ""}`}>
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <label className="min-w-0 flex-1 text-xs font-semibold text-stone-800">
                      Milestone {index + 1}
                      <input value={m.title} maxLength={200} onChange={(e) => update(m.id, { title: e.target.value })} className={field} />
                    </label>
                    <label className="inline-flex items-center gap-2 pt-6 text-xs text-stone-800">
                      <input type="checkbox" checked={m.done} onChange={(e) => update(m.id, { done: e.target.checked })} />
                      Done
                    </label>
                  </div>
                  <p className="mt-1 break-words text-xs text-stone-600">
                    {m.quote ? (
                      <>
                        Client wording: <q>{m.quote}</q>
                      </>
                    ) : (
                      "Added by your edit; no client quote."
                    )}
                  </p>
                  <div className="mt-2 grid gap-2 sm:grid-cols-3">
                    <label className="text-xs font-semibold text-stone-800">
                      Target date{!m.targetDate && <Missing />}
                      <input
                        type="date"
                        value={m.targetDate ?? ""}
                        onChange={(e) => update(m.id, { targetDate: isIsoDate(e.target.value) ? e.target.value : null })}
                        className={field}
                      />
                    </label>
                    <label className="text-xs font-semibold text-stone-800">
                      Duration (days){m.kind !== "date" && m.durationDays === null && <Missing />}
                      <input
                        type="number"
                        min={1}
                        step={1}
                        disabled={m.kind === "date"}
                        value={m.durationDays ?? ""}
                        onChange={(e) => {
                          const n = toNumber(e.target.value, 1);
                          update(m.id, { durationDays: n === null ? null : Math.min(Math.round(n), 3650) });
                        }}
                        className={field}
                      />
                    </label>
                    <label className="text-xs font-semibold text-stone-800">
                      Cost{m.cost === null && <Missing />}
                      <input type="number" min={0} value={m.cost ?? ""} onChange={(e) => update(m.id, { cost: toNumber(e.target.value, 0) })} className={field} />
                    </label>
                  </div>
                  <details className="mt-2">
                    <summary className="cursor-pointer text-xs font-semibold text-stone-800">
                      Depends on: {m.dependsOn.length ? m.dependsOn.map((d) => plan.milestones.find((x) => x.id === d)?.title).join(", ") : "nothing"}
                    </summary>
                    <fieldset className="mt-1 space-y-1">
                      <legend className="sr-only">Dependencies of {m.title}</legend>
                      {plan.milestones
                        .filter((other) => other.id !== m.id)
                        .map((other) => (
                          <label key={other.id} className="flex items-center gap-2 text-xs text-stone-800">
                            <input
                              type="checkbox"
                              checked={m.dependsOn.includes(other.id)}
                              onChange={(e) =>
                                update(m.id, {
                                  dependsOn: e.target.checked ? [...m.dependsOn, other.id] : m.dependsOn.filter((d) => d !== other.id),
                                })
                              }
                            />
                            {other.title}
                          </label>
                        ))}
                    </fieldset>
                  </details>
                  {own.map((issue) => (
                    <p key={issue.message} className="mt-2 text-xs font-semibold text-rose-800">
                      {issue.message}
                    </p>
                  ))}
                </li>
              );
            })}
          </ol>

          <div className={card}>
            <p className="text-sm font-semibold text-stone-900" data-testid="plan-total">
              Total of entered costs: {plan.currency} {sum!.total}
              {sum!.unpriced > 0 && ` (incomplete: ${sum!.unpriced} missing)`}
            </p>
            <p className="mt-1 text-xs text-stone-700">
              Client-stated budget: {budgets.map((b) => b.quote ?? b.originalQuote ?? b.text).join("; ") || "missing"}
            </p>
            {errors.length > 0 && (
              <ul role="alert" className="mt-2 space-y-1 text-xs font-semibold text-rose-800" data-testid="plan-errors">
                {errors.map((i) => (
                  <li key={i.message}>Error: {i.message}</li>
                ))}
              </ul>
            )}
            {warnings.length > 0 && (
              <ul className="mt-2 space-y-1 text-xs text-amber-900" data-testid="plan-warnings">
                {warnings.map((i) => (
                  <li key={i.message}>Warning: {i.message}</li>
                ))}
              </ul>
            )}
            <p className="mt-2 text-xs text-stone-600">
              The starting order (work, then revision rounds, then delivery) is a suggestion. Change it to fit your project.
            </p>
          </div>

          <form onSubmit={acknowledge} className={`${card} space-y-2`}>
            <h3 className="text-sm font-semibold text-stone-900">Client acknowledgement</h3>
            <p className="text-xs text-stone-700">{SIGN_OFF_DISCLAIMER}</p>
            <label className="block text-xs font-semibold text-stone-800">
              Client&apos;s full name
              <input value={name} maxLength={80} onChange={(e) => setName(e.target.value)} className={field} />
            </label>
            <label className="flex items-start gap-2 text-xs text-stone-800">
              <input type="checkbox" checked={agreed} onChange={(e) => setAgreed(e.target.checked)} className="mt-0.5" />
              I have read this plan, including the items marked missing, and acknowledge it.
            </label>
            {error && (
              <p role="alert" className="text-xs font-semibold text-rose-800">
                {error}
              </p>
            )}
            <button type="submit" className={primary} disabled={outdated || errors.length > 0 || plan.milestones.length === 0}>
              Record acknowledgement and lock
            </button>
          </form>
        </>
      )}

      {signOffs.length > 0 && (
        <div className={card}>
          <h3 className="text-sm font-semibold text-stone-900">Locked versions</h3>
          <ul className="mt-2 space-y-2">
            {[...signOffs].reverse().map((s) => (
              <SignedRecord
                key={s.id}
                signOff={s}
                outdated={s.plan.scopeSignature !== signature || JSON.stringify(s.plan) !== JSON.stringify(plan)}
              />
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}
