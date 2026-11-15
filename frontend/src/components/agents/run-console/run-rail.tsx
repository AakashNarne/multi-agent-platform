import type * as React from "react";

import { Skeleton } from "@/components/ui/skeleton";
import { Readout, ReadoutGroup } from "@/components/panel/readout";
import { type Status } from "@/components/runs/run-status";
import { Tape, TapeRow } from "@/components/panel/tape";
import { StatusChip } from "@/components/instrument/status-chip";
import { useRunsByAgent } from "@/lib/api/hooks";
import type { RunRead } from "@/lib/api/types";

import { count, duration, runClock, runStatus, shortClock } from "./format";
import { Chevron } from "./glyphs";
import type { TapeEntry, Telemetry } from "./types";
import s from "./run-console.module.css";

interface RunRailProps {
  open: boolean;
  status: Status;
  liveWord: string;
  step: number;
  elapsedMs: number | null;
  telemetry: Telemetry;
  tape: TapeEntry[];
  activeRunId: string | null;
  streamError: string | null;
  /** Earlier runs are listed only for a saved agent, not a template preview. */
  agentId: string | null;
  onSelectRun: (run: RunRead) => void;
}

/**
 * The instrument rail beside the transcript (charcoal, the thing you watch):
 * this run's live readouts, the agent's earlier runs, and the raw event tape.
 */
export function RunRail({
  open,
  status,
  liveWord,
  step,
  elapsedMs,
  telemetry,
  tape,
  activeRunId,
  streamError,
  agentId,
  onSelectRun,
}: RunRailProps): React.ReactElement {
  return (
    <aside
      className={s.rail}
      data-ground="charcoal"
      data-open={open}
      aria-label="Run details"
    >
      <section className={s.railSection}>
        <div className={s.railHead}>
          <h3 className={s.railTitle}>This run</h3>
          {streamError !== null && activeRunId !== null ? (
            <span className={s.railWarn}>Live updates dropped, reconnecting</span>
          ) : null}
        </div>
        <div className={s.liveReadout} data-status={status}>
          <span className={s.liveMark} aria-hidden="true" />
          <span className={s.liveWord}>{liveWord}</span>
          <span className={s.liveFigure}>
            {status === "running"
              ? `step ${step} · ${elapsedMs === null ? "0.0s" : duration(elapsedMs)}`
              : elapsedMs === null
                ? "—"
                : duration(elapsedMs)}
          </span>
        </div>
        <TelemetryReadouts telemetry={telemetry} elapsedMs={elapsedMs} />
      </section>

      {agentId !== null ? (
        <EarlierRuns agentId={agentId} onSelectRun={onSelectRun} />
      ) : null}

      <EventLog tape={tape} waiting={activeRunId !== null} />
    </aside>
  );
}

function TelemetryReadouts({
  telemetry,
  elapsedMs,
}: {
  telemetry: Telemetry;
  elapsedMs: number | null;
}): React.ReactElement {
  return (
    <ReadoutGroup>
      <Readout label="Tokens in" mono>
        {count(telemetry.tokensIn)}
      </Readout>
      <Readout label="Tokens out" mono>
        {count(telemetry.tokensOut)}
      </Readout>
      <Readout label="Model calls" mono>
        {telemetry.llmCalls}
      </Readout>
      <Readout label="Model time" mono>
        {telemetry.llmMs === 0 ? "—" : duration(telemetry.llmMs)}
      </Readout>
      <Readout label="Tool calls" mono>
        {telemetry.toolCalls}
      </Readout>
      <Readout label="Tool time" mono>
        {telemetry.toolMs === 0 ? "—" : duration(telemetry.toolMs)}
      </Readout>
      <Readout label="Elapsed" mono>
        {elapsedMs === null ? "—" : duration(elapsedMs)}
      </Readout>
    </ReadoutGroup>
  );
}

/**
 * The agent's run history. It is a column of the console, so it loads with
 * it; TanStack dedupes it against My agents' identical query.
 */
function EarlierRuns({
  agentId,
  onSelectRun,
}: {
  agentId: string;
  onSelectRun: (run: RunRead) => void;
}): React.ReactElement {
  const history = useRunsByAgent(agentId, 20);
  return (
    <section className={s.railSection}>
      <div className={s.railHead}>
        <h3 className={s.railTitle}>Earlier runs</h3>
        <span className={s.railCount}>{history.data?.length ?? 0}</span>
      </div>
      {history.isPending ? (
        <div className={s.runSkeleton}>
          <Skeleton />
          <Skeleton />
          <Skeleton />
        </div>
      ) : history.isError ? (
        <p className={s.railEmpty}>
          Couldn&rsquo;t load earlier runs. Close and reopen the console to try again.
        </p>
      ) : history.data.length === 0 ? (
        <p className={s.railEmpty}>
          This agent hasn&rsquo;t run before. Its runs will be listed here.
        </p>
      ) : (
        <ul className={s.runs}>
          {history.data.map((r) => (
            <li key={r.id}>
              <button
                type="button"
                className={s.runRow}
                onClick={() => onSelectRun(r)}
              >
                <StatusChip status={runStatus(r)} className={s.runChip} />
                <span className={s.runInput}>
                  {typeof r.input.text === "string" && r.input.text !== ""
                    ? r.input.text
                    : "(no message)"}
                </span>
                <span className={s.runTime}>{runClock(r.created_at)}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function EventLog({
  tape,
  waiting,
}: {
  tape: TapeEntry[];
  waiting: boolean;
}): React.ReactElement {
  return (
    <details className={s.tapeFold}>
      <summary className={s.tapeSummary}>
        <Chevron />
        <span>Event log</span>
        <span className={s.railCount}>{tape.length}</span>
      </summary>
      {tape.length === 0 ? (
        <p className={s.railEmpty}>
          {waiting
            ? "Waiting for the first event."
            : "Every step of the next run is logged here."}
        </p>
      ) : (
        <Tape tailKey={tape.length}>
          {tape.map((e) => (
            <TapeRow
              key={e.id}
              time={shortClock(e.at)}
              phase={e.phase}
              figure={e.figure}
              tone={e.tone}
            >
              {e.text}
            </TapeRow>
          ))}
        </Tape>
      )}
    </details>
  );
}
