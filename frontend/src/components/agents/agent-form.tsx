"use client";

import * as React from "react";

import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import type {
  AgentCreateInput,
  AgentRead,
  DraftAgentResult,
  ToolDescriptor,
} from "@/lib/api/types";

export const TOOL_LABELS: Record<string, string> = {
  web_search: "Web search",
  http_fetch: "Fetch a web page / API",
  file_read: "Read files",
  file_write: "Write files",
  python_exec: "Run Python code",
  sql_query: "Query the database",
  mcp: "External tool (MCP)",
};

export interface AgentFormState {
  name: string;
  role: string;
  goals: string;
  instructions: string;
  tools: string[];
  memoryConfigJson: string;
  llmConfigJson: string;
}

export function blankFormState(): AgentFormState {
  return {
    name: "",
    role: "",
    goals: "",
    instructions: "",
    tools: [],
    memoryConfigJson: "{}",
    llmConfigJson: "{}",
  };
}

export function formStateFromAgent(a: AgentRead): AgentFormState {
  return {
    name: a.name,
    role: a.role,
    goals: a.goals,
    instructions: a.instructions,
    tools: [...a.tools],
    memoryConfigJson: JSON.stringify(a.memory_config ?? {}, null, 2),
    llmConfigJson: JSON.stringify(a.llm_config ?? {}, null, 2),
  };
}

export function formStateFromDraft(d: DraftAgentResult): AgentFormState {
  return {
    name: d.name,
    role: d.role,
    goals: d.goals,
    instructions: d.instructions,
    tools: [...d.tools],
    memoryConfigJson: "{}",
    llmConfigJson: JSON.stringify(d.llm_config ?? {}, null, 2),
  };
}

interface ToFormPayloadResult {
  payload?: AgentCreateInput;
  error?: string;
}

/**
 * Validates the form, returning either a backend-ready payload or a
 * human-readable error pointing at the first thing that went wrong. Keeps
 * the JSON config strings out of state until the user actually submits — the
 * happy path of typing JSON into a textarea is always going to spend time
 * unparseable.
 */
export function toFormPayload(s: AgentFormState): ToFormPayloadResult {
  const name = s.name.trim();
  const role = s.role.trim();
  if (!name) return { error: "Name is required." };
  if (!role) return { error: "Role is required." };
  let memory_config: Record<string, unknown>;
  let llm_config: Record<string, unknown>;
  try {
    const parsed = JSON.parse(s.memoryConfigJson || "{}") as unknown;
    if (parsed === null || typeof parsed !== "object" || Array.isArray(parsed)) {
      return { error: "Memory config must be a JSON object." };
    }
    memory_config = parsed as Record<string, unknown>;
  } catch (e) {
    return { error: `Memory config is not valid JSON: ${(e as Error).message}` };
  }
  try {
    const parsed = JSON.parse(s.llmConfigJson || "{}") as unknown;
    if (parsed === null || typeof parsed !== "object" || Array.isArray(parsed)) {
      return { error: "LLM config must be a JSON object." };
    }
    llm_config = parsed as Record<string, unknown>;
  } catch (e) {
    return { error: `LLM config is not valid JSON: ${(e as Error).message}` };
  }
  return {
    payload: {
      name,
      role,
      goals: s.goals,
      instructions: s.instructions,
      tools: [...s.tools],
      memory_config,
      llm_config,
    },
  };
}

interface AgentFormProps {
  value: AgentFormState;
  onChange: (next: AgentFormState) => void;
  tools: ToolDescriptor[];
  toolsLoading?: boolean;
}

