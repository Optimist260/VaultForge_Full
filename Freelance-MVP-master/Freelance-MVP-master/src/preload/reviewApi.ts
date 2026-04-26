import { contextBridge, ipcRenderer } from "electron";
import type {
  AgentCommandRequest,
  AgentCommandResponse,
  CompileLogPayload,
  CompileStatusPayload,
  ExtractRulesResponse,
  LoadReviewItemsRequest,
  LoadReviewItemsResponse,
  RecordDecisionRequest,
  SaveCoreContextRulesResponse,
  SelectWorkspaceFolderResponse,
  SelectSdkDocumentsResponse,
  StartCompileRequest,
  StartCompileResponse,
  WorkspaceIngestResponse
} from "../shared/contracts/ipc";
import { ipcChannels } from "../shared/contracts/ipc";
import { contextApi } from "./contextApi";

export type ReviewApi = {
  loadReviewItems: (request: LoadReviewItemsRequest) => Promise<LoadReviewItemsResponse>;
  recordDecision: (request: RecordDecisionRequest) => Promise<{ success: true }>;
  startCompile: (request: StartCompileRequest) => Promise<StartCompileResponse>;
  selectWorkspaceFolder: () => Promise<SelectWorkspaceFolderResponse>;
  ingestWorkspace: (workspacePath: string) => Promise<WorkspaceIngestResponse>;
  selectSdkDocuments: () => Promise<SelectSdkDocumentsResponse>;
  extractRules: (filePaths: string[], existingRules?: string[]) => Promise<ExtractRulesResponse>;
  saveCoreContextRules: (rules: string[]) => Promise<SaveCoreContextRulesResponse>;
  dispatchAgentCommand: (request: AgentCommandRequest) => Promise<AgentCommandResponse>;
  onCompileStatus: (listener: (event: CompileStatusPayload) => void) => () => void;
  onCompileLog: (listener: (event: CompileLogPayload) => void) => () => void;
};

const api: ReviewApi = {
  loadReviewItems: (request) => ipcRenderer.invoke(ipcChannels.loadReviewItems, request),
  recordDecision: (request) => ipcRenderer.invoke(ipcChannels.recordDecision, request),
  startCompile: (request) => ipcRenderer.invoke(ipcChannels.startCompile, request),
  selectWorkspaceFolder: () => contextApi.selectWorkspaceFolder(),
  ingestWorkspace: (workspacePath) => contextApi.ingestWorkspace(workspacePath),
  selectSdkDocuments: () => contextApi.selectSdkDocuments(),
  extractRules: (filePaths, existingRules) => contextApi.extractRules(filePaths, existingRules),
  saveCoreContextRules: (rules) => contextApi.saveCoreContextRules(rules),
  dispatchAgentCommand: (request) => contextApi.dispatchAgentCommand(request),
  onCompileStatus: (listener) => {
    const wrapped = (_event: Electron.IpcRendererEvent, payload: CompileStatusPayload) => listener(payload);
    ipcRenderer.on(ipcChannels.compileStatus, wrapped);
    return () => ipcRenderer.removeListener(ipcChannels.compileStatus, wrapped);
  },
  onCompileLog: (listener) => {
    const wrapped = (_event: Electron.IpcRendererEvent, payload: CompileLogPayload) => listener(payload);
    ipcRenderer.on(ipcChannels.compileLog, wrapped);
    return () => ipcRenderer.removeListener(ipcChannels.compileLog, wrapped);
  }
};

contextBridge.exposeInMainWorld("reviewApi", api);
