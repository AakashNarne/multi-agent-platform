"use client";

import * as React from "react";
import { useRouter } from "next/navigation";



import { DataTable, type Column } from "@/components/panel/data-table";

import { Meter } from "@/components/panel/meter";
import { Pane, PaneSection } from "@/components/panel/pane";
import { Readout, ReadoutGroup } from "@/components/panel/readout";
import { Band, BandRow, RouteShell } from "@/components/panel/route";
import { Fold, FoldAction } from "@/components/panel/fold";



import { InstrumentReadout } from "@/components/panel/readout-cell";

import { TapeRow } from "@/components/panel/tape";
import { ToolButton } from "@/components/panel/toolbar";
import {
  clockTime,
  duration,
  relativeTime,
  runStatus,
} from "@/components/runs/run-status";
import {
  useAgents,
  useCreateWorkflow,
  useDeleteWorkflow,
  useRuns,
  useWorkflows,
} from "@/lib/api/hooks";
import type { AgentRead, RunRead, WorkflowRead } from "@/lib/api/types";

/**
 * Workflows as a manifest.
 *
 * The graph itself lives in the builder; this page answers the questions you
 * ask *before* opening one — how big is it, when did it last change, which
 * agents does it bind. The detail pane lists the node table, so a workflow's
 * wiring is legible without loading React Flow, and its recent runs, so "did
 * this thing work last time" does not need a second page.
 *
 * With nothing selected the pane reports on every workflow at once rather than
 * asking the operator to pick one before it will say anything.
 */

/**
 * Every workflow in aggregate. A permanent band: "which graph is biggest" and
 * "what ran lately" stay worth answering while one workflow is selected, so
 * they are not a placeholder for having clicked nothing.
 */
function ManifestSummary({
  workflows,
  runs,
}: {
  workflows: readonly WorkflowRead[];
  runs: readonly RunRead[];
}): React.ReactElement {
  const nodes = workflows.reduce(
    (n, w) => n + w.definition.nodes.length,
    0,
  );
  const edges = workflows.reduce((n, w) => n + w.definition.edges.length, 0);
  const conditional = workflows.reduce(
    (n, w) =>
      n +
      w.definition.edges.filter(
        (e) => typeof e.condition === "string" && e.condition.trim() !== "",
      ).length,
    0,
  );
  const failed = runs.filter((r) => r.status === "failed").length;

  const counts = new Map<string, number>();
  for (const r of runs) counts.set(r.target_id, (counts.get(r.target_id) ?? 0) + 1);

  const bySize = [...workflows]
    .sort((a, b) => b.definition.nodes.length - a.definition.nodes.length)
    .slice(0, 7);
  const sizeMax = bySize[0]?.definition.nodes.length ?? 0;

  const nameOf = new Map(workflows.map((w) => [w.id, w.name]));
  const recent = [...runs]
    .sort((a, b) => b.created_at.localeCompare(a.created_at))
    .slice(0, 10);

  return (
    <div>
      <div>
      <PaneSection label="largest graphs" meta={`${bySize.length} shown`}>
        {bySize.length === 0 ? (
          <p>
            nothing built yet
          </p>
        ) : (
          bySize.map((w) => (
            <Meter
              key={w.id}
              label={w.name}
              value={w.definition.nodes.length}
              max={sizeMax}
              figure={`${w.definition.nodes.length}n · ${counts.get(w.id) ?? 0}r`}
            />
          ))
        )}
      </PaneSection>

      <PaneSection label="recent runs" meta={`${recent.length} shown`}>
        {recent.length === 0 ? (
          <p>
            no workflow runs in the window
          </p>
        ) : (
          <div>
            {recent.map((r) => (
              <TapeRow
                key={r.id}
                time={clockTime(r.created_at)}
                phase={r.status}
              >
                {nameOf.get(r.target_id) ?? r.target_id}
              </TapeRow>
            ))}
          </div>
        )}
      </PaneSection>
      </div>
      <p>
        {nodes} nodes and {edges} edges across {workflows.length} graphs,{" "}
        {conditional} of those edges conditional. {failed} of the last{" "}
        {runs.length} runs failed.
      </p>
      
    </div>
  );
}