export function AgentForm({
  value,
  onChange,
  tools,
  toolsLoading,
}: AgentFormProps): React.ReactElement {
  const setField = <K extends keyof AgentFormState>(
    key: K,
    next: AgentFormState[K],
  ): void => {
    onChange({ ...value, [key]: next });
  };

  const toggleTool = (name: string, checked: boolean): void => {
    const set = new Set(value.tools);
    if (checked) set.add(name);
    else set.delete(name);
    onChange({ ...value, tools: [...set] });
  };

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
      <div className="space-y-1">
        <Label htmlFor="agent-name">Name</Label>
        <Input
          id="agent-name"
          value={value.name}
          onChange={(e) => setField("name", e.target.value)}
          placeholder="ResearchAgent"
          maxLength={120}
        />
      </div>
      <div className="space-y-1">
        <Label htmlFor="agent-role">Role</Label>
        <Textarea
          id="agent-role"
          rows={2}
          value={value.role}
          onChange={(e) => setField("role", e.target.value)}
          placeholder="research and summarise"
          maxLength={200}
        />
      </div>
      <div className="space-y-1 md:col-span-2">
        <Label htmlFor="agent-goals">Goals</Label>
        <Textarea
          id="agent-goals"
          rows={2}
          value={value.goals}
          onChange={(e) => setField("goals", e.target.value)}
        />
      </div>
      <div className="space-y-1 md:col-span-2">
        <Label htmlFor="agent-instructions">Instructions</Label>
        <Textarea
          id="agent-instructions"
          rows={3}
          value={value.instructions}
          onChange={(e) => setField("instructions", e.target.value)}
        />
      </div>

      <div className="space-y-2 md:col-span-2">
        <Label>Tools</Label>
        {toolsLoading ? (
          <div className="text-xs text-muted">loading…</div>
        ) : tools.length === 0 ? (
          <div className="text-xs text-muted">no tools registered</div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
            {tools.map((t) => {
              const id = `tool-${t.name}`;
              const checked = value.tools.includes(t.name);
              const label = TOOL_LABELS[t.name] ?? t.name;
              return (
                <label
                  key={t.name}
                  htmlFor={id}
                  className="flex items-start gap-2 text-sm cursor-pointer select-none rounded-md border border-transparent p-2 hover:border-border"
                >
                  <Checkbox
                    id={id}
                    checked={checked}
                    onCheckedChange={(state) => toggleTool(t.name, state === true)}
                    className="mt-0.5"
                  />
                  <span className="flex flex-col">
                    <span className="font-medium">{label}</span>
                    <span className="text-xs text-muted">{t.description}</span>
                  </span>
                </label>
              );
            })}
          </div>
        )}
      </div>

      <div className="space-y-3 md:col-span-2">
        <Label>AI settings</Label>
        <LlmSettings
          json={value.llmConfigJson}
          onChange={(next) => setField("llmConfigJson", next)}
        />
      </div>

      <div className="space-y-3 md:col-span-2">
        <Label>Memory</Label>
        <MemorySettings
          json={value.memoryConfigJson}
          onChange={(next) => setField("memoryConfigJson", next)}
        />
      </div>

      <details className="md:col-span-2 mt-2">
        <summary className="text-xs text-muted cursor-pointer hover:text-foreground">
          advanced: raw memory + LLM config (JSON)
        </summary>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mt-3">
          <div className="space-y-1">
            <Label htmlFor="agent-memory">Memory config</Label>
            <Textarea
              id="agent-memory"
              rows={4}
              className="font-mono text-xs"
              value={value.memoryConfigJson}
              onChange={(e) => setField("memoryConfigJson", e.target.value)}
            />
          </div>
          <div className="space-y-1">
            <Label htmlFor="agent-llm">LLM config</Label>
            <Textarea
              id="agent-llm"
              rows={4}
              className="font-mono text-xs"
              value={value.llmConfigJson}
              onChange={(e) => setField("llmConfigJson", e.target.value)}
            />
          </div>
        </div>
      </details>
    </div>
  );
}

const PROVIDER_OPTIONS: { value: string; label: string }[] = [
  { value: "", label: "Platform default" },
  { value: "ollama", label: "Ollama (local)" },
  { value: "openrouter", label: "OpenRouter (free tier)" },
  { value: "anthropic", label: "Anthropic" },
  { value: "openai", label: "OpenAI" },
  { value: "gemini", label: "Gemini" },
  { value: "groq", label: "Groq" },
];

interface ParsedLlmConfig {
  provider: string;
  model: string;
  temperature: number;
  rest: Record<string, unknown>;
}

