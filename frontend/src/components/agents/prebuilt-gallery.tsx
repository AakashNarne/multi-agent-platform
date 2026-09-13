"use client";

import * as React from "react";
import Link from "next/link";



import { DataTable, type Column } from "@/components/panel/data-table";

import { InstrumentReadout } from "@/components/panel/readout-cell";
import { Meter } from "@/components/panel/meter";
import { Pane, PaneSection } from "@/components/panel/pane";
import { Readout, ReadoutGroup } from "@/components/panel/readout";
import { Band, BandRow, RouteShell } from "@/components/panel/route";
import { Fold, FoldAction } from "@/components/panel/fold";



import { ToolButton } from "@/components/panel/toolbar";
import {
  useAgents,
  useAgentTemplates,
  useInstallTemplate,
} from "@/lib/api/hooks";
import type { AgentTemplate, Tier } from "@/lib/api/types";

const TIER_LABEL: Record<Tier, string> = {
  free: "free",
  starter: "starter",
  pro: "pro",
};

interface PrebuiltGalleryProps {
  /** Opens a preview chat with the template — nothing is installed. */
  onTryTemplate: (template: AgentTemplate) => void;
}

export function PrebuiltGallery({
  onTryTemplate,
}: PrebuiltGalleryProps): React.ReactElement {
  const templates = useAgentTemplates();
  const agents = useAgents();
  const install = useInstallTemplate();
  const [pendingId, setPendingId] = React.useState<string | null>(null);
  const [selectedId, setSelectedId] = React.useState<string | null>(null);

  // Templates already added to "My agents" — each can be added only once.
  const installedIds = React.useMemo(() => {
    const ids = new Set<string>();
    for (const a of agents.data ?? []) {
      if (a.template_id !== null) ids.add(a.template_id);
    }
    return ids;
  }, [agents.data]);

  const onAdd = (t: AgentTemplate): void => {
    if (installedIds.has(t.id)) return;
    setPendingId(t.id);
    install.mutate(t.id, { onSettled: () => setPendingId(null) });
  };

  // Memoised because `magnitudes` is animated: a fresh array identity every
  // render would retarget the mark field on every render rather than only when
  // the catalogue actually changes.
  const rows = React.useMemo(() => templates.data ?? [], [templates.data]);
  // Falls back to the first template so the detail pane always describes
  // something. A catalogue's job is to show you an agent, not to wait.
  const selected = rows.find((t) => t.id === selectedId) ?? rows[0] ?? null;

  const columns: ReadonlyArray<Column<AgentTemplate>> = [
    {
      key: "name",
      header: "agent",
      width: "28%",
      render: (t) => (
        <span>
          <span>{t.name}</span>
          {installedIds.has(t.id) ? (
            null
          ) : null}
        </span>
      ),
    },
    {
      key: "category",
      header: "category",
      width: "110px",
      render: (t) => (
        <span>{t.category}</span>
      ),
    },
    {
      key: "summary",
      header: "what it does",
      render: (t) => <span>{t.summary}</span>,
    },
    {
      key: "tier",
      header: "tier",
      width: "64px",
      render: (t) => (
        <span>
          {TIER_LABEL[t.min_tier]}
        </span>
      ),
    },
    {
      key: "tools",
      header: "tools",
      width: "50px",
      align: "right",
      numeric: true,
      render: (t) => <span>{t.tools.length}</span>,
    },
  ];

  const list = (
    <Pane
      title="pre-built agents"
      meta={`${rows.length} available · ${installedIds.size} added`}
    >
      {templates.isError ? (
        <p role="alert">
          failed to load pre-built agents: {templates.error.message}
        </p>
      ) : (
        <DataTable
          label="Pre-built agents"
          columns={columns}
          rows={rows}
          rowKey={(t) => t.id}
          selectedKey={selected?.id ?? null}
          onSelect={(t) => setSelectedId(t.id)}
          empty={templates.isPending ? "loading" : "no pre-built agents"}
        />
      )}
    </Pane>
  );

  const toolNames = [...new Set(rows.flatMap((t) => t.tools))].sort();

  const toolDemand = new Map<string, number>();
  for (const t of rows) {
    for (const tool of t.tools) {
      toolDemand.set(tool, (toolDemand.get(tool) ?? 0) + 1);
    }
  }
  const topTool = [...toolDemand.entries()].sort((a, b) => b[1] - a[1])[0];
  // "Adding this agent means letting it off the machine" is the one thing the
  // tier column cannot tell you, so it gets a readout of its own.
  const NETWORK_TOOLS = new Set(["web_search", "http_fetch", "mcp_call"]);
  const networked = rows.filter((t) =>
    t.tools.some((tool) => NETWORK_TOOLS.has(tool)),
  ).length;

  /* A sentence about this catalogue, not the route's own name. */
  const headline =
    rows.length === 0
      ? "Nothing in the catalogue yet"
      : installedIds.size === 0
        ? `${rows.length} agents you can try right now`
        : installedIds.size === rows.length
          ? `All ${rows.length} pre-built agents are yours`
          : `${rows.length - installedIds.size} more agents to try`;

  const lede =
    rows.length === 0
      ? "Pre-built agents ship with the platform. None were found — check that the backend is running."
      : `${new Set(rows.map((t) => t.category)).size} categories, leaning on ${toolNames.length} tools between them. ${networked} of them want the network. Try runs one without saving anything; Add puts an editable copy in your agents.`;

  return (
    <RouteShell>
      <Fold
        headline={headline}
        lede={lede}
        figures={[
          { label: "available", value: <span>{rows.length}</span> },
          { label: "added", value: <span>{installedIds.size}</span> },
          {
            label: "categories",
            value: <span>{new Set(rows.map((t) => t.category)).size}</span>,
          },
          { label: "tools relied on", value: <span>{toolNames.length}</span> },
        ]}
        actions={
          <>
            {selected === null ? null : (
              <FoldAction onClick={() => onTryTemplate(selected)}>
                {" "}
                Try {selected.name}
              </FoldAction>
            )}
            <Link href="/agents">
              Your agents
            </Link>
          </>
        }
      >
        {/* A GRID, not a dial. A catalogue is a set, in no order that means
            anything and with no seam to wrap across. */}
        
      </Fold>

      
      {/*
        What each template wants to be able to do. A catalogue has no time
        axis, so the honest large object is the requirement relation — and it
        answers the question the tier column cannot: whether adding this agent
        means granting it the network.
      */}
      <Band
        title="tool requirements"
        meta={`${rows.length} agents × ${toolNames.length} tools`}
      >
        <>
              <InstrumentReadout
                label="most required"
                value={topTool?.[0] ?? "—"}
                hint={topTool === undefined ? undefined : `${topTool[1]} agents`}
              />
              <InstrumentReadout
                label="needs the network"
                value={networked}
                hint={`of ${rows.length} agents`}
              />
              <InstrumentReadout
                label="no tools at all"
                value={rows.filter((t) => t.tools.length === 0).length}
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
            title="catalogue"
            meta={`${rows.length} agents`}
          >
            <CatalogueSummary
              templates={rows}
              installedCount={installedIds.size}
            />
          </Band>
        </div>
        <Band
        >
          <Detail
            template={selected}
            installed={selected !== null && installedIds.has(selected.id)}
            pending={selected !== null && pendingId === selected.id}
            onTry={onTryTemplate}
            onAdd={onAdd}
          />
        </Band>
      </BandRow>
      
    </RouteShell>
  );
}

