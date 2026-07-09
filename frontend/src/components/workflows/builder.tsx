"use client";

import * as React from "react";
import {
  Background,
  Controls,
  MarkerType,
  MiniMap,
  ReactFlow,
  ReactFlowProvider,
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
import "@xyflow/react/dist/style.css";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  EdgeInspector,
  NodeInspector,
} from "@/components/workflows/inspector";
import {
  nodeTypes,
  type NodeRunStatus,
} from "@/components/workflows/agent-node";
import {
  defToFlow,
  flowToDef,
  type AgentNode,
  type ConditionEdge,
  type NodeFormState,
} from "@/components/workflows/translate";
import {
  useAgents,
  useDeleteWorkflow,
  useRunEventStream,
  useRunWorkflow,
  useUpdateWorkflow,
  useWorkflow,
} from "@/lib/api/hooks";
import { cn } from "@/lib/utils";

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
  const updateMutation = useUpdateWorkflow();
  const deleteMutation = useDeleteWorkflow();
  const runMutation = useRunWorkflow();
  const rf = useReactFlow();

  // Editor state
  const [name, setName] = React.useState("");
  const [description, setDescription] = React.useState("");
  const [nodes, setNodes] = React.useState<AgentNode[]>([]);
  const [edges, setEdges] = React.useState<ConditionEdge[]>([]);
  const [nodeForms, setNodeForms] = React.useState<Record<string, NodeFormState>>({});
  const [selectedNode, setSelectedNode] = React.useState<string | null>(null);
  const [selectedEdge, setSelectedEdge] = React.useState<string | null>(null);
  const [runInputsJson, setRunInputsJson] = React.useState("{\n  \"text\": \"hello\"\n}");
  const [saveError, setSaveError] = React.useState<string | null>(null);
  const [activeRunId, setActiveRunId] = React.useState<string | null>(null);

  // Hydrate editor when the workflow + agents load.
  React.useEffect(() => {
    if (!workflow.data || !agents.data) return;
    setName(workflow.data.name);
    setDescription(workflow.data.description ?? "");
    const positions = loadPositions(workflowId);
    const { nodes: rfNodes, edges: rfEdges } = defToFlow(
      workflow.data.definition,
      { agents: agents.data, positions },
    );
    setNodes(rfNodes);
    setEdges(rfEdges);
    setNodeForms(
      Object.fromEntries(
        workflow.data.definition.nodes.map((n) => [
          n.id,
          { nodeKey: n.id, agentId: n.agent_id, input: n.input ?? "" },
        ]),
      ),
    );
    setSelectedNode(null);
    setSelectedEdge(null);
  }, [workflow.data, agents.data, workflowId]);

  // ----- React Flow change handlers -----
  const onNodesChange = React.useCallback(
    (changes: NodeChange[]) => {
      setNodes((nds) => applyNodeChanges(changes, nds) as AgentNode[]);
      // Persist positions on drag.
      for (const c of changes) {
        if (c.type === "position" && c.position !== undefined && !c.dragging) {
          savePosition(workflowId, c.id, c.position);
        }
      }
    },
    [workflowId],
  );

  const onEdgesChange = React.useCallback(
    (changes: EdgeChange[]) => {
      setEdges((eds) => applyEdgeChanges(changes, eds) as ConditionEdge[]);
    },
    [],
  );

  const onConnect = React.useCallback(
    (params: Connection) => {
      if (!params.source || !params.target || params.source === params.target) return;
      // Prevent duplicate edge between same pair.
      setEdges((eds) => {
        if (eds.some((e) => e.source === params.source && e.target === params.target)) {
          return eds;
        }
        const newEdge: ConditionEdge = {
          id: `e_${Date.now()}_${params.source}_${params.target}`,
          source: params.source!,
          target: params.target!,
          markerEnd: { type: MarkerType.ArrowClosed },
          style: { stroke: "hsl(var(--muted))", strokeWidth: 1.5 },
          data: { condition: null },
        };
        return addEdge(newEdge, eds) as ConditionEdge[];
      });
    },
    [],
  );

  // ----- Toolbar actions -----

  const addNode = (): void => {
    const id = nextNodeId(nodes);
    const center = rf.screenToFlowPosition({ x: 320, y: 200 });
    const agentId = agents.data?.[0]?.id ?? null;
    const agentName = agents.data?.[0]?.name ?? "(no agents yet, create one first)";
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

  const save = async (): Promise<void> => {
    setSaveError(null);
    // Validate before sending: every node must have an agentId.
    for (const n of nodes) {
      const form = nodeForms[n.id];
      if (!form || !form.agentId) {
        setSaveError(`Node ${n.id} has no agent. Pick one in the side panel.`);
        return;
      }
    }
    const def = flowToDef(nodes, edges, nodeForms);
    try {
      await updateMutation.mutateAsync({
        id: workflowId,
        patch: {
          name: name.trim() || workflow.data?.name || "untitled",
          description,
          nodes: def.nodes,
          edges: def.edges,
        },
      });
    } catch (e) {
      setSaveError((e as Error).message);
    }
  };

  const run = async (): Promise<void> => {
    setSaveError(null);
    let inputs: Record<string, unknown>;
    try {
      const parsed = JSON.parse(runInputsJson || "{}") as unknown;
      if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed)) {
        setSaveError("Run inputs must be a JSON object.");
        return;
      }
      inputs = parsed as Record<string, unknown>;
    } catch (e) {
      setSaveError(`Run inputs is not valid JSON: ${(e as Error).message}`);
      return;
    }
    // Auto-save before running, so the live tail reflects the latest graph.
    await save();
    try {
      const result = await runMutation.mutateAsync({ id: workflowId, inputs });
      setActiveRunId(result.run_id);
      // Reset all node statuses to pending; WS will overwrite as events arrive.
      setNodes((nds) =>
        nds.map((n) => ({
          ...n,
          data: { ...n.data, status: "pending" satisfies NodeRunStatus },
        })),
      );
    } catch (e) {
      setSaveError((e as Error).message);
    }
  };

  const deleteWf = async (): Promise<void> => {
    if (!confirm(`Delete workflow "${name}"? Triggers pointing at it will also be deleted.`)) {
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

  // ----- Live event stream → node status colouring -----
  const stream = useRunEventStream(activeRunId);

  React.useEffect(() => {
    if (stream.events.length === 0) return;
    setNodes((nds) => applyStreamToNodes(nds, stream.events));
  }, [stream.events]);

  // ----- Selection handling -----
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

  // Reflect the latest form values back into the displayed node data so the
  // canvas tile updates while the user types in the inspector.
  React.useEffect(() => {
    setNodes((nds) =>
      nds.map((n) => {
        const form = nodeForms[n.id];
        if (!form) return n;
        const agent = agents.data?.find((a) => a.id === form.agentId);
        return {
          ...n,
          data: {
            ...n.data,
            nodeKey: form.nodeKey,
            agentName: agent?.name ?? "(unbound)",
            inputPreview:
              form.input.length > 60 ? `${form.input.slice(0, 60)}…` : form.input,
            bound: agent !== undefined,
          },
        };
      }),
    );
  }, [nodeForms, agents.data]);

  const selectedEdgeObj = edges.find((e) => e.id === selectedEdge) ?? null;
  const selectedNodeForm = selectedNode ? nodeForms[selectedNode] : undefined;

  if (workflow.isPending || agents.isPending) {
    return <div className="text-sm text-muted p-6">loading workflow…</div>;
  }
  if (workflow.isError) {
    return (
      <div className="text-sm text-destructive p-6">
        Failed to load workflow: {workflow.error.message}
      </div>
    );
  }

  return (
    <div className="flex flex-col h-[calc(100vh-3.5rem-4rem)] -mx-6 -my-8">
      {/* Toolbar */}
      <div className="flex items-center gap-2 px-6 py-3 border-b border-faint bg-panel">
        <Input
          value={name}
          onChange={(e) => setName(e.target.value)}
          className="max-w-xs"
          placeholder="workflow name"
        />
        <Input
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          className="max-w-md"
          placeholder="description (optional)"
        />
        <div className="flex-1" />
        <Button variant="outline" onClick={addNode} disabled={!agents.data?.length}>
          + node
        </Button>
        <Button
          variant="outline"
          onClick={save}
          disabled={updateMutation.isPending}
        >
          {updateMutation.isPending ? "saving…" : "save"}
        </Button>
        <Button onClick={run} disabled={runMutation.isPending || nodes.length === 0}>
          {runMutation.isPending ? "starting…" : "run"}
        </Button>
        <Button
          variant="ghost"
          onClick={deleteWf}
          className="text-destructive hover:text-destructive"
        >
          delete
        </Button>
      </div>

      {saveError !== null ? (
        <div className="px-6 py-2 border-b border-faint bg-destructive/10 text-xs text-destructive">
          {saveError}
        </div>
      ) : null}

      {/* Canvas + side panel */}
      <div className="flex-1 flex min-h-0">
        <div className="flex-1 min-w-0 bg-canvas">
          <ReactFlow
            nodes={nodes.map((n) => ({
              ...n,
              data: { ...n.data, selected: n.id === selectedNode },
            }))}
            edges={edges.map((e) => ({
              ...e,
              style:
                e.id === selectedEdge
                  ? { stroke: "hsl(var(--accent))", strokeWidth: 2 }
                  : e.style,
            }))}
            nodeTypes={nodeTypes}
            onNodesChange={onNodesChange}
            onEdgesChange={onEdgesChange}
            onConnect={onConnect}
            onNodeClick={onNodeClick}
            onEdgeClick={onEdgeClick}
            onPaneClick={onPaneClick}
            onInit={(inst) => {
              setTimeout(() => inst.fitView({ padding: 0.2 }), 0);
            }}
            fitView
            proOptions={{ hideAttribution: true }}
            colorMode="dark"
          >
            <Background gap={16} />
            <Controls />
            <MiniMap
              maskColor="hsl(var(--bg-canvas) / 0.6)"
              nodeColor="hsl(var(--accent))"
              pannable
            />
          </ReactFlow>
        </div>

        <aside className="w-80 shrink-0 border-l border-faint bg-panel p-4 overflow-y-auto">
          {selectedNode && selectedNodeForm ? (
            <NodeInspector
              nodeId={selectedNode}
              form={selectedNodeForm}
              agents={agents.data ?? []}
              onChange={(next) =>
                setNodeForms((f) => ({ ...f, [selectedNode]: next }))
              }
              onDelete={() => {
                setNodes((nds) => nds.filter((n) => n.id !== selectedNode));
                setEdges((eds) =>
                  eds.filter((e) => e.source !== selectedNode && e.target !== selectedNode),
                );
                setNodeForms((f) => {
                  const { [selectedNode]: _drop, ...rest } = f;
                  return rest;
                });
                setSelectedNode(null);
              }}
            />
          ) : selectedEdgeObj ? (
            <EdgeInspector
              source={selectedEdgeObj.source}
              target={selectedEdgeObj.target}
              condition={selectedEdgeObj.data?.condition ?? null}
              onChange={(cond) =>
                setEdges((eds) =>
                  eds.map((e) =>
                    e.id === selectedEdgeObj.id
                      ? {
                          ...e,
                          label: cond ?? undefined,
                          style: {
                            stroke: cond ? "hsl(var(--accent))" : "hsl(var(--muted))",
                            strokeWidth: 1.5,
                          },
                          data: { condition: cond },
                        }
                      : e,
                  ),
                )
              }
              onDelete={() => {
                setEdges((eds) => eds.filter((e) => e.id !== selectedEdgeObj.id));
                setSelectedEdge(null);
              }}
            />
          ) : (
            <BuilderHelp
              runInputsJson={runInputsJson}
              setRunInputsJson={setRunInputsJson}
              activeRunId={activeRunId}
              streamConnected={stream.connected}
              streamError={stream.error}
              events={stream.events}
            />
          )}
        </aside>
      </div>
    </div>
  );
}

interface BuilderHelpProps {
  runInputsJson: string;
  setRunInputsJson: (s: string) => void;
  activeRunId: string | null;
  streamConnected: boolean;
  streamError: string | null;
  events: Array<{ type: string; ts?: number }>;
}

function BuilderHelp({
  runInputsJson,
  setRunInputsJson,
  activeRunId,
  streamConnected,
  streamError,
  events,
}: BuilderHelpProps): React.ReactElement {
  const streamStatus =
    streamError !== null
      ? "stream error"
      : streamConnected
        ? "live"
        : activeRunId !== null
          ? events.some((e) => e.type === "run.completed" || e.type === "run.failed")
            ? "finished"
            : "connecting…"
          : "idle";
  return (
    <div className="space-y-4">
      <div>
        <h3 className="text-sm font-semibold mb-1">Workflow builder</h3>
        <p className="text-xs text-muted leading-snug">
          Drag from the bottom of one node to the top of another to connect.
          Click a node or edge to edit it. Click the canvas to deselect.
          Templates: <span className="font-mono">{"{{ inputs.<key> }}"}</span>{" "}
          and <span className="font-mono">{"{{ scratchpad.<nodeId> }}"}</span>.
        </p>
      </div>

      <div className="space-y-1">
        <Label htmlFor="run-inputs">Run inputs (JSON)</Label>
        <Textarea
          id="run-inputs"
          rows={5}
          className="font-mono text-xs"
          value={runInputsJson}
          onChange={(e) => setRunInputsJson(e.target.value)}
        />
        <div className="text-[10px] text-muted">
          Passed as <span className="font-mono">inputs</span> to every node's
          template. The Run button auto-saves first.
        </div>
      </div>

      {activeRunId !== null ? (
        <div className="space-y-1">
          <div className="text-xs text-muted uppercase tracking-wider">
            Active run
          </div>
          <div className="font-mono text-xs flex items-center justify-between">
            <span>{activeRunId.slice(0, 8)}</span>
            <span
              className={cn(
                "font-mono",
                streamError
                  ? "text-destructive"
                  : streamConnected
                    ? "text-accent"
                    : "text-muted",
              )}
            >
              {streamStatus}
            </span>
          </div>
          <div className="text-[10px] text-muted">
            {events.length} event{events.length === 1 ? "" : "s"}
          </div>
        </div>
      ) : null}
    </div>
  );
}

// ----- Helpers -----

function nextNodeId(nodes: AgentNode[]): string {
  let i = 1;
  const taken = new Set(nodes.map((n) => n.id));
  while (taken.has(`n${i}`)) i += 1;
  return `n${i}`;
}

interface FlowEvent {
  type: string;
  payload?: Record<string, unknown>;
}

function applyStreamToNodes(
  nds: AgentNode[],
  events: FlowEvent[],
): AgentNode[] {
  const nodeStatuses = new Map<string, NodeRunStatus>();
  for (const e of events) {
    const nodeId = typeof e.payload?.node_id === "string" ? e.payload.node_id : null;
    if (!nodeId) continue;
    if (e.type === "workflow.node.started") nodeStatuses.set(nodeId, "running");
    else if (e.type === "workflow.node.completed")
      nodeStatuses.set(nodeId, "completed");
    else if (e.type === "workflow.node.failed") nodeStatuses.set(nodeId, "failed");
    else if (e.type === "workflow.node.skipped") nodeStatuses.set(nodeId, "skipped");
  }
  return nds.map((n) => {
    const next = nodeStatuses.get(n.data.nodeKey);
    if (next === undefined) return n;
    return { ...n, data: { ...n.data, status: next } };
  });
}

// ----- Per-workflow node-position persistence -----

const POSITIONS_KEY = "workflow-positions-v1";

interface PositionStore {
  [workflowId: string]: Record<string, { x: number; y: number }>;
}

function readStore(): PositionStore {
  if (typeof window === "undefined") return {};
  try {
    const raw = window.localStorage.getItem(POSITIONS_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as unknown;
    if (parsed === null || typeof parsed !== "object" || Array.isArray(parsed)) return {};
    return parsed as PositionStore;
  } catch {
    return {};
  }
}

function loadPositions(
  workflowId: string,
): Record<string, { x: number; y: number }> {
  return readStore()[workflowId] ?? {};
}

function savePosition(
  workflowId: string,
  nodeId: string,
  position: { x: number; y: number },
): void {
  if (typeof window === "undefined") return;
  const store = readStore();
  store[workflowId] = { ...(store[workflowId] ?? {}), [nodeId]: position };
  try {
    window.localStorage.setItem(POSITIONS_KEY, JSON.stringify(store));
  } catch {
    // localStorage may be full or disabled; positions just won't persist.
  }
}

function clearPositions(workflowId: string): void {
  if (typeof window === "undefined") return;
  const store = readStore();
  delete store[workflowId];
  try {
    window.localStorage.setItem(POSITIONS_KEY, JSON.stringify(store));
  } catch {
    // ignore
  }
}