function parseLlmConfig(json: string): ParsedLlmConfig {
  let obj: Record<string, unknown> = {};
  try {
    const parsed = JSON.parse(json || "{}") as unknown;
    if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
      obj = parsed as Record<string, unknown>;
    }
  } catch {
    // Invalid JSON (e.g. mid-edit in the raw textarea) — fall back to defaults
    // rather than crashing the structured controls.
  }
  // max_tokens is intentionally not user-configurable — the platform caps
  // it server-side (MAX_TOKENS_CEILING). If an old config already has it
  // set, leave it untouched in `rest` rather than surfacing a control.
  const { provider, model, temperature, ...rest } = obj;
  return {
    provider: typeof provider === "string" ? provider : "",
    model: typeof model === "string" ? model : "",
    temperature: typeof temperature === "number" ? temperature : 0.4,
    rest,
  };
}

interface ParsedMemoryConfig {
  enabled: boolean;
  k: number | null;
  rest: Record<string, unknown>;
}

function parseMemoryConfig(json: string): ParsedMemoryConfig {
  let obj: Record<string, unknown> = {};
  try {
    const parsed = JSON.parse(json || "{}") as unknown;
    if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
      obj = parsed as Record<string, unknown>;
    }
  } catch {
    // Invalid JSON mid-edit — fall back to defaults rather than crashing.
  }
  const { enabled, k, ...rest } = obj;
  return {
    enabled: enabled === true,
    k: typeof k === "number" ? k : null,
    rest,
  };
}

function MemorySettings({
  json,
  onChange,
}: {
  json: string;
  onChange: (next: string) => void;
}): React.ReactElement {
  const cfg = parseMemoryConfig(json);

  const setEnabled = (enabled: boolean): void => {
    const next: Record<string, unknown> = { ...cfg.rest };
    if (enabled) {
      next.enabled = true;
      if (cfg.k !== null) next.k = cfg.k;
    }
    onChange(JSON.stringify(next, null, 2));
  };

  return (
    <div className="space-y-2 rounded-md border p-3">
      <label
        htmlFor="agent-memory-enabled"
        className="flex items-start gap-2 text-sm cursor-pointer select-none"
      >
        <Checkbox
          id="agent-memory-enabled"
          checked={cfg.enabled}
          onCheckedChange={(state) => setEnabled(state === true)}
          className="mt-0.5"
        />
        <span className="flex flex-col">
          <span className="font-medium">Remember past conversations</span>
          <span className="text-xs text-muted">
            When on, this agent recalls relevant past exchanges before each
            reply and saves new ones after. Off by default — no extra cost
            until enabled.
          </span>
        </span>
      </label>
    </div>
  );
}

function LlmSettings({
  json,
  onChange,
}: {
  json: string;
  onChange: (next: string) => void;
}): React.ReactElement {
  const cfg = parseLlmConfig(json);

  const update = (patch: Partial<Pick<ParsedLlmConfig, "provider" | "model" | "temperature">>): void => {
    const next: Record<string, unknown> = { ...cfg.rest };
    const merged = { ...cfg, ...patch };
    if (merged.provider) next.provider = merged.provider;
    if (merged.model.trim()) next.model = merged.model.trim();
    next.temperature = merged.temperature;
    onChange(JSON.stringify(next, null, 2));
  };

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-4 rounded-md border p-3">
      <div className="space-y-1">
        <Label htmlFor="agent-llm-provider">Provider</Label>
        <select
          id="agent-llm-provider"
          className="w-full rounded-md border bg-background px-2 py-1.5 text-sm"
          value={cfg.provider}
          onChange={(e) => update({ provider: e.target.value })}
        >
          {PROVIDER_OPTIONS.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
        <p className="text-xs text-muted">Which AI service answers for this agent.</p>
      </div>
      <div className="space-y-1">
        <Label htmlFor="agent-llm-model">Model (optional)</Label>
        <Input
          id="agent-llm-model"
          value={cfg.model}
          onChange={(e) => update({ model: e.target.value })}
          placeholder="leave blank for the provider's default"
        />
      </div>
      <div className="space-y-1">
        <Label htmlFor="agent-llm-temperature">
          Creativity ({cfg.temperature.toFixed(2)})
        </Label>
        <input
          id="agent-llm-temperature"
          type="range"
          min={0}
          max={1}
          step={0.05}
          value={cfg.temperature}
          onChange={(e) => update({ temperature: Number(e.target.value) })}
          className="w-full"
        />
        <p className="text-xs text-muted">Lower = precise and consistent. Higher = varied and creative.</p>
      </div>
    </div>
  );
}
