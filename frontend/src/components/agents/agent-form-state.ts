import type {
  AgentCreateInput,
  AgentRead,
  DraftAgentResult,
} from "@/lib/api/types";

/**
 * The agent form's editable state and the conversions in and out of it.
 * Kept apart from the form component so dialogs can build and validate
 * state without importing UI.
 */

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

export function parseObject(json: string): Record<string, unknown> | string {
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