/**
 * The catalogue in aggregate. A permanent band: what the catalogue covers and
 * which tools it leans on stay worth knowing while one agent is selected.
 */
function CatalogueSummary({
  templates,
  installedCount,
}: {
  templates: readonly AgentTemplate[];
  installedCount: number;
}): React.ReactElement {
  const byCategory = new Map<string, number>();
  const byTool = new Map<string, number>();
  const byTier = new Map<Tier, number>();
  for (const t of templates) {
    byCategory.set(t.category, (byCategory.get(t.category) ?? 0) + 1);
    byTier.set(t.min_tier, (byTier.get(t.min_tier) ?? 0) + 1);
    for (const tool of t.tools) {
      byTool.set(tool, (byTool.get(tool) ?? 0) + 1);
    }
  }

  const categories = [...byCategory.entries()].sort((a, b) => b[1] - a[1]);
  const categoryMax = categories[0]?.[1] ?? 0;
  const tools = [...byTool.entries()].sort((a, b) => b[1] - a[1]).slice(0, 7);
  const toolMax = tools[0]?.[1] ?? 0;

  const tiers = ([...byTier.entries()] as Array<[Tier, number]>).sort(
    (a, b) => b[1] - a[1],
  );

  return (
    <div>
      <div>
      <PaneSection label="by category" meta={`${byCategory.size} groups`}>
        {categories.length === 0 ? (
          <p>
            catalogue is empty
          </p>
        ) : (
          categories.map(([name, n]) => (
            <Meter key={name} label={name} value={n} max={categoryMax} />
          ))
        )}
      </PaneSection>

      <PaneSection label="tools relied on" meta={`${byTool.size} distinct`}>
        {tools.length === 0 ? (
          <p>
            no tools requested
          </p>
        ) : (
          tools.map(([name, n]) => (
            <Meter key={name} label={name} value={n} max={toolMax} />
          ))
        )}
      </PaneSection>

      </div>
      <p>
        {installedCount} of {templates.length} added.{" "}
        {tiers.map(([tier, n]) => `${n} ${TIER_LABEL[tier]}`).join(" · ")}. Try
        runs a template without saving anything; Add puts an editable copy in My
        agents — once per template.
      </p>
      
    </div>
  );
}

