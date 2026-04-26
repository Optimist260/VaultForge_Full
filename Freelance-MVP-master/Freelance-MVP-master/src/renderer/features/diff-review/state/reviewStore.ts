import { create } from "zustand";
import type { CompileStatus } from "../../../../shared/contracts/compile";
import type { ReviewDecision, ReviewItem } from "../../../../shared/contracts/review";

type ItemState = ReviewDecision | "pending";
type ScanStatus = "idle" | "loading" | "ready" | "error";

export type KnowledgeDocument = {
  id: string;
  name: string;
  path: string;
};

type ReviewStore = {
  workspacePath: string;
  isSetupComplete: boolean;
  isWorkspaceIngesting: boolean;
  ingestError: string | null;
  workspaceSources: KnowledgeDocument[];
  diffPairs: ReviewItem[];
  selectedFileId: string | null;
  scanStatus: ScanStatus;
  scanError: string | null;
  decisions: Record<string, ItemState>;
  compileJobId: string | null;
  compileStatus: CompileStatus | null;
  compileLogs: string[];
  documents: KnowledgeDocument[];
  extractedRules: string[];
  isExtracting: boolean;
  agentLogs: string[];
  isAgentGenerating: boolean;
  setWorkspacePath: (workspacePath: string) => void;
  setIngestError: (ingestError: string | null) => void;
  ingestWorkspace: (workspacePath: string) => Promise<void>;
  setDiffPairs: (diffPairs: ReviewItem[]) => void;
  selectFile: (id: string) => void;
  setScanStatus: (scanStatus: ScanStatus, scanError?: string | null) => void;
  setDecision: (id: string, decision: ReviewDecision) => void;
  setBatchDecision: (decision: ReviewDecision) => void;
  setCompileStatus: (status: CompileStatus) => void;
  setCompileJobId: (jobId: string | null) => void;
  appendCompileLog: (chunk: string) => void;
  selectSdkDocuments: () => Promise<void>;
  runRuleExtraction: () => Promise<void>;
  updateRule: (index: number, value: string) => void;
  deleteRule: (index: number) => void;
  saveRulesToCoreContext: () => Promise<string>;
  dispatchAgentCommand: (instruction: string) => Promise<void>;
};

