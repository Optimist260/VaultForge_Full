import path from "node:path";

const ALLOWED_IMAGE = "firmware-builder:stable";
const ALLOWED_WORKDIR = "/workspace";

export type DockerPolicyInput = {
  workspaceDir: string;
  stagingDir: string;
  scriptPath: string;
};

export type DockerPolicyResolved = {
  image: string;
  workdir: string;
  workspaceDir: string;
  stagingDir: string;
  scriptPath: string;
};

export function resolveDockerPolicy(input: DockerPolicyInput): DockerPolicyResolved {
  const workspaceDir = path.resolve(input.workspaceDir);
  const stagingDir = path.resolve(input.stagingDir);
  const scriptPath = path.resolve(input.scriptPath);

  if (!stagingDir.startsWith(workspaceDir)) {
    throw new Error("Staging directory must be inside workspace");
  }

  return {
    image: ALLOWED_IMAGE,
    workdir: ALLOWED_WORKDIR,
    workspaceDir,
    stagingDir,
    scriptPath
  };
}
