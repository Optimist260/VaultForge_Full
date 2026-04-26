import { describe, expect, it } from "vitest";
import { DockerCommandBuilder } from "../../src/main/services/DockerCommandBuilder";

describe("DockerCommandBuilder", () => {
  it("builds a docker run command", () => {
    const builder = new DockerCommandBuilder();
    const command = builder.build({
      workspaceDir: "C:/repo",
      stagingDir: "C:/repo/generated",
      scriptPath: "C:/repo/src/main/workers/compile-runner.sh"
    });

    expect(command.command).toBe("docker");
    expect(command.args).toContain("run");
    expect(command.args).toContain("firmware-builder:stable");
  });
});