export const useReviewStore = create<ReviewStore>((set) => ({
  workspacePath: "",
  isSetupComplete: false,
  isWorkspaceIngesting: false,
  ingestError: null,
  workspaceSources: [],
  diffPairs: [],
  selectedFileId: null,
  scanStatus: "idle",
  scanError: null,
  decisions: {},
  compileJobId: null,
  compileStatus: null,
  compileLogs: [],
  documents: [],
  extractedRules: [],
  isExtracting: false,
  agentLogs: [],
  isAgentGenerating: false,
  setWorkspacePath: (workspacePath) => set(() => ({ workspacePath })),
  setIngestError: (ingestError) => set(() => ({ ingestError })),
  ingestWorkspace: async (workspacePath) => {
    if (typeof window === "undefined" || !window.reviewApi) {
      console.warn("IPC API not available");
      return;
    }

    const normalizedPath = workspacePath.trim();
    if (!normalizedPath) {
      return;
    }

    set(() => ({
      workspacePath: normalizedPath,
      isWorkspaceIngesting: true,
      ingestError: null,
      isSetupComplete: false
    }));

    try {
      const ingest = await window.reviewApi.ingestWorkspace(normalizedPath);
      const sourceFiles = Array.isArray(ingest.sourceFiles) ? ingest.sourceFiles : [];
      set(() => ({
        extractedRules: Array.isArray(ingest.rules) && ingest.rules.length > 0 ? ingest.rules : [],
        workspaceSources: sourceFiles.map((filePath) => {
          const normalized = filePath.replace(/\\/g, "/");
          const name = normalized.split("/").pop() ?? filePath;
          return {
            id: filePath,
            name,
            path: filePath
          };
        }),
        isSetupComplete: true
      }));
    } catch (error) {
      const message = error instanceof Error ? error.message : "Workspace ingest failed";
      set(() => ({ ingestError: message }));
    } finally {
      set(() => ({ isWorkspaceIngesting: false }));
    }
  },
  setDiffPairs: (diffPairs) =>
    set((state) => {
      const selectedFileId =
        state.selectedFileId && diffPairs.some((item) => item.id === state.selectedFileId)
          ? state.selectedFileId
          : (diffPairs[0]?.id ?? null);

      return {
        diffPairs,
        selectedFileId,
        decisions: Object.fromEntries(diffPairs.map((item) => [item.id, state.decisions[item.id] ?? "pending"]))
      };
    }),
  selectFile: (id) => set(() => ({ selectedFileId: id })),
  setScanStatus: (scanStatus, scanError = null) => set(() => ({ scanStatus, scanError })),
  setDecision: (id, decision) => set((state) => ({ decisions: { ...state.decisions, [id]: decision } })),
  setBatchDecision: (decision) =>
    set((state) => ({
      decisions: Object.fromEntries(state.diffPairs.map((item) => [item.id, decision]))
    })),
  setCompileStatus: (status) => set(() => ({ compileStatus: status })),
  setCompileJobId: (jobId) => set(() => ({ compileJobId: jobId })),
  appendCompileLog: (chunk) =>
    set((state) => ({
      compileLogs: [...state.compileLogs.slice(-499), chunk]
    })),
  selectSdkDocuments: async () => {
    if (typeof window === "undefined" || !window.reviewApi) {
      console.warn("IPC API not available");
      return;
    }

    const filePaths = await window.reviewApi.selectSdkDocuments();
    const documents = filePaths.map((filePath) => {
      const normalized = filePath.replace(/\\/g, "/");
      const name = normalized.split("/").pop() ?? filePath;
      return {
        id: filePath,
        name,
        path: filePath
      };
    });

    set(() => ({ documents }));
  },
  runRuleExtraction: async () => {
    if (typeof window === "undefined" || !window.reviewApi) {
      console.warn("IPC API not available");
      return;
    }

    const state = useReviewStore.getState();
    const filePaths = state.documents.map((document) => document.path).filter((path) => path.trim().length > 0);
    if (filePaths.length === 0) {
      return;
    }

    set(() => ({ isExtracting: true }));

    try {
      const existingRules = state.extractedRules.map((rule) => rule.trim()).filter((rule) => rule.length > 0);
      const extractedRules = await window.reviewApi.extractRules(filePaths, existingRules);
      set(() => ({ extractedRules }));
    } finally {
      set(() => ({ isExtracting: false }));
    }
  },
  updateRule: (index, value) =>
    set((state) => ({
      extractedRules: state.extractedRules.map((rule, ruleIndex) => (ruleIndex === index ? value : rule))
    })),
  deleteRule: (index) =>
    set((state) => ({
      extractedRules: state.extractedRules.filter((_rule, ruleIndex) => ruleIndex !== index)
    })),
  saveRulesToCoreContext: async () => {
    if (typeof window === "undefined" || !window.reviewApi) {
      console.warn("IPC API not available");
      return "";
    }

    const rules = useReviewStore
      .getState()
      .extractedRules.map((rule) => rule.trim())
      .filter((rule) => rule.length > 0);

    if (rules.length === 0) {
      return "";
    }

    const response = await window.reviewApi.saveCoreContextRules(rules);
    return response.savedPath;
  },
  dispatchAgentCommand: async (instruction) => {
    const trimmed = instruction.trim();
    if (!trimmed) {
      return;
    }

    if (typeof window === "undefined" || !window.reviewApi) {
      console.warn("IPC API not available");
      return;
    }

    const state = useReviewStore.getState();
    if (!state.workspacePath) {
      return;
    }

    const rules = state.extractedRules.map((rule) => rule.trim()).filter((rule) => rule.length > 0);

    set(() => ({ isAgentGenerating: true, agentLogs: [] }));

    try {
      const response = await window.reviewApi.dispatchAgentCommand({
        workspacePath: state.workspacePath,
        instruction: trimmed,
        rules
      });

      const logs = response.logs.length > 0
        ? response.logs
        : [response.summary];

      set(() => ({
        agentLogs: logs.slice(-200)
      }));
    } finally {
      set(() => ({ isAgentGenerating: false }));
    }
  }
}));

export function getApprovedIds(): string[] {
  const state = useReviewStore.getState();
  return state.diffPairs.filter((item) => state.decisions[item.id] === "approved").map((item) => item.id);
}
