import { useMemo } from "react";
import AgentCommandPanel from "./components/AgentCommandPanel";
import { FileListPanel } from "./components/FileListPanel";
import { KnowledgeBasePanel } from "./components/KnowledgeBasePanel";
import { MonacoDiffPanel } from "./components/MonacoDiffPanel";
import { ReviewActionPanel } from "./components/ReviewActionPanel";
import { useCompileStatus } from "./hooks/useCompileStatus";
import { useReviewData } from "./hooks/useReviewData";
import {
  useSelectedItem,
  useReviewSummary,
  selectItems,
  selectSelectedFileId,
  selectDecisions,
  selectScanStatus,
  selectScanError,
  selectCompileStatus,
  selectCompileLogs,
  selectWorkspacePath,
  selectDocuments,
  selectWorkspaceSources,
  selectExtractedRules,
  selectIsExtracting,
  selectAgentLogs,
  selectIsAgentGenerating,
  selectSelectFile,
  selectSetDecision,
  selectSetBatchDecision,
  selectSelectSdkDocuments,
  selectRunRuleExtraction,
  selectUpdateRule,
  selectDeleteRule,
  selectSaveRulesToCoreContext,
  selectDispatchAgentCommand
} from "./state/reviewSelectors";
import { getApprovedIds, useReviewStore } from "./state/reviewStore";
import type { ReviewDecision } from "../../../shared/contracts/review";

const OPERATOR = "local-operator";

export function DiffReviewStudio(): JSX.Element {
  const { refresh } = useReviewData();
  useCompileStatus();

  const selectedItem = useSelectedItem();
  const summary = useReviewSummary();

  const items = useReviewStore(selectItems);
  const selectedFileId = useReviewStore(selectSelectedFileId);
  const decisions = useReviewStore(selectDecisions);
  const scanStatus = useReviewStore(selectScanStatus);
  const scanError = useReviewStore(selectScanError);
  const compileStatus = useReviewStore(selectCompileStatus);
  const compileLogs = useReviewStore(selectCompileLogs);
  const workspacePath = useReviewStore(selectWorkspacePath);
  const documents = useReviewStore(selectDocuments);
  const workspaceSources = useReviewStore(selectWorkspaceSources);
  const extractedRules = useReviewStore(selectExtractedRules);
  const isExtracting = useReviewStore(selectIsExtracting);
  const agentLogs = useReviewStore(selectAgentLogs);
  const isAgentGenerating = useReviewStore(selectIsAgentGenerating);
  const selectFile = useReviewStore(selectSelectFile);
  const setDecision = useReviewStore(selectSetDecision);
  const setBatchDecision = useReviewStore(selectSetBatchDecision);
  const selectSdkDocuments = useReviewStore(selectSelectSdkDocuments);
  const runRuleExtraction = useReviewStore(selectRunRuleExtraction);
  const updateRule = useReviewStore(selectUpdateRule);
  const deleteRule = useReviewStore(selectDeleteRule);
  const saveRulesToCoreContext = useReviewStore(selectSaveRulesToCoreContext);
  const dispatchAgentCommand = useReviewStore(selectDispatchAgentCommand);
  const sources = useMemo(() => {
    const merged = [...workspaceSources, ...documents];
    const seen = new Set<string>();
    return merged.filter((document) => {
      if (seen.has(document.path)) {
        return false;
      }
      seen.add(document.path);
      return true;
    });
  }, [documents, workspaceSources]);

  const canRunCompile = useMemo(() => getApprovedIds().length > 0 && compileStatus !== "running", [compileStatus, decisions]);

  const recordDecision = async (scope: "file" | "batch", decision: ReviewDecision, targetIds: string[]): Promise<void> => {
    if (!window.reviewApi) {
      console.warn("IPC API not available");
      return;
    }

    if (targetIds.length === 0) {
      return;
    }

    await window.reviewApi.recordDecision({
      scope,
      decision,
      targetIds,
      operator: OPERATOR
    });
  };

  const approveFile = (): void => {
    if (!selectedFileId) return;
    setDecision(selectedFileId, "approved");
    void recordDecision("file", "approved", [selectedFileId]);
  };

  const rejectFile = (): void => {
    if (!selectedFileId) return;
    setDecision(selectedFileId, "rejected");
    void recordDecision("file", "rejected", [selectedFileId]);
  };

  const approveBatch = (): void => {
    const ids = items.map((item) => item.id);
    setBatchDecision("approved");
    void recordDecision("batch", "approved", ids);
  };

  const rejectBatch = (): void => {
    const ids = items.map((item) => item.id);
    setBatchDecision("rejected");
    void recordDecision("batch", "rejected", ids);
  };

  const startCompile = async (): Promise<void> => {
    if (!window.reviewApi) {
      console.warn("IPC API not available");
      return;
    }

    const approvedIds = getApprovedIds();
    if (approvedIds.length === 0) {
      return;
    }

    await window.reviewApi.startCompile({
      approvedIds,
      operator: OPERATOR
    });
  };

  return (
    <main className="studio-shell">
      <header className="topbar">
        <h1>Diff &amp; Review Studio</h1>
        <p>Mission Control for generated firmware review and compile handoff.</p>
        <p>Workspace: {workspacePath || "No workspace selected"}</p>
        <button type="button" onClick={() => void refresh()} disabled={scanStatus === "loading" || !workspacePath}>
          Refresh Files
        </button>
        {scanStatus === "loading" ? <p>Scanning generated and baseline folders...</p> : null}
        {scanStatus === "error" ? <p>{scanError}</p> : null}
      </header>
      <section className="studio-grid">
        <AgentCommandPanel
          agentLogs={agentLogs}
          isAgentGenerating={isAgentGenerating}
          onDispatchAgentCommand={dispatchAgentCommand}
        />
        <FileListPanel
          items={items}
          selectedFileId={selectedFileId}
          decisions={decisions}
          onSelect={selectFile}
        />
        <MonacoDiffPanel
          baselineContent={selectedItem?.baselineContent ?? ""}
          generatedContent={selectedItem?.generatedContent ?? ""}
          language={selectedItem?.language ?? "cpp"}
          hasSelection={selectedItem !== null}
        />
      </section>
      <section className="review-actions-section">
        <ReviewActionPanel
          hasItems={items.length > 0}
          canRunCompile={canRunCompile}
          summary={summary}
          compileStatus={compileStatus}
          compileLogs={compileLogs}
          onApproveFile={approveFile}
          onRejectFile={rejectFile}
          onApproveBatch={approveBatch}
          onRejectBatch={rejectBatch}
          onStartCompile={startCompile}
        />
      </section>
      <section className="knowledge-base-section">
        <KnowledgeBasePanel
          documents={sources}
          extractedRules={extractedRules.length > 0 ? extractedRules : []}
          isExtracting={isExtracting}
          onSelectDocuments={selectSdkDocuments}
          onScanAndExtract={runRuleExtraction}
          onUpdateRule={updateRule}
          onDeleteRule={deleteRule}
          onSave={saveRulesToCoreContext}
        />
      </section>
    </main>
  );
}
