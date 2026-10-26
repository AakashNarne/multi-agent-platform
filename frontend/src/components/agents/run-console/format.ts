import type * as React from "react";

import { type Status } from "@/components/runs/run-status";
import type { RunRead } from "@/lib/api/types";

/** Plain-English names for tool ids, for the live line and hover titles. */
export const TOOL_LABELS: Record<string, string> = {
  web_search: "Web search",
  http_fetch: "Fetch a web page",
  file_read: "Read files",
  file_write: "Write files",
  python_exec: "Run Python code",
  sql_query: "Query the database",
  mcp: "External tool",
  mcp_call: "External tool",
};

export function clock(ms: number): string {
  return new Date(ms).toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  });
}

/** mm:ss — the tape's time gutter is narrower than the transcript's. */
export function shortClock(ms: number): string {
  return new Date(ms).toLocaleTimeString([], {
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
  });
}

export function runClock(iso: string): string {
  const d = new Date(iso);
  const today = new Date();
  const sameDay = d.toDateString() === today.toDateString();
  return sameDay
    ? clock(d.getTime())
    : d.toLocaleDateString([], { day: "numeric", month: "short" });
}

export function str(source: Record<string, unknown>, key: string): string | null {
  const v = source[key];
  return typeof v === "string" && v !== "" ? v : null;
}

export function num(source: Record<string, unknown>, key: string): number {
  const v = source[key];
  return typeof v === "number" ? v : 0;
}

export function preview(text: string, max = 72): string {
  const flat = text.replace(/\s+/g, " ").trim();
  return flat.length > max ? `${flat.slice(0, max)}…` : flat;
}

export function duration(ms: number): string {
  if (ms < 1000) return `${Math.round(ms)}ms`;
  if (ms < 60_000) return `${(ms / 1000).toFixed(1)}s`;
  const m = Math.floor(ms / 60_000);
  const sec = Math.round((ms % 60_000) / 1000);
  return `${m}m ${String(sec).padStart(2, "0")}s`;
}

export function count(n: number): string {
  return n.toLocaleString();
}

/** One-line summary of a tool call's arguments: the values, not the JSON. */
export function argsSummary(args: unknown): string {
  if (args === undefined || args === null) return "";
  if (typeof args !== "object") return preview(String(args), 80);
  const values = Object.values(args as Record<string, unknown>).map((v) =>
    typeof v === "string" ? v : JSON.stringify(v),
  );
  return preview(values.join(" · "), 80);
}

export function prettyArgs(args: unknown): string {
  if (args === undefined) return "(none)";
  try {
    return JSON.stringify(args, null, 2);
  } catch {
    return String(args);
  }
}

export function idStyle(color: string): React.CSSProperties {
  return { ["--id" as string]: color } as React.CSSProperties;
}

/** The runtime reports a provider failure as a *completed* run whose output
 * is "[openai error] …". That is not a reply, so it is shown as an error. */
export const MODEL_ERROR = /^\s*\[[a-z0-9_ -]+ error\]/i;

/**
 * Turn a raw server/transport error into something a person can act on.
 * The raw text is still shown, folded, for anyone who needs it.
 */
export function describeError(raw: string): { title: string; advice: string } {
  if (/already has a run in progress|agent_busy|\b409\b/i.test(raw)) {
    return {
      title: "This agent is already busy",
      advice:
        "It is still working on an earlier request — perhaps a scheduled run or another window. Wait for that run to finish, or stop it on the Runs page, then send again.",
    };
  }
  if (/not currently executing|not_cancellable|cannot be cancel/i.test(raw)) {
    return {
      title: "This run can't be stopped from here",
      advice:
        "It was started before the server last restarted, so it will finish or time out on its own. You can send a new message once it does.",
    };
  }
  if (MODEL_ERROR.test(raw) || /connection error|model not found/i.test(raw)) {
    return {
      title: "Couldn't reach the AI model",
      advice:
        "The agent's model provider didn't answer. Check that your model is running (for a local model, that Ollama is open and has the model downloaded), then try again.",
    };
  }
  if (/failed to fetch|networkerror|load failed|econnrefused|network/i.test(raw)) {
    return {
      title: "Couldn't reach the app's server",
      advice:
        "The local backend isn't answering. Check that it is running, then try again.",
    };
  }
  if (/time ?out|timed out/i.test(raw)) {
    return {
      title: "The agent took too long",
      advice:
        "The model or one of its tools didn't answer in time. Try again, or ask for something smaller.",
    };
  }
  return {
    title: "The agent couldn't finish this reply",
    advice:
      "Try again. If it keeps happening, open the run under Earlier runs to see which step went wrong.",
  };
}

export function runStatus(r: RunRead): Status {
  switch (r.status) {
    case "completed":
      return "ok";
    case "failed":
      return "failed";
    case "running":
      return "running";
    case "cancelled":
      return "cancelled";
    default:
      return "queued";
  }
}

/** Starter prompts that fit what this agent can actually do. */
export function suggestionsFor(tools: string[]): string[] {
  const out: string[] = [];
  if (tools.includes("http_fetch")) out.push("Summarise https://example.com");
  if (tools.includes("web_search"))
    out.push("Search the web for this week's AI news and summarise it");
  out.push("What can you help me with?");
  return out.slice(0, 3);
}

/** The console's one-word state, as the rail and the live region say it. */
export function liveWordFor(status: Status): string {
  return status === "running"
    ? "Working"
    : status === "failed"
      ? "Didn't finish"
      : status === "cancelled"
        ? "Stopped"
        : status === "ok"
          ? "Finished"
          : "No run yet";
}
