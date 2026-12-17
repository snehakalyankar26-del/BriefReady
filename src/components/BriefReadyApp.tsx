"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { FileCheck2 } from "lucide-react";
import {
  AnalyzeResponseSchema,
  EMPTY_DRAFT_STATE,
  MAX_INPUT_CHARS,
  type DraftState,
  type Item,
  type Stage,
} from "@/lib/schema";
import type { SampleRequest } from "@/lib/samples";
import { clearDraft, loadDraft, saveDraft } from "@/lib/storage";
import { generateBriefMarkdown } from "@/lib/brief-template";
import { StagePaste } from "./StagePaste";
import { StageReview } from "./StageReview";
import { StageBrief } from "./StageBrief";

const STAGES: { id: Stage; label: string; shortLabel: string }[] = [
  { id: "paste", label: "1. Paste", shortLabel: "1. Paste" },
  { id: "review", label: "2. Review", shortLabel: "2. Review" },
  { id: "brief", label: "3. Brief", shortLabel: "3. Brief" },
];

const emptySubscribe = () => () => {};

export function BriefReadyApp() {
  const isClient = useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false
  );

  if (!isClient) {
    return (
      <div className="min-h-screen flex flex-col">
        <header className="border-b border-stone-200 bg-white">
          <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3.5 sm:px-6">
            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-stone-900 text-white">
                <FileCheck2 className="h-5 w-5" aria-hidden="true" />
              </div>
              <div>
                <h1 className="text-base font-bold tracking-tight text-stone-900">
                  BriefReady
                </h1>
                <p className="text-xs text-stone-600">
                  Evidence-backed project briefs without guesswork
                </p>
              </div>
            </div>
          </div>
        </header>
        <main className="flex-1 px-4 py-6 sm:px-6 sm:py-8">
          <div className="mx-auto max-w-4xl rounded-xl border border-stone-200 bg-white p-6 text-sm text-stone-500">
            Loading workspace...
          </div>
        </main>
      </div>
    );
  }

  return <BriefReadyWorkspace />;
}

