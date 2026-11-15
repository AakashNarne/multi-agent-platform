/**
 * Detects provider / model errors that the agent runtime swallows into a
 * node's OUTPUT text (e.g. an OpenAI-compatible gateway or Cloudflare Workers
 * AI failure). The backend reports such a node — and the whole run — as
 * "completed", with the raw error string sitting in the node's output. So the
 * only signal the frontend has for this failure mode is the shape of that text.
 *
 * `detectProviderError` returns a friendly title + explanation plus the
 * untouched raw text, or `null` when nothing matches — callers then fall back
 * to rendering the raw output, so unknown error shapes never regress and error
 * content is never swallowed.
 */

export interface ProviderError {
  title: string;
  explanation: string;
  /** The original, unmodified error text — always preserved for developers. */
  raw: string;
}

// FreeLLMAPI / OpenAI-compatible adapter failures are prefixed like this.
const OPENAI_PREFIX = /\[openai error\]/i;
// Cloudflare Workers AI failures.
const CLOUDFLARE = /cloudflare api error\s*\d+/i;
// The backend's provider-error type flag, in either quote style.
const PROVIDER_FLAG = /provider_error/i;
// Generic HTTP error codes, but only when anchored to an error-ish keyword so
// prose that merely mentions a number like "401" doesn't false-positive.
const HTTP_ERROR = /(?:error code|status(?: code)?|http)\s*[:=]?\s*(?:4\d\d|5\d\d)\b/i;
// Signals that point specifically at an auth/access failure (drives the copy).
const AUTH_SIGNAL =
  /\b(?:401|403)\b|authentication error|unauthorized|forbidden|invalid api key/i;

export function detectProviderError(text: string): ProviderError | null {
  if (typeof text !== "string" || text.length === 0) return null;

  const matched =
    OPENAI_PREFIX.test(text) ||
    CLOUDFLARE.test(text) ||
    PROVIDER_FLAG.test(text) ||
    HTTP_ERROR.test(text);
  if (!matched) return null;

  const isAuth = AUTH_SIGNAL.test(text);
  return {
    title: isAuth
      ? "This agent's AI model is unavailable"
      : "The AI provider returned an error",
    explanation: isAuth
      ? "The AI provider rejected the request (an authentication or access error). Try switching this agent to a different model in agent settings, or check that your local LLM proxy is running and its API key is set."
      : "The model provider returned an error while answering. Try switching this agent to a different model in agent settings, or check that your local LLM proxy is running.",
    raw: text,
  };
}
