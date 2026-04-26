import { EventEmitter } from "node:events";
import { spawn, type ChildProcessWithoutNullStreams } from "node:child_process";
import { nanoid } from "nanoid";
import type { CompileLogEvent, CompileStatusEvent } from "../../shared/contracts/compile";
import { DockerCommandBuilder } from "./DockerCommandBuilder";
import { PreflightService } from "./PreflightService";
import { telemetryServer } from "./TelemetryServer";

export class CompileJobManager extends EventEmitter {
  private activeJobId: string | null = null;
  private activeChild: ChildProcessWithoutNullStreams | null = null;

  constructor(
    private readonly dockerCommandBuilder: DockerCommandBuilder,
    private readonly preflightService: PreflightService
  ) {
    super();
  }

  public async startCompile(workspaceDir: string, stagingDir: string, scriptPath: string): Promise<string> {
    if (this.activeJobId) {
      throw new Error("A compile job is already running");
    }

    await this.preflightService.validateCompileEnvironment(workspaceDir);

    const jobId = nanoid();
    this.activeJobId = jobId;

    this.emitStatus({
      jobId,
      status: "queued",
      message: "Compile job queued",
      timestamp: new Date().toISOString()
    });

    const dockerCommand = this.dockerCommandBuilder.build({
      workspaceDir,
      stagingDir,
      scriptPath
    });

    const child = spawn(dockerCommand.command, dockerCommand.args, {
      windowsHide: true,
      shell: false
    });
    this.activeChild = child;

    this.emitStatus({
      jobId,
      status: "running",
      message: "Compile job started",
      timestamp: new Date().toISOString()
    });

    child.stdout.on("data", (buffer) => {
      const chunk = buffer.toString();
      this.emitLog({
        jobId,
        stream: "stdout",
        chunk,
        timestamp: new Date().toISOString()
      });
      // Mirror to mobile
      telemetryServer.broadcastLog(`[BLD] ${chunk.trim()}`);
    });

    child.stderr.on("data", (buffer) => {
      const chunk = buffer.toString();
      this.emitLog({
        jobId,
        stream: "stderr",
        chunk,
        timestamp: new Date().toISOString()
      });
      // Mirror to mobile
      telemetryServer.broadcastLog(`[BLD] ${chunk.trim()}`);
    });

    child.once("error", (error) => {
      const message = `Compile process error: ${error.message}`;
      this.emitStatus({
        jobId,
        status: "failed",
        message,
        timestamp: new Date().toISOString()
      });
      telemetryServer.broadcastLog(`[ERR] ${message}`);
      this.clearActiveJob(jobId);
    });

    child.once("exit", (code) => {
      const status = code === 0 ? "completed" : "failed";
      const message = code === 0 ? "Compile succeeded" : `Compile failed with code ${code}`;
      this.emitStatus({
        jobId,
        status,
        message,
        timestamp: new Date().toISOString()
      });
      telemetryServer.broadcastLog(`[SYS] ${message}`);
      this.clearActiveJob(jobId);
    });

    return jobId;
  }

  public cancelActiveJob(): void {
    if (!this.activeChild || !this.activeJobId) {
      return;
    }

    this.activeChild.kill();
    this.emitStatus({
      jobId: this.activeJobId,
      status: "cancelled",
      message: "Compile cancelled by operator",
      timestamp: new Date().toISOString()
    });
    telemetryServer.broadcastLog(`[SYS] Compile cancelled by operator`);
    this.clearActiveJob(this.activeJobId);
  }

  private emitStatus(event: CompileStatusEvent): void {
    this.emit("status", event);
  }

  private emitLog(event: CompileLogEvent): void {
    this.emit("log", event);
  }

  private clearActiveJob(jobId: string): void {
    if (this.activeJobId !== jobId) {
      return;
    }

    this.activeChild = null;
    this.activeJobId = null;
  }
}