function Detail({
  template,
  installed,
  pending,
  onTry,
  onAdd,
}: {
  template: AgentTemplate | null;
  installed: boolean;
  pending: boolean;
  onTry: (t: AgentTemplate) => void;
  onAdd: (t: AgentTemplate) => void;
}): React.ReactElement {
  if (template === null) {
    return (
      <Pane title="agent" meta="none">
        <p>
          catalogue is empty
        </p>
      </Pane>
    );
  }

  return (
    <Pane
      title={template.name}
      meta={
        <>
          <ToolButton
            onClick={() => onTry(template)}
            aria-label={`Try ${template.name}`}
          >
             try
          </ToolButton>
          <ToolButton
            onClick={() => onAdd(template)}
            disabled={installed || pending}
            aria-label={
              installed
                ? `${template.name} already in your agents`
                : `Add ${template.name} to your agents`
            }
          >
            {installed ? (
              null
            ) : (
              null
            )}
            {pending ? "adding" : installed ? "added" : "add"}
          </ToolButton>
        </>
      }
    >
      <div>
        <p>
          {template.summary}
        </p>

        <ReadoutGroup>
          <Readout label="category">{template.category}</Readout>
          <Readout label="min tier">{TIER_LABEL[template.min_tier]}</Readout>
          <Readout label="model tier">{template.model_tier}</Readout>
          <Readout label="role">
            {template.role}
          </Readout>
        </ReadoutGroup>

        <PaneSection label="tools" meta={String(template.tools.length)}>
          {template.tools.length === 0 ? (
            <p>
              none granted
            </p>
          ) : (
            <ul>
              {template.tools.map((t) => (
                <li
                  key={t}
                >
                  {t}
                </li>
              ))}
            </ul>
          )}
        </PaneSection>

        {template.goals.trim() !== "" ? (
          <PaneSection label="goals">
            <p>
              {template.goals}
            </p>
          </PaneSection>
        ) : null}

        {template.instructions.trim() !== "" ? (
          <PaneSection label="instructions">
            <p>
              {template.instructions}
            </p>
          </PaneSection>
        ) : null}
      </div>
    </Pane>
  );
}
