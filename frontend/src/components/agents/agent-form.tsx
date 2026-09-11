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
    if (
      parsed === null ||
      typeof parsed !== "object" ||
      Array.isArray(parsed)
    ) {
      return { error: "Memory config must be a JSON object." };
    }
    memory_config = parsed as Record<string, unknown>;
  } catch (e) {
    return {
      error: `Memory config is not valid JSON: ${(e as Error).message}`,
    };
  }
  try {
    const parsed = JSON.parse(s.llmConfigJson || "{}") as unknown;
    if (
      parsed === null ||
      typeof parsed !== "object" ||
      Array.isArray(parsed)
    ) {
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
    <div className="space-y-3">
      <div className="divide-y divide-faint border border-faint bg-elevated">
        <Field id="agent-name" label="name">
          <Input
            id="agent-name"
            value={value.name}
            onChange={(e) => setField("name", e.target.value)}
            placeholder="ResearchAgent"
            maxLength={120}
          />
        </Field>

        <Field id="agent-role" label="role">
          <Textarea
            id="agent-role"
            rows={2}
            value={value.role}
            onChange={(e) => setField("role", e.target.value)}
            placeholder="research and summarise"
            maxLength={200}
          />
        </Field>

        <Field id="agent-goals" label="goals">
          <Textarea
            id="agent-goals"
            rows={2}
            value={value.goals}
            onChange={(e) => setField("goals", e.target.value)}
            placeholder="what this agent is for"
          />
        </Field>

        <Field id="agent-instructions" label="instructions">
          <Textarea
            id="agent-instructions"
            rows={3}
            value={value.instructions}
            onChange={(e) => setField("instructions", e.target.value)}
            placeholder="how it should behave, what to avoid"
          />
        </Field>

        <Field
          label="tools"
          meta={
            tools.length === 0
              ? undefined
              : `${value.tools.length}/${tools.length}`
          }
        >
          {toolsLoading ? (
            <p className="font-mono text-[11px] text-metadata">loading</p>
          ) : tools.length === 0 ? (
            <p className="font-mono text-[11px] text-metadata">
              no tools registered
            </p>
          ) : (
            <div className="grid grid-cols-1 gap-px border border-faint bg-faint/40 sm:grid-cols-2">
              {tools.map((t) => {
                const id = `tool-${t.name}`;
                const checked = value.tools.includes(t.name);
                const label = TOOL_LABELS[t.name] ?? t.name;
                return (
                  <label
                    key={t.name}
                    htmlFor={id}
                    data-tool={t.name}
                    className="flex cursor-pointer select-none items-start gap-2 bg-elevated px-2 py-1.5 hover:bg-hover"
                  >
                    <Checkbox
                      id={id}
                      checked={checked}
                      onCheckedChange={(state) =>
                        toggleTool(t.name, state === true)
                      }
                      className="mt-0.5"
                    />
                    <span className="flex min-w-0 flex-col">
                      <span className="font-mono text-[11px] text-foreground">
                        {label}
                      </span>
                      <span className="text-[11px] leading-snug text-metadata">
                        {t.description}
                      </span>
                    </span>
                  </label>
                );
              })}
            </div>
          )}
        </Field>

        <Field label="ai">
          <LlmSettings
            json={value.llmConfigJson}
            onChange={(next) => setField("llmConfigJson", next)}
          />
        </Field>

        <Field label="memory">
          <MemorySettings
            json={value.memoryConfigJson}
            onChange={(next) => setField("memoryConfigJson", next)}
          />
        </Field>
      </div>

      <details>
        <summary className="cursor-pointer select-none font-mono text-[10px] uppercase tracking-[0.1em] text-metadata hover:text-foreground">
          advanced: raw memory + LLM config (JSON)
        </summary>
        <div className="mt-3 grid grid-cols-1 gap-4 md:grid-cols-2">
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

/**
 * One row of the properties inspector: name on the left, control on the right.
 *
 * The form used to be a two-column grid of stacked label-above-input blocks,
 * which inside a 640px dialog gave every field about 280px and put the labels
 * on four different horizontal positions. A label column fixes the labels on
 * one axis and gives the controls the full remaining width, which is what a
 * settings surface wants — and it matches the readout rows the rest of the app
 * reports with.
 *
 * `id` is omitted for groups that have no single control (tools, ai, memory);
 * a `<label>` pointing at nothing is worse for a screen reader than a heading.
 */
function Field({
  id,
  label,
  meta,
  children,
}: {
  id?: string;
  label: string;
  meta?: string;
  children: React.ReactNode;
}): React.ReactElement {
  const heading = (
    <span className="font-mono text-[10px] uppercase tracking-[0.08em] text-metadata">
      {label}
    </span>
  );
  return (
    <div
      data-field={label}
      className="flex flex-col gap-1.5 px-3 py-2.5 sm:flex-row sm:gap-3"
    >
      <div className="flex shrink-0 items-baseline gap-2 pt-1.5 sm:w-24 sm:flex-col sm:gap-0.5">
        {id === undefined ? heading : <Label htmlFor={id}>{heading}</Label>}
        {meta !== undefined ? (
          <span className="font-mono text-[10px] tabular-nums text-metadata">
            {meta}
          </span>
        ) : null}
      </div>
      <div className="min-w-0 flex-1">{children}</div>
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
    <div className="space-y-2 border border-faint p-3">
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
            reply and saves new ones after. Off by default — no extra cost until
            enabled.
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

  const update = (
    patch: Partial<Pick<ParsedLlmConfig, "provider" | "model" | "temperature">>,
  ): void => {
    const next: Record<string, unknown> = { ...cfg.rest };
    const merged = { ...cfg, ...patch };
    if (merged.provider) next.provider = merged.provider;
    if (merged.model.trim()) next.model = merged.model.trim();
    next.temperature = merged.temperature;
    onChange(JSON.stringify(next, null, 2));
  };

  return (
    <div className="grid grid-cols-1 gap-4 border border-faint p-3 md:grid-cols-2">
      <div className="space-y-1">
        <Label htmlFor="agent-llm-provider">Provider</Label>
        <select
          id="agent-llm-provider"
          className="w-full border bg-background px-2 py-1.5 text-sm"
          value={cfg.provider}
          onChange={(e) => update({ provider: e.target.value })}
        >
          {PROVIDER_OPTIONS.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
        <p className="text-xs text-muted">
          Which AI service answers for this agent.
        </p>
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
        <p className="text-xs text-muted">
          Lower = precise and consistent. Higher = varied and creative.
        </p>
      </div>
    </div>
  );
}
