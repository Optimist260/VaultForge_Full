import fs from "node:fs/promises";
import path from "node:path";
import { spawn } from "node:child_process";

export class PreflightService {
  public async validateCompileEnvironment(workspaceDir: string): Promise<void> {
    await this.assertPathExists(workspaceDir, "Workspace directory does not exist");
    await this.assertDockerAvailable();
  }

  private async assertPathExists(targetPath: string, message: string): Promise<void> {
    try {
      await fs.access(path.resolve(targetPath));
    } catch {
      throw new Error(message);
    }
  }

  private async assertDockerAvailable(): Promise<void> {
    await new Promise<void>((resolve, reject) => {
      const child = spawn("docker", ["version"], {
        stdio: "ignore",
        windowsHide: true
      });

      child.once("error", reject);
      child.once("exit", (code) => {
        if (code === 0) {
          resolve();
          return;
        }

        reject(new Error("Docker daemon is unavailable"));
      });
    });
  }
}
