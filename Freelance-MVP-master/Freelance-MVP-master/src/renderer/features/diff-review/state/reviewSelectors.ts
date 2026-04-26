import { useReviewStore } from "./reviewStore";

const selectSelectedItem = (state: ReturnType<typeof useReviewStore.getState>) =>
  state.diffPairs.find((item) => item.id === state.selectedFileId) ?? null;

export function useSelectedItem() {
  return useReviewStore(selectSelectedItem);
}

const selectApprovedCount = (state: ReturnType<typeof useReviewStore.getState>) => {
  let count = 0;
  for (const item of state.diffPairs) {
    if (state.decisions[item.id] === "approved") count++;
  }
  return count;
};

const selectRejectedCount = (state: ReturnType<typeof useReviewStore.getState>) => {
  let count = 0;
  for (const item of state.diffPairs) {
    if (state.decisions[item.id] === "rejected") count++;
  }
  return count;
};

const selectPendingCount = (state: ReturnType<typeof useReviewStore.getState>) => {
  let count = 0;
  for (const item of state.diffPairs) {
    const decision = state.decisions[item.id] ?? "pending";
    if (decision === "pending") count++;
  }
  return count;
};

export function useReviewSummary() {
  const approved = useReviewStore(selectApprovedCount);
  const rejected = useReviewStore(selectRejectedCount);
  const pending = useReviewStore(selectPendingCount);
  return { approved, rejected, pending };
}

export const selectItems = (state: ReturnType<typeof useReviewStore.getState>) => state.diffPairs;
export const selectIsSetupComplete = (state: ReturnType<typeof useReviewStore.getState>) => state.isSetupComplete;
export const selectIsWorkspaceIngesting = (state: ReturnType<typeof useReviewStore.getState>) => state.isWorkspaceIngesting;
export const selectIngestError = (state: ReturnType<typeof useReviewStore.getState>) => state.ingestError;
export const selectSelectedFileId = (state: ReturnType<typeof useReviewStore.getState>) => state.selectedFileId;
export const selectDecisions = (state: ReturnType<typeof useReviewStore.getState>) => state.decisions;
export const selectScanStatus = (state: ReturnType<typeof useReviewStore.getState>) => state.scanStatus;
export const selectScanError = (state: ReturnType<typeof useReviewStore.getState>) => state.scanError;
export const selectCompileStatus = (state: ReturnType<typeof useReviewStore.getState>) => state.compileStatus;
export const selectCompileLogs = (state: ReturnType<typeof useReviewStore.getState>) => state.compileLogs;
export const selectWorkspacePath = (state: ReturnType<typeof useReviewStore.getState>) => state.workspacePath;
export const selectDocuments = (state: ReturnType<typeof useReviewStore.getState>) => state.documents;
export const selectWorkspaceSources = (state: ReturnType<typeof useReviewStore.getState>) => state.workspaceSources;
export const selectExtractedRules = (state: ReturnType<typeof useReviewStore.getState>) => state.extractedRules;
export const selectIsExtracting = (state: ReturnType<typeof useReviewStore.getState>) => state.isExtracting;
export const selectAgentLogs = (state: ReturnType<typeof useReviewStore.getState>) => state.agentLogs;
export const selectIsAgentGenerating = (state: ReturnType<typeof useReviewStore.getState>) => state.isAgentGenerating;
export const selectSelectFile = (state: ReturnType<typeof useReviewStore.getState>) => state.selectFile;
export const selectSetDecision = (state: ReturnType<typeof useReviewStore.getState>) => state.setDecision;
export const selectSetBatchDecision = (state: ReturnType<typeof useReviewStore.getState>) => state.setBatchDecision;
export const selectSelectSdkDocuments = (state: ReturnType<typeof useReviewStore.getState>) => state.selectSdkDocuments;
export const selectRunRuleExtraction = (state: ReturnType<typeof useReviewStore.getState>) => state.runRuleExtraction;
export const selectUpdateRule = (state: ReturnType<typeof useReviewStore.getState>) => state.updateRule;
export const selectDeleteRule = (state: ReturnType<typeof useReviewStore.getState>) => state.deleteRule;
export const selectSaveRulesToCoreContext = (state: ReturnType<typeof useReviewStore.getState>) => state.saveRulesToCoreContext;
export const selectDispatchAgentCommand = (state: ReturnType<typeof useReviewStore.getState>) => state.dispatchAgentCommand;
export const selectIngestWorkspace = (state: ReturnType<typeof useReviewStore.getState>) => state.ingestWorkspace;
export const selectSetIngestError = (state: ReturnType<typeof useReviewStore.getState>) => state.setIngestError;
