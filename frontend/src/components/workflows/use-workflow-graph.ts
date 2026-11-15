"use client";

import * as React from "react";
import {
  addEdge,
  applyEdgeChanges,
  applyNodeChanges,
  useReactFlow,
  type Connection,
  type Edge,
  type EdgeChange,
  type Node,
  type NodeChange,
} from "@xyflow/react";

import type { NodeRunStatus } from "@/components/workflows/agent-node";
import {
  defToFlow,
  type AgentNode,
  type ConditionEdge,
  type NodeFormState,
} from "@/lib/workflows/translate";
import type { AgentRead, WorkflowRead } from "@/lib/api/types";

import { nextNodeId, serializeDraft } from "./builder-draft";
import { loadPositions, savePosition } from "./node-positions";

/**
 * The builder's editable graph: name, description, nodes, links, each
 * node's form, the selection, and dirty tracking against the last-saved
 * snapshot. Hydrates from the server copy whenever it changes, unless the
 * user has unsaved edits a refetch would stomp.
 */
export function useWorkflowGraph(
  workflowId: string,
  workflow: WorkflowRead | undefined,
  agents: AgentRead[] | undefined,
) {
  const rf = useReactFlow();
  const [name, setName] = React.useState("");
  const [description, setDescription] = React.useState("");
  const [nodes, setNodes] = React.useState<AgentNode[]>([]);
  const [edges, setEdges] = React.useState<ConditionEdge[]>([]);
  const [nodeForms, setNodeForms] = React.useState<
    Record<string, NodeFormState>
  >({});
  const [selectedNodeRaw, setSelectedNode] = React.useState<string | null>(null);
  const [selectedEdgeRaw, setSelectedEdge] = React.useState<string | null>(null);

  // Snapshot of the last-saved draft, for dirty tracking.
  const [savedSnapshot, setSavedSnapshot] = React.useState<string | null>(null);

  const isDirty = React.useMemo(() => {
    if (savedSnapshot === null) return false;
    return (
      serializeDraft(name, description, nodes, edges, nodeForms) !==
      savedSnapshot
    );
  }, [name, description, nodes, edges, nodeForms, savedSnapshot]);
  const isDirtyRef = React.useRef(false);
  React.useEffect(() => {
    isDirtyRef.current = isDirty;
  }, [isDirty]);

  // Hydrate editor when the workflow + agents load. Skipped while the user
  // has unsaved edits so a background refetch never stomps in-progress work.
  React.useEffect(() => {
    if (!workflow || !agents) return;
    if (isDirtyRef.current) return;
    setName(workflow.name);
    setDescription(workflow.description ?? "");
    const positions = loadPositions(workflowId);
    const { nodes: rfNodes, edges: rfEdges } = defToFlow(workflow.definition, {
      agents,
      positions,
    });
    setNodes(rfNodes);
    setEdges(rfEdges);
    const forms = Object.fromEntries(
      workflow.definition.nodes.map((n) => [
        n.id,
        { nodeKey: n.id, agentId: n.agent_id, input: n.input ?? "" },
      ]),
    );
    setNodeForms(forms);
    setSavedSnapshot(
      serializeDraft(
        workflow.name,
        workflow.description ?? "",
        rfNodes,
        rfEdges,
        forms,
      ),
    );
  }, [workflow, agents, workflowId]);

  // The selection only counts while the selected node/link still exists
  // (derived, rather than pruned in state after every hydration).
  const selectedNode =
    selectedNodeRaw !== null && nodes.some((n) => n.id === selectedNodeRaw)
      ? selectedNodeRaw
      : null;
  const selectedEdgeObj =
    selectedEdgeRaw === null
      ? null
      : (edges.find((e) => e.id === selectedEdgeRaw) ?? null);
  const selectedNodeForm =
    selectedNode !== null ? nodeForms[selectedNode] : undefined;

  // Warn before leaving with unsaved changes.
  React.useEffect(() => {
    if (!isDirty) return;
    const handler = (e: BeforeUnloadEvent): void => {
      e.preventDefault();
    };
    window.addEventListener("beforeunload", handler);
    return () => window.removeEventListener("beforeunload", handler);
  }, [isDirty]);

  // ----- React Flow change handlers -----
  const onNodesChange = React.useCallback(
    (changes: NodeChange[]) => {
      setNodes((nds) => applyNodeChanges(changes, nds) as AgentNode[]);
      // Keep localStorage as a crash-safety net for unsaved drags; saved
      // positions travel with the workflow definition itself.
      for (const c of changes) {
        if (c.type === "position" && c.position !== undefined && !c.dragging) {
          savePosition(workflowId, c.id, c.position);
        }
      }
    },
    [workflowId],
  );

  const onEdgesChange = React.useCallback((changes: EdgeChange[]) => {
    setEdges((eds) => applyEdgeChanges(changes, eds) as ConditionEdge[]);
  }, []);

  const onConnect = React.useCallback((params: Connection) => {
    if (!params.source || !params.target || params.source === params.target)
      return;
    const source = params.source;
    const target = params.target;
    setEdges((eds) => {
      if (eds.some((e) => e.source === source && e.target === target)) {
        return eds;
      }
      const newEdge: ConditionEdge = {
        id: `e_${Date.now()}_${source}_${target}`,
        source,
        target,
        data: { condition: null },
      };
      return addEdge(newEdge, eds) as ConditionEdge[];
    });
    // A new connection should pass the source output into the target by
    // default, but never overwrite a template the user has customized.
    setNodeForms((forms) => {
      const sourceForm = forms[source];
      const targetForm = forms[target];
      if (!sourceForm || !targetForm || !isDefaultInput(targetForm.input)) {
        return forms;
      }
      const input = `{{ scratchpad.${sourceForm.nodeKey} }}`;
      return targetForm.input === input
        ? forms
        : { ...forms, [target]: { ...targetForm, input } };
    });
  }, []);

  // Live feedback during a connection drag: invalid targets don't light up.
  const edgesRef = React.useRef(edges);
  React.useEffect(() => {
    edgesRef.current = edges;
  }, [edges]);
  const isValidConnection = React.useCallback(
    (c: Connection | Edge): boolean =>
      c.source !== c.target &&
      !edgesRef.current.some(
        (e) => e.source === c.source && e.target === c.target,
      ),
    [],
  );

  // ----- Selection -----
  const onNodeClick = React.useCallback((_: unknown, node: Node) => {
    setSelectedNode(node.id);
    setSelectedEdge(null);
  }, []);
  const onEdgeClick = React.useCallback((_: unknown, edge: Edge) => {
    setSelectedEdge(edge.id);
    setSelectedNode(null);
  }, []);
  const onPaneClick = React.useCallback(() => {
    setSelectedNode(null);
    setSelectedEdge(null);
  }, []);

  // agent id -> agent; the first one wins, as Array.find would.
  const agentById = React.useMemo(() => {
    const map = new Map<string, AgentRead>();
    for (const a of agents ?? []) if (!map.has(a.id)) map.set(a.id, a);
    return map;
  }, [agents]);

  // Reflect the latest form values back into the displayed node data so the
  // canvas tile updates while the user types in the inspector.
  React.useEffect(() => {
    setNodes((nds) =>
      nds.map((n) => {
        const form = nodeForms[n.id];
        if (!form) return n;
        const agent =
          form.agentId !== null ? agentById.get(form.agentId) : undefined;
        return {
          ...n,
          data: {
            ...n.data,
            nodeKey: form.nodeKey,
            agentName: agent?.name ?? "(unbound)",
            inputPreview:
              form.input.length > 60
                ? `${form.input.slice(0, 60)}…`
                : form.input,
            bound: agent !== undefined,
          },
        };
      }),
    );
  }, [nodeForms, agentById]);

  // nodeKey -> agent display name, for the output panel headings.
  const nodeLabels = React.useMemo(() => {
    const labels: Record<string, string> = {};
    for (const form of Object.values(nodeForms)) {
      const agent =
        form.agentId !== null ? agentById.get(form.agentId) : undefined;
      labels[form.nodeKey] = agent
        ? `${agent.name} (${form.nodeKey})`
        : form.nodeKey;
    }
    return labels;
  }, [nodeForms, agentById]);

  // ----- Edits -----
  const addNode = (): void => {
    const id = nextNodeId(nodes);
    const center = rf.screenToFlowPosition({ x: 320, y: 200 });
    const agentId = agents?.[0]?.id ?? null;
    const agentName = agents?.[0]?.name ?? "(no agents yet, create one first)";
    const newNode: AgentNode = {
      id,
      type: "agentNode",
      position: center,
      data: {
        nodeKey: id,
        agentName,
        inputPreview: "",
        status: "idle",
        bound: agentId !== null,
      },
    };
    setNodes((nds) => [...nds, newNode]);
    setNodeForms((f) => ({
      ...f,
      [id]: { nodeKey: id, agentId, input: "{{ inputs.text }}" },
    }));
    setSelectedNode(id);
    setSelectedEdge(null);
  };

  const updateNodeForm = (id: string, next: NodeFormState): void =>
    setNodeForms((f) => ({ ...f, [id]: next }));

  const deleteNode = (id: string): void => {
    setNodes((nds) => nds.filter((n) => n.id !== id));
    setEdges((eds) => eds.filter((e) => e.source !== id && e.target !== id));
    setNodeForms((f) => {
      const { [id]: _drop, ...rest } = f;
      return rest;
    });
    setSelectedNode(null);
  };

  const setEdgeCondition = (id: string, cond: string | null): void =>
    setEdges((eds) =>
      eds.map((e) =>
        e.id === id
          ? { ...e, label: cond ?? undefined, data: { condition: cond } }
          : e,
      ),
    );

  const deleteEdge = (id: string): void => {
    setEdges((eds) => eds.filter((e) => e.id !== id));
    setSelectedEdge(null);
  };

  /** Every step back to pending; the run's event stream overrides from here. */
  const markAllPending = (): void =>
    setNodes((nds) =>
      nds.map((n) => ({
        ...n,
        data: { ...n.data, status: "pending" satisfies NodeRunStatus },
      })),
    );

  /** The current draft is what the server now has. */
  const markSaved = (): void =>
    setSavedSnapshot(serializeDraft(name, description, nodes, edges, nodeForms));

  return {
    name,
    setName,
    description,
    setDescription,
    nodes,
    edges,
    nodeForms,
    agentById,
    nodeLabels,
    selectedNode,
    selectedNodeForm,
    selectedEdgeObj,
    isDirty,
    hasSnapshot: savedSnapshot !== null,
    onNodesChange,
    onEdgesChange,
    onConnect,
    isValidConnection,
    onNodeClick,
    onEdgeClick,
    onPaneClick,
    addNode,
    updateNodeForm,
    deleteNode,
    setEdgeCondition,
    deleteEdge,
    markAllPending,
    markSaved,
  };
}

export type WorkflowGraph = ReturnType<typeof useWorkflowGraph>;

const DEFAULT_INPUT_RE = /^\s*\{\{\s*inputs\.text\s*\}\}\s*$/;
function isDefaultInput(input: string): boolean {
  return input.trim() === "" || DEFAULT_INPUT_RE.test(input);
}
