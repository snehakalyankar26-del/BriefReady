"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { ChevronRight, FileCheck2 } from "lucide-react";
import {
  ApprovalRecordSchema,
  createDefaultMessages,
  EMPTY_DRAFT_STATE,
  MAX_INPUT_CHARS,
  type ClientMessage,
  type DraftState,
  type Item,
  type ItemCategory,
  type Stage,
} from "@/lib/schema";
import {
  JUDGE_DEMO_MESSAGES,
  SAMPLE_PROJECT_MESSAGES,
  type SampleRequest,
} from "@/lib/samples";
import { runRuleEngineOnMessages } from "@/lib/rule-engine";
import { clearDraft, exportDraftJson, importDraftJson, loadDraft, saveDraft } from "@/lib/storage";
import { generateBriefMarkdown } from "@/lib/brief-template";
import {
  acceptChangeRequest,
  createChangeRequestRecord,
  createVersionSnapshot,
  rejectChangeRequest,
  restoreVersionSnapshot,
} from "@/lib/versions";
import { analyze } from "@/lib/analyze-client";
import { reverifyItems } from "@/lib/evidence";
import { OfflineStatus } from "./OfflineStatus";
import { StagePaste } from "./StagePaste";
import { StageReview } from "./StageReview";
import { StageBudgetTimeline } from "./StageBudgetTimeline";
import { StageApproval } from "./StageApproval";
import { StageCompare } from "./StageCompare";
import { StagePlan } from "./StagePlan";
import { AnalysisSkeleton } from "./AnalysisSkeleton";

const STAGES: { id: Stage; label: string; shortLabel: string }[] = [
  { id: "paste", label: "Paste messages", shortLabel: "1. Paste" },
  { id: "review", label: "Review requirements", shortLabel: "2. Review" },
  {
    id: "budget_timeline",
    label: "Budget and timeline",
    shortLabel: "3. Budget & time",
  },
  { id: "compare", label: "Compare", shortLabel: "4. Compare" },
  { id: "plan", label: "Plan & sign-off", shortLabel: "5. Plan" },
  { id: "approval", label: "Client approval", shortLabel: "6. Approval" },
];

