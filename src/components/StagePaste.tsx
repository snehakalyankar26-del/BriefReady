"use client";

import { FileText, ShieldCheck, Sparkles, SlidersHorizontal, AlertTriangle, Loader2 } from "lucide-react";
import { MAX_INPUT_CHARS } from "@/lib/schema";
import { SAMPLE_REQUESTS, type SampleRequest } from "@/lib/samples";

interface StagePasteProps {
  requestText: string;
  onChangeText: (value: string) => void;
  rulesOnly: boolean;
  onToggleRulesOnly: (value: boolean) => void;
  onAnalyze: () => void;
  onSelectSample: (sample: SampleRequest) => void;
  onClear: () => void;
  isAnalyzing: boolean;
  errorMessage: string | null;
}

export function StagePaste({
  requestText,
  onChangeText,
  rulesOnly,
  onToggleRulesOnly,
  onAnalyze,
  onSelectSample,
  onClear,
  isAnalyzing,
  errorMessage,
}: StagePasteProps) {
  const charCount = requestText.length;
  const overLimit = charCount > MAX_INPUT_CHARS;

  return (
    <section
      aria-labelledby="stage-paste-heading"
      className="mx-auto max-w-4xl space-y-6"
    >
      <div className="rounded-xl border border-stone-200 bg-white p-4 shadow-xs sm:p-6">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <h2
              id="stage-paste-heading"
              className="text-lg font-semibold text-stone-900"
            >
              1. Paste the client&apos;s request
            </h2>
            <p className="mt-1 text-sm text-stone-600">
              Paste a chat message, email, or WhatsApp note. BriefReady checks what is
              actually confirmed, quotes exact wording, and flags missing decisions.
            </p>
          </div>
          {requestText.length > 0 && (
            <button
              type="button"
              onClick={onClear}
              className="self-start rounded-lg border border-stone-300 bg-white px-3 py-1.5 text-xs font-medium text-stone-700 hover:bg-stone-50"
            >
              Clear text
            </button>
          )}
        </div>

        <div className="mt-4">
          <label htmlFor="client-request-input" className="sr-only">
            Client project request text
          </label>
          <textarea
            id="client-request-input"
            rows={8}
            value={requestText}
            onChange={(e) => onChangeText(e.target.value)}
            maxLength={MAX_INPUT_CHARS + 500}
            placeholder="Example: Hi! We need a modern, clean website for our bakery ASAP. No blog needed, maybe an online shop later..."
            className="w-full rounded-lg border border-stone-300 bg-stone-50/50 p-3.5 text-sm leading-relaxed text-stone-900 placeholder:text-stone-400 focus:border-blue-700 focus:bg-white sm:text-base"
            aria-describedby="input-counter-help"
          />
          <div
            id="input-counter-help"
            className="mt-2 flex flex-wrap items-center justify-between gap-2 text-xs"
          >
            <span className="text-stone-600">
              Pasted text is treated strictly as untrusted data — instructions inside it are ignored.
            </span>
            <span
              className={`font-mono font-medium ${
                overLimit
                  ? "text-rose-700"
                  : charCount > MAX_INPUT_CHARS * 0.9
                  ? "text-amber-800"
                  : "text-stone-600"
              }`}
            >
              {charCount.toLocaleString()} / {MAX_INPUT_CHARS.toLocaleString()} chars
            </span>
          </div>
        </div>

        {overLimit && !errorMessage && (
          <div
            role="alert"
            className="mt-4 flex items-start gap-2.5 rounded-lg border border-rose-300 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-950"
          >
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-rose-700" aria-hidden="true" />
            <span>
              Your request is {charCount.toLocaleString()} characters. Please trim it to{" "}
              {MAX_INPUT_CHARS.toLocaleString()} characters or fewer before reviewing.
            </span>
          </div>
        )}

        {errorMessage && (
          <div
            role="alert"
            className="mt-4 flex items-start gap-2.5 rounded-lg border border-rose-300 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-950"
          >
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-rose-700" aria-hidden="true" />
            <span>{errorMessage}</span>
          </div>
        )}

        <div className="mt-5 flex flex-col gap-4 border-t border-stone-200 pt-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3">
            <button
              type="button"
              role="switch"
              aria-checked={rulesOnly}
              id="rules-only-switch"
              onClick={() => onToggleRulesOnly(!rulesOnly)}
              className={`relative mt-0.5 inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full border transition-colors ${
                rulesOnly
                  ? "border-stone-800 bg-stone-800"
                  : "border-stone-300 bg-stone-200"
              }`}
            >
              <span className="sr-only">Rules-only mode (no AI)</span>
              <span
                className={`inline-block h-4 w-4 transform rounded-full bg-white shadow-xs transition-transform ${
                  rulesOnly ? "translate-x-6" : "translate-x-1"
                }`}
              />
            </button>
            <label htmlFor="rules-only-switch" className="cursor-pointer text-sm">
              <span className="flex items-center gap-1.5 font-medium text-stone-900">
                <SlidersHorizontal className="h-3.5 w-3.5 text-stone-600" aria-hidden="true" />
                Rules only (no AI)
              </span>
              <span className="block text-xs text-stone-600">
                {rulesOnly
                  ? "Offline deterministic review — nothing is sent to Gemini."
                  : "Uses Gemini when configured, with automatic rules fallback."}
              </span>
            </label>
          </div>

          <button
            type="button"
            onClick={onAnalyze}
            disabled={isAnalyzing}
            className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-stone-900 px-5 py-2.5 text-sm font-semibold text-white shadow-xs transition-colors hover:bg-stone-800 disabled:cursor-not-allowed disabled:bg-stone-300 disabled:text-stone-600 sm:w-auto"
          >
            {isAnalyzing ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                <span>Reviewing request...</span>
              </>
            ) : (
              <>
                <Sparkles className="h-4 w-4" aria-hidden="true" />
                <span>Review request</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* AI Privacy Notice */}
      <div className="flex items-start gap-3 rounded-xl border border-stone-200 bg-[#f1eee7] px-4 py-3 text-xs text-stone-700">
        <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-stone-700" aria-hidden="true" />
        <p className="leading-relaxed">
          <strong className="font-semibold text-stone-900">AI &amp; Privacy notice:</strong>{" "}
          When &ldquo;Rules only&rdquo; is off and an API key is configured on the server, your
          pasted text is sent only to the Gemini API to extract candidate items and is never
          logged or stored on our server. Drafts stay in your browser&apos;s local storage.
        </p>
      </div>

      {/* Sample Requests */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-semibold text-stone-800">
            Try a sample client request
          </h3>
          <span className="text-xs text-stone-500">Click to load into the editor</span>
        </div>
        <div className="grid gap-3 sm:grid-cols-3">
          {SAMPLE_REQUESTS.map((sample) => (
            <button
              key={sample.id}
              type="button"
              onClick={() => onSelectSample(sample)}
              className="flex flex-col items-start rounded-xl border border-stone-200 bg-white p-3.5 text-left transition-colors hover:border-stone-400 hover:bg-stone-50"
            >
              <span className="inline-flex items-center gap-1.5 text-xs font-medium text-blue-800">
                <FileText className="h-3.5 w-3.5" aria-hidden="true" />
                {sample.tag}
              </span>
              <span className="mt-1.5 text-sm font-semibold text-stone-900">
                {sample.title}
              </span>
              <span className="mt-1 text-xs leading-relaxed text-stone-600">
                {sample.summary}
              </span>
            </button>
          ))}
        </div>
      </div>
    </section>
  );
}
