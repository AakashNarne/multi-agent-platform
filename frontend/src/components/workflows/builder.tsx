"use client";

import * as React from "react";
import {
  Background,
  BackgroundVariant,
  Controls,
  MarkerType,
  MiniMap,
  Panel,
  ReactFlow,
  ReactFlowProvider,
  addEdge,
  applyEdgeChanges,
  applyNodeChanges,
  useNodesInitialized,
  useReactFlow,
  type Connection,
  type Edge,
  type EdgeChange,
  type Node,
  type NodeChange,
} from "@xyflow/react";
import "@xyflow/react/dist/style.css";
import Link from "next/link";
import { animate, stagger, svg } from "animejs";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { useAnimeScope } from "@/lib/motion";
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

import styles from "./builder.module.css";
import { BackIcon, CheckIcon, PlusIcon, TrashIcon } from "./icons";
import side from "./side-panel.module.css";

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

  // ----- Entrance: links draw in, plates land. Once per visit. -----
  const nodesReady = useNodesInitialized();
  const [entered, setEntered] = React.useState(false);
  React.useEffect(() => {
    if (nodesReady) setEntered(true);
  }, [nodesReady]);
  const canvasRef = useAnimeScope<HTMLDivElement>(
    ({ reduced }) => {
      if (!entered || reduced) return;
      const root = canvasRef.current;
      if (root === null) return;
      const paths = Array.from(root.querySelectorAll<SVGPathElement>(".react-flow__edge-path"));
      if (paths.length > 0) {
        animate(svg.createDrawable(paths), {
          draw: ["0 0", "0 1"],
          duration: 800,
          delay: stagger(90, { start: 260 }),
          ease: "inOut(3)",
        });
      }
      const plates = root.querySelectorAll("[data-plate]");
      if (plates.length > 0) {
        animate(plates, {
          opacity: [0, 1],
          scale: [0.94, 1],
          duration: 520,
          delay: stagger(70),
          ease: "out(4)",
        });
      }
    },
    [entered],
  );

  // The output drawer takes height from the canvas; re-fit so no step ends up
  // hidden under it.
  React.useEffect(() => {
    const t = setTimeout(() => void rf.fitView({ padding: 0.25, maxZoom: 1.1, duration: 300 }), 60);
    return () => clearTimeout(t);
  }, [activeRunId, outputExpanded, rf]);

  // Arriving from the list's "Run" puts the caret straight in the question box.
  const [focusComposer, setFocusComposer] = React.useState(false);
  React.useEffect(() => {
    setFocusComposer(new URLSearchParams(window.location.search).get("run") === "1");
  }, []);

  if (workflow.isPending || agents.isPending) {
    return (
      <div className={styles.builder} aria-busy="true">
        <div className={styles.toolbar}>
          <Skeleton className={styles.skeletonTitle} />
        </div>
        <div className={styles.workspace}>
          <div className={styles.loadingCanvas}>
            <span className={styles.loadingText}>Loading workflow…</span>
          </div>
          <aside className={styles.loadingAside} data-ground="stone">
            <Skeleton className={styles.skeletonLine} />
            <Skeleton className={styles.skeletonLine} />
            <Skeleton className={styles.skeletonShort} />
          </aside>
        </div>
      </div>
    );
  }
  if (workflow.isError) {
    return (
      <div className={styles.failedLoad} role="alert">
        <h1 className={styles.failedTitle}>This workflow couldn’t be opened</h1>
        <p>
          {workflow.error.message}. It may have been deleted, or the local engine may be restarting.
        </p>
        <div className={styles.failedActions}>
          <Button variant="default" onClick={() => void workflow.refetch()}>
            Try again
          </Button>
          <Button asChild>
            <Link href="/workflows">Back to workflows</Link>
          </Button>
        </div>
      </div>
    );
  }

  const showConnectHint = nodes.length >= 2 && edges.length === 0;
  const saveState = isDirty ? "dirty" : justSaved ? "saved" : "clean";

  return (
    <div className={styles.builder}>
      <div className={styles.toolbar}>
        <Link href="/workflows" className={styles.back}>
          <BackIcon />
          <span>Workflows</span>
        </Link>
        <div className={styles.titles}>
          <Input
            className={styles.nameInput}
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Name this workflow"
            aria-label="Workflow name"
          />
          <Input
            className={styles.descInput}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Add a short description"
            aria-label="Workflow description"
          />
        </div>
        <span className={styles.saveState} data-state={saveState} role="status">
          <span className={styles.saveMark} aria-hidden="true">
            {saveState === "saved" ? <CheckIcon size={9} /> : null}
          </span>
          {saveState === "dirty" ? "Unsaved changes" : saveState === "saved" ? "Saved" : "All changes saved"}
        </span>
        <div className={styles.tools}>
          <Button size="sm" onClick={addNode} disabled={!agents.data?.length}>
            <PlusIcon />
            Add step
          </Button>
          <Button
            size="sm"
            variant={isDirty ? "default" : "outline"}
            onClick={() => void save()}
            disabled={updateMutation.isPending || !isDirty}
            title="Save (Cmd or Ctrl + S)"
          >
            {updateMutation.isPending ? "Saving…" : "Save"}
          </Button>
          <Button
            size="sm"
            variant="ghost"
            className={styles.delete}
            onClick={deleteWf}
            aria-label="delete workflow"
            title="Delete workflow"
          >
            <TrashIcon />
          </Button>
        </div>
      </div>

      {saveError !== null ? (
        <p className={styles.error} role="alert">
          <span className={styles.errorMark} aria-hidden="true" />
          {saveError}
        </p>
      ) : null}

      <div className={styles.workspace}>
        <div className={styles.stage}>
          {/* React Flow measures its container, so the canvas cell has a
              definite height from the grid rows rather than from content. */}
          <div className={styles.canvas} ref={canvasRef}>
            <ReactFlow
              nodes={nodes.map((n) => {
                const form = nodeForms[n.id];
                const agent = agents.data?.find((a) => a.id === form?.agentId);
                return {
                  ...n,
                  data: {
                    ...n.data,
                    selected: n.id === selectedNode,
                    status: runState.nodeStatuses[n.data.nodeKey] ?? n.data.status,
                    outputPreview: previewOf(runState.nodeOutputs[n.data.nodeKey]),
                    agentId: agent?.id ?? null,
                    toolCount: agent?.tools.length ?? null,
                  },
                };
              })}
              edges={edges.map((e) =>
                typeof e.data?.condition === "string" && e.data.condition !== ""
                  ? { ...e, className: styles.conditional, labelBgPadding: [6, 3], labelBgBorderRadius: 2 }
                  : e,
              )}
              nodeTypes={nodeTypes}
              onNodesChange={onNodesChange}
              onEdgesChange={onEdgesChange}
              onConnect={onConnect}
              isValidConnection={isValidConnection}
              onNodeClick={onNodeClick}
              onEdgeClick={onEdgeClick}
              onPaneClick={onPaneClick}
              onInit={(inst) => {
                setTimeout(() => inst.fitView({ padding: 0.25, maxZoom: 1.1 }), 0);
              }}
              fitView
              fitViewOptions={{ padding: 0.25, maxZoom: 1.1 }}
              connectionRadius={40}
              snapToGrid
              snapGrid={[16, 16]}
              defaultEdgeOptions={{
                type: "smoothstep",
                markerEnd: { type: MarkerType.ArrowClosed },
              }}
              proOptions={{ hideAttribution: true }}
            >
              <Background variant={BackgroundVariant.Dots} gap={16} size={1} />
              <Controls showInteractive={false} />
              <MiniMap pannable />
              {nodes.length === 0 ? (
                <Panel position="top-center">
                  <div className={styles.hint}>
                    <span>This workflow has no steps yet.</span>
                    {agents.data?.length ? (
                      <Button size="sm" variant="default" onClick={addNode}>
                        <PlusIcon />
                        Add the first step
                      </Button>
                    ) : (
                      <span>
                        Every step runs an agent. <Link href="/agents?new=1">Create an agent</Link> first.
                      </span>
                    )}
                  </div>
                </Panel>
              ) : showConnectHint ? (
                <Panel position="top-center">
                  <div className={styles.hint}>
                    Drag from the dot at the bottom of a step to the dot at the top of the next one to link them.
                  </div>
                </Panel>
              ) : null}
            </ReactFlow>
          </div>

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
            autoFocus={focusComposer}
          />
        </div>

        <aside className={side.aside} data-ground="stone">
          <header className={side.asideHead}>
            <h2 className={side.asideTitle}>
              {selectedNode !== null && selectedNodeForm !== undefined
                ? "Step"
                : selectedEdgeObj
                  ? "Link"
                  : "How it works"}
            </h2>
            <span className={side.asideMeta}>
              {nodes.length} {nodes.length === 1 ? "step" : "steps"} · {edges.length}{" "}
              {edges.length === 1 ? "link" : "links"}
            </span>
          </header>
          <div className={side.asideBody}>
            {selectedNode && selectedNodeForm ? (
              <NodeInspector
                nodeId={selectedNode}
                form={selectedNodeForm}
                agents={agents.data ?? []}
                output={runState.nodeOutputs[selectedNodeForm.nodeKey] ?? null}
                onChange={(next) => setNodeForms((f) => ({ ...f, [selectedNode]: next }))}
                onDelete={() => {
                  setNodes((nds) => nds.filter((n) => n.id !== selectedNode));
                  setEdges((eds) => eds.filter((e) => e.source !== selectedNode && e.target !== selectedNode));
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
                  setEdges((eds) => eds.filter((e) => e.id !== selectedEdgeObj.id));
                  setSelectedEdge(null);
                }}
              />
            ) : (
              <BuilderHelp />
            )}
          </div>
        </aside>
      </div>
    </div>
  );
}

function BuilderHelp(): React.ReactElement {
  return (
    <div className={side.help}>
      <ol className={side.steps}>
        <li>Add a step and pick the agent that should do it.</li>
        <li>Link steps by dragging from one step’s bottom dot to the next one’s top dot. Each answer flows down the link.</li>
        <li>Type a question in the box under the canvas and press Run. Each step lights up as it works.</li>
      </ol>
      <p>Click a step or a link to edit it here. Click empty canvas to come back to this guide.</p>
      <p>
        A step’s input can read your question as <code>{"{{ inputs.text }}"}</code> and an earlier step’s answer as{" "}
        <code>{"{{ scratchpad.<step id> }}"}</code>. A link can carry a condition, so the next step only runs when
        it’s met.
      </p>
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
