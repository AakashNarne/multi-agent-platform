"use client";

import * as React from "react";
import Link from "next/link";
import { Pencil, Play, Plus, Trash2 } from "lucide-react";

import { DataTable, type Column } from "@/components/panel/data-table";
import { Meter } from "@/components/panel/meter";
import { Pane, PaneSection } from "@/components/panel/pane";
import { Readout, ReadoutGroup } from "@/components/panel/readout";
import { Blanking } from "@/components/panel/blanking";
import { Band, BandRow, RouteShell } from "@/components/panel/route";
import { Fold, FoldAction, fieldHue } from "@/components/panel/fold";
import { MarkField } from "@/components/panel/markfield";
import { Reveal } from "@/components/panel/reveal";
import { CountUp } from "@/components/panel/count-up";
import { StatusMark, type Status } from "@/components/panel/status-mark";
import { Tape, TapeRow } from "@/components/panel/tape";
import { ToolButton } from "@/components/panel/toolbar";
import {
  CreateAgentDialog,
  DeleteAgentDialog,
  EditAgentDialog,
} from "@/components/agents/agent-dialogs";
import {
  RunConsole,
  type ConsoleSubject,
} from "@/components/agents/run-console";
import {
  clockTime,
  duration,
  relativeTime,
  runsPerHour,
  runStatus,
} from "@/components/runs/run-status";
import {
  useAgentMemories,
  useAgents,
  useRuns,
  useRunsByAgent,
} from "@/lib/api/hooks";
import type { AgentRead, RunRead } from "@/lib/api/types";

/**
 * Configured agents as a roster.
 *
 * The card stack showed four agents per screen and repeated the same three
 * buttons on each of them. The roster shows thirty, carries each agent's live
 * state in the first column, and puts the actions once — in the detail pane,
 * against the agent they act on.
 *
 * The detail pane is never empty. With nothing selected it reports on the
 * roster as a whole — who is busiest, which tools are granted most often, what
 * has run recently — because a pane that says "select an agent" across 700px
 * is a pane that spent its area asking the operator to do something instead of
 * telling them something.
 */

/** This route's identity hue (CLAUDE.md §route vocabulary). */
const HUE = 2;

interface Line {
  agent: AgentRead;
  status: Status;
  last: RunRead | null;
  /** Runs started by this agent inside the loaded window. */
  runs: number;
}

function build(agents: readonly AgentRead[], runs: readonly RunRead[]): Line[] {
  // Newest run per agent, and whether that agent is currently occupied. The
  // backend allows exactly one in-flight run per agent, so "occupied" is a
  // property of the agent, not a guess.
  const latest = new Map<string, RunRead>();
  const counts = new Map<string, number>();
  for (const r of runs) {
    counts.set(r.target_id, (counts.get(r.target_id) ?? 0) + 1);
    const seen = latest.get(r.target_id);
    if (seen === undefined || r.created_at > seen.created_at) {
      latest.set(r.target_id, r);
    }
  }
  return agents.map((agent) => {
    const last = latest.get(agent.id) ?? null;
    const busy =
      last !== null && (last.status === "running" || last.status === "pending");
    return {
      agent,
      status: busy ? runStatus(last.status) : "idle",
      last,
      runs: counts.get(agent.id) ?? 0,
    };
  });
}

/** Descending, then truncated — the tail of a long-tail list says nothing. */
function top(
  entries: ReadonlyArray<readonly [string, number]>,
  limit: number,
): Array<readonly [string, number]> {
  return [...entries].sort((a, b) => b[1] - a[1]).slice(0, limit);
}

/**
 * The roster in aggregate — a permanent band, not a zero-selection
 * placeholder. Who is busiest and which tools are granted most often stay
 * worth knowing while one agent is selected.
 */
