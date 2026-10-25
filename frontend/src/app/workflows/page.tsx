"use client";

/**
 * Workflows: every graph of agents on this computer, each drawn as a small
 * line-art schematic so its shape is legible before you open it. The list
 * answers "what is this, how big is it, did it work last time"; the builder
 * answers everything else.
 */

import Link from "next/link";
import { useRouter } from "next/navigation";
import * as React from "react";
import { animate, stagger, svg } from "animejs";

import { Band, Fold, Readout, RouteShell, Tape, TapeRow } from "@/components/panel";
import { identityColor, monogram } from "@/components/instrument/identity";
import { StatusChip } from "@/components/instrument/status-chip";
import { runStatus } from "@/components/runs/run-status";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { WorkflowSchematic } from "@/components/workflows/schematic";
import { useAnimeScope } from "@/lib/motion";
import {
  useAgents,
  useCreateWorkflow,
  useDeleteWorkflow,
  useRuns,
  useWorkflows,
} from "@/lib/api/hooks";
import type { AgentRead, RunRead, WorkflowRead } from "@/lib/api/types";

import styles from "./page.module.css";

const DAY_MS = 24 * 60 * 60 * 1000;

function clock(iso: string): string {
  return new Date(iso).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", hour12: false });
}

function ago(iso: string): string {
  const s = Math.max(0, (Date.now() - new Date(iso).getTime()) / 1000);
  if (s < 90) return `${Math.round(s)}s ago`;
  const m = s / 60;
  if (m < 90) return `${Math.round(m)}m ago`;
  const h = m / 60;
  if (h < 36) return `${Math.round(h)}h ago`;
  return `${Math.round(h / 24)}d ago`;
}

function plural(n: number, one: string, many: string = `${one}s`): string {
  return `${n} ${n === 1 ? one : many}`;
}

