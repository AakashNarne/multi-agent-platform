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
  useNodesInitialized,
  useReactFlow,
} from "@xyflow/react";
import "@xyflow/react/dist/style.css";
import Link from "next/link";
import { animate, stagger, svg } from "animejs";

import { Button } from "@/components/ui/button";
import { useAnimeScope } from "@/lib/motion";
import type { WorkflowRunState } from "@/lib/workflows/run-state";

import { decorateEdges, decorateNodes } from "./builder-draft";
import styles from "./builder.module.css";
import { PlusIcon } from "./icons";
import { nodeTypes } from "./node-types";
import type { WorkflowGraph } from "./use-workflow-graph";

const FIT = { padding: 0.25, maxZoom: 1.1 } as const;

/**
 * The React Flow canvas: steps and links decorated with live run state, the
 * empty/connect hints, and the once-per-visit entrance (links draw in,
 * plates land).
 */
export function BuilderCanvas({
  graph,
  hasAgents,
  runState,
  activeRunId,
  outputExpanded,
}: {
  graph: WorkflowGraph;
  hasAgents: boolean;
  runState: WorkflowRunState;
  /** The output drawer's state: when it changes the canvas re-fits. */
  activeRunId: string | null;
  outputExpanded: boolean;
}): React.ReactElement {
  const rf = useReactFlow();
  const { nodes, edges } = graph;
  const showConnectHint = nodes.length >= 2 && edges.length === 0;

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
    const t = setTimeout(() => void rf.fitView({ ...FIT, duration: 300 }), 60);
    return () => clearTimeout(t);
  }, [activeRunId, outputExpanded, rf]);

  return (
    // React Flow measures its container, so the canvas cell has a definite
    // height from the grid rows rather than from content.
    <div className={styles.canvas} ref={canvasRef}>
      <ReactFlow
        nodes={decorateNodes(
          nodes,
          graph.nodeForms,
          graph.agentById,
          graph.selectedNode,
          runState,
        )}
        edges={decorateEdges(edges, styles.conditional)}
        nodeTypes={nodeTypes}
        onNodesChange={graph.onNodesChange}
        onEdgesChange={graph.onEdgesChange}
        onConnect={graph.onConnect}
        isValidConnection={graph.isValidConnection}
        onNodeClick={graph.onNodeClick}
        onEdgeClick={graph.onEdgeClick}
        onPaneClick={graph.onPaneClick}
        onInit={(inst) => {
          setTimeout(() => inst.fitView(FIT), 0);
        }}
        fitView
        fitViewOptions={FIT}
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
              {hasAgents ? (
                <Button size="sm" variant="default" onClick={graph.addNode}>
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
  );
}
