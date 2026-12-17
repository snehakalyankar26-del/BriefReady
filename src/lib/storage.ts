import { DraftState, DraftStateSchema, EMPTY_DRAFT_STATE } from "./schema";

const DRAFT_STORAGE_KEY = "briefready.draft.v1";

export function loadDraft(): DraftState {
  if (typeof window === "undefined") {
    return EMPTY_DRAFT_STATE;
  }
  try {
    const raw = window.localStorage.getItem(DRAFT_STORAGE_KEY);
    if (!raw) {
      return EMPTY_DRAFT_STATE;
    }
    const parsedJson: unknown = JSON.parse(raw);
    const result = DraftStateSchema.safeParse(parsedJson);
    if (result.success) {
      return result.data;
    }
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
    return true;
  } catch {
    return false;
  }
}
