import { ipcRenderer } from "electron";
import { ipcChannels } from "../shared/contracts/ipc";
import type {
  AgentCommandRequest,
  AgentCommandResponse,
  ExtractRulesResponse,
  SaveCoreContextRulesResponse,
  SelectSdkDocumentsResponse,
  SelectWorkspaceFolderResponse,
  WorkspaceIngestResponse
} from "../shared/contracts/ipc";

export const contextApi = {
  selectWorkspaceFolder: (): Promise<SelectWorkspaceFolderResponse> =>
    ipcRenderer.invoke(ipcChannels.selectWorkspaceFolder),
  selectSdkDocuments: (): Promise<SelectSdkDocumentsResponse> =>
    ipcRenderer.invoke(ipcChannels.selectSdkDocuments),
  extractRules: (filePaths: string[], existingRules: string[] = []): Promise<ExtractRulesResponse> =>
    ipcRenderer.invoke(ipcChannels.extractRules, { filePaths, existingRules }),
  saveCoreContextRules: (rules: string[]): Promise<SaveCoreContextRulesResponse> =>
    ipcRenderer.invoke(ipcChannels.saveCoreContextRules, { rules }),
  ingestWorkspace: (workspacePath: string): Promise<WorkspaceIngestResponse> =>
    ipcRenderer.invoke(ipcChannels.ingestWorkspace, { workspacePath }),
  dispatchAgentCommand: (request: AgentCommandRequest): Promise<AgentCommandResponse> =>
    ipcRenderer.invoke(ipcChannels.dispatchAgentCommand, request)
};
