import { z } from "zod";
import { compileJobRequestSchema, compileStatusEventSchema, compileLogEventSchema } from "./compile";
import { decisionRequestSchema, reviewItemSchema } from "./review";

export const loadReviewItemsRequestSchema = z.object({
  workspacePath: z.string().min(1)
});
export type LoadReviewItemsRequest = z.infer<typeof loadReviewItemsRequestSchema>;

export const loadReviewItemsResponseSchema = z.array(reviewItemSchema);
export type LoadReviewItemsResponse = z.infer<typeof loadReviewItemsResponseSchema>;

export const recordDecisionRequestSchema = decisionRequestSchema;
export type RecordDecisionRequest = z.infer<typeof recordDecisionRequestSchema>;

export const startCompileRequestSchema = compileJobRequestSchema;
export type StartCompileRequest = z.infer<typeof startCompileRequestSchema>;

export const startCompileResponseSchema = z.object({
  jobId: z.string().min(1)
});
export type StartCompileResponse = z.infer<typeof startCompileResponseSchema>;

export const selectSdkDocumentsResponseSchema = z.array(z.string().min(1));
export type SelectSdkDocumentsResponse = z.infer<typeof selectSdkDocumentsResponseSchema>;

export const selectWorkspaceFolderResponseSchema = z.string().min(1).nullable();
export type SelectWorkspaceFolderResponse = z.infer<typeof selectWorkspaceFolderResponseSchema>;

const extractRulesRequestLegacySchema = z.object({
  filePath: z.string().min(1)
});

const extractRulesRequestMultiSchema = z.object({
  filePaths: z.array(z.string().min(1)).min(1),
  existingRules: z.array(z.string().min(1)).default([])
});

export const extractRulesRequestSchema = z
  .union([extractRulesRequestMultiSchema, extractRulesRequestLegacySchema])
  .transform((request) => {
    if ("filePaths" in request) {
      return {
        filePaths: request.filePaths,
        existingRules: request.existingRules
      };
    }

    return {
      filePaths: [request.filePath],
      existingRules: []
    };
  });
export type ExtractRulesRequest = z.infer<typeof extractRulesRequestSchema>;

export const extractRulesResponseSchema = z.array(z.string().min(1));
export type ExtractRulesResponse = z.infer<typeof extractRulesResponseSchema>;

export const saveCoreContextRulesRequestSchema = z.object({
  rules: z.array(z.string().min(1)).min(1)
});
export type SaveCoreContextRulesRequest = z.infer<typeof saveCoreContextRulesRequestSchema>;

export const saveCoreContextRulesResponseSchema = z.object({
  success: z.literal(true),
  savedPath: z.string().min(1)
});
export type SaveCoreContextRulesResponse = z.infer<typeof saveCoreContextRulesResponseSchema>;

export const workspaceIngestRequestSchema = z.object({
  workspacePath: z.string().min(1)
});
export type WorkspaceIngestRequest = z.infer<typeof workspaceIngestRequestSchema>;

export const workspaceIngestResponseSchema = z.object({
  rules: z.array(z.string().min(1)),
  scannedFiles: z.number().int().nonnegative(),
  skippedFiles: z.number().int().nonnegative(),
  sourceFiles: z.array(z.string().min(1))
});
export type WorkspaceIngestResponse = z.infer<typeof workspaceIngestResponseSchema>;

export const agentCommandRequestSchema = z.object({
  workspacePath: z.string().min(1),
  instruction: z.string().min(1),
  rules: z.array(z.string().min(1))
});
export type AgentCommandRequest = z.infer<typeof agentCommandRequestSchema>;

export const agentCommandResponseSchema = z.object({
  summary: z.string().min(1),
  logs: z.array(z.string()),
  writtenFiles: z.array(z.string())
});
export type AgentCommandResponse = z.infer<typeof agentCommandResponseSchema>;

export const ipcChannels = {
  loadReviewItems: "review:loadItems",
  recordDecision: "review:recordDecision",
  startCompile: "compile:start",
  compileStatus: "compile:status",
  compileLog: "compile:log",
  selectWorkspaceFolder: "context:selectWorkspaceFolder",
  selectSdkDocuments: "context:selectSdkDocuments",
  extractRules: "context:extractRules",
  saveCoreContextRules: "context:saveCoreContextRules",
  ingestWorkspace: "context:ingestWorkspace",
  dispatchAgentCommand: "agent:dispatchCommand"
} as const;

export type CompileStatusPayload = z.infer<typeof compileStatusEventSchema>;
export type CompileLogPayload = z.infer<typeof compileLogEventSchema>;
