"use client";

import * as React from "react";
import { Check, ChevronDown, ChevronUp, Copy, X } from "lucide-react";

import { MarkdownContent } from "@/components/agents/markdown-content";
import { describeEvent, eventTypeColor } from "@/components/runs/event-format";
import { Blanking } from "@/components/panel/blanking";
import { StatusReadout, type Status } from "@/components/panel/status-mark";
import { Tape, TapeRow } from "@/components/panel/tape";
import { ToolButton } from "@/components/panel/toolbar";
import type { WorkflowRunState } from "@/components/workflows/run-state";
import type { RunEvent } from "@/lib/api/types";
import { cn } from "@/lib/utils";

/**
 * The drawer under the canvas: what the current run produced, and the raw
 * event stream behind it.
 *
 * Same instrument geometry as the run console — a 24px title bar, mono
 * controls, and an event tape rather than a bulleted list — so the two places
 * a run is watched from read as one surface.
 */

interface OutputPanelProps {
  runState: WorkflowRunState;
  events: RunEvent[];
  activeRunId: string;
  connected: boolean;
  streamError: string | null;
  expanded: boolean;
  onToggle: () => void;
  onClose: () => void;
  /** nodeKey -> agent display name, for friendlier headings. */
  nodeLabels: Record<string, string>;
}

type Tab = "result" | "activity";

const RUN_STATUS: Record<WorkflowRunState["runStatus"], Status> = {
  idle: "idle",
  pending: "queued",
  running: "running",
  completed: "ok",
  failed: "failed",
};

export function OutputPanel({
  runState,
  events,
  activeRunId,
  connected,
  streamError,
  expanded,
  onToggle,
  onClose,
  nodeLabels,
}: OutputPanelProps): React.ReactElement {
  const [tab, setTab] = React.useState<Tab>("result");

  const running =
    runState.runStatus === "running" || runState.runStatus === "pending";

  return (
    <div className="shrink-0 border-t border-faint bg-panel">
      <div className="flex h-6 items-center gap-2.5 border-b border-faint px-2.5">
        <button
          type="button"
          onClick={onToggle}
          className="flex items-center gap-1 font-mono text-[10px] uppercase tracking-[0.1em] text-metadata transition-colors duration-motion-standard ease-morph hover:text-foreground"
          aria-expanded={expanded}
        >
          {expanded ? (
            <ChevronDown className="size-3" strokeWidth={2} />
          ) : (
            <ChevronUp className="size-3" strokeWidth={2} />
          )}
          output
        </button>
        {runState.runStatus === "idle" ? null : (
          <StatusReadout status={RUN_STATUS[runState.runStatus]}>
            {runState.runStatus}
          </StatusReadout>
        )}
        <span className="font-mono text-[10px] text-metadata">
          {activeRunId.slice(0, 8)}
        </span>
        {running ? (
          <span className="font-mono text-[10px] uppercase tracking-[0.08em] text-metadata">
            {connected ? "live" : "connecting…"}
          </span>
        ) : null}
        {streamError !== null ? (
          <span className="min-w-0 truncate font-mono text-[10px] text-destructive">
            {streamError}
          </span>
        ) : null}

        <div className="flex-1" />

        <div className="flex border border-faint">
          <TabButton active={tab === "result"} onClick={() => setTab("result")}>
            result
          </TabButton>
          <TabButton
            active={tab === "activity"}
            onClick={() => setTab("activity")}
          >
            activity {events.length}
          </TabButton>
        </div>
        <ToolButton onClick={onClose} aria-label="close output panel">
          <X className="size-2.5" strokeWidth={2} />
        </ToolButton>
      </div>

      {expanded ? (
        tab === "result" ? (
          <div className="flex h-64 flex-col overflow-y-auto px-2.5 py-2">
            <ResultView runState={runState} nodeLabels={nodeLabels} />
            <Blanking />
          </div>
        ) : (
          <div className="h-64">
            {events.length === 0 ? (
              <div className="flex h-full flex-col">
                <div className="px-2.5 py-2 font-mono text-[11px] text-metadata">
                  no events yet
                </div>
                <Blanking />
              </div>
            ) : (
              <Tape tailKey={events.length}>
                {events.map((e, i) => (
                  <TapeRow
                    key={i}
                    time={
                      e.ts !== undefined
                        ? new Date(e.ts * 1000).toLocaleTimeString("en-GB")
                        : ""
                    }
                    phase={family(e.type)}
                    tone="muted"
                  >
                    <span className={eventTypeColor(e.type)}>{e.type}</span>{" "}
                    {describeEvent(e)}
                  </TapeRow>
                ))}
              </Tape>
            )}
          </div>
        )
      ) : null}
    </div>
  );
}