function BriefReadyWorkspace() {
  const [draft, setDraft] = useState<DraftState>(() => loadDraft());
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    saveDraft(draft);
  }, [draft]);

  function handleChangeText(value: string) {
    setErrorMessage(null);
    setDraft((prev) => ({
      ...prev,
      requestText: value,
    }));
  }

  function handleSelectSample(sample: SampleRequest) {
    setErrorMessage(null);
    setDraft((prev) => ({
      ...prev,
      requestText: sample.text,
    }));
  }

  function handleToggleRulesOnly(value: boolean) {
    setDraft((prev) => ({
      ...prev,
      rulesOnly: value,
    }));
  }

  async function handleAnalyze() {
    const trimmed = draft.requestText.trim();
    if (!trimmed) {
      setErrorMessage("Please paste a client message or pick a sample request first.");
      return;
    }
    if (draft.requestText.length > MAX_INPUT_CHARS) {
      setErrorMessage(
        `Request is too long (${draft.requestText.length.toLocaleString()} characters). Please keep it under ${MAX_INPUT_CHARS.toLocaleString()} characters.`
      );
      return;
    }

    setErrorMessage(null);
    setIsAnalyzing(true);
    try {
      const res = await fetch("/api/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          text: draft.requestText,
          rulesOnly: draft.rulesOnly,
          mode: "request",
        }),
      });

      const json: unknown = await res.json();
      if (!res.ok) {
        const msg =
          typeof json === "object" &&
          json !== null &&
          "error" in json &&
          typeof (json as { error: unknown }).error === "string"
            ? (json as { error: string }).error
            : "Could not review the request. Please try again.";
        setErrorMessage(msg);
        return;
      }

      const parsed = AnalyzeResponseSchema.safeParse(json);
      if (!parsed.success) {
        setErrorMessage("Received an unexpected review response from the server.");
        return;
      }

      setDraft((prev) => ({
        ...prev,
        stage: "review",
        items: parsed.data.items,
        projectType: parsed.data.projectType,
        engine: parsed.data.engine,
        fallbackReason: parsed.data.fallbackReason,
        notice: parsed.data.notice,
        briefMarkdown: generateBriefMarkdown(
          parsed.data.items,
          parsed.data.projectType
        ),
        briefEditedByUser: false,
      }));
    } catch {
      setErrorMessage(
        "Network error while contacting the review service. You can switch on 'Rules only' or retry."
      );
    } finally {
      setIsAnalyzing(false);
    }
  }

  function handleUpdateItem(updated: Item) {
    setDraft((prev) => {
      const nextItems = prev.items.map((it) =>
        it.id === updated.id ? updated : it
      );
      return {
        ...prev,
        items: nextItems,
        briefMarkdown: prev.briefEditedByUser
          ? prev.briefMarkdown
          : generateBriefMarkdown(nextItems, prev.projectType),
      };
    });
  }

  function handleResetBriefFromItems() {
    setDraft((prev) => ({
      ...prev,
      briefMarkdown: generateBriefMarkdown(prev.items, prev.projectType),
      briefEditedByUser: false,
    }));
  }

  function handleClearAll() {
    clearDraft();
    setErrorMessage(null);
    setDraft(EMPTY_DRAFT_STATE);
  }

  return (
    <div className="min-h-screen flex flex-col">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-md focus:bg-stone-900 focus:px-3 focus:py-2 focus:text-sm focus:font-semibold focus:text-white"
      >
        Skip to workspace
      </a>
      {/* Header & Stepper */}
      <header className="border-b border-stone-200 bg-white">
        <div className="mx-auto flex max-w-6xl flex-col gap-3 px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-stone-900 text-white">
              <FileCheck2 className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <h1 className="text-base font-bold tracking-tight text-stone-900">
                BriefReady
              </h1>
              <p className="text-xs text-stone-600">
                Evidence-backed project briefs without guesswork
              </p>
            </div>
          </div>

          <nav aria-label="Workflow stages" className="w-full sm:w-auto">
            <ol className="grid grid-cols-3 gap-1.5 rounded-lg border border-stone-200 bg-stone-100 p-1">
              {STAGES.map((stage) => {
                const active = draft.stage === stage.id;
                return (
                  <li key={stage.id}>
                    <button
                      type="button"
                      onClick={() =>
                        setDraft((prev) => ({ ...prev, stage: stage.id }))
                      }
                      aria-current={active ? "step" : undefined}
                      className={`w-full rounded-md px-3 py-1.5 text-center text-xs font-semibold transition-colors sm:text-sm ${
                        active
                          ? "bg-white text-stone-900 shadow-xs"
                          : "text-stone-600 hover:text-stone-900"
                      }`}
                    >
                      {stage.shortLabel}
                    </button>
                  </li>
                );
              })}
            </ol>
          </nav>
        </div>
      </header>

      {/* Main Content */}
      <main id="main-content" className="flex-1 px-4 py-6 sm:px-6 sm:py-8">
        {draft.stage === "paste" && (
          <StagePaste
            requestText={draft.requestText}
            onChangeText={handleChangeText}
            rulesOnly={draft.rulesOnly}
            onToggleRulesOnly={handleToggleRulesOnly}
            onAnalyze={handleAnalyze}
            onSelectSample={handleSelectSample}
            onClear={() => handleChangeText("")}
            isAnalyzing={isAnalyzing}
            errorMessage={errorMessage}
          />
        )}

        {draft.stage === "review" && (
          <StageReview
            requestText={draft.requestText}
            items={draft.items}
            engine={draft.engine}
            fallbackReason={draft.fallbackReason}
            notice={draft.notice}
            onUpdateItem={handleUpdateItem}
            onGoToPaste={() =>
              setDraft((prev) => ({ ...prev, stage: "paste" }))
            }
            onGoToBrief={() =>
              setDraft((prev) => ({ ...prev, stage: "brief" }))
            }
          />
        )}

        {draft.stage === "brief" && (
          <StageBrief
            items={draft.items}
            briefMarkdown={draft.briefMarkdown}
            briefEditedByUser={draft.briefEditedByUser}
            onChangeBrief={(value) =>
              setDraft((prev) => ({
                ...prev,
                briefMarkdown: value,
                briefEditedByUser: true,
              }))
            }
            onResetBriefFromItems={handleResetBriefFromItems}
            checkedDeliverables={draft.checkedDeliverables}
            onToggleDeliverable={(id) =>
              setDraft((prev) => ({
                ...prev,
                checkedDeliverables: {
                  ...prev.checkedDeliverables,
                  [id]: !prev.checkedDeliverables[id],
                },
              }))
            }
            replyText={draft.replyText}
            onChangeReplyText={(value) =>
              setDraft((prev) => ({ ...prev, replyText: value }))
            }
            rulesOnly={draft.rulesOnly}
            onApplyReplyUpdates={(nextItems) =>
              setDraft((prev) => ({
                ...prev,
                items: nextItems,
                briefMarkdown: prev.briefEditedByUser
                  ? prev.briefMarkdown
                  : generateBriefMarkdown(nextItems, prev.projectType),
              }))
            }
            onClearAll={handleClearAll}
            onGoToPaste={() =>
              setDraft((prev) => ({ ...prev, stage: "paste" }))
            }
          />
        )}
      </main>
    </div>
  );
}
