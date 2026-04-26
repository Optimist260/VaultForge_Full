type ReviewActionPanelProps = {
  hasItems: boolean;
  canRunCompile: boolean;
  summary: {
    approved: number;
    rejected: number;
    pending: number;
  };
  compileStatus: string | null;
  compileLogs: string[];
  onApproveFile: () => void;
  onRejectFile: () => void;
  onApproveBatch: () => void;
  onRejectBatch: () => void;
  onStartCompile: () => Promise<void>;
};

export function ReviewActionPanel(props: ReviewActionPanelProps): JSX.Element {
  return (
    <aside className="panel action-panel">
      <h2>Review Actions</h2>
      <div className="summary-grid">
        <div>
          <strong>{props.summary.approved}</strong>
          <span>Approved</span>
        </div>
        <div>
          <strong>{props.summary.rejected}</strong>
          <span>Rejected</span>
        </div>
        <div>
          <strong>{props.summary.pending}</strong>
          <span>Pending</span>
        </div>
      </div>

      <div className="button-stack">
        <button type="button" onClick={props.onApproveFile}>Approve File</button>
        <button type="button" onClick={props.onRejectFile}>Reject File</button>
        <button type="button" disabled={!props.hasItems} onClick={props.onApproveBatch}>Approve Batch</button>
        <button type="button" disabled={!props.hasItems} onClick={props.onRejectBatch}>Reject Batch</button>
        <button type="button" className="primary" disabled={!props.canRunCompile} onClick={() => void props.onStartCompile()}>
          Approve & Compile
        </button>
      </div>

      <div className="compile-status">
        <h3>Compile Status</h3>
        <p>{props.compileStatus ?? "Idle"}</p>
        <pre>{props.compileLogs.slice(-20).join("")}</pre>
      </div>
    </aside>
  );
}
