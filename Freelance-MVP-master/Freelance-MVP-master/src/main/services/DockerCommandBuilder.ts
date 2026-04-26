import path from "node:path";
import { resolveDockerPolicy } from "../security/AllowlistPolicy";

export type DockerCommand = {
  command: string;
  args: string[];
};

export type BuildDockerCommandInput = {
  workspaceDir: string;
  stagingDir: string;
  scriptPath: string;
};

export class DockerCommandBuilder {
  public build(input: BuildDockerCommandInput): DockerCommand {
    const policy = resolveDockerPolicy({
      workspaceDir: input.workspaceDir,
      stagingDir: input.stagingDir,
      scriptPath: input.scriptPath
    });

    const scriptInContainer = path.posix.join(policy.workdir, "scripts", "compile-runner.sh");
    const workspacePosix = this.asPosix(policy.workspaceDir);

    return {
      command: "docker",
      args: [
        "run",
        "--rm",
        "-v",
        `${workspacePosix}:${policy.workdir}`,
        "-w",
        policy.workdir,
        policy.image,
        "bash",
        scriptInContainer
      ]
    };
  }

  private asPosix(inputPath: string): string {
    return inputPath.replace(/\\/g, "/");
  }
}
