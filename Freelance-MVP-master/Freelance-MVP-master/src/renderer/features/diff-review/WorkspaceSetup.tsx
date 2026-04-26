import { useEffect, useState } from "react";
import { useReviewStore } from "./state/reviewStore";
import {
  selectIngestError,
  selectIngestWorkspace,
  selectIsWorkspaceIngesting,
  selectSetIngestError,
  selectWorkspacePath
} from "./state/reviewSelectors";

export function WorkspaceSetup(): JSX.Element {
  const workspacePath = useReviewStore(selectWorkspacePath);
  const isWorkspaceIngesting = useReviewStore(selectIsWorkspaceIngesting);
  const ingestError = useReviewStore(selectIngestError);
  const ingestWorkspace = useReviewStore(selectIngestWorkspace);
  const setIngestError = useReviewStore(selectSetIngestError);
  const [manualWorkspacePath, setManualWorkspacePath] = useState("");

  useEffect(() => {
    if (workspacePath && !manualWorkspacePath) {
      setManualWorkspacePath(workspacePath);
    }
  }, [workspacePath, manualWorkspacePath]);

  const selectAndIngest = async (): Promise<void> => {
    try {
      if (typeof window === "undefined" || !window.reviewApi) {
        throw new Error("IPC API not available");
      }

      if (typeof window.reviewApi.selectWorkspaceFolder !== "function") {
        throw new Error(
          "Workspace picker is unavailable. Enter a workspace path below and start ingest manually."
        );
      }

      const selectedPath = await window.reviewApi.selectWorkspaceFolder();
      if (!selectedPath) {
        return;
      }

      setManualWorkspacePath(selectedPath);
      setIngestError(null);
      await ingestWorkspace(selectedPath);
    } catch (error) {
      const message = error instanceof Error ? error.message : "Failed to select workspace folder";
      setIngestError(message);
    }
  };

  const startManualIngest = async (): Promise<void> => {
    const candidate = manualWorkspacePath.trim();
    if (!candidate) {
      setIngestError("Enter a workspace path before starting ingest.");
      return;
    }

    try {
      setIngestError(null);
      await ingestWorkspace(candidate);
    } catch (error) {
      const message = error instanceof Error ? error.message : "Failed to select workspace folder";
      setIngestError(message);
    }
  };

  return (
    <main className="workspace-setup-shell">
      <section className="workspace-setup-panel">
        <p className="workspace-setup-kicker">Autonomous Agentic Workflow</p>
        <h1>Select a workspace to begin</h1>
        <p>
          The system will scan your codebase, infer project rules, and bootstrap AI context before
          opening the review studio.
        </p>

        <button
          type="button"
          className="primary"
          onClick={() => void selectAndIngest()}
          disabled={isWorkspaceIngesting}
        >
          {isWorkspaceIngesting ? "Scanning..." : "Choose Workspace Folder (Optional)"}
        </button>

        <label htmlFor="workspace-path-input">Or enter workspace path</label>
        <input
          id="workspace-path-input"
          type="text"
          value={manualWorkspacePath}
          onChange={(event) => setManualWorkspacePath(event.target.value)}
          disabled={isWorkspaceIngesting}
          placeholder="F:/projects/freelance"
        />

        <button
          type="button"
          onClick={() => void startManualIngest()}
          disabled={isWorkspaceIngesting || manualWorkspacePath.trim().length === 0}
        >
          {isWorkspaceIngesting ? "Scanning..." : "Start Ingest"}
        </button>

        <p className="workspace-path">Workspace: {workspacePath || "None selected"}</p>

        {isWorkspaceIngesting ? (
          <div className="workspace-loading" role="status" aria-live="polite">
            <div className="rules-spinner" aria-hidden="true" />
            <p>Scanning codebase and building AI context...</p>
          </div>
        ) : null}

        {ingestError ? <p className="workspace-error">{ingestError}</p> : null}
      </section>
    </main>
  );
}
