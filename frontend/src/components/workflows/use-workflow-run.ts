"use client";

import * as React from "react";

import type { ComposerMode } from "@/components/workflows/run-composer";
import { deriveRunState } from "@/lib/workflows/run-state";
import { useRunEventStream, useRunWorkflow } from "@/lib/api/hooks";

import { parseRunInputs } from "./builder-draft";
import type { WorkflowGraph } from "./use-workflow-graph";
import type { WorkflowPersistence } from "./use-workflow-persistence";

/**
 * Running the workflow from the composer under the canvas: the question (or
 * raw JSON inputs), the auto-save before a run, and the live event stream
 * folded into per-step run state.
 */
export function useWorkflowRun({
  workflowId,
  graph,
  persistence,
}: {
  workflowId: string;
  graph: WorkflowGraph;
  persistence: WorkflowPersistence;
}) {
  const runMutation = useRunWorkflow();
  const [activeRunId, setActiveRunId] = React.useState<string | null>(null);
  const [composerMode, setComposerMode] =
    React.useState<ComposerMode>("simple");
  const [question, setQuestion] = React.useState("");
  const [runInputsJson, setRunInputsJson] = React.useState(
    '{\n  "text": "hello"\n}',
  );
  const [jsonError, setJsonError] = React.useState<string | null>(null);
  const [outputExpanded, setOutputExpanded] = React.useState(true);

  const run = async (): Promise<void> => {
    persistence.setSaveError(null);
    setJsonError(null);
    let inputs: Record<string, unknown>;
    if (composerMode === "simple") {
      inputs = { text: question };
    } else {
      const parsed = parseRunInputs(runInputsJson);
      if ("error" in parsed) {
        setJsonError(parsed.error);
        return;
      }
      inputs = parsed.inputs;
    }
    // Auto-save before running so the run reflects the latest graph; abort if
    // the save itself failed rather than running a stale definition.
    if (graph.isDirty || !graph.hasSnapshot) {
      const ok = await persistence.save();
      if (!ok) return;
    }
    try {
      const result = await runMutation.mutateAsync({ id: workflowId, inputs });
      setActiveRunId(result.run_id);
      setOutputExpanded(true);
      graph.markAllPending();
    } catch (e) {
      persistence.setSaveError((e as Error).message);
    }
  };

  // ----- Live event stream → run state -----
  const stream = useRunEventStream(activeRunId);
  const runState = React.useMemo(
    () => deriveRunState(stream.events),
    [stream.events],
  );

  return {
    run,
    running: runMutation.isPending,
    activeRunId,
    closeOutput: () => setActiveRunId(null),
    outputExpanded,
    toggleOutput: () => setOutputExpanded((v) => !v),
    stream,
    runState,
    composerMode,
    setComposerMode,
    question,
    setQuestion,
    runInputsJson,
    setRunInputsJson,
    jsonError,
  };
}

export type WorkflowRun = ReturnType<typeof useWorkflowRun>;
