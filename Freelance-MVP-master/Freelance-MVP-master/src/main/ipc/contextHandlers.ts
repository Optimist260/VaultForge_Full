import fs from "node:fs/promises";
import path from "node:path";
import { dialog, ipcMain } from "electron";
import {
  agentCommandRequestSchema,
  agentCommandResponseSchema,
  extractRulesRequestSchema,
  extractRulesResponseSchema,
  ipcChannels,
  saveCoreContextRulesRequestSchema,
  saveCoreContextRulesResponseSchema,
  selectSdkDocumentsResponseSchema,
  selectWorkspaceFolderResponseSchema,
  workspaceIngestRequestSchema,
  workspaceIngestResponseSchema
} from "../../shared/contracts/ipc";

export function registerContextHandlers(workspaceDir: string): void {
  const envTimeout = Number.parseInt(process.env.LOCAL_AI_TIMEOUT_MS ?? "", 10);
  const EXTRACT_TIMEOUT_MS = Number.isFinite(envTimeout) && envTimeout > 0 ? envTimeout : 900000;
  const INGEST_TIMEOUT_MS = 120000;
  const AGENT_TIMEOUT_MS = EXTRACT_TIMEOUT_MS;

  ipcMain.handle(ipcChannels.selectWorkspaceFolder, async () => {
    const result = await dialog.showOpenDialog({
      title: "Select Workspace Folder",
      properties: ["openDirectory"]
    });

    if (result.canceled || result.filePaths.length === 0) {
      return selectWorkspaceFolderResponseSchema.parse(null);
    }

    return selectWorkspaceFolderResponseSchema.parse(result.filePaths[0]);
  });

  ipcMain.handle(ipcChannels.selectSdkDocuments, async () => {
    const result = await dialog.showOpenDialog({
      title: "Select SDK Documents",
      properties: ["openFile", "multiSelections"],
      filters: [
        { name: "Documentation", extensions: ["pdf", "md", "txt", "doc", "docx"] },
        { name: "Firmware Source", extensions: ["c", "h", "cpp", "hpp", "cc", "cxx", "ino", "s", "asm", "py", "js", "ts", "json", "yaml", "yml"] },
        { name: "All files", extensions: ["*"] }
      ]
    });

    if (result.canceled) {
      return selectSdkDocumentsResponseSchema.parse([]);
    }

    return selectSdkDocumentsResponseSchema.parse(result.filePaths);
  });

  ipcMain.handle(ipcChannels.extractRules, async (_event, rawRequest: unknown) => {
    const request = extractRulesRequestSchema.parse(rawRequest);
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), EXTRACT_TIMEOUT_MS);

    try {
      const response = await fetch("http://127.0.0.1:8000/api/extract-rules", {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify({ file_paths: request.filePaths, existing_rules: request.existingRules }),
        signal: controller.signal
      });

      if (!response.ok) {
        const errorBody = await response.text();
        return extractRulesResponseSchema.parse([
          `Error: AI Engine returned ${response.status}. ${errorBody}`
        ]);
      }

      const payload: unknown = await response.json();
      const rules = Array.isArray(payload)
        ? payload
        : (typeof payload === "object" && payload !== null && Array.isArray((payload as { rules?: unknown }).rules)
            ? (payload as { rules: unknown[] }).rules
            : null);

      if (!rules) {
        throw new Error("AI Engine response did not include a rule array");
      }

      return extractRulesResponseSchema.parse(rules);
    } catch (error) {
      if (error instanceof Error && error.name === "AbortError") {
        return extractRulesResponseSchema.parse([
          `Error: Local AI Engine timed out after ${Math.floor(EXTRACT_TIMEOUT_MS / 1000)}s while waiting on inference. Increase LOCAL_AI_TIMEOUT_MS if needed and verify Ollama is running with mistral loaded.`
        ]);
      }

      return extractRulesResponseSchema.parse([
        "Error: Could not connect to local AI Engine. Verify FastAPI is on 127.0.0.1:8000 and Ollama is running."
      ]);
    } finally {
      clearTimeout(timeout);
    }
  });

  ipcMain.handle(ipcChannels.saveCoreContextRules, async (_event, rawRequest: unknown) => {
    const request = saveCoreContextRulesRequestSchema.parse(rawRequest);
    const rulesToPersist = Array.from(
      new Set(request.rules.map((rule) => rule.trim()).filter((rule) => rule.length > 0))
    );
    if (rulesToPersist.length === 0) {
      throw new Error("Refusing to save: rulebook is empty.");
    }

    const coreDir = path.join(workspaceDir, "core");
    const savePath = path.join(coreDir, "core-context-rules.json");

    await fs.mkdir(coreDir, { recursive: true });
    await fs.writeFile(savePath, JSON.stringify({ rules: rulesToPersist }, null, 2), "utf-8");

    return saveCoreContextRulesResponseSchema.parse({
      success: true,
      savedPath: savePath
    });
  });

  ipcMain.handle(ipcChannels.ingestWorkspace, async (_event, rawRequest: unknown) => {
    const request = workspaceIngestRequestSchema.parse(rawRequest);
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), INGEST_TIMEOUT_MS);

    try {
      const response = await fetch("http://127.0.0.1:8000/api/workspace/ingest", {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify({ workspace_path: request.workspacePath }),
        signal: controller.signal
      });

      if (!response.ok) {
        const errorBody = await response.text();
        throw new Error(`Workspace ingest failed (${response.status}): ${errorBody}`);
      }

      const payload = await response.json() as {
        rules?: unknown;
        scanned_files?: unknown;
        skipped_files?: unknown;
        source_files?: unknown;
      };

      return workspaceIngestResponseSchema.parse({
        rules: Array.isArray(payload.rules) ? payload.rules : [],
        scannedFiles: typeof payload.scanned_files === "number" ? payload.scanned_files : 0,
        skippedFiles: typeof payload.skipped_files === "number" ? payload.skipped_files : 0,
        sourceFiles: Array.isArray(payload.source_files) ? payload.source_files : []
      });
    } catch (error) {
      if (error instanceof Error && error.name === "AbortError") {
        throw new Error(
          `Workspace ingest timed out after ${Math.floor(EXTRACT_TIMEOUT_MS / 1000)}s.`
        );
      }

      throw error;
    } finally {
      clearTimeout(timeout);
    }
  });

  ipcMain.handle(ipcChannels.dispatchAgentCommand, async (_event, rawRequest: unknown) => {
    const request = agentCommandRequestSchema.parse(rawRequest);
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), AGENT_TIMEOUT_MS);

    try {
      const response = await fetch("http://127.0.0.1:8000/api/agent/execute", {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          workspace_path: request.workspacePath,
          instruction: request.instruction,
          rules: request.rules
        }),
        signal: controller.signal
      });

      if (!response.ok) {
        const errorBody = await response.text();
        throw new Error(`Agent dispatch failed (${response.status}): ${errorBody}`);
      }

      const payload = await response.json() as {
        summary?: unknown;
        logs?: unknown;
        written_files?: unknown;
      };

      return agentCommandResponseSchema.parse({
        summary: typeof payload.summary === "string" ? payload.summary : "Agent command complete.",
        logs: Array.isArray(payload.logs) ? payload.logs : [],
        writtenFiles: Array.isArray(payload.written_files) ? payload.written_files : []
      });
    } catch (error) {
      if (error instanceof Error && error.name === "AbortError") {
        throw new Error(`Agent execution timed out after ${Math.floor(AGENT_TIMEOUT_MS / 1000)}s.`);
      }

      throw error;
    } finally {
      clearTimeout(timeout);
    }
  });
}