function RosterSummary({
  lines,
  runs,
}: {
  lines: readonly Line[];
  runs: readonly RunRead[];
}): React.ReactElement {
  const busy = lines.filter((l) => l.status !== "idle").length;
  const custom = lines.filter((l) => l.agent.template_id === null).length;
  const remembering = lines.filter(
    (l) => l.agent.memory_config["enabled"] === true,
  ).length;

  const byAgent = top(
    lines.map((l) => [l.agent.name, l.runs] as const),
    6,
  ).filter(([, n]) => n > 0);
  const busiestMax = byAgent[0]?.[1] ?? 0;

  const toolCounts = new Map<string, number>();
  for (const l of lines) {
    for (const t of l.agent.tools) {
      toolCounts.set(t, (toolCounts.get(t) ?? 0) + 1);
    }
  }
  const byTool = top([...toolCounts.entries()], 7);
  const toolMax = byTool[0]?.[1] ?? 0;

  const recent = [...runs]
    .sort((a, b) => b.created_at.localeCompare(a.created_at))
    .slice(0, 10);
  const nameOf = new Map(lines.map((l) => [l.agent.id, l.agent.name]));

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="grid grid-cols-1 gap-x-8 gap-y-5 xl:grid-cols-2">
      <PaneSection label="busiest · 24h" meta={`${byAgent.length} active`}>
        {byAgent.length === 0 ? (
          <p className="py-1 font-mono text-dense text-metadata">
            nothing has run today
          </p>
        ) : (
          byAgent.map(([name, n]) => (
            <Meter key={name} label={name} value={n} max={busiestMax} />
          ))
        )}
      </PaneSection>

      <PaneSection label="tools granted" meta={`${toolCounts.size} distinct`}>
        {byTool.length === 0 ? (
          <p className="py-1 font-mono text-dense text-metadata">
            no tools granted
          </p>
        ) : (
          byTool.map(([tool, n]) => (
            <Meter key={tool} label={tool} value={n} max={toolMax} />
          ))
        )}
      </PaneSection>

      <PaneSection label="recent activity" meta={`${recent.length} runs`}>
        {recent.length === 0 ? (
          <p className="py-1 font-mono text-dense text-metadata">
            no runs in the window
          </p>
        ) : (
          <div className="border-t border-faint/40">
            {recent.map((r) => (
              <TapeRow
                key={r.id}
                time={clockTime(r.created_at)}
                phase={r.status}
                tone={r.status === "failed" ? "danger" : "default"}
              >
                {nameOf.get(r.target_id) ?? r.target_id}
              </TapeRow>
            ))}
          </div>
        )}
      </PaneSection>
      </div>
      <p className="mt-4 border-t border-faint pt-3 text-dense leading-relaxed text-metadata">
        {custom} custom, {lines.length - custom} from the catalogue.{" "}
        {remembering} keep long-term memory. {busy} occupied right now.
      </p>
      <Blanking className="mt-4" />
    </div>
  );
}

