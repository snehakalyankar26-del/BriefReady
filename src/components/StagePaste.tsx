"use client";

import { useRef, useState } from "react";
import {
  AlertTriangle,
  Download,
  FileText,
  Loader2,
  MessageSquarePlus,
  RefreshCw,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Trash2,
  Upload,
  Wand2,
} from "lucide-react";
import { MAX_INPUT_CHARS, type ClientMessage } from "@/lib/schema";
import {
  MULTILINGUAL_SAMPLES,
  SAMPLE_REQUESTS, type SampleRequest,
} from "@/lib/samples";

interface StagePasteProps {
  messages: ClientMessage[];
  onChangeMessage: (id: string, patch: Partial<ClientMessage>) => void;
  onAddMessage: () => void;
  onRemoveMessage: (id: string) => void;
  rulesOnly: boolean;
  onToggleRulesOnly: (value: boolean) => void;
  onAnalyze: () => void;
  onTrySampleProject: () => void;
  onLoadJudgeDemo: () => void;
  onSelectSample: (sample: SampleRequest) => void;
  onClear: () => void;
  onExportBackup?: () => void;
  onImportBackup?: (raw: string) => { ok: boolean; error?: string };
  isAnalyzing: boolean;
  errorMessage: string | null;
}

const CHANNELS = ["WhatsApp", "Email", "Slack", "Call notes", "Chat"];

