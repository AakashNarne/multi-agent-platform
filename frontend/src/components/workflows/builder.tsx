"use client";

import * as React from "react";
import {
  Background,
  Controls,
  MarkerType,
  MiniMap,
  Panel,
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
import { Check, Trash2 } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  EdgeInspector,
  NodeInspector,
} from "@/components/workflows/inspector";
import {
  nodeTypes,
  type NodeRunStatus,
} from "@/components/workflows/agent-node";
import { OutputPanel } from "@/components/workflows/output-panel";
import {
  RunComposer,
  type ComposerMode,
} from "@/components/workflows/run-composer";
import { deriveRunState } from "@/components/workflows/run-state";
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
  const [saveError, setSaveError] = React.useState<string | null>(null);
  const [activeRunId, setActiveRunId] = React.useState<string | null>(null);

  // Composer state
  const [composerMode, setComposerMode] = React.useState<ComposerMode>("simple");
  const [question, setQuestion] = React.useState("");
  const [runInputsJson, setRunInputsJson] = React.useState("{\n  \"text\": \"hello\"\n}");
  const [jsonError, setJsonError] = React.useState<string | null>(null);
  const [outputExpanded, setOutputExpanded] = React.useState(true);

  // Save state: snapshot of the last-saved draft for dirty tracking, plus a
  // short-lived "saved" flash on the button.
  const [savedSnapshot, setSavedSnapshot] = React.useState<string | null>(null);
  const [justSaved, setJustSaved] = React.useState(false);
  const savedTimerRef = React.useRef<ReturnType<typeof setTimeout> | null>(null);

  const isDirty = React.useMemo(() => {
    if (savedSnapshot === null) return false;
    return serializeDraft(name, description, nodes, edges, nodeForms) !== savedSnapshot;
  }, [name, description, nodes, edges, nodeForms, savedSnapshot]);
  const isDirtyRef = React.useRef(false);
  React.useEffect(() => {
    isDirtyRef.current = isDirty;
  }, [isDirty]);

  // Hydrate editor when the workflow + agents load. Skipped while the user
  // has unsaved edits so a background refetch never stomps in-progress work.
  React.useEffect(() => {
    if (!workflow.data || !agents.data) return;
    if (isDirtyRef.current) return;
    setName(workflow.data.name);
    setDescription(workflow.data.description ?? "");
    const positions = loadPositions(workflowId);
    const { nodes: rfNodes, edges: rfEdges } = defToFlow(
      workflow.data.definition,
      { agents: agents.data, positions },
    );
    setNodes(rfNodes);
    setEdges(rfEdges);
    const forms = Object.fromEntries(
      workflow.data.definition.nodes.map((n) => [
        n.id,
        { nodeKey: n.id, agentId: n.agent_id, input: n.input ?? "" },
      ]),
    );
    setNodeForms(forms);
    setSavedSnapshot(
      serializeDraft(
        workflow.data.name,
        workflow.data.description ?? "",
        rfNodes,
        rfEdges,
        forms,
      ),
    );
    // Keep the selection if the selected node/edge still exists.
    setSelectedNode((prev) =>
      prev !== null && rfNodes.some((n) => n.id === prev) ? prev : null,
    );
    setSelectedEdge((prev) =>
      prev !== null && rfEdges.some((e) => e.id === prev) ? prev : null,
    );
  }, [workflow.data, agents.data, workflowId]);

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

  const onEdgesChange = React.useCallback(
    (changes: EdgeChange[]) => {
      setEdges((eds) => applyEdgeChanges(changes, eds) as ConditionEdge[]);
    },
    [],
  );

  const onConnect = React.useCallback(
    (params: Connection) => {
      if (!params.source || !params.target || params.source === params.target) return;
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
      // A drawn connection implies data flow: seed the target's Input Template
      // with the source's output (`{{ scratchpad.<sourceStepId> }}`) so B
      // actually consumes A instead of re-answering the original question. Only
      // when B still holds the default `{{ inputs.text }}` (or is empty) — a
      // custom template the user has written is never clobbered. Uses the
      // source's saved Step ID (nodeKey), which is what the backend scratchpad
      // is keyed by and what edges resolve through.
      setNodeForms((forms) => {
        const targetForm = forms[target];
        const sourceForm = forms[source];
        if (!targetForm || !sourceForm) return forms;
        if (!isDefaultInput(targetForm.input)) return forms;
        const ref = `{{ scratchpad.${sourceForm.nodeKey} }}`;
        if (targetForm.input === ref) return forms;
        return { ...forms, [target]: { ...targetForm, input: ref } };
      });
    },
    [],
  );

  // Live feedback during a connection drag: invalid targets don't light up.
  const edgesRef = React.useRef(edges);
  React.useEffect(() => {
    edgesRef.current = edges;
  }, [edges]);
  const isValidConnection = React.useCallback(
    (c: Connection | Edge): boolean =>
      c.source !== c.target &&
      !edgesRef.current.some((e) => e.source === c.source && e.target === c.target),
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

  const save = async (): Promise<boolean> => {
    setSaveError(null);
    // Validate before sending: every node must have an agentId, and no two
    // nodes may share a saved Step ID (edges resolve by that id, so a
    // collision would make them ambiguous — see translate.ts's resolveId).
    const seenNodeKeys = new Set<string>();
    for (const n of nodes) {
      const form = nodeForms[n.id];
      if (!form || !form.agentId) {
        setSaveError(`Step ${n.id} has no agent. Pick one in the side panel.`);
        return false;
      }
      if (seenNodeKeys.has(form.nodeKey)) {
        setSaveError(`Step ID "${form.nodeKey}" is used by more than one step. Rename one to save.`);
        return false;
      }
      seenNodeKeys.add(form.nodeKey);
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
      setSavedSnapshot(serializeDraft(name, description, nodes, edges, nodeForms));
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

  // Cmd/Ctrl+S saves.
  React.useEffect(() => {
    const handler = (e: KeyboardEvent): void => {
      if ((e.metaKey || e.ctrlKey) && e.key === "s") {
        e.preventDefault();
        void save();
      }
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  });

  const run = async (): Promise<void> => {
    setSaveError(null);
    setJsonError(null);
    let inputs: Record<string, unknown>;
    if (composerMode === "simple") {
      inputs = { text: question };
    } else {
      try {
        const parsed = JSON.parse(runInputsJson || "{}") as unknown;
        if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed)) {
          setJsonError("Run inputs must be a JSON object.");
          return;
        }
        inputs = parsed as Record<string, unknown>;
      } catch (e) {
        setJsonError(`Not valid JSON: ${(e as Error).message}`);
        return;
      }
    }
    // Auto-save before running so the run reflects the latest graph; abort if
    // the save itself failed rather than running a stale definition.
    if (isDirty || savedSnapshot === null) {
      const ok = await save();
      if (!ok) return;
    }
    try {
      const result = await runMutation.mutateAsync({ id: workflowId, inputs });
      setActiveRunId(result.run_id);
      setOutputExpanded(true);
      // Reset all node statuses to pending; the event stream overrides from here.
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

  // ----- Live event stream → run state -----
  const stream = useRunEventStream(activeRunId);
  const runState = React.useMemo(() => deriveRunState(stream.events), [stream.events]);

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

  // nodeKey -> agent display name, for the output panel headings.
  const nodeLabels = React.useMemo(() => {
    const labels: Record<string, string> = {};
    for (const form of Object.values(nodeForms)) {
      const agent = agents.data?.find((a) => a.id === form.agentId);
      labels[form.nodeKey] = agent
        ? `${agent.name} (${form.nodeKey})`
        : form.nodeKey;
    }
    return labels;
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

  const showConnectHint = nodes.length >= 2 && edges.length === 0;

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
        {isDirty ? (
          <span className="text-xs text-muted">Unsaved changes</span>
        ) : null}
        <Button variant="outline" onClick={addNode} disabled={!agents.data?.length}>
          Add step
        </Button>
        <Button
          variant={isDirty ? "default" : "outline"}
          onClick={() => void save()}
          disabled={updateMutation.isPending || !isDirty}
        >
          {updateMutation.isPending ? (
            "Saving…"
          ) : justSaved ? (
            <span className="flex items-center gap-1">
              <Check className="h-3.5 w-3.5" /> Saved
            </span>
          ) : isDirty ? (
            "Save"
          ) : (
            <span className="flex items-center gap-1">
              <Check className="h-3.5 w-3.5" /> Saved
            </span>
          )}
        </Button>
        <Button
          variant="ghost"
          onClick={deleteWf}
          className="text-destructive hover:text-destructive"
          aria-label="delete workflow"
        >
          <Trash2 className="h-4 w-4" />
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
              data: {
                ...n.data,
                selected: n.id === selectedNode,
                status: runState.nodeStatuses[n.data.nodeKey] ?? n.data.status,
                outputPreview: previewOf(runState.nodeOutputs[n.data.nodeKey]),
              },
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
            isValidConnection={isValidConnection}
            onNodeClick={onNodeClick}
            onEdgeClick={onEdgeClick}
            onPaneClick={onPaneClick}
            onInit={(inst) => {
              setTimeout(() => inst.fitView({ padding: 0.2 }), 0);
            }}
            fitView
            connectionRadius={40}
            snapToGrid
            snapGrid={[16, 16]}
            defaultEdgeOptions={{
              type: "smoothstep",
              markerEnd: { type: MarkerType.ArrowClosed },
              style: { stroke: "hsl(var(--muted))", strokeWidth: 1.5 },
            }}
            connectionLineStyle={{ stroke: "hsl(var(--accent))", strokeWidth: 2 }}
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
            {nodes.length === 0 ? (
              <Panel position="top-center">
                <div className="border border-faint bg-panel rounded-md px-4 py-3 text-center space-y-2 shadow-sm">
                  <div className="text-sm">Add your first step to get started</div>
                  <Button
                    size="sm"
                    onClick={addNode}
                    disabled={!agents.data?.length}
                  >
                    Add step
                  </Button>
                  {!agents.data?.length ? (
                    <div className="text-xs text-muted">
                      You need at least one agent first — create one on the
                      Agents page.
                    </div>
                  ) : null}
                </div>
              </Panel>
            ) : showConnectHint ? (
              <Panel position="top-center">
                <div className="border border-faint bg-panel rounded-md px-3 py-2 text-xs text-muted shadow-sm">
                  Drag from the dot at the <span className="text-foreground">bottom</span>{" "}
                  of a step to the dot on <span className="text-foreground">top</span> of
                  the next step to connect them.
                </div>
              </Panel>
            ) : null}
          </ReactFlow>
        </div>

        <aside className="w-80 shrink-0 border-l border-faint bg-panel p-4 overflow-y-auto">
          {selectedNode && selectedNodeForm ? (
            <NodeInspector
              nodeId={selectedNode}
              form={selectedNodeForm}
              agents={agents.data ?? []}
              output={runState.nodeOutputs[selectedNodeForm.nodeKey] ?? null}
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
            <BuilderHelp />
          )}
        </aside>
      </div>

      {/* Question composer */}
      <RunComposer
        mode={composerMode}
        setMode={setComposerMode}
        question={question}
        setQuestion={setQuestion}
        inputsJson={runInputsJson}
        setInputsJson={setRunInputsJson}
        onRun={() => void run()}
        running={runMutation.isPending}
        disabled={nodes.length === 0}
        jsonError={jsonError}
      />

      {/* Run output */}
      {activeRunId !== null ? (
        <OutputPanel
          runState={runState}
          events={stream.events}
          activeRunId={activeRunId}
          connected={stream.connected}
          streamError={stream.error}
          expanded={outputExpanded}
          onToggle={() => setOutputExpanded((v) => !v)}
          onClose={() => setActiveRunId(null)}
          nodeLabels={nodeLabels}
        />
      ) : null}
    </div>
  );
}

function BuilderHelp(): React.ReactElement {
  return (
    <div className="space-y-4">
      <div>
        <h3 className="text-sm font-semibold mb-1">How it works</h3>
        <ol className="text-xs text-muted leading-relaxed list-decimal pl-4 space-y-1">
          <li>Add steps and pick an agent for each one.</li>
          <li>
            Connect steps by dragging between the dots — the output of one step
            flows into the next.
          </li>
          <li>Type your question in the box below the canvas and press Run.</li>
        </ol>
      </div>
      <p className="text-xs text-muted leading-snug">
        Click a step or connection to edit it. Click the canvas to deselect.
      </p>
      <details className="text-xs text-muted">
        <summary className="cursor-pointer hover:text-foreground font-medium">
          For advanced users
        </summary>
        <p className="mt-1 leading-snug">
          Step input templates support{" "}
          <span className="font-mono">{"{{ inputs.<key> }}"}</span> and{" "}
          <span className="font-mono">{"{{ scratchpad.<stepId> }}"}</span>{" "}
          tokens. Connections can carry conditions (click one to edit).
          Use the composer's JSON mode to pass multiple input keys.
        </p>
      </details>
    </div>
  );
}

// ----- Helpers -----

// The Input Template a fresh step is created with. A template still equal to
// this (or empty) is "untouched", so auto-seeding it on connect is safe.
const DEFAULT_INPUT_RE = /^\s*\{\{\s*inputs\.text\s*\}\}\s*$/;
function isDefaultInput(input: string): boolean {
  return input.trim() === "" || DEFAULT_INPUT_RE.test(input);
}

function nextNodeId(nodes: AgentNode[]): string {
  let i = 1;
  const taken = new Set(nodes.map((n) => n.id));
  while (taken.has(`n${i}`)) i += 1;
  return `n${i}`;
}

function previewOf(output: string | undefined): string | undefined {
  if (output === undefined) return undefined;
  const flat = output.replace(/\s+/g, " ").trim();
  return flat.length > 80 ? `${flat.slice(0, 80)}…` : flat;
}

/**
 * Canonical string form of everything the Save button persists — name,
 * description, and the definition (which includes rounded node positions).
 * Compared against the last-saved snapshot to drive the dirty indicator.
 */
function serializeDraft(
  name: string,
  description: string,
  nodes: AgentNode[],
  edges: ConditionEdge[],
  nodeForms: Record<string, NodeFormState>,
): string {
  return JSON.stringify({
    name: name.trim(),
    description,
    def: flowToDef(nodes, edges, nodeForms),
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
