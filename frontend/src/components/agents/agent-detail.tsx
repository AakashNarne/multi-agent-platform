"use client";

/**
 * One agent, opened: its machine drawn from its real config, then the same
 * config as plain text, its recent runs and what it remembers.
 */

import * as React from "react";
import Link from "next/link";

import { Band, BandRow, RouteShell } from "@/components/panel/route";
import { DataTable } from "@/components/panel/data-table";
import { Fold, FoldAction } from "@/components/panel/fold";
import { Readout, ReadoutGroup } from "@/components/panel/readout";
import { Tape, TapeRow } from "@/components/panel/tape";
import { todaysMarks } from "@/components/instrument/run-marks";
import { StatusChip } from "@/components/instrument/status-chip";
import {
  clockTime,
  duration,
  relativeTime,
  runStatus,
} from "@/components/runs/run-status";
import { Button } from "@/components/ui/button";
import { AgentMachine } from "@/components/agents/agent-machine";
import { TOOL_LABELS } from "@/components/agents/tool-labels";
import { BackLink } from "@/components/agents/back-link";
import { useAgentMemories, useRunsByAgent, useTools } from "@/lib/api/hooks";
import type { AgentRead, RunRead } from "@/lib/api/types";

import styles from "./agents.module.css";

function str(v: unknown): string | null {
  return typeof v === "string" && v.trim() !== "" ? v : null;
}

const PROVIDER_NAMES: Record<string, string> = {
  ollama: "Ollama (on this computer)",
  openrouter: "OpenRouter",
  anthropic: "Anthropic",
  openai: "OpenAI",
  gemini: "Gemini",
  groq: "Groq",
};

/** "5m ago" inside a day, "on 03/10/2026" beyond it. */
function ago(iso: string): string {
  const r = relativeTime(iso);
  return /^\d+[smh]$/.test(r) ? `${r} ago` : `on ${r}`;
}

function creativity(t: number): string {
  const word = t <= 0.25 ? "precise" : t <= 0.6 ? "balanced" : "inventive";
  return `${t.toFixed(2)}, ${word}`;
}

