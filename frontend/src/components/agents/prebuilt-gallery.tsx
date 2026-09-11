"use client";

import * as React from "react";
import Link from "next/link";
import { Check, MessageCircle, Plus } from "lucide-react";

import { Blanking } from "@/components/panel/blanking";
import { DataTable, type Column } from "@/components/panel/data-table";
import { Matrix, type MatrixAxis } from "@/components/panel/matrix";
import { InstrumentReadout } from "@/components/panel/readout-cell";
import { Meter } from "@/components/panel/meter";
import { Pane, PaneSection } from "@/components/panel/pane";
import { Readout, ReadoutGroup } from "@/components/panel/readout";
import { Band, BandRow, RouteShell } from "@/components/panel/route";
import { Fold, FoldAction, FOLD_LINK, fieldHue } from "@/components/panel/fold";
import { MarkField } from "@/components/panel/markfield";
import { Reveal } from "@/components/panel/reveal";
import { CountUp } from "@/components/panel/count-up";
import { ToolButton } from "@/components/panel/toolbar";
import {
  useAgents,
  useAgentTemplates,
  useInstallTemplate,
} from "@/lib/api/hooks";
import type { AgentTemplate, Tier } from "@/lib/api/types";
import { cn } from "@/lib/utils";

/**
 * The first-party catalogue.
 *
 * Was a three-column card grid, which meant six agents filled a screen and
 * comparing two of them on tier or tools was a scrolling exercise. As a table
 * the whole catalogue is one scan down a column, and the detail pane carries
 * the prose the cards were spending their area on.
 *
 * "Try it" opens a preview chat and saves nothing; "Add" puts an editable copy
 * in My agents, once per template.
 *
 * With nothing selected the detail pane reports on the catalogue itself —
 * what it covers, what tier gates what, which tools the templates lean on —
 * rather than asking the operator to click something before it will say
 * anything at all.
 */

/** This route's identity hue (CLAUDE.md §route vocabulary). */
const HUE = 2;

const TIER_LABEL: Record<Tier, string> = {
  free: "free",
  starter: "starter",
  pro: "pro",
};

