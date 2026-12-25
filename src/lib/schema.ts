import { z } from "zod";

export const MAX_INPUT_CHARS = 5000;

export const ItemCategorySchema = z.enum([
  "deliverable",
  "feature",
  "constraint",
  "date",
  "responsibility",
  "decision",
]);
export type ItemCategory = z.infer<typeof ItemCategorySchema>;

export const ItemStatusSchema = z.enum(["confirmed", "assumed", "missing"]);
export type ItemStatus = z.infer<typeof ItemStatusSchema>;

export const ItemSourceSchema = z.enum(["request", "reply", "user"]);
export type ItemSource = z.infer<typeof ItemSourceSchema>;

export const ItemImpactSchema = z.enum(["high", "medium", "low"]);
export type ItemImpact = z.infer<typeof ItemImpactSchema>;

export const DecisionKeySchema = z.enum([
  "pages_screens",
  "features",
  "content_owner",
  "design_references",
  "deadline",
  "budget",
  "hosting_domain",
  "definition_of_done",
  "revisions",
  "maintenance",
]);
export type DecisionKey = z.infer<typeof DecisionKeySchema>;

export const ProjectTypeSchema = z.enum(["website", "app", "design", "other"]);
export type ProjectType = z.infer<typeof ProjectTypeSchema>;

export const ClientMessageSchema = z.object({
  id: z.string().min(1),
  label: z.string().min(1),
  channel: z.string().min(1).default("Chat"),
  // No length cap here: over-long drafts must still load. The review request checks the limit.
  text: z.string(),
});
export type ClientMessage = z.infer<typeof ClientMessageSchema>;

export const ItemSchema = z.object({
  id: z.string().min(1),
  category: ItemCategorySchema,
  text: z.string().min(1),
  status: ItemStatusSchema,
  quote: z.string().nullable(),
  source: ItemSourceSchema,
  start: z.number().int().nonnegative().nullable(),
  end: z.number().int().nonnegative().nullable(),
  reason: z.string(),
  question: z.string(),
  impact: ItemImpactSchema,
  decisionKey: DecisionKeySchema.optional(),
  needsCheck: z.boolean().optional(),
  messageId: z.string().optional(),
  messageLabel: z.string().optional(),
  /** Set when the client later replaced or withdrew this wording. */
  supersededBy: z.string().optional(),
  /** Client wording kept as evidence after you edit an item. */
  originalQuote: z.string().optional(),
  originalMessageLabel: z.string().optional(),
  confirmedByUser: z.boolean().optional(),
});
export type Item = z.infer<typeof ItemSchema>;

export const AnalyzeModeSchema = z.enum(["request", "reply"]);
export type AnalyzeMode = z.infer<typeof AnalyzeModeSchema>;

export const AnalyzeRequestSchema = z
  .object({
    text: z.string().optional(),
    messages: z.array(ClientMessageSchema).min(1).max(10).optional(),
    rulesOnly: z.boolean().optional().default(false),
    mode: AnalyzeModeSchema.optional().default("request"),
  })
  .superRefine((val, ctx) => {
    const combinedText = val.messages
      ? val.messages
          .map((m) => m.text)
          .filter((t) => t.trim().length > 0)
          .join("\n")
      : val.text ?? "";

    if (combinedText.trim().length === 0) {
      ctx.addIssue({
        code: "custom",
        message: "Please paste a client message before analysing.",
      });
      return;
    }

    if (combinedText.length > MAX_INPUT_CHARS) {
      ctx.addIssue({
        code: "custom",
        message: `Input exceeds the ${MAX_INPUT_CHARS.toLocaleString()} character limit.`,
      });
    }
  });
export type AnalyzeRequest = z.infer<typeof AnalyzeRequestSchema>;

export const AnalysisEngineSchema = z.enum(["ai", "rules"]);
export type AnalysisEngine = z.infer<typeof AnalysisEngineSchema>;

export const AnalyzeResponseSchema = z.object({
  items: z.array(ItemSchema),
  projectType: ProjectTypeSchema,
  engine: AnalysisEngineSchema,
  fallbackReason: z.string().nullable().default(null),
  notice: z.string().nullable().default(null),
});
export type AnalyzeResponse = z.infer<typeof AnalyzeResponseSchema>;

export const StageSchema = z.enum([
  "paste",
  "review",
  "budget_timeline",
  "compare",
  "plan",
  "approval",
]);
export type Stage = z.infer<typeof StageSchema>;

export const ApprovalStatusSchema = z.enum([
  "pending",
  "approved",
  "changes_requested",
]);
export type ApprovalStatus = z.infer<typeof ApprovalStatusSchema>;

export const ApprovalCommentSchema = z.object({
  id: z.string().min(1),
  authorName: z.string().trim().min(1).max(80),
  authorRole: z.enum(["client", "freelancer"]),
  itemId: z.string().nullable().optional().default(null),
  text: z.string().trim().min(1).max(1000),
  createdAt: z.string().min(1),
});
export type ApprovalComment = z.infer<typeof ApprovalCommentSchema>;

export const ApprovalRecordSchema = z.object({
  id: z.string().regex(/^[a-zA-Z0-9_-]{6,40}$/),
  createdAt: z.string().min(1),
  updatedAt: z.string().min(1),
  status: ApprovalStatusSchema,
  clientName: z.string().max(80).default(""),
  projectType: ProjectTypeSchema,
  briefMarkdown: z.string().max(30000),
  items: z.array(ItemSchema),
  comments: z.array(ApprovalCommentSchema),
  versionNumber: z.number().int().positive().default(1),
});
export type ApprovalRecord = z.infer<typeof ApprovalRecordSchema>;

