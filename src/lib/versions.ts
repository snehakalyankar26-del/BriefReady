import { generateBriefMarkdown } from "./brief-template";
import type {
  BriefVersion,
  ChangeRequest,
  Item,
  ItemCategory,
  ProjectType,
} from "./schema";

const MAX_VERSIONS = 30;

export function createVersionSnapshot(
  existingVersions: BriefVersion[],
  input: {
    label: string;
    items: Item[];
    briefMarkdown: string;
  }
): BriefVersion[] {
  const nextNumber =
    existingVersions.length > 0
      ? Math.max(...existingVersions.map((v) => v.versionNumber)) + 1
      : 1;

  const snapshot: BriefVersion = {
    id: `ver-${nextNumber}-${Date.now()}`,
    versionNumber: nextNumber,
    createdAt: new Date().toISOString(),
    label: input.label,
    items: input.items.map((item) => ({ ...item })),
    briefMarkdown: input.briefMarkdown,
  };

  const combined = [...existingVersions, snapshot];
  return combined.slice(-MAX_VERSIONS);
}

export function summarizeVersionDiff(
  previous: BriefVersion | undefined,
  current: BriefVersion
): string {
  if (!previous) {
    return `${current.items.length} items captured`;
  }

  const prevMap = new Map(previous.items.map((i) => [i.id, i]));
  const currMap = new Map(current.items.map((i) => [i.id, i]));

  let added = 0;
  let updated = 0;
  let removed = 0;

  for (const [id, item] of currMap.entries()) {
    const old = prevMap.get(id);
    if (!old) {
      added += 1;
    } else if (old.text !== item.text || old.status !== item.status) {
      updated += 1;
    }
  }

  for (const id of prevMap.keys()) {
    if (!currMap.has(id)) removed += 1;
  }

  const parts: string[] = [];
  if (added > 0) parts.push(`+${added} added`);
  if (updated > 0) parts.push(`~${updated} updated`);
  if (removed > 0) parts.push(`-${removed} removed`);
  if (parts.length === 0 && previous.briefMarkdown !== current.briefMarkdown) {
    parts.push("Brief text edited");
  }
  return parts.length > 0 ? parts.join(", ") : "No item changes";
}

export function restoreVersionSnapshot(
  existingVersions: BriefVersion[],
  versionId: string
): {
  items: Item[];
  briefMarkdown: string;
  versions: BriefVersion[];
} | null {
  const target = existingVersions.find((v) => v.id === versionId);
  if (!target) return null;

  const restoredItems = target.items.map((i) => ({ ...i }));
  const nextVersions = createVersionSnapshot(existingVersions, {
    label: `Restored from v${target.versionNumber}`,
    items: restoredItems,
    briefMarkdown: target.briefMarkdown,
  });

  return {
    items: restoredItems,
    briefMarkdown: target.briefMarkdown,
    versions: nextVersions,
  };
}

export function createChangeRequestRecord(input: {
  title: string;
  description: string;
  category: ItemCategory;
  impactSummary?: string;
  requestedBy?: string;
}): ChangeRequest {
  return {
    id: `cr-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    // Trimmed to the stored limits so a long entry can never break the saved draft.
    title: input.title.trim().slice(0, 160),
    description: input.description.trim().slice(0, 1000),
    category: input.category,
    impactSummary: (input.impactSummary ?? "").trim().slice(0, 300),
    requestedBy: (input.requestedBy ?? "Client").trim().slice(0, 80) || "Client",
    status: "pending",
    createdAt: new Date().toISOString(),
    resolvedAt: null,
  };
}

export function acceptChangeRequest(params: {
  changeRequests: ChangeRequest[];
  changeRequestId: string;
  items: Item[];
  projectType: ProjectType;
  versions: BriefVersion[];
}): {
  changeRequests: ChangeRequest[];
  items: Item[];
  briefMarkdown: string;
  versions: BriefVersion[];
} {
  const target = params.changeRequests.find(
    (cr) => cr.id === params.changeRequestId
  );
  if (!target || target.status !== "pending") {
    return {
      changeRequests: params.changeRequests,
      items: params.items,
      briefMarkdown: generateBriefMarkdown(params.items, params.projectType),
      versions: params.versions,
    };
  }

  const now = new Date().toISOString();
  const nextRequests = params.changeRequests.map((cr) =>
    cr.id === target.id
      ? { ...cr, status: "accepted" as const, resolvedAt: now }
      : cr
  );

  const newItem: Item = {
    id: `cr-item-${target.id}`,
    category: target.category,
    text: target.impactSummary
      ? `${target.title} (${target.impactSummary})`
      : target.title,
    status: "confirmed",
    quote: null,
    source: "user",
    start: null,
    end: null,
    reason: `Accepted change request from ${target.requestedBy}: ${target.description}`,
    originalQuote: target.description,
    originalMessageLabel: `Change request from ${target.requestedBy}`,
    question: "",
    impact: "high",
  };

  const nextItems = [...params.items, newItem];
  const nextBrief = generateBriefMarkdown(nextItems, params.projectType);
  const nextVersions = createVersionSnapshot(params.versions, {
    label: `Accepted CR: ${target.title}`,
    items: nextItems,
    briefMarkdown: nextBrief,
  });

  return {
    changeRequests: nextRequests,
    items: nextItems,
    briefMarkdown: nextBrief,
    versions: nextVersions,
  };
}

export function rejectChangeRequest(
  changeRequests: ChangeRequest[],
  changeRequestId: string
): ChangeRequest[] {
  const now = new Date().toISOString();
  return changeRequests.map((cr) =>
    cr.id === changeRequestId && cr.status === "pending"
      ? { ...cr, status: "rejected" as const, resolvedAt: now }
      : cr
  );
}
