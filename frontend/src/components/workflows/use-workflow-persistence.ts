"use client";

import * as React from "react";

import { flowToDef } from "@/lib/workflows/translate";
import { useDeleteWorkflow, useUpdateWorkflow } from "@/lib/api/hooks";

import { draftProblem } from "./builder-draft";
import { clearPositions } from "./node-positions";
import type { WorkflowGraph } from "./use-workflow-graph";

/**
 * Saving and deleting the workflow: validation, the short-lived "Saved"
 * flash, Cmd/Ctrl+S, and the one error line the toolbar shows for any
 * failed save, run or delete.
 */
export function useWorkflowPersistence({
  workflowId,
  graph,
  serverName,
  onDeleted,
}: {
  workflowId: string;
  graph: WorkflowGraph;
  /** The saved name, used when the name field is left blank. */
  serverName: string | undefined;
  onDeleted: () => void;
}) {
  const updateMutation = useUpdateWorkflow();
  const deleteMutation = useDeleteWorkflow();
  const [saveError, setSaveError] = React.useState<string | null>(null);
  const [justSaved, setJustSaved] = React.useState(false);
  const savedTimerRef = React.useRef<ReturnType<typeof setTimeout> | null>(
    null,
  );

  const save = async (): Promise<boolean> => {
    setSaveError(null);
    const { name, description, nodes, edges, nodeForms } = graph;
    const problem = draftProblem(nodes, nodeForms);
    if (problem !== null) {
      setSaveError(problem);
      return false;
    }
    const def = flowToDef(nodes, edges, nodeForms);
    try {
      await updateMutation.mutateAsync({
        id: workflowId,
        patch: {
          name: name.trim() || serverName || "untitled",
          description,
          nodes: def.nodes,
          edges: def.edges,
        },
      });
      graph.markSaved();
      setJustSaved(true);
      if (savedTimerRef.current !== null) clearTimeout(savedTimerRef.current);
      savedTimerRef.current = setTimeout(() => setJustSaved(false), 2000);
      return true;
    } catch (e) {
      setSaveError((e as Error).message);
      return false;
    }
  };
  React.useEffect(
    () => () => {
      if (savedTimerRef.current !== null) clearTimeout(savedTimerRef.current);
    },
    [],
  );

  // Cmd/Ctrl+S saves. `save` is a fresh closure every render, so it goes
  // through a ref — otherwise the listener would be torn down and re-added on
  // every keystroke, drag frame, and run event.
  const saveRef = React.useRef(save);
  React.useEffect(() => {
    saveRef.current = save;
  });
  React.useEffect(() => {
    const handler = (e: KeyboardEvent): void => {
      if ((e.metaKey || e.ctrlKey) && e.key === "s") {
        e.preventDefault();
        void saveRef.current();
      }
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, []);

  const remove = async (): Promise<void> => {
    if (
      !confirm(
        `Delete workflow "${graph.name}"? Triggers pointing at it will also be deleted.`,
      )
    ) {
      return;
    }
    try {
      await deleteMutation.mutateAsync(workflowId);
      clearPositions(workflowId);
      onDeleted();
    } catch (e) {
      setSaveError((e as Error).message);
    }
  };

  const saveState: "dirty" | "saved" | "clean" = graph.isDirty
    ? "dirty"
    : justSaved
      ? "saved"
      : "clean";

  return {
    save,
    remove,
    saving: updateMutation.isPending,
    saveState,
    saveError,
    setSaveError,
  };
}

export type WorkflowPersistence = ReturnType<typeof useWorkflowPersistence>;
