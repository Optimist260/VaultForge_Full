import { app, BrowserWindow } from "electron";
import path from "node:path";
import log from "electron-log";
import { FileDiffService } from "./services/FileDiffService";
import { ReviewAuditService } from "./services/ReviewAuditService";
import { DockerCommandBuilder } from "./services/DockerCommandBuilder";
import { PreflightService } from "./services/PreflightService";
import { CompileJobManager } from "./services/CompileJobManager";
import { InternalListener } from "./services/InternalListener";
import { registerReviewHandlers } from "./ipc/reviewHandlers";
import { registerCompileHandlers } from "./ipc/compileHandlers";
import { registerContextHandlers } from "./ipc/contextHandlers";
import type { ReviewItem } from "../shared/contracts/review";

const workspaceDir = process.cwd();
const fileDiffService = new FileDiffService();
const reviewAuditService = new ReviewAuditService(path.join(workspaceDir, "audit", "review-events.jsonl"));
const compileJobManager = new CompileJobManager(new DockerCommandBuilder(), new PreflightService());
const internalListener = new InternalListener(compileJobManager);

let mainWindow: BrowserWindow | null = null;
let currentItems: ReviewItem[] = [];

function createWindow(): BrowserWindow {
  const win = new BrowserWindow({
    width: 1600,
    height: 950,
    webPreferences: {
      preload: path.join(__dirname, "../preload/preload.js"),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true
    }
  });

  win.webContents.setWindowOpenHandler(() => ({ action: "deny" }));

  const devServerUrl = process.env.VITE_DEV_SERVER_URL || process.env["ELECTRON_RENDERER_URL"];
  if (devServerUrl) {
    void win.loadURL(devServerUrl);
  } else {
    void win.loadFile(path.join(__dirname, "../renderer/index.html"));
  }

  return win;
}

app.whenReady().then(() => {
  log.initialize();
  mainWindow = createWindow();

  internalListener.start();

  registerReviewHandlers(
    fileDiffService,
    reviewAuditService,
    () => currentItems,
    (items) => {
      currentItems = items;
    }
  );

  registerCompileHandlers(mainWindow, workspaceDir, compileJobManager, reviewAuditService);
  registerContextHandlers(workspaceDir);

  app.on("activate", () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      mainWindow = createWindow();
    }
  });
});

app.on("window-all-closed", () => {
  if (process.platform !== "darwin") {
    app.quit();
  }
});
