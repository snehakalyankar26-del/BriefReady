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
  text: z.string().max(MAX_INPUT_CHARS),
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
  "approval",
]);
export type Stage = z.infer<typeof StageSchema>;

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
  replyText: z.string().max(MAX_INPUT_CHARS),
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
};
