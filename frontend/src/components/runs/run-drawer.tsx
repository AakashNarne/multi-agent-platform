"use client";

import * as React from "react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { describeEvent, eventTypeColor } from "@/components/runs/event-format";
import {
  useRunCostSummary,
  useRunEventStream,
  useRunMessages,
} from "@/lib/api/hooks";
import type { RunRead } from "@/lib/api/types";

const TERMINAL_EVENT_TYPES = new Set([
  "run.completed",
  "run.failed",
  "run.cancelled",
]);

interface RunDrawerProps {
  run: RunRead | null;
  onClose: () => void;
}

export function RunDrawer({ run, onClose }: RunDrawerProps): React.ReactElement {
  const open = run !== null;
  const isTerminal =
    run !== null &&
    (run.status === "completed" || run.status === "failed" || run.status === "cancelled");

  const stream = useRunEventStream(run !== null && !isTerminal ? run.id : null);
  const messages = useRunMessages(run?.id ?? null);
  const cost = useRunCostSummary(run?.id ?? null);

  // Messages and cost are fetched once when the drawer opens. If the run was
  // still live at that point, its final messages and token totals only land
  // after the stream reports a terminal event — refetch them once there.
  const { refetch: refetchMessages } = messages;
  const { refetch: refetchCost } = cost;
  const settledRef = React.useRef(false);
  React.useEffect(() => {
    settledRef.current = false;
  }, [run?.id]);
  React.useEffect(() => {
    if (settledRef.current) return;
    if (!stream.events.some((e) => TERMINAL_EVENT_TYPES.has(e.type))) return;
    settledRef.current = true;
    void refetchMessages();
    void refetchCost();
  }, [stream.events, refetchMessages, refetchCost]);

  return (
    <Dialog open={open} onOpenChange={(next) => (next ? null : onClose())}>
      <DialogContent className="max-w-4xl max-h-[85vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <span>Run</span>
            <span className="font-mono text-xs text-muted">
              {run?.id.slice(0, 8)}
            </span>
            {run ? (
              <Badge
                variant={
                  run.status === "completed"
                    ? "accent"
                    : run.status === "failed"
                      ? "destructive"
                      : "default"
                }
              >
                {run.status}
              </Badge>
            ) : null}
          </DialogTitle>
          <DialogDescription>
            {run?.type} run · trigger {run?.trigger_type} ·{" "}
            {run?.created_at ? new Date(run.created_at).toLocaleString() : ""}
          </DialogDescription>
        </DialogHeader>

        {cost.data ? (
          <div className="grid grid-cols-2 md:grid-cols-4 gap-2 text-xs">
            <Stat label="Tokens in" value={cost.data.tokens_in.toLocaleString()} />
            <Stat label="Tokens out" value={cost.data.tokens_out.toLocaleString()} />
            <Stat label="Latency" value={fmtMs(cost.data.latency_ms)} />
            <Stat label="Messages" value={String(cost.data.message_count)} />
          </div>
        ) : null}

        {!isTerminal && run !== null ? (
          <div>
            <div className="text-xs text-muted uppercase tracking-wider mb-2">
              Live events ({stream.events.length})
            </div>
            <div className="border border-faint bg-canvas max-h-48 overflow-y-auto p-3">
              {stream.events.length === 0 ? (
                <div className="text-xs text-muted">
                  {stream.connected ? "connected · waiting…" : "connecting…"}
                </div>
              ) : (
                <ul className="space-y-1">
                  {stream.events.map((e, i) => (
                    <li key={i} className="font-mono text-xs flex gap-2">
                      <span className="text-muted shrink-0">
                        {e.ts !== undefined
                          ? new Date(e.ts * 1000).toLocaleTimeString()
                          : ""}
                      </span>
                      <span className={eventTypeColor(e.type)}>{e.type}</span>
                      <span className="text-muted truncate flex-1 min-w-0">
                        {describeEvent(e)}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        ) : null}

        {run?.error ? (
          <div className="text-xs text-destructive bg-destructive/10 border border-destructive/30 p-3">
            {run.error}
          </div>
        ) : null}

        <div>
          <div className="text-xs text-muted uppercase tracking-wider mb-2">
            Messages ({messages.data?.length ?? 0})
          </div>
          {messages.isPending ? (
            <div className="text-xs text-muted">loading…</div>
          ) : messages.data && messages.data.length > 0 ? (
            <div className="border border-faint divide-y divide-faint max-h-96 overflow-y-auto">
              {messages.data.map((m) => (
                <div key={m.id} className="px-3 py-2 text-sm">
                  <div className="flex items-center gap-3 mb-1 text-xs">
                    <span
                      className={
                        "font-mono uppercase tracking-wider " +
                        (m.role === "assistant"
                          ? "text-accent"
                          : m.role === "user"
                            ? "text-state-running"
                            : m.role === "tool"
                              ? "text-state-thinking"
                              : "text-muted")
                      }
                    >
                      {m.role}
                    </span>
                    {m.tokens_out > 0 ? (
                      <span className="text-muted">
                        {m.tokens_in}→{m.tokens_out} tok
                      </span>
                    ) : null}
                    {m.latency_ms > 0 ? (
                      <span className="text-muted">{m.latency_ms}ms</span>
                    ) : null}
                  </div>
                  <pre className="font-mono text-xs whitespace-pre-wrap break-words text-muted">
                    {m.content}
                  </pre>
                </div>
              ))}
            </div>
          ) : (
            <div className="text-xs text-muted">no messages</div>
          )}
        </div>

        <div className="flex justify-end">
          <Button variant="outline" onClick={onClose}>
            Close
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

function Stat({ label, value }: { label: string; value: string }): React.ReactElement {
  return (
    <div className="border border-faint p-3">
      <div className="text-[10px] uppercase tracking-wider text-muted">{label}</div>
      <div className="font-mono text-sm mt-1">{value}</div>
    </div>
  );
}

function fmtMs(ms: number): string {
  if (ms < 1000) return `${ms}ms`;
  if (ms < 60_000) return `${(ms / 1000).toFixed(2)}s`;
  return `${(ms / 60_000).toFixed(2)}m`;
}
