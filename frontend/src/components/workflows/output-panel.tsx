"use client";

import * as React from "react";
import { AlertTriangle, Check, ChevronDown, ChevronUp, Copy, X } from "lucide-react";

import { MarkdownContent } from "@/components/agents/markdown-content";
import { describeEvent, eventTypeColor } from "@/components/runs/event-format";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { detectProviderError } from "@/components/workflows/provider-error";
import type { WorkflowRunState } from "@/components/workflows/run-state";
import type { RunEvent } from "@/lib/api/types";
import { cn } from "@/lib/utils";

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
  const activityRef = React.useRef<HTMLDivElement | null>(null);

  React.useEffect(() => {
    if (tab === "activity" && activityRef.current) {
      activityRef.current.scrollTop = activityRef.current.scrollHeight;
    }
  }, [tab, events.length]);

  const running = runState.runStatus === "running" || runState.runStatus === "pending";

  return (
    <div className="border-t border-faint bg-panel">
      {/* Header */}
      <div className="flex items-center gap-3 px-6 h-10">
        <button
          type="button"
          onClick={onToggle}
          className="flex items-center gap-2 text-sm font-medium hover:text-accent transition-colors"
        >
          {expanded ? <ChevronDown className="h-4 w-4" /> : <ChevronUp className="h-4 w-4" />}
          Output
        </button>
        <StatusBadge status={runState.runStatus} />
        <span className="font-mono text-xs text-muted">{activeRunId.slice(0, 8)}</span>
        {running ? (
          <span className="text-xs text-muted">
            {connected ? "live" : "connecting…"}
          </span>
        ) : null}
        {streamError ? (
          <span className="text-xs text-destructive">{streamError}</span>
        ) : null}
        <div className="flex-1" />
        <div className="flex items-center gap-1 text-xs">
          <TabButton active={tab === "result"} onClick={() => setTab("result")}>
            Result
          </TabButton>
          <TabButton active={tab === "activity"} onClick={() => setTab("activity")}>
            Activity
          </TabButton>
        </div>
        <Button
          variant="ghost"
          size="icon"
          className="h-7 w-7"
          onClick={onClose}
          aria-label="close output panel"
        >
          <X className="h-4 w-4" />
        </Button>
      </div>

      {expanded ? (
        tab === "result" ? (
          <div className="h-72 overflow-y-auto border-t border-faint px-6 py-4">
            <ResultView runState={runState} nodeLabels={nodeLabels} />
          </div>
        ) : (
          <div
            ref={activityRef}
            className="h-72 overflow-y-auto border-t border-faint px-6 py-4"
          >
            {events.length === 0 ? (
              <div className="text-xs text-muted">no events yet</div>
            ) : (
              <ul className="space-y-1">
                {events.map((e, i) => (
                  <li key={i} className="font-mono text-xs flex gap-2">
                    <span className="text-muted shrink-0">
                      {e.ts !== undefined
                        ? new Date(e.ts * 1000).toLocaleTimeString()
                        : ""}
                    </span>
                    <span className={eventTypeColor(e.type)}>{e.type}</span>
                    <span className="text-muted flex-1 min-w-0 break-words">
                      {describeEvent(e)}
                    </span>
                  </li>
                ))}
              </ul>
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
  const { runStatus, finalOutputs, nodeOutputs, nodeStatuses, skipReasons, nodeErrors, runError } =
    runState;

  if (runStatus === "failed" && runError) {
    return (
      <div className="text-sm text-destructive bg-destructive/10 border border-destructive/30 p-3 rounded-md">
        {runError}
      </div>
    );
  }

  const outputs = Object.keys(finalOutputs).length > 0 ? finalOutputs : nodeOutputs;
  const outputEntries = Object.entries(outputs);
  const skippedEntries = Object.entries(skipReasons);
  const failedEntries = Object.entries(nodeErrors);

  if (
    outputEntries.length === 0 &&
    skippedEntries.length === 0 &&
    failedEntries.length === 0
  ) {
    return (
      <div className="text-sm text-muted">
        {runStatus === "running" || runStatus === "pending"
          ? "Running… results will appear here as each step finishes."
          : "No output yet."}
      </div>
    );
  }

  // A single output is the common "just answer my question" case — show it
  // full-width as the workflow's answer rather than as a labelled card.
  const soleEntry =
    outputEntries.length === 1 && skippedEntries.length === 0 && failedEntries.length === 0
      ? outputEntries[0]
      : undefined;
  if (soleEntry !== undefined) {
    const [nodeId, text] = soleEntry;
    return (
      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <span className="text-xs text-muted">
            {nodeLabels[nodeId] ?? nodeId}
          </span>
          <CopyButton text={text} />
        </div>
        <div className="text-sm">
          <MarkdownContent content={text} />
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {outputEntries.map(([nodeId, text]) => (
        <div key={nodeId} className="border border-faint rounded-md p-3 bg-canvas">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-medium">
              {nodeLabels[nodeId] ?? nodeId}
              {nodeStatuses[nodeId] === "running" ? (
                <span className="text-muted"> · running…</span>
              ) : null}
            </span>
            <CopyButton text={text} />
          </div>
          <div className="text-sm">
            <MarkdownContent content={text} />
          </div>
        </div>
      ))}
      {failedEntries.map(([nodeId, err]) => (
        <NodeError key={nodeId} label={nodeLabels[nodeId] ?? nodeId} err={err} />
      ))}
      {skippedEntries.map(([nodeId, reason]) => (
        <div key={nodeId} className="border border-faint rounded-md p-3 opacity-70">
          <span className="text-xs font-medium text-muted">
            {nodeLabels[nodeId] ?? nodeId} skipped
          </span>
          <div className="text-xs text-muted mt-1">{reason}</div>
        </div>
      ))}
    </div>
  );
}

/**
 * Renders a failed node. Common provider/model errors get a friendly title +
 * explanation with the raw text tucked into a collapsible "Technical details"
 * section; anything unrecognized falls back to showing the raw error text so
 * nothing is ever hidden.
 */
function NodeError({
  label,
  err,
}: {
  label: string;
  err: string;
}): React.ReactElement {
  const provider = detectProviderError(err);

  if (!provider) {
    return (
      <div className="border border-state-failed/30 bg-state-failed/10 rounded-md p-3">
        <div className="flex items-center gap-2">
          <AlertTriangle className="h-4 w-4 text-state-failed shrink-0" aria-hidden />
          <span className="text-xs font-medium text-state-failed">
            {label} failed
          </span>
        </div>
        <div className="text-xs text-state-failed/90 mt-1 whitespace-pre-wrap break-words">
          {err}
        </div>
      </div>
    );
  }

  return (
    <div className="border border-state-failed/30 bg-state-failed/10 rounded-md p-3 space-y-2">
      <div className="flex items-center gap-2">
        <AlertTriangle className="h-4 w-4 text-state-failed shrink-0" aria-hidden />
        <span className="text-sm font-medium text-state-failed">
          {provider.title}
        </span>
      </div>
      <p className="text-xs text-muted leading-relaxed">{provider.explanation}</p>
      <div className="text-[11px] text-muted">Step: {label}</div>
      <details className="text-xs">
        <summary className="cursor-pointer text-muted hover:text-foreground">
          Technical details
        </summary>
        <pre className="mt-1 max-h-40 overflow-auto whitespace-pre-wrap break-words rounded border border-faint bg-canvas p-2 font-mono text-[11px] text-muted">
          {provider.raw}
        </pre>
      </details>
    </div>
  );
}

function StatusBadge({
  status,
}: {
  status: WorkflowRunState["runStatus"];
}): React.ReactElement | null {
  if (status === "idle") return null;
  const label = status === "completed_with_errors" ? "completed with errors" : status;
  return (
    <Badge
      variant={
        status === "completed"
          ? "accent"
          : status === "failed" || status === "completed_with_errors"
            ? "destructive"
            : "default"
      }
    >
      {status === "running" || status === "pending" ? (
        <span className="flex items-center gap-1.5">
          <span className="h-1.5 w-1.5 rounded-full bg-current animate-pulse" />
          {status}
        </span>
      ) : (
        label
      )}
    </Badge>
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
      className={cn(
        "px-2 py-1 rounded transition-colors",
        active ? "bg-elevated text-foreground" : "text-muted hover:text-foreground",
      )}
    >
      {children}
    </button>
  );
}

function CopyButton({ text }: { text: string }): React.ReactElement {
  const [copied, setCopied] = React.useState(false);
  return (
    <Button
      variant="ghost"
      size="icon"
      className="h-6 w-6"
      aria-label="copy output"
      onClick={() => {
        void navigator.clipboard.writeText(text).then(() => {
          setCopied(true);
          setTimeout(() => setCopied(false), 1500);
        });
      }}
    >
      {copied ? <Check className="h-3.5 w-3.5 text-accent" /> : <Copy className="h-3.5 w-3.5" />}
    </Button>
  );
}
