import type * as React from "react";

import { EdgeInspector, NodeInspector } from "@/components/workflows/inspector";
import type { WorkflowRunState } from "@/lib/workflows/run-state";
import type { AgentRead } from "@/lib/api/types";

import side from "./side-panel.module.css";
import type { WorkflowGraph } from "./use-workflow-graph";

/** The stone side panel: the selected step or link, or the how-to guide. */
export function BuilderSidePanel({
  graph,
  agents,
  runState,
}: {
  graph: WorkflowGraph;
  agents: AgentRead[];
  runState: WorkflowRunState;
}): React.ReactElement {
  const { nodes, edges, selectedNode, selectedNodeForm, selectedEdgeObj } = graph;
  return (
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
            agents={agents}
            output={runState.nodeOutputs[selectedNodeForm.nodeKey] ?? null}
            onChange={(next) => graph.updateNodeForm(selectedNode, next)}
            onDelete={() => graph.deleteNode(selectedNode)}
          />
        ) : selectedEdgeObj ? (
          <EdgeInspector
            source={selectedEdgeObj.source}
            target={selectedEdgeObj.target}
            condition={selectedEdgeObj.data?.condition ?? null}
            onChange={(cond) => graph.setEdgeCondition(selectedEdgeObj.id, cond)}
            onDelete={() => graph.deleteEdge(selectedEdgeObj.id)}
          />
        ) : (
          <BuilderHelp />
        )}
      </div>
    </aside>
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
