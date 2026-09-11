"use client";

import * as React from "react";
import Link from "next/link";

import { Blanking } from "@/components/panel/blanking";
import { DataTable, type Column } from "@/components/panel/data-table";
import { Matrix, type MatrixAxis } from "@/components/panel/matrix";
import { InstrumentReadout } from "@/components/panel/readout-cell";
import { Meter } from "@/components/panel/meter";
import { Pane, PaneSection } from "@/components/panel/pane";
import { Readout, ReadoutGroup } from "@/components/panel/readout";
import { Band, BandRow, RouteShell } from "@/components/panel/route";
import { Fold, FOLD_LINK, fieldHue } from "@/components/panel/fold";
import { MarkField } from "@/components/panel/markfield";
import { Reveal } from "@/components/panel/reveal";
import { CountUp } from "@/components/panel/count-up";
import { useAgents, useTools } from "@/lib/api/hooks";
import type { AgentRead, ToolDescriptor } from "@/lib/api/types";
import { cn } from "@/lib/utils";

/**
 * Tools as a reference sheet rather than a gallery.
 *
 * A tool is a signature and a confinement, not a product — the card grid gave
 * each one a headline and a paragraph and hid the schema behind a disclosure,
 * which is the wrong shape for the question this page actually answers ("what
 * can I hand this agent, and what can it reach if I do"). The confinement
 * column is the part the old page never showed at all.
 *
 * The second question the page answers is "who already has this", which the
 * registry cannot tell us but the agent list can: every grant on this page is
 * derived by intersecting the registry with `useAgents()`, so selecting
 * `python_exec` shows exactly which configured agents can run code.
 */

/**
 * Where a tool can reach. Derived here rather than served, because the backend
 * does not report it: `python_exec` / `file_read` / `file_write` / `sql_query`
 * are jailed to `Settings.workspace_path`, and `http_fetch` / `web_search` /
 * `mcp_call` leave the machine. Anything the backend adds later reads as unclassified
 * instead of silently claiming to be sandboxed.
 */
const CONFINEMENT: Record<string, { label: string; tone: string }> = {
  python_exec: { label: "workspace", tone: "text-secondary" },
  file_read: { label: "workspace", tone: "text-secondary" },
  file_write: { label: "workspace", tone: "text-secondary" },
  sql_query: { label: "workspace", tone: "text-secondary" },
  http_fetch: { label: "network", tone: "text-accent-text" },
  web_search: { label: "network", tone: "text-accent-text" },
  mcp_call: { label: "network", tone: "text-accent-text" },
};

/** This route's identity hue (CLAUDE.md §route vocabulary). */
const HUE = 5;

interface Param {
  name: string;
  type: string;
  required: boolean;
  description: string;
}

/** Reads the JSON Schema the registry publishes, defensively. */
function params(tool: ToolDescriptor): Param[] {
  const props = tool.parameters["properties"];
  if (typeof props !== "object" || props === null) return [];
  const requiredRaw = tool.parameters["required"];
  const required = new Set(
    Array.isArray(requiredRaw)
      ? requiredRaw.filter((r) => typeof r === "string")
      : [],
  );
  return Object.entries(props as Record<string, unknown>).map(([name, raw]) => {
    const schema = (
      typeof raw === "object" && raw !== null ? raw : {}
    ) as Record<string, unknown>;
    const type = schema["type"];
    const description = schema["description"];
    return {
      name,
      type: typeof type === "string" ? type : "any",
      required: required.has(name),
      description: typeof description === "string" ? description : "",
    };
  });
}

/** `web_search(query, max_results?)` — the shape, at a glance. */
function signature(tool: ToolDescriptor): string {
  const args = params(tool)
    .map((p) => (p.required ? p.name : `${p.name}?`))
    .join(", ");
  return `${tool.name}(${args})`;
}

/** Which configured agents hold each tool. */
function grantsByTool(agents: readonly AgentRead[]): Map<string, AgentRead[]> {
  const map = new Map<string, AgentRead[]>();
  for (const agent of agents) {
    for (const tool of agent.tools) {
      const list = map.get(tool);
      if (list === undefined) map.set(tool, [agent]);
      else list.push(agent);
    }
  }
  return map;
}