function Detail({
  workflow,
  agents,
  runs,
  onOpen,
  onDelete,
}: {
  workflow: WorkflowRead | null;
  agents: readonly AgentRead[];
  runs: readonly RunRead[];
  onOpen: (w: WorkflowRead) => void;
  onDelete: (w: WorkflowRead) => void;
}): React.ReactElement {
  if (workflow === null) {
    return (
      <Pane title="workflow" meta="none">
        <p>
          nothing built yet — press new to start a graph
        </p>
      </Pane>
    );
  }

  const history = runs
    .filter((r) => r.target_id === workflow.id)
    .sort((a, b) => b.created_at.localeCompare(a.created_at))
    .slice(0, 8);

  const agentName = (id: string): string =>
    agents.find((a) => a.id === id)?.name ?? `${id.slice(0, 8)}…`;

  const { nodes, edges } = workflow.definition;
  const conditional = edges.filter(
    (e) => typeof e.condition === "string" && e.condition.trim() !== "",
  ).length;

  return (
    <Pane
      title={workflow.name}
      meta={
        <>
          <ToolButton onClick={() => onOpen(workflow)}>
             open
          </ToolButton>
          <ToolButton
            onClick={() => onDelete(workflow)}
          >
             delete
          </ToolButton>
        </>
      }
    >
      <div>
        {workflow.description.trim() !== "" ? (
          <p>
            {workflow.description}
          </p>
        ) : null}

        <ReadoutGroup>
          <Readout label="id">{workflow.id}</Readout>
          <Readout label="nodes">{nodes.length}</Readout>
          <Readout label="edges">{edges.length}</Readout>
          <Readout label="conditional">{conditional}</Readout>
          <Readout label="runs · 24h">{history.length}</Readout>
          <Readout label="updated">{relativeTime(workflow.updated_at)}</Readout>
        </ReadoutGroup>

        <PaneSection label="nodes" meta={String(nodes.length)}>
          <DataTable
            label={`${workflow.name} nodes`}
            columns={[
              {
                key: "id",
                header: "node",
                width: "28%",
                render: (n: { id: string }) => (
                  <span>{n.id}</span>
                ),
              },
              {
                key: "agent",
                header: "agent",
                render: (n: { agent_id: string }) => (
                  <span>
                    {agentName(n.agent_id)}
                  </span>
                ),
              },
            ]}
            rows={nodes}
            rowKey={(n) => n.id}
            empty="no nodes"
          />
        </PaneSection>

        <PaneSection label="recent runs" meta={`${history.length} shown`}>
          <DataTable
            label={`${workflow.name} recent runs`}
            columns={[
              {
                key: "mark",
                header: "",
                width: "18px",
                render: (r: RunRead) => (
                  <span>{runStatus(r.status)}</span>
                ),
              },
              {
                key: "started",
                header: "started",
                width: "84px",
                numeric: true,
                render: (r: RunRead) => (
                  <span>
                    {clockTime(r.created_at)}
                  </span>
                ),
              },
              {
                key: "status",
                header: "status",
                render: (r: RunRead) => (
                  <span>{r.status}</span>
                ),
              },
              {
                key: "trigger",
                header: "trigger",
                width: "70px",
                render: (r: RunRead) => (
                  <span>{r.trigger_type}</span>
                ),
              },
              {
                key: "took",
                header: "took",
                width: "72px",
                align: "right",
                numeric: true,
                render: (r: RunRead) => (
                  <span>
                    {duration(r.started_at, r.completed_at)}
                  </span>
                ),
              },
            ]}
            rows={history}
            rowKey={(r) => r.id}
            empty="never run"
          />
        </PaneSection>

        {edges.length > 0 ? (
          <PaneSection label="edges" meta={String(edges.length)}>
            <ul>
              {edges.map((e, i) => (
                <li
                  key={`${e.source}-${e.target}-${i}`}
                >
                  <span>
                    {e.source} ▸ {e.target}
                  </span>
                  {typeof e.condition === "string" &&
                  e.condition.trim() !== "" ? (
                    <span>
                      when {e.condition}
                    </span>
                  ) : null}
                </li>
              ))}
            </ul>
          </PaneSection>
        ) : null}
      </div>
    </Pane>
  );
}