export const CreateApprovalRequestSchema = z.object({
  existingId: z
    .string()
    .regex(/^[a-zA-Z0-9_-]{6,40}$/)
    .nullable()
    .optional(),
  projectType: ProjectTypeSchema,
  briefMarkdown: z.string().trim().min(1).max(30000),
  items: z.array(ItemSchema).min(1),
  versionNumber: z.number().int().positive().optional().default(1),
  /** Proves the caller created the link. Required to overwrite it. */
  ownerKey: z.string().max(64).nullable().optional(),
});

export const SubmitApprovalActionSchema = z
  .object({
    authorName: z.string().trim().min(1, "Please enter your name.").max(80),
    authorRole: z.enum(["client", "freelancer"]).optional().default("client"),
    commentText: z.string().trim().max(1000).optional().default(""),
    itemId: z.string().nullable().optional().default(null),
    decision: z.enum(["approved", "changes_requested"]).optional(),
  })
  .superRefine((val, ctx) => {
    if (!val.decision && val.commentText.length === 0) {
      ctx.addIssue({
        code: "custom",
        message: "Please write a comment or select an approval decision.",
      });
    }
  });

export const BriefVersionSchema = z.object({
  id: z.string().min(1),
  versionNumber: z.number().int().positive(),
  createdAt: z.string().min(1),
  label: z.string().min(1),
  items: z.array(ItemSchema),
  briefMarkdown: z.string(),
});
export type BriefVersion = z.infer<typeof BriefVersionSchema>;

export const ChangeRequestStatusSchema = z.enum([
  "pending",
  "accepted",
  "rejected",
]);
export type ChangeRequestStatus = z.infer<typeof ChangeRequestStatusSchema>;

export const ChangeRequestSchema = z.object({
  id: z.string().min(1),
  title: z.string().trim().min(1).max(160),
  description: z.string().trim().min(1).max(1000),
  category: ItemCategorySchema,
  impactSummary: z.string().trim().max(300).default(""),
  requestedBy: z.string().trim().min(1).max(80).default("Client"),
  status: ChangeRequestStatusSchema,
  createdAt: z.string().min(1),
  resolvedAt: z.string().nullable().default(null),
});
export type ChangeRequest = z.infer<typeof ChangeRequestSchema>;

export const MilestoneSchema = z.object({
  id: z.string().min(1),
  title: z.string().max(200),
  /** The generated title, so your renames survive an update. */
  autoTitle: z.string().optional(),
  kind: z.enum(["deliverable", "revision", "date"]),
  sourceItemId: z.string(),
  /** Client wording this milestone comes from. */
  quote: z.string().nullable(),
  targetDate: z.string().nullable(),
  durationDays: z.number().int().positive().nullable(),
  cost: z.number().nonnegative().nullable(),
  dependsOn: z.array(z.string()),
  done: z.boolean(),
});
export type Milestone = z.infer<typeof MilestoneSchema>;

export const PlanSchema = z.object({
  milestones: z.array(MilestoneSchema),
  startDate: z.string().nullable(),
  currency: z.string().max(8),
  scopeSignature: z.string(),
  createdAt: z.string(),
});
export type Plan = z.infer<typeof PlanSchema>;

export const SignOffSchema = z.object({
  id: z.string(),
  version: z.number().int().positive(),
  name: z.string().min(1).max(80),
  signedAt: z.string(),
  plan: PlanSchema,
  clientBudget: z.array(z.string()),
  exclusions: z.array(z.string()),
});
export type SignOff = z.infer<typeof SignOffSchema>;

export const DraftStateSchema = z.object({
  version: z.literal(2),
  stage: StageSchema,
  messages: z.array(ClientMessageSchema).min(1),
  rulesOnly: z.boolean(),
  items: z.array(ItemSchema),
  projectType: ProjectTypeSchema,
  engine: AnalysisEngineSchema.nullable(),
  fallbackReason: z.string().nullable(),
  notice: z.string().nullable(),
  briefMarkdown: z.string(),
  briefEditedByUser: z.boolean(),
  checkedDeliverables: z.record(z.string(), z.boolean()),
  replyText: z.string(),
  approvalId: z.string().nullable().optional().default(null),
  approvalRecord: ApprovalRecordSchema.nullable().optional().default(null),
  approvalOwnerKey: z.string().nullable().optional().default(null),
  versions: z.array(BriefVersionSchema).optional().default([]),
  changeRequests: z.array(ChangeRequestSchema).optional().default([]),
  /** Client replies and changes that accepted items quote from. */
  sources: z.array(ClientMessageSchema).optional().default([]),
  plan: PlanSchema.nullable().optional().default(null),
  signOffs: z.array(SignOffSchema).optional().default([]),
  /** Message text as it was when its items were extracted. */
  reviewed: z.record(z.string(), z.string()).optional().default({}),
});
export type DraftState = z.infer<typeof DraftStateSchema>;

export function createDefaultMessages(text = ""): ClientMessage[] {
  return [
    {
      id: "msg-1",
      label: "Message 1",
      channel: "WhatsApp",
      text,
    },
  ];
}

export const EMPTY_DRAFT_STATE: DraftState = {
  version: 2,
  stage: "paste",
  messages: createDefaultMessages(""),
  rulesOnly: false,
  items: [],
  projectType: "website",
  engine: null,
  fallbackReason: null,
  notice: null,
  briefMarkdown: "",
  briefEditedByUser: false,
  checkedDeliverables: {},
  replyText: "",
  approvalId: null,
  approvalRecord: null,
  approvalOwnerKey: null,
  versions: [],
  changeRequests: [],
  sources: [],
  plan: null,
  signOffs: [],
  reviewed: {},
};
