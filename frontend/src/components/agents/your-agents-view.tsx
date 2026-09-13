"use client";

import * as React from "react";
import Link from "next/link";


import { DataTable, type Column } from "@/components/panel/data-table";
import { Meter } from "@/components/panel/meter";
import { Pane, PaneSection } from "@/components/panel/pane";
import { Readout, ReadoutGroup } from "@/components/panel/readout";

import { Band, BandRow, RouteShell } from "@/components/panel/route";
import { Fold, FoldAction } from "@/components/panel/fold";



import { type Status } from "@/components/runs/run-status";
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
    <div>
      <div>
      <PaneSection label="busiest · 24h" meta={`${byAgent.length} active`}>
        {byAgent.length === 0 ? (
          <p>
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
          <p>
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
          <p>
            no runs in the window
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
        {custom} custom, {lines.length - custom} from the catalogue.{" "}
        {remembering} keep long-term memory. {busy} occupied right now.
      </p>
      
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
        <p>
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
        <span>
          <span>{line.status}</span>
          <span>
            {agent.name}
          </span>
        </span>
      }
      meta={
        <>
          <ToolButton onClick={() => onRun(agent)}>
             run
          </ToolButton>
          <ToolButton onClick={() => onEdit(agent)}>
             edit
          </ToolButton>
          <ToolButton
            onClick={() => onDelete(agent)}
          >
             delete
          </ToolButton>
        </>
      }
    >
      <div>
        <ReadoutGroup>
          <Readout label="id">{agent.id}</Readout>
          <Readout label="role">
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
            <p>
              none granted
            </p>
          ) : (
            <ul>
              {agent.tools.map((t) => (
                <li
                  key={t}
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
              <p>
                {memories.isPending ? "loading" : "nothing remembered yet"}
              </p>
            ) : (
              <Tape>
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
            <p>
              {agent.goals}
            </p>
          </PaneSection>
        ) : null}

        {agent.instructions.trim() !== "" ? (
          <PaneSection label="instructions">
            <p>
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
      render: (l) => <span>{l.status}</span>,
    },
    {
      key: "name",
      header: "agent",
      width: "26%",
      render: (l) => <span>{l.agent.name}</span>,
    },
    {
      key: "role",
      header: "role",
      render: (l) => <span>{l.agent.role}</span>,
    },
    {
      key: "origin",
      header: "origin",
      width: "72px",
      render: (l) => (
        <span>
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
        <span>{l.agent.tools.length}</span>
      ),
    },
    {
      key: "runs",
      header: "runs",
      width: "50px",
      align: "right",
      numeric: true,
      render: (l) => <span>{l.runs}</span>,
    },
    {
      key: "last",
      header: "last run",
      width: "84px",
      align: "right",
      numeric: true,
      render: (l) => (
        <span>
          {l.last === null ? "—" : relativeTime(l.last.created_at)}
        </span>
      ),
    },
  ];

  const list = (
    <Pane
      title="my agents"
      meta={
        <>
          <span>{lines.length} configured</span>
          <ToolButton onClick={() => setShowCreate(true)}>
             new
          </ToolButton>
        </>
      }
    >
      {isError ? (
        <p role="alert">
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
          headline={headline}
          lede={lede}
          figures={[
            { label: "configured", value: <span>{lines.length}</span> },
            { label: "occupied", value: <span>{busy}</span> },
            { label: "with memory", value: <span>{remembering}</span> },
            {
              label: "runs / 24h",
              value: <span>{activity.reduce((a, b) => a + b, 0)}</span>,
            },
          ]}
          actions={
            <FoldAction onClick={() => setShowCreate(true)}>
               New agent
            </FoldAction>
          }
        >
          {/* A GRID, not a dial. The axis here is the roster — a set of
              agents, in no order that means anything and with no seam to wrap
              across. Bending a categorical axis into a circle would imply a
              cycle that does not exist. */}
          
        </Fold>

        
        <BandRow>
          <div>
            <Band
            >
              {list}
            </Band>
            <Band
              title="roster"
              meta={`${lines.length} agents`}
            >
              <RosterSummary lines={lines} runs={agentRuns} />
            </Band>
          </div>
          <Band
        >
            <Detail
              line={selected}
              onRun={(a) => setSubject({ kind: "agent", agent: a })}
              onEdit={setEditing}
              onDelete={setDeleting}
            />
          </Band>
        </BandRow>
        
      </RouteShell>

      <CreateAgentDialog open={showCreate} onOpenChange={setShowCreate} />
      <EditAgentDialog agent={editing} onClose={() => setEditing(null)} />
      <DeleteAgentDialog agent={deleting} onClose={() => setDeleting(null)} />
      <RunConsole subject={subject} onClose={() => setSubject(null)} />
    </>
  );
}

