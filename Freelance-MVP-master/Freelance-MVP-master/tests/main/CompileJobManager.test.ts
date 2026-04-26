import { describe, expect, it, vi } from "vitest";
import { CompileJobManager } from "../../src/main/services/CompileJobManager";
import { DockerCommandBuilder } from "../../src/main/services/DockerCommandBuilder";
import { PreflightService } from "../../src/main/services/PreflightService";

describe("CompileJobManager", () => {
  it("prevents parallel compile jobs", async () => {
    const preflight = new PreflightService();
    const builder = new DockerCommandBuilder();
    const manager = new CompileJobManager(builder, preflight);

    vi.spyOn(preflight, "validateCompileEnvironment").mockResolvedValue();
    vi.spyOn(builder, "build").mockReturnValue({
      command: process.execPath,
      args: ["-e", "setTimeout(() => process.exit(0), 500)"]
    });

    await manager.startCompile("C:/repo", "C:/repo/generated", "script.sh");

    await expect(manager.startCompile("C:/repo", "C:/repo/generated", "script.sh")).rejects.toThrow(
      "A compile job is already running"
    );
  });
});
