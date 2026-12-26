import {
  createDefaultMessages,
  DraftState,
  DraftStateSchema,
  EMPTY_DRAFT_STATE,
} from "./schema";

const DRAFT_STORAGE_KEY = "briefready.draft.v2";
const LEGACY_DRAFT_STORAGE_KEY = "briefready.draft.v1";
const BACKUP_STORAGE_KEY = "briefready.draft.unreadable";

function migrateLegacyStatus(status: unknown): "confirmed" | "assumed" | "missing" {
  if (status === "confirmed") return "confirmed";
  if (status === "missing") return "missing";
  return "assumed";
}

function migrateLegacyStage(
  stage: unknown
): DraftState["stage"] {
  if (stage === "paste" || stage === "review") return stage;
  if (stage === "brief" || stage === "budget_timeline") return "budget_timeline";
  if (stage === "approval") return "approval";
  return "paste";
}

export function loadDraft(): DraftState {
  if (typeof window === "undefined") {
    return EMPTY_DRAFT_STATE;
  }
  try {
    const raw =
      window.localStorage.getItem(DRAFT_STORAGE_KEY) ??
      window.localStorage.getItem(LEGACY_DRAFT_STORAGE_KEY);
    if (!raw) {
      return EMPTY_DRAFT_STATE;
    }
    const parsedJson: unknown = JSON.parse(raw);
    const direct = DraftStateSchema.safeParse(parsedJson);
    if (direct.success) {
      return direct.data;
    }

    // Attempt safe migration from v1 draft format
    if (
      typeof parsedJson === "object" &&
      parsedJson !== null &&
      (parsedJson as { version?: unknown }).version === 1
    ) {
      const legacy = parsedJson as Record<string, unknown>;
      const migrated = DraftStateSchema.safeParse({
        version: 2,
        stage: migrateLegacyStage(legacy.stage),
        messages: createDefaultMessages(
          typeof legacy.requestText === "string" ? legacy.requestText : ""
        ),
        rulesOnly: Boolean(legacy.rulesOnly),
        items: Array.isArray(legacy.items)
          ? legacy.items.map((item) =>
              typeof item === "object" && item !== null
                ? {
                    ...(item as Record<string, unknown>),
                    status: migrateLegacyStatus(
                      (item as Record<string, unknown>).status
                    ),
                    messageId: "msg-1",
                    messageLabel: "Message 1",
                  }
                : item
            )
          : [],
        projectType: legacy.projectType ?? "website",
        engine: legacy.engine ?? null,
        fallbackReason:
          typeof legacy.fallbackReason === "string" ? legacy.fallbackReason : null,
        notice: typeof legacy.notice === "string" ? legacy.notice : null,
        briefMarkdown:
          typeof legacy.briefMarkdown === "string" ? legacy.briefMarkdown : "",
        briefEditedByUser: Boolean(legacy.briefEditedByUser),
        checkedDeliverables:
          typeof legacy.checkedDeliverables === "object" &&
          legacy.checkedDeliverables !== null
            ? legacy.checkedDeliverables
            : {},
        replyText: typeof legacy.replyText === "string" ? legacy.replyText : "",
      });
      if (migrated.success) {
        return migrated.data;
      }
    }

    // Keep a copy of anything unreadable before the app saves over it.
    window.localStorage.setItem(BACKUP_STORAGE_KEY, raw);
    return EMPTY_DRAFT_STATE;
  } catch {
    return EMPTY_DRAFT_STATE;
  }
}

export function saveDraft(draft: DraftState): boolean {
  if (typeof window === "undefined") {
    return false;
  }
  try {
    window.localStorage.setItem(DRAFT_STORAGE_KEY, JSON.stringify(draft));
    return true;
  } catch {
    return false;
  }
}

export function clearDraft(): boolean {
  if (typeof window === "undefined") {
    return false;
  }
  try {
    window.localStorage.removeItem(DRAFT_STORAGE_KEY);
    window.localStorage.removeItem(LEGACY_DRAFT_STORAGE_KEY);
    return true;
  } catch {
    return false;
  }
}

export function exportDraftJson(draft: DraftState): string {
  return JSON.stringify(draft, null, 2);
}

export function importDraftJson(
  raw: string
): { ok: true; draft: DraftState } | { ok: false; error: string } {
  if (!raw.trim()) {
    return { ok: false, error: "Backup file is empty." };
  }
  if (raw.length > 500_000) {
    return { ok: false, error: "Backup file is too large (max 500 KB)." };
  }
  try {
    const parsedJson: unknown = JSON.parse(raw);
    const result = DraftStateSchema.safeParse(parsedJson);
    if (!result.success) {
      return { ok: false, error: "That file is not a valid BriefReady backup." };
    }
    return { ok: true, draft: result.data };
  } catch {
    return { ok: false, error: "Backup file contains invalid JSON." };
  }
}