export default function WorkflowsPage(): React.ReactElement {
  const router = useRouter();
  const workflows = useWorkflows();
  const agents = useAgents();
  const runs = useRuns({ type: "workflow", hours: 24 * 14, limit: 200 });
  const createMutation = useCreateWorkflow();
  const deleteMutation = useDeleteWorkflow();
  const [creating, setCreating] = React.useState(false);
  const [notice, setNotice] = React.useState<string | null>(null);

  const rows = React.useMemo(() => workflows.data ?? [], [workflows.data]);
  const runList = React.useMemo(
    () => [...(runs.data ?? [])].sort((a, b) => b.created_at.localeCompare(a.created_at)),
    [runs.data],
  );
  const agentList = agents.data ?? [];

  const lastRunOf = React.useMemo(() => {
    const map = new Map<string, RunRead>();
    for (const r of runList) if (!map.has(r.target_id)) map.set(r.target_id, r);
    return map;
  }, [runList]);

  const today = runList.filter((r) => Date.now() - new Date(r.created_at).getTime() < DAY_MS);
  const failedToday = today.filter((r) => r.status === "failed").length;
  const live = runList.filter((r) => r.status === "running" || r.status === "pending");
  const stepTotal = rows.reduce((n, w) => n + w.definition.nodes.length, 0);

  const createBlank = async (): Promise<void> => {
    setNotice(null);
    const firstAgent = agents.data?.[0];
    if (!firstAgent) {
      setNotice("Every step in a workflow runs an agent, so create an agent first, then come back here.");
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
        nodes: [{ id: "n1", agent_id: firstAgent.id, input: "{{ inputs.text }}" }],
        edges: [],
      });
      router.push(`/workflows/${wf.id}`);
    } catch (e) {
      setNotice(
        `Couldn’t create the workflow: ${(e as Error).message}. Check the local engine is running and try again.`,
      );
    } finally {
      setCreating(false);
    }
  };

  const remove = async (w: WorkflowRead): Promise<void> => {
    if (!confirm(`Delete workflow "${w.name}"? Triggers pointing at it will also be deleted.`)) return;
    try {
      await deleteMutation.mutateAsync(w.id);
    } catch (e) {
      setNotice(`Couldn’t delete “${w.name}”: ${(e as Error).message}. Try again in a moment.`);
    }
  };

  const firstLive = live[0];
  const nameOf = (id: string): string => rows.find((w) => w.id === id)?.name ?? "Deleted workflow";

  const headline = workflows.isError
    ? "Workflows couldn’t be loaded"
    : workflows.isPending
      ? "Workflows"
      : rows.length === 0
        ? "No workflows yet"
        : firstLive
          ? live.length === 1
            ? `${nameOf(firstLive.target_id)} is running`
            : `${live.length} workflows are running`
          : failedToday > 0
            ? `${plural(failedToday, "workflow run")} failed today`
            : `${plural(rows.length, "workflow")}, ${plural(stepTotal, "step")} wired`;

  const lede =
    rows.length === 0
      ? "A workflow chains agents together, so one agent’s answer becomes the next one’s question."
      : `Each one hands its answer down the line to the next agent. ${plural(today.length, "run")} in the last 24 hours${failedToday === 0 ? "." : `, ${failedToday} failed.`}`;

  // Which agents carry the most graphs — the fastest way to see that one agent
  // is load-bearing across several workflows.
  const usage = React.useMemo(() => {
    const counts = new Map<string, number>();
    for (const w of rows) {
      for (const id of new Set(w.definition.nodes.map((n) => n.agent_id))) {
        counts.set(id, (counts.get(id) ?? 0) + 1);
      }
    }
    return [...counts.entries()].sort((a, b) => b[1] - a[1]);
  }, [rows]);

  return (
    <RouteShell>
      <Fold
        headline={headline}
        lede={lede}
        figures={
          rows.length === 0
            ? undefined
            : [
                { label: "Workflows", value: rows.length },
                { label: "Steps", value: stepTotal },
                { label: "Runs today", value: today.length },
                { label: "Failed today", value: failedToday },
              ]
        }
        actions={
          <Button variant="default" onClick={() => void createBlank()} disabled={creating}>
            <PlusIcon />
            {creating ? "Creating…" : "New workflow"}
          </Button>
        }
      />

      {notice === null ? null : (
        <p role="alert" className={styles.notice}>
          <span className={styles.noticeMark} aria-hidden="true" />
          {notice}
        </p>
      )}

      <Band
        title="All workflows"
        meta={rows.length > 0 ? <span>{plural(rows.length, "graph")}</span> : undefined}
      >
        {workflows.isError ? (
          <div role="alert" className={styles.state}>
            <p>
              The list of workflows didn’t load: {workflows.error.message}. This usually means the local engine is
              restarting.
            </p>
            <Button size="sm" onClick={() => void workflows.refetch()}>
              Try again
            </Button>
          </div>
        ) : workflows.isPending ? (
          <ul className={styles.list} aria-label="Loading workflows">
            {[0, 1, 2].map((i) => (
              <li key={i} className={styles.row}>
                <Skeleton className={styles.skeletonArt} />
                <div className={styles.skeletonText}>
                  <Skeleton className={styles.skeletonName} />
                  <Skeleton className={styles.skeletonLine} />
                </div>
              </li>
            ))}
          </ul>
        ) : rows.length === 0 ? (
          <div className={styles.state}>
            <EmptyArt />
            <p>
              Nothing here yet. A workflow passes your question through a chain of agents, one step at a time, and
              you can watch each step light up as it works.
            </p>
            <Button variant="default" onClick={() => void createBlank()} disabled={creating}>
              <PlusIcon />
              {creating ? "Creating…" : "Create your first workflow"}
            </Button>
          </div>
        ) : (
          <WorkflowList
            rows={rows}
            agents={agentList}
            lastRunOf={lastRunOf}
            onOpen={(w) => router.push(`/workflows/${w.id}`)}
            onRun={(w) => router.push(`/workflows/${w.id}?run=1`)}
            onDelete={(w) => void remove(w)}
          />
        )}
      </Band>

      {rows.length === 0 ? null : (
        <div className={styles.pair}>
          <Band title="Recent runs" meta={<span>last 14 days</span>}>
            {runList.length === 0 ? (
              <p className={styles.empty}>
                No workflow has run yet. Open one and ask it a question to see each step work in turn.
              </p>
            ) : (
              <Tape tailKey={runList[0]?.id}>
                {runList.slice(0, 20).map((r) => (
                  <TapeRow
                    key={r.id}
                    time={clock(r.created_at)}
                    phase={<StatusChip status={runStatus(r.status)} />}
                    figure={r.trigger_type}
                    tone={r.status === "failed" ? "danger" : "default"}
                  >
                    <Link href={`/runs?run=${r.id}`} className={styles.tapeLink}>
                      {nameOf(r.target_id)}
                    </Link>
                    {r.error ? ` · ${r.error}` : ""}
                  </TapeRow>
                ))}
              </Tape>
            )}
          </Band>

          <Band title="Agents in workflows" meta={<span>{plural(usage.length, "agent")} in use</span>}>
            {usage.length === 0 ? (
              <p className={styles.empty}>No steps are bound to an agent yet.</p>
            ) : (
              <div className={styles.usage}>
                {usage.slice(0, 8).map(([id, n]) => {
                  const name = agentList.find((a) => a.id === id)?.name ?? "Deleted agent";
                  return (
                    <Readout
                      key={id}
                      label={
                        <span className={styles.usageName}>
                          <span className={styles.dot} style={{ background: identityColor(id) }} aria-hidden="true" />
                          {name}
                        </span>
                      }
                    >
                      {plural(n, "workflow")}
                    </Readout>
                  );
                })}
              </div>
            )}
          </Band>
        </div>
      )}
    </RouteShell>
  );
}