function Detail({
  line,
  onRun,
  onEdit,
  onDelete,
}: {
  line: Line | null;
  onRun: (a: AgentRead) => void;
  onEdit: (a: AgentRead) => void;
  onDelete: (a: AgentRead) => void;
}): React.ReactElement {
  const agent = line?.agent ?? null;
  const memoryOn = agent !== null && agent.memory_config["enabled"] === true;

  // Both hooks are enabled-gated on a null id, so they cost nothing while the
  // pane is showing the roster summary.
  const history = useRunsByAgent(agent?.id ?? null, 8);
  const memories = useAgentMemories(memoryOn ? agent.id : null);

  if (line === null || agent === null) {
    return (
      <Pane title="agent" meta="none">
        <p className="font-mono text-dense text-metadata">
          no agents configured — press new agent, or add one from the catalogue
        </p>
      </Pane>
    );
  }

  const { last } = line;
  const provider = agent.llm_config["provider"];
  const model = agent.llm_config["model"];
  const past = history.data ?? [];

  return (
    <Pane
      title={
        <span className="flex min-w-0 items-center gap-2">
          <StatusMark status={line.status} />
          <span className="truncate font-mono text-[10px] uppercase tracking-[0.1em] text-metadata">
            {agent.name}
          </span>
        </span>
      }
      meta={
        <>
          <ToolButton onClick={() => onRun(agent)}>
            <Play className="size-3" strokeWidth={1.75} /> run
          </ToolButton>
          <ToolButton onClick={() => onEdit(agent)}>
            <Pencil className="size-3" strokeWidth={1.75} /> edit
          </ToolButton>
          <ToolButton
            onClick={() => onDelete(agent)}
            className="hover:bg-destructive/10 hover:text-destructive"
          >
            <Trash2 className="size-3" strokeWidth={1.75} /> delete
          </ToolButton>
        </>
      }
    >
      <div className="space-y-5">
        <ReadoutGroup animateKey={agent.id}>
          <Readout label="id">{agent.id}</Readout>
          <Readout label="role" mono={false}>
            {agent.role}
          </Readout>
          <Readout label="origin">
            {agent.template_id === null ? "custom" : "pre-built"}
          </Readout>
          <Readout label="provider">
            {typeof provider === "string" ? provider : "default"}
          </Readout>
          <Readout label="model">
            {typeof model === "string" ? model : "default"}
          </Readout>
          <Readout label="memory">
            {memoryOn
              ? `on · ${memories.data?.length ?? 0} stored`
              : "off"}
          </Readout>
          <Readout label="runs · 24h">{line.runs}</Readout>
          <Readout label="last run">
            {last === null
              ? "never"
              : `${last.status} · ${relativeTime(last.created_at)}`}
          </Readout>
        </ReadoutGroup>

        <PaneSection label="tools" meta={String(agent.tools.length)}>
          {agent.tools.length === 0 ? (
            <p className="py-1 font-mono text-dense text-metadata">
              none granted
            </p>
          ) : (
            <ul className="flex flex-wrap gap-1 pt-0.5">
              {agent.tools.map((t) => (
                <li
                  key={t}
                  className="border border-faint px-1.5 py-0.5 font-mono text-dense text-accent-text"
                >
                  {t}
                </li>
              ))}
            </ul>
          )}
        </PaneSection>

        <PaneSection
          label="recent runs"
          meta={history.isPending ? "loading" : `${past.length} shown`}
        >
          <DataTable
            label={`${agent.name} recent runs`}
            columns={[
              {
                key: "mark",
                header: "",
                width: "18px",
                render: (r: RunRead) => (
                  <StatusMark status={runStatus(r.status)} />
                ),
              },
              {
                key: "started",
                header: "started",
                width: "84px",
                numeric: true,
                render: (r: RunRead) => (
                  <span className="text-metadata">
                    {clockTime(r.created_at)}
                  </span>
                ),
              },
              {
                key: "status",
                header: "status",
                render: (r: RunRead) => (
                  <span className="text-secondary">{r.status}</span>
                ),
              },
              {
                key: "trigger",
                header: "trigger",
                width: "70px",
                render: (r: RunRead) => (
                  <span className="text-metadata">{r.trigger_type}</span>
                ),
              },
              {
                key: "took",
                header: "took",
                width: "72px",
                align: "right",
                numeric: true,
                render: (r: RunRead) => (
                  <span className="text-metadata">
                    {duration(r.started_at, r.completed_at)}
                  </span>
                ),
              },
            ]}
            rows={past}
            rowKey={(r) => r.id}
            empty={history.isPending ? "loading" : "never run"}
          />
        </PaneSection>

        {memoryOn ? (
          <PaneSection
            label="memory"
            meta={`${memories.data?.length ?? 0} stored`}
          >
            {(memories.data ?? []).length === 0 ? (
              <p className="py-1 font-mono text-dense text-metadata">
                {memories.isPending ? "loading" : "nothing remembered yet"}
              </p>
            ) : (
              <Tape className="max-h-40">
                {(memories.data ?? []).slice(0, 12).map((m) => (
                  <TapeRow key={m.id} time={relativeTime(m.created_at)}>
                    {m.content}
                  </TapeRow>
                ))}
              </Tape>
            )}
          </PaneSection>
        ) : null}

        {agent.goals.trim() !== "" ? (
          <PaneSection label="goals">
            <p className="whitespace-pre-wrap pt-0.5 text-xs leading-relaxed text-secondary">
              {agent.goals}
            </p>
          </PaneSection>
        ) : null}

        {agent.instructions.trim() !== "" ? (
          <PaneSection label="instructions">
            <p className="whitespace-pre-wrap pt-0.5 text-xs leading-relaxed text-secondary">
              {agent.instructions}
            </p>
          </PaneSection>
        ) : null}
      </div>
    </Pane>
  );
}