/**
 * The registry in aggregate: how heavily each agent is armed, plus the one
 * sentence about confinement that the table columns can only abbreviate.
 *
 * The mirror ranking — how widely each tool is handed out — used to sit
 * beside this one, but the grant matrix above now carries it per row, and
 * two bars of the same number in one scroll is padding, not density.
 *
 * It is a permanent band rather than a placeholder for an unselected detail
 * pane. The aggregate is not a consolation prize for having clicked nothing;
 * it is the answer to a different question, and both questions are live at
 * once.
 */
function RegistrySummary({
  agents,
}: {
  agents: readonly AgentRead[];
}): React.ReactElement {
  const byAgent = [...agents]
    .filter((a) => a.tools.length > 0)
    .sort((a, b) => b.tools.length - a.tools.length)
    .slice(0, 8);
  const agentMax = byAgent[0]?.tools.length ?? 0;

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <PaneSection label="tools per agent" meta={`${byAgent.length} shown`}>
          {byAgent.length === 0 ? (
            <p className="py-1 font-mono text-dense text-metadata">
              no agent holds a tool
            </p>
          ) : (
            byAgent.map((a) => (
              <Meter
                key={a.id}
                label={a.name}
                value={a.tools.length}
                max={agentMax}
              />
            ))
          )}
      </PaneSection>

      <p className="mt-4 border-t border-faint pt-3 text-dense leading-relaxed text-metadata">
        Network-reaching tools leave this machine. Workspace-confined tools
        cannot see anything outside the configured workspace directory.
      </p>
      <Blanking className="mt-4" />
    </div>
  );
}

function Detail({
  tool,
  agents,
  grants,
}: {
  tool: ToolDescriptor | null;
  agents: readonly AgentRead[];
  grants: Map<string, AgentRead[]>;
}): React.ReactElement {
  if (tool === null) {
    return (
      <Pane title="tool" meta="none">
        <p className="font-mono text-dense text-metadata">
          registry empty — no tool to describe
        </p>
      </Pane>
    );
  }

  const rows = params(tool);
  const confinement = CONFINEMENT[tool.name];
  const holders = grants.get(tool.name) ?? [];

  return (
    <Pane title={tool.name} meta={confinement?.label ?? "unclassified"}>
      <div className="space-y-5">
        <p className="text-xs leading-relaxed text-secondary">
          {tool.description}
        </p>

        <ReadoutGroup animateKey={tool.name}>
          <Readout label="signature">{signature(tool)}</Readout>
          <Readout label="arguments">{rows.length}</Readout>
          <Readout label="required">
            {rows.filter((p) => p.required).length}
          </Readout>
          <Readout label="reaches">
            {confinement?.label ?? "unclassified"}
          </Readout>
          <Readout label="granted to">
            {holders.length} of {agents.length} agents
          </Readout>
        </ReadoutGroup>

        {rows.length > 0 ? (
          <PaneSection label="arguments" meta={String(rows.length)}>
            <DataTable
              label={`${tool.name} arguments`}
              columns={[
                {
                  key: "name",
                  header: "arg",
                  width: "28%",
                  render: (p: Param) => (
                    <span className="font-mono text-accent-text">{p.name}</span>
                  ),
                },
                {
                  key: "type",
                  header: "type",
                  width: "18%",
                  render: (p: Param) => (
                    <span className="font-mono text-metadata">{p.type}</span>
                  ),
                },
                {
                  key: "required",
                  header: "req",
                  width: "72px",
                  render: (p: Param) => (
                    <span
                      className={
                        p.required ? "text-secondary" : "text-metadata"
                      }
                    >
                      {p.required ? "required" : "optional"}
                    </span>
                  ),
                },
                {
                  key: "description",
                  header: "what it is",
                  render: (p: Param) => (
                    <span className="text-secondary">{p.description}</span>
                  ),
                },
              ]}
              rows={rows}
              rowKey={(p) => p.name}
            />
          </PaneSection>
        ) : null}

        <PaneSection label="granted to" meta={String(holders.length)}>
          {holders.length === 0 ? (
            <p className="py-1 font-mono text-dense text-metadata">
              no configured agent holds this tool
            </p>
          ) : (
            <ul className="flex flex-wrap gap-1 pt-0.5">
              {holders.map((a) => (
                <li
                  key={a.id}
                  className="border border-faint px-1.5 py-0.5 font-mono text-dense text-secondary"
                >
                  {a.name}
                </li>
              ))}
            </ul>
          )}
        </PaneSection>

        <details className="border-t border-faint pt-3">
          <summary className="cursor-pointer select-none font-mono text-label uppercase text-metadata hover:text-foreground">
            json schema
          </summary>
          <pre className="mt-2 overflow-x-auto border border-faint bg-canvas p-3 font-mono text-dense leading-relaxed text-secondary">
            {JSON.stringify(tool.parameters, null, 2)}
          </pre>
        </details>
      </div>
    </Pane>
  );
}

