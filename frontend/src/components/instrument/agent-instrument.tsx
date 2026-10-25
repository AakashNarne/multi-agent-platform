"use client";

import * as React from "react";
import Link from "next/link";

import type { AgentRead, RunRead } from "@/lib/api/types";
import { runStatus, type Status } from "@/components/runs/run-status";

import { Dial } from "./dial";
import { identityColor } from "./identity";
import { todaysMarks } from "./run-marks";
import { StatusChip } from "./status-chip";
import { dayFraction } from "./use-now";
import styles from "./agent-instrument.module.css";

export function AgentInstrumentGrid({ children }: { children: React.ReactNode }): React.ReactElement {
  return <div className={styles.grid}>{children}</div>;
}

function clock(iso: string): string {
  return new Date(iso).toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit", hour12: false });
}

function modelOf(agent: AgentRead): string {
  const m = agent.llm_config?.model;
  const p = agent.llm_config?.provider;
  if (typeof m === "string" && m !== "") return m;
  if (typeof p === "string" && p !== "") return p;
  return "app default";
}

/**
 * One agent as an instrument: its day on a dial, and beside it, in words,
 * everything the dial shows. `runs` are this agent's recent runs, newest first.
 */
export function AgentInstrument({
  agent,
  runs,
  now,
  href,
  actions,
}: {
  agent: AgentRead;
  runs: readonly RunRead[];
  now: Date | null;
  href: string;
  actions?: React.ReactNode;
}): React.ReactElement {
  const marks = now === null ? [] : todaysMarks(runs, now);
  const latest = runs[0];
  const status: Status = latest ? runStatus(latest.status) : "idle";
  const today = marks.length;
  const failedToday = marks.filter((m) => m.kind === "failed").length;
  const live = latest?.status === "running";
  const attention = latest?.status === "failed";
  const summary = `${agent.name}: ${today} ${today === 1 ? "run" : "runs"} today${failedToday ? `, ${failedToday} failed` : ""}${live ? ", running now" : ""}`;

  return (
    <article className={styles.cell} data-attention={attention ? "true" : undefined} data-agent={agent.id}>
      <Link href={href} tabIndex={-1} aria-hidden="true">
        <Dial
          marks={marks}
          now={now === null ? null : dayFraction(now)}
          label={String(today).padStart(2, "0")}
          caption={today === 1 ? "RUN" : "RUNS"}
          color={identityColor(agent.id)}
          progress={live ? null : null}
          title={summary}
        />
      </Link>
      <div className={styles.body}>
        <div className={styles.top}>
          <StatusChip status={status} />
          {agent.template_id !== null ? <span className={styles.origin}>From the library</span> : null}
        </div>
        <h3 className={styles.name}>
          <Link href={href} className={styles.nameLink}>
            {agent.name}
          </Link>
        </h3>
        <p className={styles.role}>{agent.role}</p>
        <dl className={styles.facts}>
          <dt>Model</dt>
          <dd>{modelOf(agent)}</dd>
          <dt>Tools</dt>
          <dd>{agent.tools.length === 0 ? "none" : agent.tools.join(", ")}</dd>
          <dt>Last run</dt>
          <dd>{latest ? `${clock(latest.created_at)} · ${latest.status}` : "never"}</dd>
          <dt>Today</dt>
          <dd>
            {today} {today === 1 ? "run" : "runs"}
            {failedToday ? ` · ${failedToday} failed` : ""}
          </dd>
        </dl>
        {attention && latest?.error ? <p className={styles.error}>{latest.error}</p> : null}
        {actions ? <div className={styles.actions}>{actions}</div> : null}
      </div>
    </article>
  );
}
