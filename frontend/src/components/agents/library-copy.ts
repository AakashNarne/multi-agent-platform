import type { ModelTier, Tier } from "@/lib/api/types";

/** Plain-English words for the catalogue's tier fields. */
export const PLAN_WORDS: Record<Tier, string> = {
  free: "Free plan",
  starter: "Starter plan",
  pro: "Pro plan",
};

export const MODEL_WORDS: Record<ModelTier, string> = {
  basic: "Basic model",
  standard: "Standard model",
  premium: "Premium model",
};

/** What each tool lets an agent do, in a few words. */
export const TOOL_WORDS: Record<string, string> = {
  web_search: "Searches the web",
  http_fetch: "Opens web pages",
  file_read: "Reads files",
  file_write: "Writes files",
  python_exec: "Runs Python",
  sql_query: "Queries a database",
  mcp_call: "Uses external tools",
};

export function toolWords(tool: string): string {
  return TOOL_WORDS[tool] ?? tool.replace(/_/g, " ");
}

/** Sentence listing a template's abilities, e.g. "Searches the web and opens web pages." */
export function abilitySentence(tools: readonly string[]): string {
  if (tools.length === 0) return "Works from what you tell it. No tools.";
  const words = tools.map((t, i) => (i === 0 ? toolWords(t) : toolWords(t).charAt(0).toLowerCase() + toolWords(t).slice(1)));
  if (words.length === 1) return `${words[0]}.`;
  return `${words.slice(0, -1).join(", ")} and ${words[words.length - 1]}.`;
}
