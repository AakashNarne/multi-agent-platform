"use client";

/**
 * Tools: what an agent can be given. One ruled row per tool, each with its
 * part drawn large and called out like a drawing, what it does in prose,
 * where it can reach, and which of your agents already hold it.
 * `?tool=<name>` scrolls to a tool and marks it.
 */

import * as React from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { animate, stagger, svg } from "animejs";

import { Fold, RouteShell } from "@/components/panel";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { ToolGlyph } from "@/components/agents/tool-glyph";
import { toolWords } from "@/components/agents/library-copy";
import { identityColor } from "@/components/instrument/identity";
import { useAgents, useTools } from "@/lib/api/hooks";
import type { AgentRead, ToolDescriptor } from "@/lib/api/types";
import { EASE, useAnimeScope } from "@/lib/motion";

import styles from "./tools-view.module.css";

/**
 * Where a tool can reach. Derived here because the backend does not report
 * it: python_exec / file_read / file_write / sql_query are jailed to the
 * workspace folder; http_fetch / web_search / mcp_call leave the machine.
 * Anything added later reads as unknown rather than claiming a sandbox.
 */
type Reach = "workspace" | "network";

const REACH: Record<string, { reach: Reach; note: string }> = {
  file_read: {
    reach: "workspace",
    note: "Can only open files inside your workspace folder. Nothing else on your computer is visible to it.",
  },
  file_write: {
    reach: "workspace",
    note: "Can only create or change files inside your workspace folder. It cannot touch anything outside it.",
  },
  python_exec: {
    reach: "workspace",
    note: "Runs in a separate, time-limited process. It can only save files inside your workspace folder.",
  },
  sql_query: {
    reach: "workspace",
    note: "Read-only. It looks things up in a private database kept for each agent, and can never change data.",
  },
  http_fetch: {
    reach: "network",
    note: "It downloads the web pages and web addresses the agent asks for.",
  },
  web_search: {
    reach: "network",
    note: "It sends search words to DuckDuckGo and reads back the results.",
  },
  mcp_call: {
    reach: "network",
    note: "Talks to outside tool servers that whoever runs this install has set up.",
  },
};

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
  const required = new Set(Array.isArray(requiredRaw) ? requiredRaw.filter((r) => typeof r === "string") : []);
  return Object.entries(props as Record<string, unknown>).map(([name, raw]) => {
    const schema = (typeof raw === "object" && raw !== null ? raw : {}) as Record<string, unknown>;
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

export function ToolsView(): React.ReactElement {
  const { data, isPending, isError, error, refetch } = useTools();
  const agents = useAgents();
  const search = useSearchParams();
  const focus = search.get("tool");

  const rows = React.useMemo(() => data ?? [], [data]);
  const grants = React.useMemo(() => grantsByTool(agents.data ?? []), [agents.data]);

  const ready = rows.length > 0;
  const listRef = useAnimeScope<HTMLOListElement>(
    ({ reduced }) => {
      if (!ready || reduced) return;
      // The one authored moment: each part is drawn in, then its callout.
      animate(svg.createDrawable("[data-draw] :is(path, circle, ellipse, rect):not([data-dot])"), {
        draw: ["0 0", "0 1"],
        duration: 900,
        delay: stagger(18),
        ease: EASE.out,
      });
      animate("[data-callout]", {
        opacity: [0, 1],
        x: [-6, 0],
        duration: 420,
        delay: stagger(70, { start: 360 }),
        ease: EASE.out,
      });
    },
    [ready],
  );

  // Scroll to ?tool= once the rows exist and have settled their height (the
  // "Used by" lists arrive with the agents), and again whenever it changes.
  const settled = ready && !agents.isPending;
  React.useEffect(() => {
    if (!settled || focus === null) return;
    const id = window.setTimeout(() => {
      const el = document.getElementById(`tool-${focus}`);
      if (el === null) return;
      const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      el.scrollIntoView({ block: "center", behavior: reduced ? "auto" : "smooth" });
    }, 80);
    return () => window.clearTimeout(id);
  }, [settled, focus]);

  const inUse = rows.filter((t) => (grants.get(t.name)?.length ?? 0) > 0).length;
  const confined = rows.filter((t) => REACH[t.name]?.reach === "workspace").length;
  const online = rows.filter((t) => REACH[t.name]?.reach === "network").length;
  const unknownFocus = ready && focus !== null && !rows.some((t) => t.name === focus);

  const headline = !ready
    ? "Tools your agents can use"
    : inUse === 0
      ? `${rows.length} tools, none given to an agent yet`
      : `${inUse} of ${rows.length} tools are in use`;

  return (
    <RouteShell>
      <Fold
        headline={headline}
        lede="A tool lets an agent do something beyond writing: search the web, open a page, read or write a file. You choose which ones each agent gets. The file, Python and database tools can only work inside your workspace folder."
        figures={
          ready
            ? [
                { label: "Tools", value: rows.length },
                { label: "In use", value: inUse },
                { label: "Stay in your workspace", value: confined },
                { label: "Go on the internet", value: online },
              ]
            : undefined
        }
        actions={
          <Button asChild>
            <Link href="/agents">Give a tool to an agent</Link>
          </Button>
        }
      />

      <section className={styles.registry} aria-labelledby="tools-title">
        <header className={styles.head}>
          <h2 id="tools-title">Every tool</h2>
          {agents.isError ? (
            <span className={styles.headNote}>Your agents didn’t load, so “Used by” is unknown.</span>
          ) : null}
        </header>

        {unknownFocus ? (
          <p className={styles.notice} role="status">
            There’s no tool called <code>{focus}</code>. It may have been removed. Every tool there is is listed below.
          </p>
        ) : null}

        {isError ? (
          <div className={styles.notice} role="alert">
            <p>
              <strong>The tool list didn’t load.</strong> The local engine may not be running ({error.message}). Start
              it, then try again.
            </p>
            <Button size="sm" onClick={() => void refetch()}>
              Try again
            </Button>
          </div>
        ) : isPending ? (
          <ol className={styles.list} aria-label="Loading tools" aria-busy="true">
            {[0, 1, 2, 3].map((i) => (
              <li key={i} className={styles.row}>
                <Skeleton className={styles.skFigure} />
                <div className={styles.main}>
                  <Skeleton className={styles.skName} />
                  <Skeleton className={styles.skLine} />
                  <Skeleton className={styles.skLine} />
                </div>
              </li>
            ))}
          </ol>
        ) : rows.length === 0 ? (
          <p className={styles.notice}>
            The local engine reports no tools. Agents can still answer from what you tell them; tools appear here when
            the engine provides them.
          </p>
        ) : (
          <ol ref={listRef} className={styles.list} aria-label="Tools">
            {rows.map((tool) => (
              <ToolRow
                key={tool.name}
                tool={tool}
                holders={grants.get(tool.name) ?? []}
                agentsState={agents.isPending ? "loading" : agents.isError ? "error" : "ready"}
                current={focus === tool.name}
              />
            ))}
          </ol>
        )}
      </section>
    </RouteShell>
  );
}

function ReachMark({ reach }: { reach: Reach | null }): React.ReactElement {
  return (
    <svg width="14" height="14" viewBox="0 0 14 14" fill="none" stroke="currentColor" strokeWidth="1.25" aria-hidden="true">
      {reach === "workspace" ? (
        <>
          <rect x="1.5" y="1.5" width="11" height="11" rx="1" />
          <rect x="4.5" y="4.5" width="5" height="5" />
        </>
      ) : reach === "network" ? (
        <>
          <path d="M8 1.5h4.5V6M12.5 1.5 6.5 7.5" />
          <path d="M10.5 9v3.5h-9v-9H5" />
        </>
      ) : (
        <circle cx="7" cy="7" r="5" strokeDasharray="2 2" />
      )}
    </svg>
  );
}

function ToolRow({
  tool,
  holders,
  agentsState,
  current,
}: {
  tool: ToolDescriptor;
  holders: readonly AgentRead[];
  agentsState: "loading" | "error" | "ready";
  current: boolean;
}): React.ReactElement {
  const args = params(tool);
  const reach = REACH[tool.name] ?? null;
  const callout =
    args.length === 0 ? "no inputs" : args.map((p) => (p.required ? p.name : `${p.name}?`)).join(", ");

  return (
    <li
      id={`tool-${tool.name}`}
      className={styles.row}
      data-current={current ? "true" : undefined}
      aria-current={current ? "true" : undefined}
    >
      <figure className={styles.figure} aria-hidden="true">
        <span className={styles.part} data-draw>
          <ToolGlyph tool={tool.name} size={48} />
        </span>
        <svg className={styles.leader} width="40" height="30" viewBox="0 0 40 30" fill="none" data-draw>
          <circle cx="2" cy="27" r="1.75" fill="currentColor" stroke="none" data-dot />
          <path d="M2 27 18 11H40" stroke="currentColor" strokeWidth="1" />
        </svg>
        <span className={styles.callout} data-callout>
          {callout}
        </span>
      </figure>

      <div className={styles.main}>
        <h3 className={styles.name}>
          <Link href={`/tools?tool=${encodeURIComponent(tool.name)}`} scroll={false} replace>
            {tool.name}
          </Link>
        </h3>
        <p className={styles.plain}>{toolWords(tool.name)}</p>
        <p className={styles.description}>{tool.description}</p>

        {args.length > 0 ? (
          <details className={styles.inputs}>
            <summary>What it needs from the agent</summary>
            <table className={styles.args}>
              <caption className="sr-only">{tool.name} inputs</caption>
              <thead>
                <tr>
                  <th scope="col">Input</th>
                  <th scope="col">Kind</th>
                  <th scope="col">Needed</th>
                  <th scope="col">What it is</th>
                </tr>
              </thead>
              <tbody>
                {args.map((p) => (
                  <tr key={p.name}>
                    <td className={styles.mono}>{p.name}</td>
                    <td className={styles.mono}>{p.type}</td>
                    <td>{p.required ? "Always" : "Optional"}</td>
                    <td>{p.description === "" ? "—" : p.description}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </details>
        ) : null}
      </div>

      <div className={styles.side}>
        <div className={styles.reach} data-reach={reach?.reach ?? "unknown"}>
          <span className={styles.reachWord}>
            <ReachMark reach={reach?.reach ?? null} />
            {reach === null
              ? "Reach not known"
              : reach.reach === "workspace"
                ? "Stays in your workspace folder"
                : "Goes on the internet"}
          </span>
          <p className={styles.reachNote}>
            {reach?.note ?? "This tool is new to this page, so where it can reach isn’t described yet."}
          </p>
        </div>

        <div className={styles.holders}>
          <span className={styles.holdersHead}>
            Used by{agentsState === "ready" ? ` ${holders.length}` : ""}
          </span>
          {agentsState === "loading" ? (
            <Skeleton className={styles.skLine} />
          ) : agentsState === "error" ? (
            <p className={styles.muted}>Couldn’t check your agents.</p>
          ) : holders.length === 0 ? (
            <p className={styles.muted}>
              No agent has it yet. <Link href="/agents">Give it to one</Link> from its settings.
            </p>
          ) : (
            <ul className={styles.agents}>
              {holders.map((a) => (
                <li key={a.id}>
                  <span className={styles.dot} style={{ background: identityColor(a.id) }} aria-hidden="true" />
                  <Link href={`/agents?agent=${a.id}`}>{a.name}</Link>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </li>
  );
}
