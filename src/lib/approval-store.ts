import crypto from "node:crypto";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { getStore } from "@netlify/blobs";
import {
  type ApprovalRecord,
  ApprovalRecordSchema,
  type Item,
  type ProjectType,
} from "./schema";

const BLOB_STORE_NAME = "briefready-approvals";
const LOCAL_DIR = path.join(os.tmpdir(), "briefready-approvals");
const memoryStore = new Map<string, ApprovalRecord>();

const SAFE_ID_REGEX = /^[a-zA-Z0-9_-]{6,40}$/;

function assertSafeId(id: string): void {
  if (!SAFE_ID_REGEX.test(id)) {
    throw new Error("Invalid approval record ID.");
  }
}

async function readFromBlobs(id: string): Promise<ApprovalRecord | null> {
  try {
    const store = getStore(BLOB_STORE_NAME);
    const raw = await store.get(id, { type: "json" });
    if (!raw) return null;
    const parsed = ApprovalRecordSchema.safeParse(raw);
    return parsed.success ? parsed.data : null;
  } catch {
    return null;
  }
}

async function writeToBlobs(record: ApprovalRecord): Promise<boolean> {
  try {
    const store = getStore(BLOB_STORE_NAME);
    await store.setJSON(record.id, record);
    return true;
  } catch {
    return false;
  }
}

async function readFromLocalFallback(id: string): Promise<ApprovalRecord | null> {
  const inMemory = memoryStore.get(id);
  if (inMemory) return inMemory;

  try {
    const filePath = path.join(LOCAL_DIR, `${id}.json`);
    const raw = await fs.readFile(filePath, "utf8");
    const parsed = ApprovalRecordSchema.safeParse(JSON.parse(raw));
    if (parsed.success) {
      memoryStore.set(id, parsed.data);
      return parsed.data;
    }
    return null;
  } catch {
    return null;
  }
}

async function writeToLocalFallback(record: ApprovalRecord): Promise<void> {
  memoryStore.set(record.id, record);
  try {
    await fs.mkdir(LOCAL_DIR, { recursive: true });
    const filePath = path.join(LOCAL_DIR, `${record.id}.json`);
    await fs.writeFile(filePath, JSON.stringify(record), "utf8");
  } catch {
    // In-memory store remains available if filesystem is read-only
  }
}

export async function getApprovalRecord(
  id: string
): Promise<ApprovalRecord | null> {
  if (!SAFE_ID_REGEX.test(id)) return null;

  const fromBlobs = await readFromBlobs(id);
  if (fromBlobs) return fromBlobs;

  return readFromLocalFallback(id);
}

export async function saveApprovalRecord(
  record: ApprovalRecord
): Promise<ApprovalRecord> {
  assertSafeId(record.id);
  const validated = ApprovalRecordSchema.parse(record);

  const savedToBlobs = await writeToBlobs(validated);
  if (!savedToBlobs) {
    await writeToLocalFallback(validated);
  } else {
    memoryStore.set(validated.id, validated);
  }

  return validated;
}

const ownerHashes = new Map<string, string>();
const hashKey = (key: string) => crypto.createHash("sha256").update(key).digest("hex");

/** Stored apart from the record so it is never returned to anyone holding the link. */
async function readOwnerHash(id: string): Promise<string | null> {
  try {
    const stored = await getStore(BLOB_STORE_NAME).get(`owner-${id}`, { type: "text" });
    if (stored) return stored;
  } catch {
    // Not on Netlify: use the local fallback below.
  }
  const cached = ownerHashes.get(id);
  if (cached) return cached;
  try {
    return await fs.readFile(path.join(LOCAL_DIR, `${id}.owner`), "utf8");
  } catch {
    return null;
  }
}

async function writeOwnerHash(id: string, hash: string): Promise<void> {
  ownerHashes.set(id, hash);
  try {
    await getStore(BLOB_STORE_NAME).set(`owner-${id}`, hash);
    return;
  } catch {
    // Not on Netlify: use the local fallback below.
  }
  try {
    await fs.mkdir(LOCAL_DIR, { recursive: true });
    await fs.writeFile(path.join(LOCAL_DIR, `${id}.owner`), hash, "utf8");
  } catch {
    // In-memory map remains available if the filesystem is read-only.
  }
}

export class ApprovalOwnershipError extends Error {}

export async function createOrUpdateApprovalRecord(input: {
  ownerKey?: string | null;
  existingId?: string | null;
  projectType: ProjectType;
  briefMarkdown: string;
  items: Item[];
  versionNumber?: number;
}): Promise<{ record: ApprovalRecord; ownerKey: string }> {
  const now = new Date().toISOString();
  const existing = input.existingId
    ? await getApprovalRecord(input.existingId)
    : null;

  if (existing) {
    const expected = await readOwnerHash(existing.id);
    if (!input.ownerKey || !expected || hashKey(input.ownerKey) !== expected) {
      throw new ApprovalOwnershipError("Only the creator of this link can update it.");
    }
  }

  const ownerKey = existing ? input.ownerKey! : crypto.randomBytes(24).toString("hex");
  const id = existing?.id ?? crypto.randomBytes(6).toString("hex");
  const record: ApprovalRecord = {
    id,
    createdAt: existing?.createdAt ?? now,
    updatedAt: now,
    // A changed brief always needs a fresh decision.
    status: "pending",
    clientName: existing?.clientName ?? "",
    projectType: input.projectType,
    briefMarkdown: input.briefMarkdown,
    items: input.items,
    comments: existing?.comments ?? [],
    versionNumber: input.versionNumber ?? existing?.versionNumber ?? 1,
  };

  if (!existing) await writeOwnerHash(id, hashKey(ownerKey));
  return { record: await saveApprovalRecord(record), ownerKey };
}

export async function appendApprovalAction(
  id: string,
  action: {
    authorName: string;
    authorRole: "client" | "freelancer";
    commentText?: string;
    itemId?: string | null;
    decision?: "approved" | "changes_requested";
  }
): Promise<ApprovalRecord | null> {
  const existing = await getApprovalRecord(id);
  if (!existing) return null;

  const now = new Date().toISOString();
  const nextComments = [...existing.comments];

  if (action.commentText && action.commentText.trim().length > 0) {
    nextComments.push({
      id: `cmt-${crypto.randomBytes(4).toString("hex")}`,
      authorName: action.authorName.trim(),
      authorRole: action.authorRole,
      itemId: action.itemId ?? null,
      text: action.commentText.trim(),
      createdAt: now,
    });
  }

  const nextStatus = action.decision ?? existing.status;
  const nextClientName =
    action.authorRole === "client"
      ? action.authorName.trim()
      : existing.clientName;

  const updated: ApprovalRecord = {
    ...existing,
    updatedAt: now,
    status: nextStatus,
    clientName: nextClientName,
    comments: nextComments,
  };

  return saveApprovalRecord(updated);
}

export function resetApprovalStoreForTests(): void {
  memoryStore.clear();
  ownerHashes.clear();
}
