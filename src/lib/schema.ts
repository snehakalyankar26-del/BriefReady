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

export const ItemStatusSchema = z.enum(["confirmed", "unclear", "missing"]);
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
});
export type Item = z.infer<typeof ItemSchema>;

export const AnalyzeModeSchema = z.enum(["request", "reply"]);
export type AnalyzeMode = z.infer<typeof AnalyzeModeSchema>;

export const AnalyzeRequestSchema = z.object({
  text: z
    .string()
    .trim()
    .min(1, "Please paste a client message before analysing.")
    .max(
      MAX_INPUT_CHARS,
      `Input exceeds the ${MAX_INPUT_CHARS.toLocaleString()} character limit.`
    ),
  rulesOnly: z.boolean().optional().default(false),
  mode: AnalyzeModeSchema.optional().default("request"),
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

export const StageSchema = z.enum(["paste", "review", "brief"]);
export type Stage = z.infer<typeof StageSchema>;

export const DraftStateSchema = z.object({
  version: z.literal(1),
  stage: StageSchema,
  requestText: z.string().max(MAX_INPUT_CHARS),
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

export const EMPTY_DRAFT_STATE: DraftState = {
  version: 1,
  stage: "paste",
  requestText: "",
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
