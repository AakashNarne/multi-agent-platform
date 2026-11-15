/**
 * Pure folds from live run events onto the console's state: the event tape,
 * the telemetry counters, and the pending assistant turn. The session hook
 * owns the state and the id counters; these functions only say what changes.
 */

import type { RunEvent } from "@/lib/api/types";

import { MODEL_ERROR, TOOL_LABELS, duration, num, preview, str } from "./format";
import {
  NO_TELEMETRY,
  type TapeEntry,
  type Telemetry,
  type ToolCallRecord,
  type Turn,
} from "./types";

function payloadOf(ev: RunEvent): Record<string, unknown> {
  return (ev.payload ?? {}) as Record<string, unknown>;
}

/** The tape lines and counter increments a batch of events produces. */
export function foldTapeAndTelemetry(
  events: readonly RunEvent[],
  nextTapeId: () => number,
): { entries: TapeEntry[]; delta: Telemetry } {
  const entries: TapeEntry[] = [];
  const delta: Telemetry = { ...NO_TELEMETRY };
  const log = (
    at: number,
    phase: string,
    text: string,
    tone: TapeEntry["tone"] = "default",
    figure?: string,
  ): void => {
    entries.push({ id: nextTapeId(), at, phase, text, tone, figure });
  };

  for (const ev of events) {
    const payload = payloadOf(ev);
    const at = typeof ev.ts === "number" ? ev.ts * 1000 : Date.now();

    if (ev.type === "run.started") {
      log(at, "run", "started", "muted");
    } else if (ev.type === "message.created") {
      delta.tokensIn += num(payload, "tokens_in");
      delta.tokensOut += num(payload, "tokens_out");
      delta.llmMs += num(payload, "latency_ms");
      const msgRole = str(payload, "role") ?? "";
      const calls = payload["tool_calls"];
      if (msgRole === "assistant") {
        delta.llmCalls += 1;
        if (Array.isArray(calls) && calls.length > 0) {
          const names = calls
            .map((c) =>
              typeof c === "object" && c !== null
                ? (str(c as Record<string, unknown>, "name") ?? "?")
                : "?",
            )
            .join(", ");
          log(at, "llm", `requests ${names}`, "accent");
        } else {
          log(at, "llm", preview(str(payload, "content") ?? ""), "default");
        }
      } else if (msgRole === "tool") {
        log(at, "result", preview(str(payload, "content") ?? ""), "muted");
      }
    } else if (ev.type === "tool.called") {
      delta.toolCalls += 1;
      const tool = str(payload, "tool") ?? "tool";
      const args = payload["arguments"];
      log(
        at,
        "tool",
        `${tool}(${args === undefined ? "" : preview(JSON.stringify(args), 48)})`,
        "accent",
      );
    } else if (ev.type === "tool.completed") {
      const tool = str(payload, "tool") ?? "tool";
      const ok = payload["ok"] !== false;
      delta.toolMs += num(payload, "latency_ms");
      log(
        at,
        "tool",
        `${tool} ${ok ? "ok" : "failed"}`,
        ok ? "muted" : "danger",
        duration(num(payload, "latency_ms")),
      );
    } else if (ev.type === "run.completed") {
      log(at, "run", "completed", "default", `${num(payload, "tokens_out")} tok`);
    } else if (ev.type === "run.failed") {
      log(at, "run", str(payload, "error") ?? "failed", "danger");
    } else if (ev.type === "run.cancelled") {
      log(at, "run", "cancelled", "muted");
    }
  }

  return { entries, delta };
}

export function addTelemetry(prev: Telemetry, delta: Telemetry): Telemetry {
  return {
    tokensIn: prev.tokensIn + delta.tokensIn,
    tokensOut: prev.tokensOut + delta.tokensOut,
    llmCalls: prev.llmCalls + delta.llmCalls,
    toolCalls: prev.toolCalls + delta.toolCalls,
    toolMs: prev.toolMs + delta.toolMs,
    llmMs: prev.llmMs + delta.llmMs,
  };
}

export interface TurnUpdate {
  /** Applied to the pending assistant turn; null when the event doesn't touch it. */
  patch: ((t: Turn) => Turn) | null;
  /** The run reached a terminal state with this event. */
  terminal: boolean;
}

const NO_UPDATE: TurnUpdate = { patch: null, terminal: false };

/**
 * What one event does to the pending assistant turn. Tool keys are drawn
 * here, at call time, never inside the returned updater: React may replay
 * an updater (StrictMode), and a key must not change between replays.
 */