export function StagePaste({
  messages,
  onChangeMessage,
  onAddMessage,
  onRemoveMessage,
  rulesOnly,
  onToggleRulesOnly,
  onAnalyze,
  onTrySampleProject,
  onLoadJudgeDemo,
  onSelectSample,
  onClear,
  onExportBackup,
  onImportBackup,
  isAnalyzing,
  errorMessage,
}: StagePasteProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [backupFeedback, setBackupFeedback] = useState<{ kind: "ok" | "err"; text: string } | null>(null);
  const combinedCharCount = messages
    .map((m) => m.text)
    .filter((t) => t.trim().length > 0)
    .join("\n").length;
  const rawTotalChars = messages.reduce((sum, m) => sum + m.text.length, 0);
  const overLimit = combinedCharCount > MAX_INPUT_CHARS;
  const hasAnyText = messages.some((m) => m.text.length > 0);

  return (
    <section
      aria-labelledby="stage-paste-heading"
      className="mx-auto max-w-4xl space-y-6"
    >
      <div className="rounded-xl border border-stone-200 bg-white p-4 shadow-xs sm:p-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <h2
              id="stage-paste-heading"
              className="text-lg font-semibold text-stone-900"
            >
              1. Paste client messages
            </h2>
            <p className="mt-1 text-sm text-stone-600">
              Paste one or more WhatsApp chats, emails, or call notes. Every extracted
              requirement stays linked to the exact message it came from.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={onLoadJudgeDemo}
              className="inline-flex items-center gap-1.5 rounded-lg bg-blue-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-800"
            >
              <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Judge demo (one click)</span>
            </button>
            <button
              type="button"
              onClick={onTrySampleProject}
              className="inline-flex items-center gap-1.5 rounded-lg border border-blue-200 bg-blue-50 px-3 py-1.5 text-xs font-semibold text-blue-900 hover:bg-blue-100"
            >
              <Wand2 className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Try a sample project</span>
            </button>
            {hasAnyText && (
              <button
                type="button"
                onClick={onClear}
                className="rounded-lg border border-stone-300 bg-white px-3 py-1.5 text-xs font-medium text-stone-700 hover:bg-stone-50"
              >
                Clear text
              </button>
            )}
          </div>
        </div>

        {/* Message inputs */}
        <div className="mt-4 space-y-4">
          {messages.map((msg, idx) => (
            <div
              key={msg.id}
              className="rounded-lg border border-stone-200 bg-stone-50/60 p-3 sm:p-3.5"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-xs font-semibold text-stone-800">
                    {msg.label}
                  </span>
                  <label className="sr-only" htmlFor={`channel-${msg.id}`}>
                    Source channel for {msg.label}
                  </label>
                  <select
                    id={`channel-${msg.id}`}
                    value={msg.channel}
                    onChange={(e) =>
                      onChangeMessage(msg.id, { channel: e.target.value })
                    }
                    className="rounded-md border border-stone-300 bg-white px-2 py-1 text-xs font-medium text-stone-700"
                  >
                    {CHANNELS.map((ch) => (
                      <option key={ch} value={ch}>
                        {ch}
                      </option>
                    ))}
                  </select>
                </div>

                {messages.length > 1 && (
                  <button
                    type="button"
                    onClick={() => onRemoveMessage(msg.id)}
                    aria-label={`Remove ${msg.label}`}
                    className="inline-flex items-center gap-1 rounded-md border border-stone-300 bg-white px-2 py-1 text-xs font-medium text-stone-600 hover:text-rose-700"
                  >
                    <Trash2 className="h-3 w-3" aria-hidden="true" />
                    <span>Remove</span>
                  </button>
                )}
              </div>

              <label
                htmlFor={idx === 0 ? "client-request-input" : `client-message-${msg.id}`}
                className="sr-only"
              >
                {msg.label} text
              </label>
              <textarea
                id={idx === 0 ? "client-request-input" : `client-message-${msg.id}`}
                rows={idx === 0 ? 6 : 4}
                value={msg.text}
                onChange={(e) => onChangeMessage(msg.id, { text: e.target.value })}
                maxLength={MAX_INPUT_CHARS + 500}
                placeholder={
                  idx === 0
                    ? "Example: Hi! We need a modern, clean website for our bakery ASAP. No blog needed, maybe an online shop later..."
                    : "Paste follow-up client email or chat message..."
                }
                className="mt-2.5 w-full rounded-lg border border-stone-300 bg-white p-3 text-sm leading-relaxed text-stone-900 placeholder:text-stone-400 focus:border-blue-700 sm:text-base"
                aria-describedby="input-counter-help"
              />
            </div>
          ))}

          <div
            id="input-counter-help"
            className="flex flex-wrap items-center justify-between gap-2 text-xs"
          >
            <div className="flex flex-wrap items-center gap-3">
              {messages.length < 6 && (
                <button
                  type="button"
                  onClick={onAddMessage}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-stone-300 bg-white px-3 py-1.5 text-xs font-semibold text-stone-800 hover:bg-stone-50"
                >
                  <MessageSquarePlus className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Add another message</span>
                </button>
              )}
              <span className="text-stone-600">
                Pasted text is treated strictly as untrusted data.
              </span>
            </div>

            <span
              className={`font-mono font-medium ${
                overLimit
                  ? "text-rose-700"
                  : rawTotalChars > MAX_INPUT_CHARS * 0.9
                  ? "text-amber-800"
                  : "text-stone-600"
              }`}
            >
              {rawTotalChars.toLocaleString()} / {MAX_INPUT_CHARS.toLocaleString()} chars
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
              Your combined messages are {combinedCharCount.toLocaleString()} characters.
              Please trim them to {MAX_INPUT_CHARS.toLocaleString()} characters or fewer before reviewing.
            </span>
          </div>
        )}

        {errorMessage && (
          <div
            role="alert"
            className="mt-4 flex flex-col gap-3 rounded-lg border border-rose-300 bg-rose-50 px-3.5 py-3 text-sm text-rose-950 sm:flex-row sm:items-center sm:justify-between"
          >
            <div className="flex items-start gap-2.5">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-rose-700" aria-hidden="true" />
              <span>{errorMessage}</span>
            </div>
            <div className="flex shrink-0 items-center gap-2">
              <button
                type="button"
                onClick={onAnalyze}
                disabled={isAnalyzing}
                className="inline-flex items-center gap-1.5 rounded-md border border-rose-400 bg-white px-3 py-1.5 text-xs font-semibold text-rose-900 hover:bg-rose-100"
              >
                <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Retry</span>
              </button>
              {!rulesOnly && (
                <button
                  type="button"
                  onClick={() => onToggleRulesOnly(true)}
                  className="inline-flex items-center gap-1 rounded-md bg-stone-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-stone-800"
                >
                  <span>Use Rules-only</span>
                </button>
              )}
            </div>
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
                <span>Reviewing messages...</span>
              </>
            ) : (
              <>
                <Sparkles className="h-4 w-4" aria-hidden="true" />
                <span>Review requirements</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* AI Privacy Notice & Local Backup */}
      <div className="space-y-2.5 rounded-xl border border-stone-200 bg-[#f1eee7] px-4 py-3 text-xs text-stone-700">
        <div className="flex items-start gap-3">
          <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-stone-700" aria-hidden="true" />
          <p className="leading-relaxed">
            <strong className="font-semibold text-stone-900">AI &amp; Privacy notice:</strong>{" "}
            With &ldquo;Rules only&rdquo; on, or when you are offline, your text is processed on
            this device and not sent anywhere. With it off, the text goes to our server, which
            passes it to the Gemini API if a key is configured. It is not logged or stored there. Drafts stay in your browser&apos;s local storage.
          </p>
        </div>

        {(onExportBackup || onImportBackup) && (
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-stone-300/70 pt-2.5">
            <span className="text-stone-700">
              Back up or transfer your workspace across devices without leaving offline mode:
            </span>
            <div className="flex flex-wrap items-center gap-2">
              {onExportBackup && (
                <button
                  type="button"
                  onClick={() => {
                    onExportBackup();
                    setBackupFeedback({ kind: "ok", text: "Backup JSON downloaded." });
                  }}
                  className="inline-flex items-center gap-1.5 rounded-md border border-stone-300 bg-white px-2.5 py-1 text-xs font-semibold text-stone-800 hover:bg-stone-50"
                >
                  <Download className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Export backup (.json)</span>
                </button>
              )}
              {onImportBackup && (
                <>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="application/json,.json"
                    aria-label="Restore BriefReady backup JSON file"
                    className="sr-only"
                    onChange={async (e) => {
                      const file = e.target.files?.[0];
                      e.target.value = "";
                      if (!file) return;
                      const raw = await file.text();
                      const res = onImportBackup(raw);
                      setBackupFeedback(
                        res.ok
                          ? { kind: "ok", text: "Workspace backup restored." }
                          : { kind: "err", text: res.error ?? "Invalid backup file." }
                      );
                    }}
                  />
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="inline-flex items-center gap-1.5 rounded-md border border-stone-300 bg-white px-2.5 py-1 text-xs font-semibold text-stone-800 hover:bg-stone-50"
                  >
                    <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Restore backup</span>
                  </button>
                </>
              )}
            </div>
          </div>
        )}

        {backupFeedback && (
          <p
            role={backupFeedback.kind === "err" ? "alert" : "status"}
            className={`font-semibold ${
              backupFeedback.kind === "err" ? "text-rose-800" : "text-emerald-900"
            }`}
          >
            {backupFeedback.text}
          </p>
        )}
      </div>

      {/* Quick Single-Message Samples */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-semibold text-stone-800">
            Single-message presets
          </h3>
          <span className="text-xs text-stone-600">Click to load into Message 1</span>
        </div>
        <div className="grid gap-3 sm:grid-cols-3">
          {[...SAMPLE_REQUESTS, ...MULTILINGUAL_SAMPLES].map((sample) => (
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
