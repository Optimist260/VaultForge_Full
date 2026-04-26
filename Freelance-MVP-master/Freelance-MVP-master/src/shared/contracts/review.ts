import { z } from "zod";

export const reviewScopeSchema = z.enum(["file", "batch"]);
export type ReviewScope = z.infer<typeof reviewScopeSchema>;

export const reviewDecisionSchema = z.enum(["approved", "rejected"]);
export type ReviewDecision = z.infer<typeof reviewDecisionSchema>;

export const reviewItemSchema = z.object({
  id: z.string().min(1),
  path: z.string().min(1),
  language: z.string().default("cpp"),
  generatedContent: z.string(),
  baselineContent: z.string()
});
export type ReviewItem = z.infer<typeof reviewItemSchema>;

export const decisionRequestSchema = z.object({
  scope: reviewScopeSchema,
  decision: reviewDecisionSchema,
  targetIds: z.array(z.string().min(1)).min(1),
  operator: z.string().min(1)
});
export type DecisionRequest = z.infer<typeof decisionRequestSchema>;

export const auditEventSchema = z.object({
  eventId: z.string().min(1),
  timestamp: z.string().min(1),
  operator: z.string().min(1),
  scope: reviewScopeSchema,
  decision: reviewDecisionSchema,
  targetIds: z.array(z.string().min(1)).min(1),
  fileHashes: z.record(z.string(), z.string()),
  compileJobId: z.string().nullable(),
  outcome: z.enum(["recorded", "compile-started", "compile-failed"])
});
export type AuditEvent = z.infer<typeof auditEventSchema>;