export function turnUpdateFor(
  ev: RunEvent,
  nextToolKey: () => number,
): TurnUpdate {
  const payload = payloadOf(ev);

  if (ev.type === "message.delta") {
    const d = typeof payload.delta === "string" ? payload.delta : "";
    if (!d) return NO_UPDATE;
    return {
      patch: (t) => ({ ...t, content: t.content + d, activity: null }),
      terminal: false,
    };
  }

  if (ev.type === "message.created") {
    const msgRole = str(payload, "role");
    const toolCalls = payload.tool_calls;
    if (msgRole === "assistant" && Array.isArray(toolCalls) && toolCalls.length > 0) {
      // A step that produced tool calls isn't the final answer — its
      // streamed preamble text (if any) doesn't belong in the reply. Its
      // calls are recorded so the readouts can show what was asked.
      const requested: ToolCallRecord[] = toolCalls
        .filter((c): c is Record<string, unknown> => typeof c === "object" && c !== null)
        .map((c) => ({
          key: nextToolKey(),
          callId: str(c, "id"),
          name: str(c, "name") ?? "tool",
          args: c["arguments"],
          state: "requested",
          result: null,
          ms: null,
        }));
      return {
        patch: (t) => ({
          ...t,
          content: "",
          tools: [...(t.tools ?? []), ...requested],
        }),
        terminal: false,
      };
    }
    if (msgRole === "tool") {
      const callId = str(payload, "tool_call_id");
      const content = typeof payload.content === "string" ? payload.content : "";
      return {
        patch: (t) => {
          const tools = [...(t.tools ?? [])];
          let i = callId === null ? -1 : tools.findIndex((r) => r.callId === callId);
          if (i === -1) i = tools.findIndex((r) => r.result === null);
          const hit = tools[i];
          if (hit !== undefined) tools[i] = { ...hit, result: content };
          return { ...t, tools };
        },
        terminal: false,
      };
    }
    return NO_UPDATE;
  }

  if (ev.type === "tool.called") {
    const toolName = str(payload, "tool") ?? "tool";
    const label = TOOL_LABELS[toolName] ?? toolName;
    const fallbackKey = nextToolKey();
    return {
      patch: (t) => {
        const tools = [...(t.tools ?? [])];
        const i = tools.findIndex(
          (r) => r.name === toolName && r.state === "requested",
        );
        const hit = tools[i];
        if (hit !== undefined) {
          tools[i] = { ...hit, state: "running" };
        } else {
          tools.push({
            key: fallbackKey,
            callId: null,
            name: toolName,
            args: payload["arguments"],
            state: "running",
            result: null,
            ms: null,
          });
        }
        return { ...t, tools, activity: `Using ${label}` };
      },
      terminal: false,
    };
  }

  if (ev.type === "tool.completed") {
    const toolName = str(payload, "tool") ?? "tool";
    const ok = payload["ok"] !== false;
    const ms = num(payload, "latency_ms");
    return {
      patch: (t) => {
        const tools = [...(t.tools ?? [])];
        // Results are persisted before tool.completed fires, so prefer the
        // call that already has its result; fall back to any open call.
        const open = (r: ToolCallRecord): boolean =>
          r.name === toolName && (r.state === "running" || r.state === "requested");
        let i = tools.findIndex((r) => open(r) && r.result !== null);
        if (i === -1) i = tools.findIndex(open);
        const hit = tools[i];
        if (hit !== undefined) tools[i] = { ...hit, state: ok ? "ok" : "failed", ms };
        return { ...t, tools, activity: null };
      },
      terminal: false,
    };
  }

  if (ev.type === "run.completed") {
    const output = typeof payload.output === "string" ? payload.output : "";
    const tokensOut =
      typeof payload.tokens_out === "number" ? payload.tokens_out : undefined;
    return {
      patch: (t) => ({
        ...t,
        status: MODEL_ERROR.test(output) ? "error" : undefined,
        content: output || t.content || "(The agent finished without writing a reply.)",
        tokensOut,
        activity: null,
      }),
      terminal: true,
    };
  }

  if (ev.type === "run.failed") {
    const err = typeof payload.error === "string" ? payload.error : "run failed";
    return {
      patch: (t) => ({ ...t, status: "error", content: err, activity: null }),
      terminal: true,
    };
  }

  if (ev.type === "run.cancelled") {
    return {
      patch: (t) => ({ ...t, status: "stopped", activity: null }),
      terminal: true,
    };
  }

  return NO_UPDATE;
}
