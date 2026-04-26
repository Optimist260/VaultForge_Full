import { DiffEditor } from "@monaco-editor/react";

type MonacoDiffPanelProps = {
  generatedContent: string;
  baselineContent: string;
  language: string;
  hasSelection: boolean;
};

export function MonacoDiffPanel(props: MonacoDiffPanelProps): JSX.Element {
  if (!props.hasSelection) {
    return (
      <section className="panel diff-panel">
        <h2>Code Diff</h2>
        <p>Select a generated file to inspect the baseline vs AI output diff.</p>
      </section>
    );
  }

  return (
    <section className="panel diff-panel">
      <h2>Code Diff</h2>
      <DiffEditor
        height="72vh"
        language={props.language}
        original={props.baselineContent}
        modified={props.generatedContent}
        options={{
          readOnly: true,
          renderSideBySide: true,
          minimap: { enabled: false },
          scrollBeyondLastLine: false,
          wordWrap: "on"
        }}
      />
    </section>
  );
}
