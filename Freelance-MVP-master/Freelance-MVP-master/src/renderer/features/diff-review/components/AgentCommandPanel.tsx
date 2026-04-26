import { useState } from "react";

type AgentCommandPanelProps = {
  agentLogs: string[];
  isAgentGenerating: boolean;
  onDispatchAgentCommand: (instruction: string) => Promise<void>;
};

export function AgentCommandPanel(props: AgentCommandPanelProps): JSX.Element {
  const [instruction, setInstruction] = useState("");

  const handleDispatch = async (): Promise<void> => {
    const trimmed = instruction.trim();
    if (!trimmed) {
      return;
    }

    await props.onDispatchAgentCommand(trimmed);
    setInstruction("");
  };

  return (
    <aside className="panel agent-command-panel" aria-label="Agent command panel">
      <h2>Agent Console</h2>
      <section className="agent-log-window" aria-label="Terminal log" role="log" aria-live="polite">
        {props.agentLogs.length === 0 ? <p className="agent-log-line">No agent activity yet.</p> : null}
        {props.agentLogs.map((line, index) => (
          <p key={`agent-log-${index}`} className="agent-log-line">{line}</p>
        ))}
      </section>

      <section className="agent-composer">
        <label htmlFor="agent-instruction">Instruction</label>
        <textarea
          id="agent-instruction"
          value={instruction}
          onChange={(event) => setInstruction(event.target.value)}
          disabled={props.isAgentGenerating}
          placeholder="Tell the agent what to do..."
        />
        <button
          type="button"
          className="primary"
          onClick={() => void handleDispatch()}
          disabled={props.isAgentGenerating || instruction.trim().length === 0}
        >
          {props.isAgentGenerating ? "Dispatching..." : "Dispatch Agent"}
        </button>
      </section>
    </aside>
  );
}

export default AgentCommandPanel;
