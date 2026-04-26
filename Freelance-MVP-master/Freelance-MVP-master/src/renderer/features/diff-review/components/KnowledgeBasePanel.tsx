import { useState } from "react";
import type { KnowledgeDocument } from "../state/reviewStore";

type KnowledgeBasePanelProps = {
  documents: KnowledgeDocument[];
  extractedRules: string[];
  isExtracting: boolean;
  onSelectDocuments: () => Promise<void>;
  onScanAndExtract: () => Promise<void>;
  onUpdateRule: (index: number, value: string) => void;
  onDeleteRule: (index: number) => void;
  onSave: () => Promise<string>;
};

export function KnowledgeBasePanel(props: KnowledgeBasePanelProps): JSX.Element {
  const hasSelectedDocuments = props.documents.length > 0;
  const hasRules = props.extractedRules.some((rule) => rule.trim().length > 0);
  const [saveMessage, setSaveMessage] = useState<string>("");
  const [isSaving, setIsSaving] = useState(false);

  const handleSave = async (): Promise<void> => {
    setSaveMessage("");
    setIsSaving(true);

    try {
      const savedPath = await props.onSave();
      setSaveMessage(savedPath ? `Saved to ${savedPath}` : "Nothing to save: add at least one non-empty rule.");
    } catch (error) {
      const message = error instanceof Error ? error.message : "Failed to save rules to core context.";
      setSaveMessage(`Save failed: ${message}`);
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <section className="panel knowledge-base-panel" aria-label="Knowledge base rule extraction">
      <div className="knowledge-grid">
        <aside className="knowledge-sources">
          <h2>Sources</h2>
          <button
            type="button"
            onClick={() => void props.onSelectDocuments()}
          >
            Select SDK Documents
          </button>
          {props.documents.length === 0 ? <p>No documents uploaded yet.</p> : null}
          <ul>
            {props.documents.map((document) => (
              <li key={document.id}>
                <span>{document.name}</span>
              </li>
            ))}
          </ul>
          <button
            type="button"
            className="primary scan-rules-button"
            disabled={props.isExtracting || !hasSelectedDocuments}
            onClick={() => void props.onScanAndExtract()}
          >
            Scan &amp; Extract Rules
          </button>
        </aside>

        <article className="knowledge-rulebook">
          <h2>The Rulebook</h2>
          {props.isExtracting ? (
            <div className="rules-loading" role="status" aria-live="polite">
              <div className="rules-spinner" aria-hidden="true" />
              <p>AI analyzing SDK and drafting working principles...</p>
            </div>
          ) : (
            <div className="rule-input-list">
              {props.extractedRules.length === 0 ? <p>No extracted rules yet.</p> : null}
              {props.extractedRules.map((rule, index) => (
                <div key={`rule-${index}`} className="rule-input-row">
                  <textarea
                    value={rule}
                    onChange={(event) => props.onUpdateRule(index, event.target.value)}
                    aria-label={`Rule ${index + 1}`}
                  />
                  <button type="button" onClick={() => props.onDeleteRule(index)}>
                    Delete
                  </button>
                </div>
              ))}
            </div>
          )}

          <div className="rulebook-footer">
            <button type="button" className="primary" disabled={!hasRules || props.isExtracting || isSaving} onClick={() => void handleSave()}>
              Save to Core Context
            </button>
          </div>
          {saveMessage ? <p>{saveMessage}</p> : null}
        </article>
      </div>
    </section>
  );
}
