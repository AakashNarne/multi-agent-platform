import type { RunEvent } from "@/lib/api/types";

/** How a tape row for this event should read: failures in rust, skips muted. */
export type EventTone = "default" | "muted" | "danger";

export function eventTone(type: string): EventTone {
  if (type.endsWith(".failed")) return "danger";
  if (type.endsWith(".skipped") || type.endsWith(".cancelled")) return "muted";
  return "default";
}

/** The last segment of an event type, in words: `workflow.node.started` reads "started". */
export function eventPhase(type: string): string {
  const last = type.split(".").slice(-1)[0] ?? type;
  return last.replace(/_/g, " ");
}

/**
 * Turns a raw run event into a decision-log line: what happened and, where
 * the backend supplies it (node skip/failure), why — rather than a JSON dump
 * the user has to parse themselves.
 */
export function describeEvent(e: RunEvent): string {
  const p = e.payload ?? {};
  const nodeId = typeof p.node_id === "string" ? p.node_id : null;
  switch (e.type) {
    case "workflow.node.started":
      return nodeId
        ? `Step '${nodeId}' started${typeof p.input === "string" ? ` with: ${p.input.slice(0, 100)}` : ""}`
        : "A step started";
    case "workflow.node.completed":
      return nodeId ? `Step '${nodeId}' finished` : "A step finished";
    case "workflow.node.skipped":
      return nodeId
        ? `Step '${nodeId}' was skipped: ${typeof p.reason === "string" ? p.reason : "its condition wasn’t met"}`
        : "A step was skipped";
    case "workflow.node.failed":
      return nodeId
        ? `Step '${nodeId}' failed: ${typeof p.error === "string" ? plainError(p.error).summary : "no reason was given"}`
        : "A step failed";
    case "run.started":
      return "Run started";
    case "run.completed":
      return "Run completed";
    case "run.failed":
      return typeof p.error === "string" ? `Run failed: ${plainError(p.error).summary}` : "Run failed";
    case "run.cancelled":
      return "Run was stopped";
    default: {
      const text =
        typeof p.text === "string" ? p.text : typeof p.content === "string" ? p.content : null;
      if (text !== null) return text.slice(0, 180);
      return Object.keys(p).length === 0
        ? e.type.replace(/[._]/g, " ")
        : JSON.stringify(p).slice(0, 180);
    }
  }
}

/**
 * A run error in plain English: what went wrong and what to do about it. The
 * raw message is shown beside it, because whoever fixes it may need it.
 */
export function plainError(raw: string): { summary: string; fix: string } {
  const s = raw.toLowerCase();
  if (/(api[_ ]?key|unauthori[sz]ed|\b401\b|authentication|x-api-key)/.test(s)) {
    return {
      summary: "The model provider rejected the API key",
      fix: "Check the key in Settings, then run it again.",
    };
  }
  if (/(rate.?limit|\b429\b|quota|too many requests)/.test(s)) {
    return {
      summary: "The model provider is limiting requests right now",
      fix: "Wait a minute and run it again, or switch to another model.",
    };
  }
  if (/(timed? ?out|timeout|deadline)/.test(s)) {
    return {
      summary: "A step took too long and was stopped",
      fix: "Run it again. If it keeps happening, give the agent a smaller task.",
    };
  }
  if (/(connection refused|connecterror|name or service not known|network|unreachable|getaddrinfo)/.test(s)) {
    return {
      summary: "Couldn’t reach a service the run depends on",
      fix: "Check your internet connection and that the local engine is running, then try again.",
    };
  }
  if (/cancel/.test(s)) {
    return {
      summary: "The run was stopped before it finished",
      fix: "Start it again whenever you’re ready.",
    };
  }
  if (/(context length|too many tokens|maximum context|token limit)/.test(s)) {
    return {
      summary: "The conversation got too long for the model",
      fix: "Shorten the input, or pick a model with a larger context window.",
    };
  }
  if (/(not found|\b404\b|does not exist|no such)/.test(s)) {
    return {
      summary: "Something the run needed no longer exists",
      fix: "It may have been deleted or renamed. Check the agent or workflow, then run it again.",
    };
  }
  return {
    summary: "The run stopped with an error",
    fix: "Below is what the engine reported. Run it again, and if it repeats, check the agent’s settings.",
  };
}
