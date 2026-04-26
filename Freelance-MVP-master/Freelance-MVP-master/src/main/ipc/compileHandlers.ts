import { BrowserWindow, ipcMain } from "electron";
import path from "node:path";
import { startCompileRequestSchema, ipcChannels } from "../../shared/contracts/ipc";
import { decisionRequestSchema } from "../../shared/contracts/review";
import { CompileJobManager } from "../services/CompileJobManager";
import { ReviewAuditService } from "../services/ReviewAuditService";

export function registerCompileHandlers(
  mainWindow: BrowserWindow,
  workspaceDir: string,
  compileJobManager: CompileJobManager,
  reviewAuditService: ReviewAuditService
): void {
  compileJobManager.on("status", (event) => {
    mainWindow.webContents.send(ipcChannels.compileStatus, event);
  });

  compileJobManager.on("log", (event) => {
    mainWindow.webContents.send(ipcChannels.compileLog, event);
  });

  ipcMain.handle(ipcChannels.startCompile, async (_, rawRequest: unknown) => {
    const request = startCompileRequestSchema.parse(rawRequest);

    const jobId = await compileJobManager.startCompile(
      workspaceDir,
      path.join(workspaceDir, "generated"),
      path.join(workspaceDir, "src", "main", "workers", "compile-runner.sh")
    );

    const decisionEvent = decisionRequestSchema.parse({
      scope: "batch",
      decision: "approved",
      targetIds: request.approvedIds,
      operator: request.operator
    });

    await reviewAuditService.recordDecision(decisionEvent, [], jobId, "compile-started");

    return { jobId };
  });
}
