import { z } from "zod";
import { flowchartSpecSchema } from "../board/flowchart-schema";

const id = z.string().regex(/^[A-Za-z0-9][A-Za-z0-9_-]{0,63}$/);
const revision = z.number().int().nonnegative();
const requestId = z
  .string()
  .regex(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/);
const cp = (limit: number) =>
  z.string().refine((v) => Array.from(v).length <= limit);

export const practiceIdSchema = z.literal("binary_tree_v1");
export const practicePhaseSchema = z.enum([
  "awaiting_teach_back",
  "awaiting_spot_flaw",
  "awaiting_probe",
  "awaiting_recheck",
  "awaiting_transfer",
  "completed",
  "skipped",
]);
export const practiceVerdictSchema = z.enum([
  "correct",
  "incorrect",
  "unclear",
  "unassessed",
]);
export const practiceReasoningSchema = z.enum([
  "supported",
  "contradicted",
  "missing",
  "unclear",
  "unassessed",
]);
export const practiceAssistanceSchema = z.enum([
  "independent",
  "prompted",
  "after_feedback",
]);
export const practiceConfidenceSchema = z.enum(["guessing", "sure", "certain"]);
export const practiceMisconceptionCodeSchema = z.enum([
  "exactly_two",
  "counts_descendants",
  "depth_as_branching",
  "leaf_invalid",
]);
export const practiceConceptStateSchema = z.enum([
  "untested",
  "needs_review",
  "assisted",
  "independent",
]);
export const practiceEndReasonSchema = z.enum([
  "completed_independent",
  "completed_after_repair",
  "unresolved_after_recheck",
  "skipped",
]);

export const practiceSkipSchema = z.strictObject({
  requestId,
  baseRevision: revision,
  epoch: revision,
});

export const spotTheFlawOptionSchema = z.strictObject({
  id,
  studentLabel: cp(60).refine((v) => v.length > 0),
  verdict: cp(20).refine((v) => v.length > 0),
  explanation: cp(240).refine((v) => v.length > 0),
});

export const spotTheFlawPromptSchema = z.strictObject({
  question: cp(240).refine((v) => v.length > 0),
  options: z.array(spotTheFlawOptionSchema).length(2),
});

export const practiceAttemptSchema = z.strictObject({
  attemptId: id,
  promptId: id,
  phase: practicePhaseSchema,
  conceptId: id,
  studentMessageId: id,
  checkMessageId: id,
  verdict: practiceVerdictSchema,
  reasoning: practiceReasoningSchema,
  misconceptionCode: practiceMisconceptionCodeSchema.nullable().default(null),
  quote: cp(500).refine((v) => v.length > 0),
  confidence: practiceConfidenceSchema.nullable().default(null),
  assistance: practiceAssistanceSchema,
  source: z
    .enum(["scripted_rubric", "model_hypothesis"])
    .default("scripted_rubric"),
  sequence: z.number().int().min(1).max(6),
});

export const practiceConceptNodeSchema = z.strictObject({
  id,
  label: cp(120).refine((v) => v.length > 0),
  prerequisiteIds: z.array(id).max(4).default([]),
  evidenceAttemptIds: z.array(id).max(6).default([]),
  state: practiceConceptStateSchema.default("untested"),
});

export const practiceReceiptSchema = z.strictObject({
  initialQuote: cp(500).nullable().default(null),
  initialVerdict: practiceVerdictSchema.nullable().default(null),
  initialReasoning: practiceReasoningSchema.nullable().default(null),
  initialConfidence: practiceConfidenceSchema.nullable().default(null),
  interventionShown: z.boolean().default(false),
  revisedQuote: cp(500).nullable().default(null),
  transferVerdict: practiceVerdictSchema.nullable().default(null),
  transferReasoning: practiceReasoningSchema.nullable().default(null),
  transferAssistance: practiceAssistanceSchema.nullable().default(null),
  outcomeLabel: cp(120).refine((v) => v.length > 0),
});

export const practiceViewSchema = z.strictObject({
  protocolVersion: z.literal("1.0").default("1.0"),
  practiceId: practiceIdSchema,
  lessonId: id,
  phase: practicePhaseSchema,
  activePromptId: id.nullable().default(null),
  checkMessageId: id.nullable().default(null),
  promptText: cp(400).nullable().default(null),
  supportedExamples: z.array(cp(200)).max(6).default([]),
  spotTheFlaw: spotTheFlawPromptSchema.nullable().default(null),
  flowchart: flowchartSpecSchema.nullable().default(null),
  attempts: z.array(practiceAttemptSchema).max(6).default([]),
  conceptNodes: z.array(practiceConceptNodeSchema).min(1).max(4),
  endReason: practiceEndReasonSchema.nullable().default(null),
  nextStep: cp(240).nullable().default(null),
  receipt: practiceReceiptSchema.nullable().default(null),
});

export type PracticeView = z.infer<typeof practiceViewSchema>;
export type PracticeAttempt = z.infer<typeof practiceAttemptSchema>;
export type PracticeConceptNode = z.infer<typeof practiceConceptNodeSchema>;
export type PracticeConfidence = z.infer<typeof practiceConfidenceSchema>;
