"use client";

import * as React from "react";
import {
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



import { PaneSection, PaneTitle } from "@/components/panel/pane";

import { ToolButton } from "@/components/panel/toolbar";
import { Input } from "@/components/ui/input";
import { EdgeInspector, NodeInspector } from "@/components/workflows/inspector";
import {
  nodeTypes,
  type NodeRunStatus,
} from "@/components/workflows/agent-node";
import { OutputPanel } from "@/components/workflows/output-panel";
import {
  RunComposer,
  type ComposerMode,
} from "@/components/workflows/run-composer";
import { deriveRunState } from "@/lib/workflows/run-state";
import {
  defToFlow,
  flowToDef,
  type AgentNode,
  type ConditionEdge,
  type NodeFormState,
} from "@/lib/workflows/translate";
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
  const [nodeForms, setNodeForms] = React.useState<
    Record<string, NodeFormState>
  >({});
  const [selectedNode, setSelectedNode] = React.useState<string | null>(null);
  const [selectedEdge, setSelectedEdge] = React.useState<string | null>(null);
  const [saveError, setSaveError] = React.useState<string | null>(null);
  const [activeRunId, setActiveRunId] = React.useState<string | null>(null);

  // Composer state
  const [composerMode, setComposerMode] =
    React.useState<ComposerMode>("simple");
  const [question, setQuestion] = React.useState("");
  const [runInputsJson, setRunInputsJson] = React.useState(
    '{\n  "text": "hello"\n}',
  );
  const [jsonError, setJsonError] = React.useState<string | null>(null);
  const [outputExpanded, setOutputExpanded] = React.useState(true);

  // Save state: snapshot of the last-saved draft for dirty tracking, plus a
  // short-lived "saved" flash on the button.
  const [savedSnapshot, setSavedSnapshot] = React.useState<string | null>(null);
  const [justSaved, setJustSaved] = React.useState(false);
  const savedTimerRef = React.useRef<ReturnType<typeof setTimeout> | null>(
    null,
  );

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

  const onEdgesChange = React.useCallback((changes: EdgeChange[]) => {
    setEdges((eds) => applyEdgeChanges(changes, eds) as ConditionEdge[]);
  }, []);

  const onConnect = React.useCallback((params: Connection) => {
    if (!params.source || !params.target || params.source === params.target)
      return;
    setEdges((eds) => {
      if (
        eds.some(
          (e) => e.source === params.source && e.target === params.target,
        )
      ) {
        return eds;
      }
      const newEdge: ConditionEdge = {
        id: `e_${Date.now()}_${params.source}_${params.target}`,
        source: params.source!,
        target: params.target!,
        data: { condition: null },
      };
      return addEdge(newEdge, eds) as ConditionEdge[];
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

  // ----- Toolbar actions -----

  const addNode = (): void => {
    const id = nextNodeId(nodes);
    const center = rf.screenToFlowPosition({ x: 320, y: 200 });
    const agentId = agents.data?.[0]?.id ?? null;
    const agentName =
      agents.data?.[0]?.name ?? "(no agents yet, create one first)";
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
        setSaveError(
          `Step ID "${form.nodeKey}" is used by more than one step. Rename one to save.`,
        );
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
      setSavedSnapshot(
        serializeDraft(name, description, nodes, edges, nodeForms),
      );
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
  saveRef.current = save;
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

  const run = async (): Promise<void> => {
    setSaveError(null);
    setJsonError(null);
    let inputs: Record<string, unknown>;
    if (composerMode === "simple") {
      inputs = { text: question };
    } else {
      try {
        const parsed = JSON.parse(runInputsJson || "{}") as unknown;
        if (
          typeof parsed !== "object" ||
          parsed === null ||
          Array.isArray(parsed)
        ) {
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
    if (
      !confirm(
        `Delete workflow "${name}"? Triggers pointing at it will also be deleted.`,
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

  // ----- Live event stream → run state -----
  const stream = useRunEventStream(activeRunId);
  const runState = React.useMemo(
    () => deriveRunState(stream.events),
    [stream.events],
  );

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
              form.input.length > 60
                ? `${form.input.slice(0, 60)}…`
                : form.input,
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
    return <div>loading workflow…</div>;
  }
  if (workflow.isError) {
    return (
      <div role="alert">
        Failed to load workflow: {workflow.error.message}
      </div>
    );
  }

  const showConnectHint = nodes.length >= 2 && edges.length === 0;

  return (
    <div>
      {/* Toolbar. A 32px strip, not a form row: the shell above it is 24px of
          chrome and a 40px toolbar here made the canvas start a third of the
          way down the viewport. */}
      <div>
        <Input
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="workflow name"
          aria-label="Workflow name"
        />
        <Input
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          placeholder="description (optional)"
          aria-label="Workflow description"
        />
        <div />
        
          {isDirty ? "unsaved" : justSaved ? "saved" : "in sync"}
        
        <ToolButton onClick={addNode} disabled={!agents.data?.length}>
           step
        </ToolButton>
        <ToolButton
          onClick={() => void save()}
          disabled={updateMutation.isPending || !isDirty}
        >
          
          {updateMutation.isPending ? "saving" : "save"}
        </ToolButton>
        <ToolButton
          onClick={deleteWf}
          aria-label="delete workflow"
        >
           delete
        </ToolButton>
      </div>

      {saveError !== null ? (
        <div>
          {saveError}
        </div>
      ) : null}

      {/* Canvas + side panel */}
      <div>
        {/* The one inline style left in the app. React Flow measures its
            container and its own stylesheet sizes the canvas to 100% of it, so
            a container with no height gives a canvas with no hit area: nodes
            paint but nothing pans, zooms or drags. This is sizing the library
            requires, not decoration. */}
        <div style={{ height: "70vh" }}>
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
            edges={edges}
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
            }}
            proOptions={{ hideAttribution: true }}
          >
            <Controls showInteractive={false} />
            <MiniMap pannable />
            {nodes.length === 0 ? (
              <Panel position="top-center">
                <div>
                  <span>
                    this workflow has no steps
                  </span>
                  <ToolButton onClick={addNode} disabled={!agents.data?.length}>
                     add the
                    first step
                  </ToolButton>
                  {!agents.data?.length ? (
                    <span>
                      configure an agent first — My agents
                    </span>
                  ) : null}
                </div>
              </Panel>
            ) : showConnectHint ? (
              <Panel position="top-center">
                <div>
                  drag from the handle at the{" "}
                  <span>bottom</span> of a step to
                  the one at the <span>top</span> of
                  the next
                </div>
              </Panel>
            ) : null}
          </ReactFlow>
        </div>

        <aside>
          <div>
            <PaneTitle>
              {selectedNode !== null && selectedNodeForm !== undefined
                ? "step"
                : selectedEdgeObj
                  ? "connection"
                  : "builder"}
            </PaneTitle>
            <span>
              {nodes.length}n · {edges.length}e
            </span>
          </div>
          <div>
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
                  eds.filter(
                    (e) =>
                      e.source !== selectedNode && e.target !== selectedNode,
                  ),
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
                          data: { condition: cond },
                        }
                      : e,
                  ),
                )
              }
              onDelete={() => {
                setEdges((eds) =>
                  eds.filter((e) => e.id !== selectedEdgeObj.id),
                );
                setSelectedEdge(null);
              }}
            />
          ) : (
            <BuilderHelp />
          )}
          
          </div>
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
    <div>
      <PaneSection label="how it works">
        <ol>
          <li>Add steps and pick an agent for each one.</li>
          <li>
            Connect steps by dragging between the handles — the output of one
            step flows into the next.
          </li>
          <li>Type your question under the canvas and press run.</li>
        </ol>
      </PaneSection>

      <p>
        Click a step or connection to edit it here. Click the canvas to
        deselect.
      </p>

      <PaneSection label="templates">
        <p>
          Step input templates read{" "}
          <span>
            {"{{ inputs.<key> }}"}
          </span>{" "}
          and{" "}
          <span>
            {"{{ scratchpad.<stepId> }}"}
          </span>
          . Connections can carry conditions — click one to edit. The composer's
          JSON mode passes multiple input keys.
        </p>
      </PaneSection>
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

function previewOf(output: string | undefined): string | undefined {
  if (output === undefined) return undefined;
  const flat = output.replace(/\s+/g, " ").trim();
  return flat.length > 80 ? `${flat.slice(0, 80)}…` : flat;
}

/**
 * Canonical string form of everything the Save button persists — name,
 * description, and the definition (which includes node positions).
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
    if (parsed === null || typeof parsed !== "object" || Array.isArray(parsed))
      return {};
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
