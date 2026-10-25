"use client";

import * as React from "react";

import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import type {
  AgentCreateInput,
  AgentRead,
  DraftAgentResult,
  ToolDescriptor,
} from "@/lib/api/types";

import styles from "./agent-form.module.css";

export const TOOL_LABELS: Record<string, string> = {
  web_search: "Web search",
  http_fetch: "Fetch a web page / API",
  file_read: "Read files",
  file_write: "Write files",
  python_exec: "Run Python code",
  sql_query: "Query the database",
  mcp: "External tool (MCP)",
  mcp_call: "External tool (MCP)",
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

function parseObject(json: string): Record<string, unknown> | string {
  try {
    const parsed = JSON.parse(json || "{}") as unknown;
    if (
      parsed === null ||
      typeof parsed !== "object" ||
      Array.isArray(parsed)
    ) {
      return "it must be a JSON object, wrapped in { }";
    }
    return parsed as Record<string, unknown>;
  } catch (e) {
    return (e as Error).message;
  }
}

/**
 * Validates the form, returning either a backend-ready payload or a
 * plain-English error naming the first problem and how to fix it. The JSON
 * config strings stay as text until submit, because raw JSON spends most of
 * its editing life unparseable.
 */
export function toFormPayload(s: AgentFormState): ToFormPayloadResult {
  const name = s.name.trim();
  const role = s.role.trim();
  if (!name)
    return { error: "Give the agent a name so you can find it later." };
  if (!role)
    return { error: "Say in a line what the agent does, in the Role field." };
  const memory = parseObject(s.memoryConfigJson);
  if (typeof memory === "string") {
    return {
      error: `The memory settings under Raw settings aren’t valid (${memory}). Fix them, or replace them with {} to start over.`,
    };
  }
  const llm = parseObject(s.llmConfigJson);
  if (typeof llm === "string") {
    return {
      error: `The AI settings under Raw settings aren’t valid (${llm}). Fix them, or replace them with {} to start over.`,
    };
  }
  return {
    payload: {
      name,
      role,
      goals: s.goals,
      instructions: s.instructions,
      tools: [...s.tools],
      memory_config: memory,
      llm_config: llm,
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
    <div className={styles.form}>
      <section className={styles.section} aria-labelledby="agent-form-about">
        <h3 id="agent-form-about" className={styles.sectionTitle}>
          What it is
        </h3>
        <Field
          id="agent-name"
          label="Name"
          hint="Short and recognisable, like Inbox Sorter."
        >
          <Input
            id="agent-name"
            value={value.name}
            onChange={(e) => setField("name", e.target.value)}
            placeholder="Research Analyst"
            maxLength={120}
          />
        </Field>
        <Field id="agent-role" label="Role" hint="One line on what it does.">
          <Textarea
            id="agent-role"
            rows={2}
            className={styles.short}
            value={value.role}
            onChange={(e) => setField("role", e.target.value)}
            placeholder="Researches a topic on the web and writes a short summary"
            maxLength={200}
          />
        </Field>
        <Field
          id="agent-goals"
          label="Goals"
          hint="Optional. What a good result looks like."
        >
          <Textarea
            id="agent-goals"
            rows={2}
            className={styles.short}
            value={value.goals}
            onChange={(e) => setField("goals", e.target.value)}
            placeholder="A five-bullet summary with a link for every claim"
          />
        </Field>
        <Field
          id="agent-instructions"
          label="Instructions"
          hint="Optional. How it should behave and what to avoid."
        >
          <Textarea
            id="agent-instructions"
            rows={4}
            value={value.instructions}
            onChange={(e) => setField("instructions", e.target.value)}
            placeholder="Prefer primary sources. Say so plainly when you can’t find an answer."
          />
        </Field>
      </section>

      <section className={styles.section} aria-labelledby="agent-form-tools">
        <div className={styles.sectionHead}>
          <h3 id="agent-form-tools" className={styles.sectionTitle}>
            Tools it may use
          </h3>
          {tools.length > 0 ? (
            <span className={styles.sectionMeta}>
              {value.tools.length} of {tools.length} chosen
            </span>
          ) : null}
        </div>
        {toolsLoading ? (
          <div className={styles.toolSkeleton} aria-label="Loading tools">
            <Skeleton />
            <Skeleton />
            <Skeleton />
          </div>
        ) : tools.length === 0 ? (
          <p className={styles.note}>
            No tools are available on this computer, so this agent can only
            think and write. Tools appear here once the local engine registers
            them.
          </p>
        ) : (
          <div className={styles.toolList}>
            {tools.map((t) => {
              const id = `tool-${t.name}`;
              const checked = value.tools.includes(t.name);
              return (
                <label
                  key={t.name}
                  htmlFor={id}
                  data-tool={t.name}
                  className={styles.toolRow}
                >
                  <Checkbox
                    id={id}
                    checked={checked}
                    onCheckedChange={(state) =>
                      toggleTool(t.name, state === true)
                    }
                  />
                  <span className={styles.toolText}>
                    <span className={styles.toolName}>
                      {TOOL_LABELS[t.name] ?? t.name}
                      <span className={styles.toolId}>{t.name}</span>
                    </span>
                    <span className={styles.toolDesc}>{t.description}</span>
                  </span>
                </label>
              );
            })}
          </div>
        )}
      </section>

      <section className={styles.section} aria-labelledby="agent-form-ai">
        <h3 id="agent-form-ai" className={styles.sectionTitle}>
          AI settings
        </h3>
        <LlmSettings
          json={value.llmConfigJson}
          onChange={(next) => setField("llmConfigJson", next)}
        />
        <MemorySettings
          json={value.memoryConfigJson}
          onChange={(next) => setField("memoryConfigJson", next)}
        />
      </section>

      <details className={styles.raw}>
        <summary className={styles.rawSummary}>
          <svg
            className={styles.rawChevron}
            width="10"
            height="10"
            viewBox="0 0 10 10"
            aria-hidden="true"
          >
            <path
              d="M3.5 2 6.5 5l-3 3"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.3"
            />
          </svg>
          Raw settings (JSON)
        </summary>
        <p className={styles.note}>
          For settings the controls above don’t cover. Edits here and above stay
          in sync.
        </p>
        <div className={styles.rawGrid}>
          <div className={styles.field}>
            <Label htmlFor="agent-memory">Memory config</Label>
            <Textarea
              id="agent-memory"
              rows={5}
              className={styles.code}
              spellCheck={false}
              value={value.memoryConfigJson}
              onChange={(e) => setField("memoryConfigJson", e.target.value)}
            />
          </div>
          <div className={styles.field}>
            <Label htmlFor="agent-llm">LLM config</Label>
            <Textarea
              id="agent-llm"
              rows={5}
              className={styles.code}
              spellCheck={false}
              value={value.llmConfigJson}
              onChange={(e) => setField("llmConfigJson", e.target.value)}
            />
          </div>
        </div>
      </details>
    </div>
  );
}

/** A label above its control, with an optional hint on the label's line. */
function Field({
  id,
  label,
  hint,
  children,
}: {
  id: string;
  label: string;
  hint?: string;
  children: React.ReactNode;
}): React.ReactElement {
  return (
    <div className={styles.field} data-field={label.toLowerCase()}>
      <div className={styles.fieldHead}>
        <Label htmlFor={id} className={styles.label}>
          {label}
        </Label>
        {hint !== undefined ? (
          <span className={styles.hint}>{hint}</span>
        ) : null}
      </div>
      {children}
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

function looseObject(json: string): Record<string, unknown> {
  // Invalid JSON (mid-edit in the raw textarea) falls back to defaults rather
  // than crashing the structured controls.
  const parsed = parseObject(json);
  return typeof parsed === "string" ? {} : parsed;
}

function parseLlmConfig(json: string): ParsedLlmConfig {
  // max_tokens is intentionally not user-configurable: the platform caps it
  // server-side. An existing value rides along untouched in `rest`.
  const { provider, model, temperature, ...rest } = looseObject(json);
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
  const { enabled, k, ...rest } = looseObject(json);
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
    <label
      htmlFor="agent-memory-enabled"
      className={styles.toolRow}
      data-field="memory"
    >
      <Checkbox
        id="agent-memory-enabled"
        checked={cfg.enabled}
        onCheckedChange={(state) => setEnabled(state === true)}
      />
      <span className={styles.toolText}>
        <span className={styles.toolName}>Remember past conversations</span>
        <span className={styles.toolDesc}>
          Before each reply it recalls related past exchanges, and saves new
          ones after. Off by default, and costs nothing until you turn it on.
        </span>
      </span>
    </label>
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
    <div className={styles.aiGrid}>
      <div className={styles.field}>
        <div className={styles.fieldHead}>
          <Label htmlFor="agent-llm-provider" className={styles.label}>
            AI service
          </Label>
        </div>
        <select
          id="agent-llm-provider"
          value={cfg.provider}
          onChange={(e) => update({ provider: e.target.value })}
        >
          {PROVIDER_OPTIONS.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
        <p className={styles.hint}>Which AI service answers for this agent.</p>
      </div>
      <div className={styles.field}>
        <div className={styles.fieldHead}>
          <Label htmlFor="agent-llm-model" className={styles.label}>
            Model
          </Label>
          <span className={styles.hint}>Optional</span>
        </div>
        <Input
          id="agent-llm-model"
          className={styles.mono}
          value={cfg.model}
          onChange={(e) => update({ model: e.target.value })}
          placeholder="The service’s default"
        />
      </div>
      <div className={`${styles.field} ${styles.span}`}>
        <div className={styles.fieldHead}>
          <Label htmlFor="agent-llm-temperature" className={styles.label}>
            Creativity
          </Label>
          <span className={styles.value}>{cfg.temperature.toFixed(2)}</span>
        </div>
        <input
          id="agent-llm-temperature"
          type="range"
          className={styles.range}
          min={0}
          max={1}
          step={0.05}
          value={cfg.temperature}
          onChange={(e) => update({ temperature: Number(e.target.value) })}
        />
        <div className={styles.scale} aria-hidden="true">
          <span>Precise, consistent</span>
          <span>Varied, inventive</span>
        </div>
      </div>
    </div>
  );
}
