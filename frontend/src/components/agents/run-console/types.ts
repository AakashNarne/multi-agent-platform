import type { AgentRead, AgentTemplate } from "@/lib/api/types";

/** Chat with a saved agent, or try a pre-built template without installing it. */
export type ConsoleSubject =
  | { kind: "agent"; agent: AgentRead }
  | { kind: "template"; template: AgentTemplate };

export interface RunConsoleProps {
  subject: ConsoleSubject | null;
  onClose: () => void;
}

export type ToolState = "requested" | "running" | "ok" | "failed";

export interface ToolCallRecord {
  key: number;
  callId: string | null;
  name: string;
  args: unknown;
  state: ToolState;
  result: string | null;
  ms: number | null;
}

export interface Turn {
  id: number;
  role: "user" | "assistant";
  content: string;
  /** Epoch ms, for the turn's time stamp. */
  at: number;
  status?: "pending" | "error" | "stopped";
  tokensOut?: number;
  /** What the agent is doing right now, e.g. "Using Web search" — cleared
   * once real reply text starts streaming. */
  activity?: string | null;
  /** Tool calls the agent made while producing this turn. */
  tools?: ToolCallRecord[];
}

export interface TapeEntry {
  id: number;
  at: number;
  phase: string;
  text: string;
  tone: "default" | "muted" | "accent" | "danger";
  figure?: string;
}

export interface Telemetry {
  tokensIn: number;
  tokensOut: number;
  llmCalls: number;
  toolCalls: number;
  toolMs: number;
  llmMs: number;
}

export const NO_TELEMETRY: Telemetry = {
  tokensIn: 0,
  tokensOut: 0,
  llmCalls: 0,
  toolCalls: 0,
  toolMs: 0,
  llmMs: 0,
};

/** Live progress figures for the pending turn's status line. */
export interface LiveFigures {
  elapsedMs: number;
  step: number;
}