export function ToolsView(): React.ReactElement {
  const { data, isPending, isError, error } = useTools();
  const agents = useAgents();
  const [selected, setSelected] = React.useState<string | null>(null);

  // Memoised because it feeds an animated prop: a fresh array identity on every
  // render would retarget the mark field on every render rather than when the
  // registry changes.
  const rows = React.useMemo(() => data ?? [], [data]);
  // Falls back to the first tool rather than to an empty pane. There is always
  // a subject worth describing on a registry page, and "select a tool" over
  // seven hundred pixels was the placeholder this redesign exists to remove.
  const current = rows.find((t) => t.name === selected) ?? rows[0] ?? null;

  const grants = React.useMemo(
    () => grantsByTool(agents.data ?? []),
    [agents.data],
  );

  const columns: ReadonlyArray<Column<ToolDescriptor>> = [
    {
      key: "name",
      header: "tool",
      width: "142px",
      render: (t) => (
        <span className="font-mono text-accent-text">{t.name}</span>
      ),
    },
    {
      key: "args",
      header: "arguments",
      width: "36%",
      render: (t) => {
        const p = params(t);
        return (
          <span className="font-mono text-metadata">
            {p.length === 0
              ? "()"
              : `(${p.map((x) => (x.required ? x.name : `${x.name}?`)).join(", ")})`}
          </span>
        );
      },
    },
    {
      key: "reaches",
      header: "reaches",
      width: "86px",
      render: (t) => {
        const c = CONFINEMENT[t.name];
        return (
          <span className={cn("font-mono", c?.tone ?? "text-metadata")}>
            {c?.label ?? "unclassified"}
          </span>
        );
      },
    },
    {
      key: "grants",
      header: "held by",
      width: "62px",
      align: "right",
      numeric: true,
      render: (t) => (
        <span className="text-metadata">{grants.get(t.name)?.length ?? 0}</span>
      ),
    },
    {
      key: "description",
      header: "what it does",
      render: (t) => <span className="text-secondary">{t.description}</span>,
    },
  ];

  const list = (
    <Pane
      flush
      title="tools"
      meta={`${rows.length} registered`}
      blank={false}
    >
      {isError ? (
        <p role="alert" className="p-3 font-mono text-dense text-destructive">
          failed to load tools: {error.message}
        </p>
      ) : (
        <DataTable
          label="Tools"
          columns={columns}
          rows={rows}
          rowKey={(t) => t.name}
          selectedKey={current?.name ?? null}
          onSelect={(t) => setSelected(t.name)}
          empty={isPending ? "loading" : "no tools registered"}
        />
      )}
    </Pane>
  );

  const confined = rows.filter(
    (t) => CONFINEMENT[t.name]?.label === "workspace",
  ).length;
  const networked = rows.filter(
    (t) => CONFINEMENT[t.name]?.label === "network",
  ).length;
  const armed = (agents.data ?? []).filter((a) => a.tools.length > 0);

  const toolAxis: MatrixAxis[] = rows.map((t) => ({
    key: t.name,
    label: t.name,
  }));
  const agentAxis: MatrixAxis[] = armed.map((a) => ({
    key: a.id,
    label: a.name,
  }));

  const grantTotal = [...grants.values()].reduce((n, a) => n + a.length, 0);
  const inUse = rows.filter((t) => (grants.get(t.name)?.length ?? 0) > 0).length;

  /* Column height is how many configured agents hold this tool. A tool nobody
     has been given keeps a one-mark base so it stays distinguishable from
     missing data, and the field reads as a skyline of what this install
     actually leans on. */
  const demand = React.useMemo(() => {
    const counts = rows.map((t) => grants.get(t.name)?.length ?? 0);
    const peak = Math.max(0, ...counts);
    if (peak === 0) return counts.map(() => 0.06);
    return counts.map((n) => (n === 0 ? 0.06 : n / peak));
  }, [rows, grants]);

  /* A sentence about this registry, not the route's own name. */
  const headline =
    rows.length === 0
      ? "No tools registered"
      : inUse === 0
        ? `${rows.length} tools, none granted yet`
        : `${inUse} of ${rows.length} tools are in use`;

  const lede =
    rows.length === 0
      ? "Tools are registered by the backend. None were found — check that it is running."
      : `${confined} stay inside the workspace, ${networked} can leave the machine. ${grantTotal} grants across ${armed.length} of ${(agents.data ?? []).length} agents.`;

  return (
    <RouteShell>
      <Fold
        hue={HUE}
        headline={headline}
        lede={lede}
        figures={[
          { label: "registered", value: <CountUp value={rows.length} /> },
          { label: "workspace-confined", value: <CountUp value={confined} /> },
          { label: "network-reaching", value: <CountUp value={networked} /> },
          { label: "grants", value: <CountUp value={grantTotal} /> },
        ]}
        fit="cover"
        actions={
          <Link href="/agents" className={FOLD_LINK.primary}>
            Grant one to an agent
          </Link>
        }
      >
        {/* A GRID, not a dial. A registry is a set — no order that means
            anything, and no seam to wrap across. */}
        <MarkField
          layout="grid"
          cols={Math.max(1, rows.length)}
          magnitudes={demand}
          hue={fieldHue(HUE)}
        />
      </Fold>

      <Reveal>
      {/*
        The centerpiece. A registry has no time axis, so the honest large
        object here is the relation itself rather than a trace — every grant
        in the install, readable in both directions at once.
      */}
      <Band
        flush
        title="grant matrix"
        meta={`${rows.length} tools × ${armed.length} agents`}
      >
        <Matrix
          hue={5}
          rows={toolAxis}
          cols={agentAxis}
          has={(toolName, agentId) =>
            (grants.get(toolName) ?? []).some((a) => a.id === agentId)
          }
          rowHeader="tool"
          colHeader="agent"
          trail={{
            header: "held by",
            of: (toolName) => grants.get(toolName)?.length ?? 0,
            max: Math.max(1, ...rows.map((t) => grants.get(t.name)?.length ?? 0)),
          }}
          emptyLabel="no agent holds a tool yet — grant one from the agent builder"
          readouts={
            <>
              <InstrumentReadout
                label="grants issued"
                value={armed.reduce((n, a) => n + a.tools.length, 0)}
              />
              <InstrumentReadout
                label="never granted"
                value={
                  rows.filter((t) => (grants.get(t.name)?.length ?? 0) === 0)
                    .length
                }
                hint={`of ${rows.length} tools`}
              />
              <InstrumentReadout
                label="agents off-machine"
                value={
                  armed.filter((a) =>
                    a.tools.some(
                      (t) => CONFINEMENT[t]?.label === "network",
                    ),
                  ).length
                }
                hint="hold a network tool"
              />
            </>
          }
        />
      </Band>
      </Reveal>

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
            title="armament"
            meta={`${(agents.data ?? []).length} agents`}
          >
            <RegistrySummary agents={agents.data ?? []} />
          </Band>
        </div>
        <Band
          flush
          className="flex min-h-0 flex-col"
          bodyClassName="flex min-h-0 max-h-[44rem] flex-1 flex-col overflow-auto"
        >
          <Detail
            tool={current}
            agents={agents.data ?? []}
            grants={grants}
          />
        </Band>
      </BandRow>
      </Reveal>
    </RouteShell>
  );
}
