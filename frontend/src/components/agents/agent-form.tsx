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
        <Input
          id="agent-role"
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
          <div className="grid grid-cols-2 md:grid-cols-3 gap-2">
            {tools.map((t) => {
              const id = `tool-${t.name}`;
              const checked = value.tools.includes(t.name);
              return (
                <label
                  key={t.name}
                  htmlFor={id}
                  className="flex items-center gap-2 text-sm cursor-pointer select-none"
                >
                  <Checkbox
                    id={id}
                    checked={checked}
                    onCheckedChange={(state) => toggleTool(t.name, state === true)}
                  />
                  <span className="font-mono">{t.name}</span>
                </label>
              );
            })}
          </div>
        )}
      </div>

      <details className="md:col-span-2 mt-2">
        <summary className="text-xs text-muted cursor-pointer hover:text-foreground">
          advanced: memory + LLM config (JSON)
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