export function AgentDetail({
  agent,
  runs,
  now,
  onRun,
  onEdit,
  onDelete,
}: {
  agent: AgentRead;
  /** This agent's runs in the last 24h, newest first. */
  runs: readonly RunRead[];
  now: Date | null;
  onRun: (a: AgentRead) => void;
  onEdit: (a: AgentRead) => void;
  onDelete: (a: AgentRead) => void;
}): React.ReactElement {
  const memoryOn = agent.memory_config["enabled"] === true;
  const history = useRunsByAgent(agent.id, 10);
  const memories = useAgentMemories(memoryOn ? agent.id : null);
  const tools = useTools();

  const latest = runs[0] ?? history.data?.[0];
  const live =
    latest !== undefined &&
    (latest.status === "running" || latest.status === "pending");
  const marks = now === null ? [] : todaysMarks(runs, now);
  const failedToday = marks.filter((m) => m.kind === "failed").length;

  const provider = str(agent.llm_config["provider"]);
  const model = str(agent.llm_config["model"]);
  const temperature = agent.llm_config["temperature"];
  const describe = new Map(
    (tools.data ?? []).map((t) => [t.name, t.description]),
  );
  const past = history.data ?? [];

  return (
    <RouteShell>
      <BackLink />
      <Fold
        headline={agent.name}
        lede={
          <span className={styles.detailLede}>
            <StatusChip status={latest ? runStatus(latest.status) : "idle"} />
            <span>{agent.role}</span>
          </span>
        }
        figures={[
          { label: "Runs today", value: marks.length },
          { label: "Failed today", value: failedToday },
          {
            label: "Last run",
            value: latest ? ago(latest.created_at) : "never",
          },
          { label: "Tools", value: agent.tools.length },
        ]}
        actions={
          <>
            {live && latest !== undefined ? (
              <Link
                href={`/runs?run=${latest.id}`}
                className={styles.primaryLink}
              >
                Open run
              </Link>
            ) : (
              <FoldAction onClick={() => onRun(agent)}>Run now</FoldAction>
            )}
            <FoldAction onClick={() => onEdit(agent)}>Edit</FoldAction>
            <Button
              variant="destructive"
              className={styles.deleteAction}
              onClick={() => onDelete(agent)}
            >
              Delete
            </Button>
          </>
        }
      />

      <Band
        title="How it’s built"
        meta={`${agent.tools.length} ${agent.tools.length === 1 ? "tool" : "tools"} · memory ${memoryOn ? "on" : "off"}`}
      >
        <AgentMachine agent={agent} live={live} />
      </Band>

      <BandRow>
        <Band title="Settings" style={{ alignContent: "start" }}>
          <ReadoutGroup>
            <Readout label="AI service">
              {provider === null
                ? "Platform default"
                : (PROVIDER_NAMES[provider] ?? provider)}
            </Readout>
            <Readout label="Model" mono={model !== null}>
              {model ?? "Service default"}
            </Readout>
            <Readout label="Creativity" mono={typeof temperature === "number"}>
              {typeof temperature === "number"
                ? creativity(temperature)
                : "Default"}
            </Readout>
            <Readout label="Memory">
              {memoryOn
                ? `On, ${memories.data?.length ?? 0} remembered`
                : "Off"}
            </Readout>
            <Readout label="Origin">
              {agent.template_id === null
                ? "Written by you"
                : "Installed from the library"}
            </Readout>
            <Readout label="Created" mono>
              {new Date(agent.created_at).toLocaleDateString(undefined, {
                year: "numeric",
                month: "short",
                day: "numeric",
              })}
            </Readout>
            <Readout label="Agent ID" mono>
              {agent.id}
            </Readout>
          </ReadoutGroup>
        </Band>

        <Band
          style={{ alignContent: "start" }}
          title="Recent runs"
          meta={history.isPending ? "Loading…" : `${past.length} shown`}
        >
          {history.isError ? (
            <p className={styles.muted} role="alert">
              Runs couldn’t be loaded: {history.error.message}
            </p>
          ) : (
            <DataTable
              label={`${agent.name} recent runs`}
              columns={[
                {
                  key: "status",
                  header: "Status",
                  width: "104px",
                  render: (r: RunRead) => (
                    <StatusChip status={runStatus(r.status)} />
                  ),
                },
                {
                  key: "started",
                  header: "Started",
                  render: (r: RunRead) => (
                    <Link href={`/runs?run=${r.id}`} className={styles.mono}>
                      {clockTime(r.created_at)} · {ago(r.created_at)}
                    </Link>
                  ),
                },
                {
                  key: "trigger",
                  header: "Started by",
                  width: "96px",
                  render: (r: RunRead) => <span>{r.trigger_type}</span>,
                },
                {
                  key: "took",
                  header: "Took",
                  width: "72px",
                  align: "right",
                  numeric: true,
                  render: (r: RunRead) => (
                    <span>{duration(r.started_at, r.completed_at)}</span>
                  ),
                },
              ]}
              rows={past}
              rowKey={(r) => r.id}
              empty={
                history.isPending
                  ? "Loading…"
                  : "It hasn’t run yet. Press Run now to try it."
              }
            />
          )}
        </Band>
      </BandRow>

      <Band title="What it does">
        <div className={styles.prose}>
          <ProseRow label="Role" text={agent.role} empty="No role written." />
          <ProseRow
            label="Goals"
            text={agent.goals}
            empty="No goals written."
          />
          <ProseRow
            label="Instructions"
            text={agent.instructions}
            empty="No instructions. It works from its role alone."
          />
        </div>
      </Band>

      <Band title="Tools it may use" meta={`${agent.tools.length} granted`}>
        {agent.tools.length === 0 ? (
          <p className={styles.muted}>
            None. It can only think and write. Edit the agent to let it search
            the web, read files or run code.
          </p>
        ) : (
          <ul className={styles.tools}>
            {agent.tools.map((t) => (
              <li key={t} className={styles.tool}>
                <svg
                  className={styles.toolGlyph}
                  width="14"
                  height="14"
                  viewBox="0 0 14 14"
                  aria-hidden="true"
                >
                  <circle
                    cx="7"
                    cy="7"
                    r="5.6"
                    fill="none"
                    stroke="currentColor"
                    strokeDasharray="1.2 1.6"
                    strokeWidth="2"
                  />
                  <circle
                    cx="7"
                    cy="7"
                    r="2"
                    fill="none"
                    stroke="currentColor"
                  />
                </svg>
                <div>
                  <span className={styles.toolName}>{TOOL_LABELS[t] ?? t}</span>
                  <span className={styles.toolId}>{t}</span>
                  <p className={styles.toolDesc}>
                    {describe.get(t) ??
                      (tools.isPending
                        ? "…"
                        : "This tool isn’t registered on this computer any more.")}
                  </p>
                </div>
              </li>
            ))}
          </ul>
        )}
      </Band>

      {memoryOn ? (
        <Band
          title="What it remembers"
          meta={`${memories.data?.length ?? 0} stored`}
        >
          {memories.isPending ? (
            <p className={styles.muted}>Loading…</p>
          ) : (memories.data ?? []).length === 0 ? (
            <p className={styles.muted}>
              Nothing yet. Memories build up as it finishes runs.
            </p>
          ) : (
            <Tape>
              {(memories.data ?? []).slice(0, 12).map((m) => (
                <TapeRow key={m.id} time={ago(m.created_at)}>
                  {m.content}
                </TapeRow>
              ))}
            </Tape>
          )}
        </Band>
      ) : null}
    </RouteShell>
  );
}

function ProseRow({
  label,
  text,
  empty,
}: {
  label: string;
  text: string;
  empty: string;
}): React.ReactElement {
  const t = text.trim();
  return (
    <div className={styles.proseRow}>
      <span className={styles.proseLabel}>{label}</span>
      <p
        className={
          t === ""
            ? `${styles.proseText} ${styles.proseEmpty}`
            : styles.proseText
        }
      >
        {t === "" ? empty : t}
      </p>
    </div>
  );
}