const snapshot = (messages: ClientMessage[]) =>
  Object.fromEntries(messages.map((m) => [m.id, m.text]));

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
          <AnalysisSkeleton />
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
  const [isPublishingApproval, setIsPublishingApproval] = useState(false);
  const [isRefreshingApproval, setIsRefreshingApproval] = useState(false);
  const [approvalError, setApprovalError] = useState<string | null>(null);

  useEffect(() => {
    saveDraft(draft);
  }, [draft]);

  function handleChangeMessage(id: string, patch: Partial<ClientMessage>) {
    setErrorMessage(null);
    setDraft((prev) => ({
      ...prev,
      messages: prev.messages.map((m) => (m.id === id ? { ...m, ...patch } : m)),
    }));
  }

  /** Quotes are re-checked on the way out of an edit, before anything relies on them. */
  function goToStage(stage: Stage) {
    setDraft((prev) => {
      const items = reverifyItems(
        prev.items,
        [...prev.messages, ...prev.sources],
        prev.reviewed
      );
      const changed = items.some((item, i) => item.status !== prev.items[i].status);
      return {
        ...prev,
        stage,
        items,
        briefMarkdown:
          changed && !prev.briefEditedByUser
            ? generateBriefMarkdown(items, prev.projectType)
            : prev.briefMarkdown,
      };
    });
  }

  function handleAddMessage() {
    setErrorMessage(null);
    setDraft((prev) => {
      const nextNum = prev.messages.length + 1;
      const newMsg: ClientMessage = {
        id: `msg-${Date.now()}`,
        label: `Message ${nextNum}`,
        channel: "Email",
        text: "",
      };
      return {
        ...prev,
        messages: [...prev.messages, newMsg],
      };
    });
  }

  function handleRemoveMessage(id: string) {
    setErrorMessage(null);
    setDraft((prev) => {
      const remaining = prev.messages.filter((m) => m.id !== id);
      const relabeled = (
        remaining.length > 0 ? remaining : createDefaultMessages("")
      ).map((m, idx) => ({
        ...m,
        label: `Message ${idx + 1}`,
      }));
      return {
        ...prev,
        messages: relabeled,
      };
    });
  }

  function handleTrySampleProject() {
    setErrorMessage(null);
    setDraft((prev) => ({
      ...prev,
      messages: SAMPLE_PROJECT_MESSAGES.map((m) => ({ ...m })),
    }));
  }

  /** Loads a fresh sample project and reviews it on this device. */
  function handleLoadJudgeDemo() {
    const hasWork = draft.items.length > 0 || draft.signOffs.length > 0;
    if (hasWork && !window.confirm("Replace your current project with the demo project?")) return;
    const messages = JUDGE_DEMO_MESSAGES.map((m) => ({ ...m }));
    const review = runRuleEngineOnMessages(messages, { mode: "request" });
    const briefMarkdown = generateBriefMarkdown(review.items, review.projectType);
    setErrorMessage(null);
    setApprovalError(null);
    setDraft({
      ...EMPTY_DRAFT_STATE,
      stage: "review",
      messages,
      rulesOnly: true,
      reviewed: snapshot(messages),
      items: review.items,
      projectType: review.projectType,
      engine: review.engine,
      briefMarkdown,
      versions: createVersionSnapshot([], {
        label: "Initial review",
        items: review.items,
        briefMarkdown,
      }),
    });
  }

  function handleSelectSample(sample: SampleRequest) {
    setErrorMessage(null);
    setDraft((prev) => ({
      ...prev,
      messages: sample.messages
        ? sample.messages.map((m) => ({ ...m }))
        : createDefaultMessages(sample.text),
    }));
  }

  function handleToggleRulesOnly(value: boolean) {
    setDraft((prev) => ({
      ...prev,
      rulesOnly: value,
    }));
  }

  async function handleAnalyze() {
    const combinedText = draft.messages
      .map((m) => m.text)
      .filter((t) => t.trim().length > 0)
      .join("\n");

    if (!combinedText.trim()) {
      setErrorMessage("Please paste a client message or try a sample project first.");
      return;
    }
    if (combinedText.length > MAX_INPUT_CHARS) {
      setErrorMessage(
        `Combined messages are too long (${combinedText.length.toLocaleString()} characters). Please keep them under ${MAX_INPUT_CHARS.toLocaleString()} characters.`
      );
      return;
    }

    setErrorMessage(null);
    setIsAnalyzing(true);
    try {
      const result = await analyze({
        messages: draft.messages,
        rulesOnly: draft.rulesOnly,
        mode: "request",
      });
      if (!result.ok) {
        setErrorMessage(result.error);
        return;
      }

      setDraft((prev) => {
        const nextBrief = generateBriefMarkdown(
          result.data.items,
          result.data.projectType
        );
        const nextVersions = createVersionSnapshot(prev.versions ?? [], {
          label: "Initial review",
          items: result.data.items,
          briefMarkdown: nextBrief,
        });
        return {
          ...prev,
          stage: "review",
          items: result.data.items,
          projectType: result.data.projectType,
          engine: result.data.engine,
          fallbackReason: result.data.fallbackReason,
          notice: result.data.notice,
          briefMarkdown: nextBrief,
          briefEditedByUser: false,
          sources: [],
          reviewed: snapshot(prev.messages),
          versions: nextVersions,
        };
      });
    } catch {
      setErrorMessage("Could not review these messages. Please try again.");
    } finally {
      setIsAnalyzing(false);
    }
  }

  function handleUpdateItem(updated: Item) {
    setDraft((prev) => {
      const nextItems = prev.items.map((it) =>
        it.id === updated.id ? updated : it
      );
      const nextBrief = prev.briefEditedByUser
        ? prev.briefMarkdown
        : generateBriefMarkdown(nextItems, prev.projectType);
      const nextVersions = createVersionSnapshot(prev.versions ?? [], {
        label: `Edited item: ${updated.text.slice(0, 40)}`,
        items: nextItems,
        briefMarkdown: nextBrief,
      });
      return {
        ...prev,
        items: nextItems,
        briefMarkdown: nextBrief,
        versions: nextVersions,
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
    if (
      draft.signOffs.length > 0 &&
      !window.confirm("This deletes the locked, acknowledged plans stored in this browser. Continue?")
    ) {
      return;
    }
    clearDraft();
    setErrorMessage(null);
    setApprovalError(null);
    setDraft(EMPTY_DRAFT_STATE);
  }

  async function handleCreateOrUpdateApprovalLink() {
    setApprovalError(null);
    setIsPublishingApproval(true);
    try {
      const currentVersionNumber =
        draft.versions && draft.versions.length > 0
          ? draft.versions[draft.versions.length - 1].versionNumber
          : 1;
      const res = await fetch("/api/approvals", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          existingId: draft.approvalOwnerKey ? draft.approvalId : null,
          ownerKey: draft.approvalOwnerKey,
          projectType: draft.projectType,
          briefMarkdown: draft.briefMarkdown,
          items: draft.items,
          versionNumber: currentVersionNumber,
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
            : "Could not create shareable approval link.";
        setApprovalError(msg);
        return;
      }

      const parsed = ApprovalRecordSchema.safeParse(
        typeof json === "object" && json !== null && "record" in json
          ? (json as { record: unknown }).record
          : null
      );
      if (!parsed.success) {
        setApprovalError("Unexpected approval link response.");
        return;
      }

      setDraft((prev) => ({
        ...prev,
        approvalId: parsed.data.id,
        approvalRecord: parsed.data,
        approvalOwnerKey: (json as { ownerKey?: string }).ownerKey ?? prev.approvalOwnerKey,
      }));
    } catch {
      setApprovalError("Network error while creating shareable link.");
    } finally {
      setIsPublishingApproval(false);
    }
  }

  async function handleRefreshApprovalStatus() {
    if (!draft.approvalId) return;
    setApprovalError(null);
    setIsRefreshingApproval(true);
    try {
      const res = await fetch(
        `/api/approvals/${encodeURIComponent(draft.approvalId)}`
      );
      const json: unknown = await res.json();
      if (!res.ok) {
        setApprovalError("Could not refresh client feedback.");
        return;
      }

      const parsed = ApprovalRecordSchema.safeParse(
        typeof json === "object" && json !== null && "record" in json
          ? (json as { record: unknown }).record
          : null
      );
      if (parsed.success) {
        setDraft((prev) => ({
          ...prev,
          approvalRecord: parsed.data,
        }));
      }
    } catch {
      setApprovalError("Network error while refreshing client feedback.");
    } finally {
      setIsRefreshingApproval(false);
    }
  }

  function handleCreateChangeRequest(input: {
    title: string;
    description: string;
    category: ItemCategory;
    impactSummary: string;
    requestedBy: string;
  }) {
    const newCr = createChangeRequestRecord(input);
    setDraft((prev) => ({
      ...prev,
      changeRequests: [newCr, ...(prev.changeRequests ?? [])],
    }));
  }

  function handleAcceptChangeRequest(id: string) {
    setDraft((prev) => {
      const res = acceptChangeRequest({
        changeRequests: prev.changeRequests ?? [],
        changeRequestId: id,
        items: prev.items,
        projectType: prev.projectType,
        versions: prev.versions ?? [],
      });
      return {
        ...prev,
        changeRequests: res.changeRequests,
        items: res.items,
        briefMarkdown: res.briefMarkdown,
        briefEditedByUser: false,
        versions: res.versions,
      };
    });
  }

  function handleRejectChangeRequest(id: string) {
    setDraft((prev) => ({
      ...prev,
      changeRequests: rejectChangeRequest(prev.changeRequests ?? [], id),
    }));
  }

  function handleRestoreVersion(versionId: string) {
    setDraft((prev) => {
      const restored = restoreVersionSnapshot(prev.versions ?? [], versionId);
      if (!restored) return prev;
      return {
        ...prev,
        items: restored.items,
        briefMarkdown: restored.briefMarkdown,
        briefEditedByUser: false,
        versions: restored.versions,
      };
    });
  }

  return (
    <div className="min-h-screen flex flex-col">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-md focus:bg-stone-900 focus:px-3 focus:py-2 focus:text-sm focus:font-semibold focus:text-white"
      >
        Skip to workspace
      </a>

      {/* Header & 4-Step Stepper */}
      <header className="border-b border-stone-200 bg-white">
        <div className="mx-auto flex max-w-6xl flex-col gap-3 px-4 py-3.5 xl:flex-row xl:items-center xl:justify-between sm:px-6">
          <div className="flex shrink-0 items-center gap-2.5">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-stone-900 text-white">
              <FileCheck2 className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <h1 className="text-base font-bold tracking-tight text-stone-900">
                BriefReady
              </h1>
              <p className="text-xs text-stone-600">
                Evidence-backed briefs, budgets, timelines &amp; client approval
              </p>
            </div>
          </div>

          <nav aria-label="Workflow steps" className="w-full xl:w-auto">
            <ol className="grid grid-cols-2 gap-1.5 rounded-lg border border-stone-200 bg-stone-100 p-1 sm:flex sm:flex-wrap sm:items-center">
              {STAGES.map((stage, idx) => {
                const active = draft.stage === stage.id;
                return (
                  <li key={stage.id} className="flex items-center">
                    <button
                      type="button"
                      onClick={() => goToStage(stage.id)}
                      aria-current={active ? "step" : undefined}
                      className={`w-full rounded-md px-2.5 py-1.5 text-center text-xs font-semibold transition-colors sm:w-auto sm:text-xs ${
                        active
                          ? "bg-white text-stone-900 shadow-xs"
                          : "text-stone-600 hover:text-stone-900"
                      }`}
                    >
                      <span className="sm:hidden">{stage.shortLabel}</span>
                      <span className="hidden sm:inline">{stage.label}</span>
                    </button>
                    {idx < STAGES.length - 1 && (
                      <ChevronRight
                        className="mx-0.5 hidden h-3.5 w-3.5 shrink-0 text-stone-400 sm:inline"
                        aria-hidden="true"
                      />
                    )}
                  </li>
                );
              })}
            </ol>
          </nav>
          <OfflineStatus />
        </div>
      </header>

      {/* Main Content */}
      <main id="main-content" className="flex-1 px-4 py-6 sm:px-6 sm:py-8">
        {isAnalyzing ? (
          <AnalysisSkeleton />
        ) : (
          <>
            {draft.stage === "paste" && (
              <StagePaste
                messages={draft.messages}
                onChangeMessage={handleChangeMessage}
                onAddMessage={handleAddMessage}
                onRemoveMessage={handleRemoveMessage}
                rulesOnly={draft.rulesOnly}
                onToggleRulesOnly={handleToggleRulesOnly}
                onAnalyze={handleAnalyze}
                onTrySampleProject={handleTrySampleProject}
                onLoadJudgeDemo={handleLoadJudgeDemo}
                onSelectSample={handleSelectSample}
                onClear={() =>
                  setDraft((prev) => ({
                    ...prev,
                    messages: createDefaultMessages(""),
                  }))
                }
                onExportBackup={() => {
                  const blob = new Blob([exportDraftJson(draft)], {
                    type: "application/json",
                  });
                  const url = URL.createObjectURL(blob);
                  const a = document.createElement("a");
                  a.href = url;
                  a.download = `briefready-backup-${new Date().toISOString().slice(0, 10)}.json`;
                  a.click();
                  URL.revokeObjectURL(url);
                }}
                onImportBackup={(raw) => {
                  const res = importDraftJson(raw);
                  if (!res.ok) return { ok: false, error: res.error };
                  setErrorMessage(null);
                  setDraft(res.draft);
                  return { ok: true };
                }}
                isAnalyzing={isAnalyzing}
                errorMessage={errorMessage}
              />
            )}

            {draft.stage === "review" && (
              <StageReview
                messages={[...draft.messages, ...draft.sources]}
                items={draft.items}
                engine={draft.engine}
                fallbackReason={draft.fallbackReason}
                notice={draft.notice}
                onUpdateItem={handleUpdateItem}
                onReplaceItems={(items, label = "Added a missed point") =>
                  setDraft((prev) => {
                    const briefMarkdown = prev.briefEditedByUser
                      ? prev.briefMarkdown
                      : generateBriefMarkdown(items, prev.projectType);
                    return {
                      ...prev,
                      items,
                      briefMarkdown,
                      versions: createVersionSnapshot(prev.versions, {
                        label,
                        items,
                        briefMarkdown,
                      }),
                    };
                  })
                }
                onGoToPaste={() => goToStage("paste")
                }
                onGoToBudgetTimeline={() => goToStage("budget_timeline")
                }
                onRunReview={() => void handleAnalyze()}
              />
            )}

            {draft.stage === "budget_timeline" && (
              <StageBudgetTimeline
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
                onApplyReplyUpdates={(nextItems, source) =>
                  setDraft((prev) => {
                    const nextBrief = prev.briefEditedByUser
                      ? prev.briefMarkdown
                      : generateBriefMarkdown(nextItems, prev.projectType);
                    return {
                      ...prev,
                      items: nextItems,
                      briefMarkdown: nextBrief,
                      sources: [...prev.sources, source],
                      reviewed: { ...prev.reviewed, ...snapshot([source]) },
                      versions: createVersionSnapshot(prev.versions ?? [], {
                        label: "Applied client reply",
                        items: nextItems,
                        briefMarkdown: nextBrief,
                      }),
                    };
                  })
                }
                onClearAll={handleClearAll}
                onGoToPaste={() => goToStage("paste")
                }
                onGoToCompare={() => goToStage("compare")
                }
                onGoToApproval={() => goToStage("approval")
                }
                hasInputText={draft.messages.some((m) => m.text.trim().length > 0)}
                onRunReview={() => void handleAnalyze()}
              />
            )}

            {draft.stage === "compare" && (
              <StageCompare
                items={draft.items}
                briefMarkdown={draft.briefMarkdown}
                versions={draft.versions ?? []}
                changeRequests={draft.changeRequests ?? []}
                onGoToPaste={() => goToStage("paste")}
                onGoToPlan={() => goToStage("plan")}
                onSaveVersion={(label) =>
                  setDraft((prev) => ({
                    ...prev,
                    versions: createVersionSnapshot(prev.versions, {
                      label,
                      items: prev.items,
                      briefMarkdown: prev.briefMarkdown,
                    }),
                  }))
                }
                onApply={(nextItems, source, changeRequestId) =>
                  setDraft((prev) => {
                    const nextBrief = generateBriefMarkdown(nextItems, prev.projectType);
                    return {
                      ...prev,
                      items: nextItems,
                      briefMarkdown: nextBrief,
                      briefEditedByUser: false,
                      sources: [...prev.sources, source],
                      reviewed: { ...prev.reviewed, ...snapshot([source]) },
                      changeRequests: prev.changeRequests.map((cr) =>
                        cr.id === changeRequestId
                          ? { ...cr, status: "accepted", resolvedAt: new Date().toISOString() }
                          : cr
                      ),
                      versions: createVersionSnapshot(prev.versions, {
                        label: `Approved ${source.label.toLowerCase()}`,
                        items: nextItems,
                        briefMarkdown: nextBrief,
                      }),
                    };
                  })
                }
              />
            )}

            {draft.stage === "plan" && (
              <StagePlan
                items={draft.items}
                plan={draft.plan}
                signOffs={draft.signOffs}
                onChangePlan={(plan) => setDraft((prev) => ({ ...prev, plan }))}
                onSignOff={(signOff) =>
                  setDraft((prev) => ({ ...prev, signOffs: [...prev.signOffs, signOff] }))
                }
                onGoToReview={() => goToStage("review")}
                onGoToApproval={() => goToStage("approval")}
              />
            )}

            {draft.stage === "approval" && (
              <StageApproval
                items={draft.items}
                briefMarkdown={draft.briefMarkdown}
                approvalId={draft.approvalId ?? null}
                approvalRecord={draft.approvalRecord ?? null}
                versions={draft.versions ?? []}
                changeRequests={draft.changeRequests ?? []}
                isPublishingApproval={isPublishingApproval}
                isRefreshingApproval={isRefreshingApproval}
                approvalError={approvalError}
                onCreateOrUpdateApprovalLink={() =>
                  void handleCreateOrUpdateApprovalLink()
                }
                onRefreshApprovalStatus={() => void handleRefreshApprovalStatus()}
                onCreateChangeRequest={handleCreateChangeRequest}
                onAcceptChangeRequest={handleAcceptChangeRequest}
                onRejectChangeRequest={handleRejectChangeRequest}
                onRestoreVersion={handleRestoreVersion}
                onGoToPaste={() => goToStage("paste")
                }
                onGoToBudgetTimeline={() => goToStage("budget_timeline")
                }
                hasInputText={draft.messages.some((m) => m.text.trim().length > 0)}
                onRunReview={() => void handleAnalyze()}
              />
            )}
          </>
        )}
      </main>
    </div>
  );
}