const TIER_TONE: Record<Tier, string> = {
  free: "text-metadata",
  starter: "text-secondary",
  pro: "text-accent-text",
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
        <span className="flex items-center gap-1.5">
          <span className="truncate text-foreground">{t.name}</span>
          {installedIds.has(t.id) ? (
            <Check
              className="size-3 shrink-0 text-accent-text"
              strokeWidth={2}
            />
          ) : null}
        </span>
      ),
    },
    {
      key: "category",
      header: "category",
      width: "110px",
      render: (t) => (
        <span className="font-mono text-metadata">{t.category}</span>
      ),
    },
    {
      key: "summary",
      header: "what it does",
      render: (t) => <span className="text-secondary">{t.summary}</span>,
    },
    {
      key: "tier",
      header: "tier",
      width: "64px",
      render: (t) => (
        <span className={cn("font-mono", TIER_TONE[t.min_tier])}>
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
      render: (t) => <span className="text-metadata">{t.tools.length}</span>,
    },
  ];

  const list = (
    <Pane
      flush
      title="pre-built agents"
      meta={`${rows.length} available · ${installedIds.size} added`}
      blank={false}
    >
      {templates.isError ? (
        <p role="alert" className="p-3 font-mono text-dense text-destructive">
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
  const templateAxis: MatrixAxis[] = rows.map((t) => ({
    key: t.id,
    label: t.name,
  }));
  const toolAxis: MatrixAxis[] = toolNames.map((n) => ({ key: n, label: n }));
  const requires = new Map(rows.map((t) => [t.id, new Set(t.tools)]));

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

  /* Column height is how much the template wants to be able to DO — its tool
     count against the hungriest in the catalogue. Deliberately NOT lifted onto
     a tall floor: a floor that puts every column at half height buys legibility
     for the quietest bar and spends the silhouette, which is the only thing a
     field of this size is actually read by. An agent that asks for nothing
     keeps a one-mark base so it stays distinguishable from missing data. */
  const appetite = React.useMemo(() => {
    const counts = rows.map((t) => t.tools.length);
    const peak = Math.max(0, ...counts);
    if (peak === 0) return counts.map(() => 0.06);
    return counts.map((n) => (n === 0 ? 0.06 : n / peak));
  }, [rows]);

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
        hue={HUE}
        headline={headline}
        lede={lede}
        figures={[
          { label: "available", value: <CountUp value={rows.length} /> },
          { label: "added", value: <CountUp value={installedIds.size} /> },
          {
            label: "categories",
            value: <CountUp value={new Set(rows.map((t) => t.category)).size} />,
          },
          { label: "tools relied on", value: <CountUp value={toolNames.length} /> },
        ]}
        fit="cover"
        actions={
          <>
            {selected === null ? null : (
              <FoldAction onClick={() => onTryTemplate(selected)}>
                <MessageCircle className="size-4" strokeWidth={1.75} aria-hidden />{" "}
                Try {selected.name}
              </FoldAction>
            )}
            <Link href="/agents" className={FOLD_LINK.secondary}>
              Your agents
            </Link>
          </>
        }
      >
        {/* A GRID, not a dial. A catalogue is a set, in no order that means
            anything and with no seam to wrap across. */}
        <MarkField
          layout="grid"
          cols={Math.max(1, rows.length)}
          magnitudes={appetite}
          hue={fieldHue(HUE)}
        />
      </Fold>

      <Reveal>
      {/*
        What each template wants to be able to do. A catalogue has no time
        axis, so the honest large object is the requirement relation — and it
        answers the question the tier column cannot: whether adding this agent
        means granting it the network.
      */}
      <Band
        flush
        title="tool requirements"
        meta={`${rows.length} agents × ${toolNames.length} tools`}
      >
        <Matrix
          hue={2}
          rows={templateAxis}
          cols={toolAxis}
          has={(templateId, tool) =>
            requires.get(templateId)?.has(tool) === true
          }
          rowHeader="agent"
          colHeader="tool"
          trail={{
            header: "tools",
            of: (templateId) =>
              rows.find((t) => t.id === templateId)?.tools.length ?? 0,
            max: Math.max(1, ...rows.map((t) => t.tools.length)),
          }}
          emptyLabel="catalogue is empty"
          readouts={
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
            bodyClassName="max-h-[28rem] overflow-auto"
          >
            {list}
          </Band>
          <Band
            className="flex min-h-0 flex-1 flex-col"
            bodyClassName="flex min-h-0 flex-1 flex-col p-4"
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
          flush
          className="flex min-h-0 flex-col"
          bodyClassName="flex min-h-0 max-h-[44rem] flex-1 flex-col overflow-auto"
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
      </Reveal>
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
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="grid grid-cols-1 gap-x-8 gap-y-5 xl:grid-cols-2">
      <PaneSection label="by category" meta={`${byCategory.size} groups`}>
        {categories.length === 0 ? (
          <p className="py-1 font-mono text-dense text-metadata">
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
          <p className="py-1 font-mono text-dense text-metadata">
            no tools requested
          </p>
        ) : (
          tools.map(([name, n]) => (
            <Meter key={name} label={name} value={n} max={toolMax} />
          ))
        )}
      </PaneSection>

      </div>
      <p className="mt-4 border-t border-faint pt-3 text-dense leading-relaxed text-metadata">
        {installedCount} of {templates.length} added.{" "}
        {tiers.map(([tier, n]) => `${n} ${TIER_LABEL[tier]}`).join(" · ")}. Try
        runs a template without saving anything; Add puts an editable copy in My
        agents — once per template.
      </p>
      <Blanking className="mt-4" />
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
        <p className="font-mono text-dense text-metadata">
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
            <MessageCircle className="size-3" strokeWidth={1.75} /> try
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
              <Check className="size-3" strokeWidth={1.75} />
            ) : (
              <Plus className="size-3" strokeWidth={1.75} />
            )}
            {pending ? "adding" : installed ? "added" : "add"}
          </ToolButton>
        </>
      }
    >
      <div className="space-y-5">
        <p className="text-xs leading-relaxed text-secondary">
          {template.summary}
        </p>

        <ReadoutGroup animateKey={template.id}>
          <Readout label="category">{template.category}</Readout>
          <Readout label="min tier">{TIER_LABEL[template.min_tier]}</Readout>
          <Readout label="model tier">{template.model_tier}</Readout>
          <Readout label="role" mono={false}>
            {template.role}
          </Readout>
        </ReadoutGroup>

        <PaneSection label="tools" meta={String(template.tools.length)}>
          {template.tools.length === 0 ? (
            <p className="py-1 font-mono text-dense text-metadata">
              none granted
            </p>
          ) : (
            <ul className="flex flex-wrap gap-1 pt-0.5">
              {template.tools.map((t) => (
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

        {template.goals.trim() !== "" ? (
          <PaneSection label="goals">
            <p className="whitespace-pre-wrap pt-0.5 text-xs leading-relaxed text-secondary">
              {template.goals}
            </p>
          </PaneSection>
        ) : null}

        {template.instructions.trim() !== "" ? (
          <PaneSection label="instructions">
            <p className="whitespace-pre-wrap pt-0.5 text-xs leading-relaxed text-secondary">
              {template.instructions}
            </p>
          </PaneSection>
        ) : null}
      </div>
    </Pane>
  );
}
