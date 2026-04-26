import type { ReviewItem } from "../../../../shared/contracts/review";

type FileListPanelProps = {
  items: ReviewItem[];
  selectedFileId: string | null;
  decisions: Record<string, "pending" | "approved" | "rejected">;
  onSelect: (id: string) => void;
};

export function FileListPanel(props: FileListPanelProps): JSX.Element {
  return (
    <aside className="panel file-list-panel">
      <h2>Generated Files</h2>
      {props.items.length === 0 ? <p>No generated C/C++ files found.</p> : null}
      <ul>
        {props.items.map((item) => {
          const selected = props.selectedFileId === item.id;
          const decision = props.decisions[item.id] ?? "pending";
          return (
            <li key={item.id}>
              <button
                className={selected ? "file-row selected" : "file-row"}
                onClick={() => props.onSelect(item.id)}
                type="button"
              >
                <span className="file-name">{item.path}</span>
                <span className={`decision-pill ${decision}`}>{decision}</span>
              </button>
            </li>
          );
        })}
      </ul>
    </aside>
  );
}