function ResultView({
  runState,
  nodeLabels,
}: {
  runState: WorkflowRunState;
  nodeLabels: Record<string, string>;
}): React.ReactElement {
  const {
    runStatus,
    finalOutputs,
    nodeOutputs,
    nodeStatuses,
    skipReasons,
    nodeErrors,
    runError,
  } = runState;

  if (runStatus === "failed" && runError) {
    return (
      <div className="border border-destructive/30 bg-destructive/10 p-2 font-mono text-[11px] text-destructive">
        {runError}
      </div>
    );
  }

  const outputs =
    Object.keys(finalOutputs).length > 0 ? finalOutputs : nodeOutputs;
  const outputEntries = Object.entries(outputs);
  const skippedEntries = Object.entries(skipReasons);
  const failedEntries = Object.entries(nodeErrors);

  if (
    outputEntries.length === 0 &&
    skippedEntries.length === 0 &&
    failedEntries.length === 0
  ) {
    return (
      <div className="font-mono text-[11px] text-metadata">
        {runStatus === "running" || runStatus === "pending"
          ? "running — results appear here as each step finishes"
          : "no output yet"}
      </div>
    );
  }

  // A single output is the common "just answer my question" case — show it
  // full-width as the workflow's answer rather than as a labelled block.
  const soleEntry =
    outputEntries.length === 1 &&
    skippedEntries.length === 0 &&
    failedEntries.length === 0
      ? outputEntries[0]
      : undefined;
  if (soleEntry !== undefined) {
    const [nodeId, text] = soleEntry;
    return (
      <div className="space-y-1.5">
        <div className="flex items-center justify-between gap-2">
          <OutputLabel>{nodeLabels[nodeId] ?? nodeId}</OutputLabel>
          <CopyButton text={text} />
        </div>
        <div className="text-[13px]">
          <MarkdownContent content={text} />
        </div>
      </div>
    );
  }

  return (
    <div className="divide-y divide-faint border border-faint">
      {outputEntries.map(([nodeId, text]) => (
        <div key={nodeId} className="bg-canvas p-2">
          <div className="mb-1.5 flex items-center justify-between gap-2">
            <OutputLabel>
              {nodeLabels[nodeId] ?? nodeId}
              {nodeStatuses[nodeId] === "running" ? " · running" : ""}
            </OutputLabel>
            <CopyButton text={text} />
          </div>
          <div className="text-[13px]">
            <MarkdownContent content={text} />
          </div>
        </div>
      ))}
      {failedEntries.map(([nodeId, err]) => (
        <div key={nodeId} className="bg-destructive/10 p-2">
          <OutputLabel className="text-destructive">
            {nodeLabels[nodeId] ?? nodeId} failed
          </OutputLabel>
          <div className="mt-1 font-mono text-[11px] text-destructive">
            {err}
          </div>
        </div>
      ))}
      {skippedEntries.map(([nodeId, reason]) => (
        <div key={nodeId} className="bg-canvas p-2 opacity-70">
          <OutputLabel>{nodeLabels[nodeId] ?? nodeId} skipped</OutputLabel>
          <div className="mt-1 font-mono text-[11px] text-metadata">
            {reason}
          </div>
        </div>
      ))}
    </div>
  );
}

/**
 * The tape's phase column is sized for a short label, and a workflow event
 * type ("workflow.node.completed") is not one. The family goes in the column
 * so the rows still scan vertically; the full type stays at the head of the
 * detail, where it has room.
 */
function family(type: string): string {
  const parts = type.replace(/^workflow\./, "").split(".");
  return parts[0] ?? type;
}

function OutputLabel({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}): React.ReactElement {
  return (
    <span
      className={cn(
        "min-w-0 truncate font-mono text-[10px] uppercase tracking-[0.08em] text-metadata",
        className,
      )}
    >
      {children}
    </span>
  );
}

function TabButton({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: React.ReactNode;
}): React.ReactElement {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={cn(
        "border-l border-faint px-1.5 py-0.5 font-mono text-[10px] uppercase tracking-[0.08em] transition-colors duration-motion-standard ease-morph first:border-l-0",
        active
          ? "bg-elevated text-foreground"
          : "text-metadata hover:text-foreground",
      )}
    >
      {children}
    </button>
  );
}

function CopyButton({ text }: { text: string }): React.ReactElement {
  const [copied, setCopied] = React.useState(false);
  return (
    <ToolButton
      aria-label="copy output"
      onClick={() => {
        void navigator.clipboard.writeText(text).then(() => {
          setCopied(true);
          setTimeout(() => setCopied(false), 1500);
        });
      }}
    >
      {copied ? (
        <Check className="size-2.5 text-accent-text" strokeWidth={2} />
      ) : (
        <Copy className="size-2.5" strokeWidth={2} />
      )}
      {copied ? "copied" : "copy"}
    </ToolButton>
  );
}