export default function WorkflowsPage(): React.ReactElement {
  const router = useRouter();
  const { data, isPending, isError, error } = useWorkflows();
  const agents = useAgents();
  const runs = useRuns({ type: "workflow", limit: 200 });
  const createMutation = useCreateWorkflow();
  const deleteMutation = useDeleteWorkflow();
  const [creating, setCreating] = React.useState(false);
  const [notice, setNotice] = React.useState<string | null>(null);
  const [selectedId, setSelectedId] = React.useState<string | null>(null);

  // Memoised because it feeds an animated prop: a fresh array identity on every
  // render would retarget the mark field on every render rather than when the
  // manifest changes.
  const rows = React.useMemo(() => data ?? [], [data]);
  // Falls back to the first workflow, so the detail pane always has a subject.
  const selected = rows.find((w) => w.id === selectedId) ?? rows[0] ?? null;

  const createBlank = async (): Promise<void> => {
    setNotice(null);
    const firstAgent = agents.data?.[0];
    if (!firstAgent) {
      setNotice(
        "create an agent first — every workflow node needs an agent to bind to",
      );
      return;
    }
    setCreating(true);
    try {
      const wf = await createMutation.mutateAsync({
        name: "Untitled workflow",
        description: "",
        // Start with one bound node so the backend validator (which requires
        // at least one node on create) is satisfied. The user immediately
        // re-edits in the builder.
        nodes: [
          { id: "n1", agent_id: firstAgent.id, input: "{{ inputs.text }}" },
        ],
        edges: [],
      });
      router.push(`/workflows/${wf.id}`);
    } catch (e) {
      setNotice((e as Error).message);
    } finally {
      setCreating(false);
    }
  };

  const remove = async (w: WorkflowRead): Promise<void> => {
    if (
      !confirm(
        `Delete workflow "${w.name}"? Triggers pointing at it will also be deleted.`,
      )
    ) {
      return;
    }
    try {
      await deleteMutation.mutateAsync(w.id);
      if (selectedId === w.id) setSelectedId(null);
    } catch (e) {
      setNotice(`delete failed: ${(e as Error).message}`);
    }
  };

  const columns: ReadonlyArray<Column<WorkflowRead>> = [
    {
      key: "name",
      header: "workflow",
      width: "30%",
      render: (w) => <span>{w.name}</span>,
    },
    {
      key: "description",
      header: "description",
      render: (w) => (
        <span>{w.description || "—"}</span>
      ),
    },
    {
      key: "nodes",
      header: "nodes",
      width: "52px",
      align: "right",
      numeric: true,
      render: (w) => (
        <span>{w.definition.nodes.length}</span>
      ),
    },
    {
      key: "edges",
      header: "edges",
      width: "52px",
      align: "right",
      numeric: true,
      render: (w) => (
        <span>{w.definition.edges.length}</span>
      ),
    },
    {
      key: "updated",
      header: "updated",
      width: "70px",
      align: "right",
      numeric: true,
      render: (w) => (
        <span>{relativeTime(w.updated_at)}</span>
      ),
    },
  ];

  const list = (
    <Pane
      title="workflows"
      meta={`${rows.length} defined`}
    >
        {isError ? (
          <p>
            failed to load workflows: {error.message}
          </p>
        ) : (
          <DataTable
            label="Workflows"
            columns={columns}
            rows={rows}
            rowKey={(w) => w.id}
            selectedKey={selected?.id ?? null}
            onSelect={(w) => setSelectedId(w.id)}
            empty={isPending ? "loading" : "no workflows yet — press new"}
          />
        )}
    </Pane>
  );

  const wfRuns = runs.data ?? [];
  const failed24 = wfRuns.filter((r) => r.status === "failed").length;
  const nodeTotal = rows.reduce((n, w) => n + w.definition.nodes.length, 0);
  const edgeTotal = rows.reduce((n, w) => n + w.definition.edges.length, 0);

  // Only agents some graph actually binds. Listing the whole roster would make
  // the matrix mostly empty columns, which is the opposite of the point.
  const boundIds = new Set(
    rows.flatMap((w) => w.definition.nodes.map((n) => n.agent_id)),
  );
  const agentAxis: { key: string; label: string }[] = (agents.data ?? [])
    .filter((a) => boundIds.has(a.id))
    .map((a) => ({ key: a.id, label: a.name }));
  const binds = new Map(
    rows.map((w) => [w.id, new Set(w.definition.nodes.map((n) => n.agent_id))]),
  );

  const graphsPerAgent = new Map<string, number>();
  for (const [, ids] of binds) {
    for (const id of ids) {
      graphsPerAgent.set(id, (graphsPerAgent.get(id) ?? 0) + 1);
    }
  }
  const busiestAgent = [...graphsPerAgent.entries()]
    .map(
      ([id, n]) =>
        [
          (agents.data ?? []).find((a) => a.id === id)?.name ?? id.slice(0, 8),
          n,
        ] as const,
    )
    .sort((a, b) => b[1] - a[1])[0];

  const live = wfRuns.filter(
    (r) => r.status === "running" || r.status === "pending",
  ).length;

  /* A sentence about this install's graphs, not the route's own name. */
  const headline =
    rows.length === 0
      ? "No workflows yet"
      : live > 0
        ? `${live} ${live === 1 ? "workflow is" : "workflows are"} running`
        : `${rows.length} ${rows.length === 1 ? "workflow" : "workflows"}, ${nodeTotal} ${nodeTotal === 1 ? "node" : "nodes"} wired`;

  const lede =
    rows.length === 0
      ? "A workflow is a graph of agents, wired so one's answer becomes the next one's input. Create one and open it in the builder."
      : `${edgeTotal} ${edgeTotal === 1 ? "edge" : "edges"} across ${agentAxis.length} bound ${agentAxis.length === 1 ? "agent" : "agents"}. ${wfRuns.length} workflow runs in the last 24 hours${failed24 === 0 ? "" : `, ${failed24} of them failed`}.`;

  return (
    <RouteShell>
      <Fold
        headline={headline}
        lede={lede}
        figures={[
          { label: "defined", value: <span>{rows.length}</span> },
          { label: "nodes", value: <span>{nodeTotal}</span> },
          { label: "edges", value: <span>{edgeTotal}</span> },
          { label: "runs · 24h", value: <span>{wfRuns.length}</span> },
        ]}
        actions={
          <FoldAction onClick={() => void createBlank()} disabled={creating}>
            
            {creating ? "Creating" : "New workflow"}
          </FoldAction>
        }
      >
        {/* A GRID, not a dial. The axis is the manifest — a set of graphs, in
            no order that means anything and with no seam to wrap across. */}
        
      </Fold>

      {notice === null ? null : (
        <Band>
          <p role="alert">
            {notice}
          </p>
        </Band>
      )}

      
      {/*
        Which graph binds which agent — the relation the list columns can only
        summarise as a node count, and the fastest way to see that one agent is
        load-bearing across four workflows.
      */}
      <Band
        title="agent bindings"
        meta={`${rows.length} graphs × ${agentAxis.length} agents`}
      >
        <>
              <InstrumentReadout
                label="agents bound"
                value={agentAxis.length}
                hint={`of ${(agents.data ?? []).length} configured`}
              />
              <InstrumentReadout
                label="busiest agent"
                value={busiestAgent?.[0] ?? "—"}
                hint={
                  busiestAgent === undefined
                    ? undefined
                    : `${busiestAgent[1]} graphs`
                }
              />
              <InstrumentReadout
                label="conditional edges"
                value={rows.reduce(
                  (n, w) =>
                    n +
                    w.definition.edges.filter(
                      (e) =>
                        typeof e.condition === "string" &&
                        e.condition.trim() !== "",
                    ).length,
                  0,
                )}
                hint={`of ${edgeTotal}`}
              />
            </>
      </Band>

      <BandRow>
        <div>
          <Band
          >
            {list}
          </Band>
          <Band
            title="manifest"
            meta={`${rows.length} workflows`}
          >
            <ManifestSummary workflows={rows} runs={wfRuns} />
          </Band>
        </div>
        <Band
        >
          <Detail
            workflow={selected}
            agents={agents.data ?? []}
            runs={wfRuns}
            onOpen={(w) => router.push(`/workflows/${w.id}`)}
            onDelete={(w) => void remove(w)}
          />
        </Band>
      </BandRow>
      
    </RouteShell>
  );
}