function WorkflowList({
  rows,
  agents,
  lastRunOf,
  onOpen,
  onRun,
  onDelete,
}: {
  rows: readonly WorkflowRead[];
  agents: readonly AgentRead[];
  lastRunOf: Map<string, RunRead>;
  onOpen: (w: WorkflowRead) => void;
  onRun: (w: WorkflowRead) => void;
  onDelete: (w: WorkflowRead) => void;
}): React.ReactElement {
  // The route's one authored entrance: each schematic draws its links, then
  // its steps land. Keyed on the count so a background refetch doesn't replay it.
  const ref = useAnimeScope<HTMLUListElement>(
    ({ reduced }) => {
      if (reduced) return;
      const root = ref.current;
      if (root === null) return;
      const plain = Array.from(root.querySelectorAll<SVGPathElement>("[data-edge]:not([data-conditional])"));
      if (plain.length > 0) {
        animate(svg.createDrawable(plain), {
          draw: ["0 0", "0 1"],
          duration: 700,
          delay: stagger(60),
          ease: "out(3)",
        });
      }
      const conditional = root.querySelectorAll("[data-conditional]");
      if (conditional.length > 0) {
        animate(conditional, { opacity: [0, 1], duration: 500, delay: 300, ease: "out(3)" });
      }
      const nodes = root.querySelectorAll("[data-node]");
      if (nodes.length > 0) {
        animate(nodes, {
          opacity: [0, 1],
          scale: [0.4, 1],
          duration: 420,
          delay: stagger(35, { start: 120 }),
          ease: "out(4)",
        });
      }
    },
    [rows.length],
  );

  return (
    <ul className={styles.list} ref={ref}>
      {rows.map((w) => {
        const last = lastRunOf.get(w.id);
        const { nodes, edges } = w.definition;
        const bound = [...new Set(nodes.map((n) => n.agent_id))];
        return (
          <li key={w.id} className={styles.row}>
            <Link href={`/workflows/${w.id}`} className={styles.art} tabIndex={-1} aria-hidden="true">
              <WorkflowSchematic definition={w.definition} />
            </Link>

            <div className={styles.body}>
              <Link href={`/workflows/${w.id}`} className={styles.name}>
                {w.name}
              </Link>
              <p className={styles.description} data-empty={w.description.trim() === "" ? "true" : undefined}>
                {w.description.trim() === "" ? "No description yet" : w.description}
              </p>
              <div className={styles.meta}>
                <span>{plural(nodes.length, "step")}</span>
                <span>{plural(edges.length, "link")}</span>
                <span>updated {ago(w.updated_at)}</span>
                <span className={styles.agents}>
                  {bound.slice(0, 5).map((id) => {
                    const name = agents.find((a) => a.id === id)?.name ?? "Deleted agent";
                    return (
                      <span
                        key={id}
                        className={styles.mono}
                        style={{ background: identityColor(id) }}
                        title={name}
                      >
                        {monogram(name)}
                        <span className="sr-only"> {name}</span>
                      </span>
                    );
                  })}
                </span>
              </div>
            </div>

            <div className={styles.last}>
              {last === undefined ? (
                <span className={styles.never}>Not run yet</span>
              ) : (
                <>
                  <StatusChip status={runStatus(last.status)} />
                  <span className={styles.lastTime}>{ago(last.created_at)}</span>
                </>
              )}
            </div>

            <div className={styles.actions}>
              <Button size="sm" onClick={() => onOpen(w)} aria-label={`Open ${w.name}`}>
                Open
              </Button>
              <Button
                size="sm"
                variant="default"
                onClick={() => onRun(w)}
                disabled={nodes.length === 0}
                aria-label={`Run ${w.name}`}
              >
                <PlayIcon />
                Run
              </Button>
              <Button
                size="sm"
                variant="ghost"
                className={styles.delete}
                onClick={() => onDelete(w)}
                aria-label={`Delete ${w.name}`}
                title="Delete workflow"
              >
                <TrashIcon />
              </Button>
            </div>
          </li>
        );
      })}
    </ul>
  );
}

function PlusIcon(): React.ReactElement {
  return (
    <svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true">
      <path d="M6 1.5v9M1.5 6h9" stroke="currentColor" strokeWidth="1.4" fill="none" />
    </svg>
  );
}

function PlayIcon(): React.ReactElement {
  return (
    <svg width="10" height="10" viewBox="0 0 10 10" aria-hidden="true">
      <path d="M2.5 1.5 8.5 5l-6 3.5z" fill="currentColor" />
    </svg>
  );
}

function TrashIcon(): React.ReactElement {
  return (
    <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true">
      <path
        d="M2.5 3.5h9M5.5 3.5V2h3v1.5M3.5 3.5l.6 8.5h5.8l.6-8.5M6 6v4M8 6v4"
        stroke="currentColor"
        strokeWidth="1.1"
        fill="none"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/** Three agents in a line, drawn in the schematic's language. */
function EmptyArt(): React.ReactElement {
  return (
    <svg className={styles.emptyArt} width="220" height="56" viewBox="0 0 220 56" aria-hidden="true">
      <line x1="0" y1="55.5" x2="220" y2="55.5" stroke="var(--line)" strokeDasharray="1 5" />
      <path d="M26 28H96M124 28H194" stroke="var(--line-art)" fill="none" strokeDasharray="3 3" />
      <circle cx="16" cy="28" r="9" fill="none" stroke="var(--line-art)" />
      <circle cx="110" cy="28" r="9" fill="none" stroke="var(--line-art)" />
      <circle cx="204" cy="28" r="9" fill="none" stroke="var(--line-art)" />
    </svg>
  );
}
