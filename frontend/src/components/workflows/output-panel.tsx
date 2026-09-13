"use client";

import * as React from "react";


import { MarkdownContent } from "@/components/agents/markdown-content";
import { describeEvent } from "@/components/runs/event-format";

import { Tape, TapeRow } from "@/components/panel/tape";
import { ToolButton } from "@/components/panel/toolbar";
import type { WorkflowRunState } from "@/lib/workflows/run-state";
import type { RunEvent } from "@/lib/api/types";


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
    <div>
      <div>
        <button
          type="button"
          onClick={onToggle}
          aria-expanded={expanded}
        >
          {expanded ? (
            null
          ) : (
            null
          )}
          output
        </button>
        {runState.runStatus === "idle" ? null : (
          <>
            {runState.runStatus}
          </>
        )}
        <span>
          {activeRunId.slice(0, 8)}
        </span>
        {running ? (
          <span>
            {connected ? "live" : "connecting…"}
          </span>
        ) : null}
        {streamError !== null ? (
          <span>
            {streamError}
          </span>
        ) : null}

        <div />

        <div>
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
          
        </ToolButton>
      </div>

      {expanded ? (
        tab === "result" ? (
          <div>
            <ResultView runState={runState} nodeLabels={nodeLabels} />
            
          </div>
        ) : (
          <div>
            {events.length === 0 ? (
              <div>
                <div>
                  no events yet
                </div>
                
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
                  >
                    <span>{e.type}</span>{" "}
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
      <div>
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
      <div>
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
      <div>
        <div>
          <OutputLabel>{nodeLabels[nodeId] ?? nodeId}</OutputLabel>
          <CopyButton text={text} />
        </div>
        <div>
          <MarkdownContent content={text} />
        </div>
      </div>
    );
  }

  return (
    <div>
      {outputEntries.map(([nodeId, text]) => (
        <div key={nodeId}>
          <div>
            <OutputLabel>
              {nodeLabels[nodeId] ?? nodeId}
              {nodeStatuses[nodeId] === "running" ? " · running" : ""}
            </OutputLabel>
            <CopyButton text={text} />
          </div>
          <div>
            <MarkdownContent content={text} />
          </div>
        </div>
      ))}
      {failedEntries.map(([nodeId, err]) => (
        <div key={nodeId}>
          <OutputLabel>
            {nodeLabels[nodeId] ?? nodeId} failed
          </OutputLabel>
          <div>
            {err}
          </div>
        </div>
      ))}
      {skippedEntries.map(([nodeId, reason]) => (
        <div key={nodeId}>
          <OutputLabel>{nodeLabels[nodeId] ?? nodeId} skipped</OutputLabel>
          <div>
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
}: {
  children: React.ReactNode;
}): React.ReactElement {
  return (
    <span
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
        null
      ) : (
        null
      )}
      {copied ? "copied" : "copy"}
    </ToolButton>
  );
}