export function YourAgentsView(): React.ReactElement {
  const { data, isPending, isError, error } = useAgents();
  const runs = useRuns({ type: "agent", limit: 200 });

  const [showCreate, setShowCreate] = React.useState(false);
  const [editing, setEditing] = React.useState<AgentRead | null>(null);
  const [deleting, setDeleting] = React.useState<AgentRead | null>(null);
  const [subject, setSubject] = React.useState<ConsoleSubject | null>(null);
  const [selectedId, setSelectedId] = React.useState<string | null>(null);

  const lines = React.useMemo(
    () => build(data ?? [], runs.data ?? []),
    [data, runs.data],
  );
  // Falls back to the first agent so the detail pane always has a subject.
  const selected =
    lines.find((l) => l.agent.id === selectedId) ?? lines[0] ?? null;

  const columns: ReadonlyArray<Column<Line>> = [
    {
      key: "mark",
      header: "",
      width: "20px",
      render: (l) => <StatusMark status={l.status} />,
    },
    {
      key: "name",
      header: "agent",
      width: "26%",
      render: (l) => <span className="text-foreground">{l.agent.name}</span>,
    },
    {
      key: "role",
      header: "role",
      render: (l) => <span className="text-secondary">{l.agent.role}</span>,
    },
    {
      key: "origin",
      header: "origin",
      width: "72px",
      render: (l) => (
        <span className="text-metadata">
          {l.agent.template_id === null ? "custom" : "prebuilt"}
        </span>
      ),
    },
    {
      key: "tools",
      header: "tools",
      width: "52px",
      align: "right",
      numeric: true,
      render: (l) => (
        <span className="text-metadata">{l.agent.tools.length}</span>
      ),
    },
    {
      key: "runs",
      header: "runs",
      width: "50px",
      align: "right",
      numeric: true,
      render: (l) => <span className="text-metadata">{l.runs}</span>,
    },
    {
      key: "last",
      header: "last run",
      width: "84px",
      align: "right",
      numeric: true,
      render: (l) => (
        <span className="text-metadata">
          {l.last === null ? "—" : relativeTime(l.last.created_at)}
        </span>
      ),
    },
  ];

  const list = (
    <Pane
      flush
      title="my agents"
      meta={
        <>
          <span>{lines.length} configured</span>
          <ToolButton onClick={() => setShowCreate(true)}>
            <Plus className="size-3" strokeWidth={1.75} /> new
          </ToolButton>
        </>
      }
      blank={false}
    >
      {isError ? (
        <p role="alert" className="p-3 font-mono text-dense text-destructive">
          failed to load agents: {error.message}
        </p>
      ) : (
        <DataTable
          label="Configured agents"
          columns={columns}
          rows={lines}
          rowKey={(l) => l.agent.id}
          selectedKey={selected?.agent.id ?? null}
          onSelect={(l) => setSelectedId(l.agent.id)}
          empty={
            isPending ? (
              "loading"
            ) : (
              <>
                no agents yet — press new, or add a pre-built one from the{" "}
                <Link
                  href="/agents"
                  className="text-accent-text underline underline-offset-2"
                >
                  catalog
                </Link>
              </>
            )
          }
        />
      )}
    </Pane>
  );

  const agentRuns = runs.data ?? [];
  const activity = runsPerHour(agentRuns, 24);
  const busy = lines.filter((l) => l.status !== "idle").length;
  const remembering = lines.filter(
    (l) => l.agent.memory_config["enabled"] === true,
  ).length;

  /* Per-agent share of the window's runs, against the busiest. Not lifted onto
     a tall floor: a floor that puts every column at half height buys legibility
     for the quietest bar and spends the silhouette, which is the only thing a
     field of this size is actually read by. An agent that has not run keeps a
     one-mark base so it stays distinguishable from missing data. */
  const load = React.useMemo(() => {
    const counts = lines.map((l) => l.runs);
    const peak = Math.max(0, ...counts);
    if (peak === 0) return counts.map(() => 0.06);
    return counts.map((n) => (n === 0 ? 0.06 : n / peak));
  }, [lines]);

  /* Drawn in the failure hue when the agent's most recent run failed, which is
     the thing an operator scanning the roster is looking for. */
  const failing = React.useMemo(
    () => lines.map((l) => l.last?.status === "failed"),
    [lines],
  );

  /* A sentence about this roster, not the route's own name. */
  const headline =
    lines.length === 0
      ? "No agents yet"
      : busy > 0
        ? `${busy} of ${lines.length} ${busy === 1 ? "agent is" : "agents are"} working`
        : `${lines.length} ${lines.length === 1 ? "agent" : "agents"}, standing by`;

  const lede =
    lines.length === 0
      ? "An agent is a model with a role, a set of tools it may call, and optionally a memory. Create one, or install a pre-built one from the library."
      : `${lines.reduce((n, l) => n + l.agent.tools.length, 0)} tool grants across the roster, ${remembering} remembering between runs. Last run ${agentRuns[0] === undefined ? "never" : `${relativeTime(agentRuns[0].created_at)} ago`}.`;

  return (
    <>
      <RouteShell>
        <Fold
          hue={HUE}
          headline={headline}
          lede={lede}
          figures={[
            { label: "configured", value: <CountUp value={lines.length} /> },
            { label: "occupied", value: <CountUp value={busy} /> },
            { label: "with memory", value: <CountUp value={remembering} /> },
            {
              label: "runs / 24h",
              value: <CountUp value={activity.reduce((a, b) => a + b, 0)} />,
            },
          ]}
          fit="cover"
          actions={
            <FoldAction onClick={() => setShowCreate(true)}>
              <Plus className="size-4" strokeWidth={1.75} aria-hidden /> New agent
            </FoldAction>
          }
        >
          {/* A GRID, not a dial. The axis here is the roster — a set of
              agents, in no order that means anything and with no seam to wrap
              across. Bending a categorical axis into a circle would imply a
              cycle that does not exist. */}
          <MarkField
            layout="grid"
            cols={Math.max(1, lines.length)}
              magnitudes={load}
            alerts={failing}
            hue={fieldHue(HUE)}
          />
        </Fold>

        <Reveal>
        <BandRow cols="3-2" className="min-h-[30rem]">
          <div className="flex flex-col gap-px bg-faint">
            <Band
              flush
              className="shrink-0"
              bodyClassName="max-h-[26rem] overflow-auto"
            >
              {list}
            </Band>
            <Band
              className="flex min-h-0 flex-1 flex-col"
              bodyClassName="flex min-h-0 flex-1 flex-col p-4"
              title="roster"
              meta={`${lines.length} agents`}
            >
              <RosterSummary lines={lines} runs={agentRuns} />
            </Band>
          </div>
          <Band
          flush
          className="flex min-h-0 flex-col"
          bodyClassName="flex min-h-0 max-h-[44rem] flex-1 flex-col overflow-auto"
        >
            <Detail
              line={selected}
              onRun={(a) => setSubject({ kind: "agent", agent: a })}
              onEdit={setEditing}
              onDelete={setDeleting}
            />
          </Band>
        </BandRow>
        </Reveal>
      </RouteShell>

      <CreateAgentDialog open={showCreate} onOpenChange={setShowCreate} />
      <EditAgentDialog agent={editing} onClose={() => setEditing(null)} />
      <DeleteAgentDialog agent={deleting} onClose={() => setDeleting(null)} />
      <RunConsole subject={subject} onClose={() => setSubject(null)} />
    </>
  );
}

