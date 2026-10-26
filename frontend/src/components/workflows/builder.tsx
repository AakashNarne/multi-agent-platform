"use client";

import * as React from "react";
import { ReactFlowProvider } from "@xyflow/react";

import { OutputPanel } from "@/components/workflows/output-panel";
import { RunComposer } from "@/components/workflows/run-composer";
import { useAgents, useWorkflow } from "@/lib/api/hooks";

import { BuilderCanvas } from "./builder-canvas";
import { BuilderSidePanel } from "./builder-side-panel";
import { BuilderLoadFailed, BuilderLoading } from "./builder-states";
import { BuilderToolbar } from "./builder-toolbar";
import styles from "./builder.module.css";
import { useWorkflowGraph } from "./use-workflow-graph";
import { useWorkflowPersistence } from "./use-workflow-persistence";
import { useWorkflowRun } from "./use-workflow-run";

interface BuilderProps {
  workflowId: string;
  onDeleted: () => void;
}

export function Builder(props: BuilderProps): React.ReactElement {
  return (
    <ReactFlowProvider>
      <BuilderInner {...props} />
    </ReactFlowProvider>
  );
}

function BuilderInner({
  workflowId,
  onDeleted,
}: BuilderProps): React.ReactElement {
  const workflow = useWorkflow(workflowId);
  const agents = useAgents();
  const graph = useWorkflowGraph(workflowId, workflow.data, agents.data);
  const persistence = useWorkflowPersistence({
    workflowId,
    graph,
    serverName: workflow.data?.name,
    onDeleted,
  });
  const live = useWorkflowRun({ workflowId, graph, persistence });

  // Arriving from the list's "Run" puts the caret straight in the question box.
  const [focusComposer, setFocusComposer] = React.useState(false);
  React.useEffect(() => {
    setFocusComposer(new URLSearchParams(window.location.search).get("run") === "1");
  }, []);

  if (workflow.isPending || agents.isPending) return <BuilderLoading />;
  if (workflow.isError) {
    return (
      <BuilderLoadFailed
        message={workflow.error.message}
        onRetry={() => void workflow.refetch()}
      />
    );
  }

  const hasAgents = Boolean(agents.data?.length);
  const { saveError } = persistence;

  return (
    <div className={styles.builder}>
      <BuilderToolbar
        name={graph.name}
        description={graph.description}
        onNameChange={graph.setName}
        onDescriptionChange={graph.setDescription}
        saveState={persistence.saveState}
        canAddNode={hasAgents}
        onAddNode={graph.addNode}
        isDirty={graph.isDirty}
        saving={persistence.saving}
        onSave={() => void persistence.save()}
        onDelete={() => void persistence.remove()}
      />

      {saveError !== null ? (
        <p className={styles.error} role="alert">
          <span className={styles.errorMark} aria-hidden="true" />
          {saveError}
        </p>
      ) : null}

      <div className={styles.workspace}>
        <div className={styles.stage}>
          <BuilderCanvas
            graph={graph}
            hasAgents={hasAgents}
            runState={live.runState}
            activeRunId={live.activeRunId}
            outputExpanded={live.outputExpanded}
          />

          {live.activeRunId !== null ? (
            <OutputPanel
              runState={live.runState}
              events={live.stream.events}
              activeRunId={live.activeRunId}
              connected={live.stream.connected}
              streamError={live.stream.error}
              expanded={live.outputExpanded}
              onToggle={live.toggleOutput}
              onClose={live.closeOutput}
              nodeLabels={graph.nodeLabels}
            />
          ) : null}

          <RunComposer
            mode={live.composerMode}
            setMode={live.setComposerMode}
            question={live.question}
            setQuestion={live.setQuestion}
            inputsJson={live.runInputsJson}
            setInputsJson={live.setRunInputsJson}
            onRun={() => void live.run()}
            running={live.running}
            disabled={graph.nodes.length === 0}
            jsonError={live.jsonError}
            autoFocus={focusComposer}
          />
        </div>

        <BuilderSidePanel
          graph={graph}
          agents={agents.data ?? []}
          runState={live.runState}
        />
      </div>
    </div>
  );
}
