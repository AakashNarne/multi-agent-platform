"use client";

import * as React from "react";
import {
  useMutation,
  useQuery,
  useQueryClient,
  type UseMutationResult,
  type UseQueryResult,
} from "@tanstack/react-query";

import { rawFetch, wsUrl } from "@/lib/api/client";
import type {
  AgentConfigDefaults,
  AgentCreateInput,
  AgentRead,
  AgentRunResult,
  AgentTemplate,
  AgentUpdateInput,
  ChatTurn,
  DraftAgentInput,
  DraftAgentResult,
  HealthResponse,
  MemoryRead,
  MessageRead,
  RunCostSummary,
  RunEvent,
  RunRead,
  RunStats,
  SchedulerStatus,
  ToolDescriptor,
  TriggerRead,
  WorkflowCreateInput,
  WorkflowRead,
  WorkflowRunResult,
  WorkflowUpdateInput,
} from "@/lib/api/types";

/**
 * Turns a non-OK response into a human-readable message. The backend returns a
 * uniform `{detail, code}` body, so prefer `detail` — this is what the user
 * sees on a failed save or run. Falls back to raw text, then to a generic line.
 */
async function errorMessage(
  res: Response,
  method: string,
  path: string,
): Promise<string> {
  const text = await res.text().catch(() => "");
  if (text) {
    try {
      const parsed = JSON.parse(text) as { detail?: unknown };
      if (typeof parsed.detail === "string" && parsed.detail.trim()) {
        return parsed.detail;
      }
    } catch {
      // Body wasn't JSON — fall through to the raw text.
    }
    return text;
  }
  return `${method} ${path} failed (${res.status})`;
}

async function getJson<T>(path: string): Promise<T> {
  const res = await rawFetch(path);
  if (!res.ok) {
    throw new Error(await errorMessage(res, "GET", path));
  }
  return (await res.json()) as T;
}

async function sendJson<T>(
  method: "POST" | "PATCH" | "DELETE",
  path: string,
  body?: unknown,
): Promise<T> {
  const res = await rawFetch(path, {
    method,
    headers: body === undefined ? {} : { "Content-Type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  if (!res.ok) {
    throw new Error(await errorMessage(res, method, path));
  }
  if (res.status === 204) {
    return undefined as T;
  }
  return (await res.json()) as T;
}

export function useHealth(): UseQueryResult<HealthResponse, Error> {
  return useQuery({
    queryKey: ["health"],
    queryFn: () => getJson<HealthResponse>("/api/v1/health"),
    refetchInterval: 10_000,
  });
}

export function useAgents(): UseQueryResult<AgentRead[], Error> {
  return useQuery({
    queryKey: ["agents"],
    queryFn: () => getJson<AgentRead[]>("/api/v1/agents"),
    refetchInterval: 15_000,
  });
}

export function useTools(): UseQueryResult<ToolDescriptor[], Error> {
  return useQuery({
    queryKey: ["tools"],
    queryFn: () => getJson<ToolDescriptor[]>("/api/v1/tools"),
    staleTime: 60_000,
  });
}

export function useAgentConfigDefaults(): UseQueryResult<
  AgentConfigDefaults,
  Error
> {
  return useQuery({
    queryKey: ["agent-config-defaults"],
    queryFn: () =>
      getJson<AgentConfigDefaults>("/api/v1/agent-config/defaults"),
    staleTime: 60_000,
  });
}

export function useWorkflows(): UseQueryResult<WorkflowRead[], Error> {
  return useQuery({
    queryKey: ["workflows"],
    queryFn: () => getJson<WorkflowRead[]>("/api/v1/workflows"),
    refetchInterval: 15_000,
  });
}

export function useWorkflow(
  workflowId: string | null,
): UseQueryResult<WorkflowRead, Error> {
  return useQuery({
    queryKey: ["workflow", workflowId],
    queryFn: () => getJson<WorkflowRead>(`/api/v1/workflows/${workflowId}`),
    enabled: workflowId !== null,
  });
}

export function useTriggers(): UseQueryResult<TriggerRead[], Error> {
  return useQuery({
    queryKey: ["triggers"],
    queryFn: () => getJson<TriggerRead[]>("/api/v1/triggers"),
    refetchInterval: 15_000,
  });
}

export function useSchedulerStatus(): UseQueryResult<SchedulerStatus, Error> {
  return useQuery({
    queryKey: ["scheduler-status"],
    queryFn: () => getJson<SchedulerStatus>("/api/v1/scheduler/status"),
    refetchInterval: 15_000,
  });
}

export function useRun(runId: string | null): UseQueryResult<RunRead, Error> {
  return useQuery({
    queryKey: ["run", runId],
    queryFn: () => getJson<RunRead>(`/api/v1/runs/${runId}`),
    enabled: runId !== null,
  });
}

export function useRunsByAgent(
  agentId: string | null,
  limit = 20,
): UseQueryResult<RunRead[], Error> {
  return useQuery({
    queryKey: ["runs", { agent_id: agentId, limit }],
    queryFn: () =>
      getJson<RunRead[]>(
        `/api/v1/runs?type=agent&target_id=${agentId}&limit=${limit}`,
      ),
    enabled: agentId !== null,
  });
}

interface RunsFilter {
  type?: "agent" | "workflow";
  status?: "pending" | "running" | "completed" | "failed" | "cancelled";
  hours?: number;
  limit?: number;
}

export function useRuns(
  filter: RunsFilter = {},
): UseQueryResult<RunRead[], Error> {
  const { type, status, hours = 24, limit = 100 } = filter;
  const since = React.useMemo(
    () => new Date(Date.now() - hours * 60 * 60 * 1000).toISOString(),
    [hours],
  );
  return useQuery({
    queryKey: ["runs", { type, status, hours, limit }],
    queryFn: () => {
      const params = new URLSearchParams({
        since,
        limit: String(limit),
      });
      if (type) params.set("type", type);
      if (status) params.set("status", status);
      return getJson<RunRead[]>(`/api/v1/runs?${params.toString()}`);
    },
    refetchInterval: 15_000,
  });
}

export function useRunStats(
  hours = 24,
  bucket: "hour" | "day" = "hour",
): UseQueryResult<RunStats, Error> {
  return useQuery({
    queryKey: ["run-stats", { hours, bucket }],
    queryFn: () =>
      getJson<RunStats>(`/api/v1/runs/stats?hours=${hours}&bucket=${bucket}`),
    refetchInterval: 30_000,
  });
}

export function useRunCostSummary(
  runId: string | null,
): UseQueryResult<RunCostSummary, Error> {
  return useQuery({
    queryKey: ["run-cost", runId],
    queryFn: () =>
      getJson<RunCostSummary>(`/api/v1/runs/${runId}/cost-summary`),
    enabled: runId !== null,
  });
}

export function useRunMessages(
  runId: string | null,
): UseQueryResult<MessageRead[], Error> {
  return useQuery({
    queryKey: ["run-messages", runId],
    queryFn: () => getJson<MessageRead[]>(`/api/v1/runs/${runId}/messages`),
    enabled: runId !== null,
  });
}

// ----- Agent mutations -----

export function useCreateAgent(): UseMutationResult<
  AgentRead,
  Error,
  AgentCreateInput
> {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (payload) =>
      sendJson<AgentRead>("POST", "/api/v1/agents", payload),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["agents"] });
    },
  });
}

export function useDraftAgent(): UseMutationResult<
  DraftAgentResult,
  Error,
  DraftAgentInput
> {
  // Read-only: draft-agent only computes a suggested config and persists
  // nothing, so there is no cached query to invalidate.
  // oxlint-disable-next-line react-doctor/query-mutation-missing-invalidation
  return useMutation({
    mutationFn: (body) =>
      sendJson<DraftAgentResult>("POST", "/api/v1/assistant/draft-agent", body),
  });
}

export function useAgentTemplates(): UseQueryResult<AgentTemplate[], Error> {
  return useQuery({
    queryKey: ["agent-templates"],
    queryFn: () => getJson<AgentTemplate[]>("/api/v1/agent-templates"),
    staleTime: 300_000,
  });
}

export function useInstallTemplate(): UseMutationResult<
  AgentRead,
  Error,
  string
> {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (templateId) =>
      sendJson<AgentRead>(
        "POST",
        `/api/v1/agent-templates/${templateId}/install`,
      ),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["agents"] });
    },
  });
}

export function useTryTemplate(): UseMutationResult<
  AgentRunResult,
  Error,
  { id: string; input: string; history?: ChatTurn[] }
> {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, input, history }) =>
      sendJson<AgentRunResult>("POST", `/api/v1/agent-templates/${id}/try`, {
        input,
        history: history ?? [],
      }),
    // A preview installs nothing, but the run it launches is recorded, so
    // Activity's run lists and stats are stale from here on.
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["runs"] });
      void qc.invalidateQueries({ queryKey: ["run-stats"] });
    },
  });
}

export function useUpdateAgent(): UseMutationResult<
  AgentRead,
  Error,
  { id: string; patch: AgentUpdateInput }
> {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, patch }) =>
      sendJson<AgentRead>("PATCH", `/api/v1/agents/${id}`, patch),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["agents"] });
    },
  });
}

export function useDeleteAgent(): UseMutationResult<void, Error, string> {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id) => sendJson<void>("DELETE", `/api/v1/agents/${id}`),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["agents"] });
    },
  });
}

export function useAgentMemories(
  agentId: string | null,
): UseQueryResult<MemoryRead[], Error> {
  return useQuery({
    queryKey: ["agent-memories", agentId],
    queryFn: () => getJson<MemoryRead[]>(`/api/v1/agents/${agentId}/memories`),
    enabled: agentId !== null,
  });
}

export function useDeleteAgentMemory(): UseMutationResult<
  void,
  Error,
  { agentId: string; memoryId: string }
> {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ agentId, memoryId }) =>
      sendJson<void>(
        "DELETE",
        `/api/v1/agents/${agentId}/memories/${memoryId}`,
      ),
    onSuccess: (_data, { agentId }) => {
      void qc.invalidateQueries({ queryKey: ["agent-memories", agentId] });
    },
  });
}

export function useClearAgentMemories(): UseMutationResult<
  void,
  Error,
  string
> {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (agentId) =>
      sendJson<void>("DELETE", `/api/v1/agents/${agentId}/memories`),
    onSuccess: (_data, agentId) => {
      void qc.invalidateQueries({ queryKey: ["agent-memories", agentId] });
    },
  });
}

export function useCancelRun(): UseMutationResult<void, Error, string> {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (runId) =>
      sendJson<void>("POST", `/api/v1/runs/${runId}/cancel`),
    onSuccess: (_data, runId) => {
      void qc.invalidateQueries({ queryKey: ["run", runId] });
      void qc.invalidateQueries({ queryKey: ["runs"] });
      void qc.invalidateQueries({ queryKey: ["run-stats"] });
    },
  });
}

export function useRunAgent(): UseMutationResult<
  AgentRunResult,
  Error,
  { id: string; input: string; history?: ChatTurn[] }
> {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, input, history }) =>
      sendJson<AgentRunResult>("POST", `/api/v1/agents/${id}/run`, {
        input,
        history: history ?? [],
      }),
    onSuccess: (_data, vars) => {
      void qc.invalidateQueries({
        queryKey: ["runs", { agent_id: vars.id, limit: 20 }],
      });
    },
  });
}

// ----- Live event stream over WebSocket -----

interface UseRunEventStreamResult {
  events: RunEvent[];
  connected: boolean;
  error: string | null;
  clear: () => void;
}

/**
 * Subscribes to /api/v1/runs/{run_id}/events. Closes on unmount or when the
 * server emits run.completed / run.failed. Returns the accumulated event log
 * plus the latest connection status — render straight into a scrolling tail.
 *
 * Pass runId=null to no-op (useful when the dialog isn't open yet).
 */
const TERMINAL_EVENT_TYPES = new Set([
  "run.completed",
  "run.failed",
  "run.cancelled",
  "run.terminal",
]);
const MAX_RECONNECT_ATTEMPTS = 5;

export function useRunEventStream(
  runId: string | null,
): UseRunEventStreamResult {
  const [events, setEvents] = React.useState<RunEvent[]>([]);
  const [connected, setConnected] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  // The returned teardown below clears the pending reconnect timer and closes
  // the live socket (whichever attempt created it); the detector can't see
  // through the nested connect() closure.
  // oxlint-disable-next-line react-doctor/effect-needs-cleanup
  React.useEffect(() => {
    if (runId === null) {
      setEvents([]);
      setConnected(false);
      setError(null);
      return;
    }
    setEvents([]);
    setConnected(false);
    setError(null);

    let cancelled = false;
    let sawTerminal = false;
    let attempts = 0;
    let socket: WebSocket | null = null;
    let retryTimer: ReturnType<typeof setTimeout> | null = null;

    // Consumers clear their busy/running state only when a terminal event
    // arrives, so a socket that dies mid-run leaves them stuck forever. Last
    // resort once retries are spent: ask the REST API what actually happened
    // and synthesise the terminal event from it.
    const reconcile = async (): Promise<void> => {
      try {
        const run = await getJson<RunRead>(`/api/v1/runs/${runId}`);
        if (cancelled) return;
        if (run.status === "pending" || run.status === "running") {
          setError("lost connection to the run event stream");
          return;
        }
        setEvents((prev) => [
          ...prev,
          {
            type: `run.${run.status}`,
            run_id: runId,
            payload: { status: run.status, error: run.error },
          },
        ]);
      } catch {
        if (!cancelled) setError("lost connection to the run event stream");
      }
    };

    const connect = (): void => {
      if (cancelled) return;
      // The server replays a run.snapshot plus the full message history on
      // every connect, so dropping the log first rebuilds state exactly
      // rather than double-appending the replay.
      if (attempts > 0) setEvents([]);

      const ws = new WebSocket(wsUrl(`/api/v1/runs/${runId}/events`));
      socket = ws;

      ws.onopen = () => {
        if (cancelled) return;
        attempts = 0;
        setConnected(true);
        setError(null);
      };
      ws.onmessage = (e: MessageEvent<string>) => {
        if (cancelled) return;
        try {
          const parsed = JSON.parse(e.data) as RunEvent;
          if (TERMINAL_EVENT_TYPES.has(parsed.type)) sawTerminal = true;
          setEvents((prev) => [...prev, parsed]);
        } catch {
          // Ignore malformed frames.
        }
      };
      ws.onerror = () => {
        if (!cancelled) setError("websocket error");
      };
      ws.onclose = () => {
        if (cancelled) return;
        setConnected(false);
        // The server closes right after a terminal event — that's a normal end.
        if (sawTerminal) return;
        if (attempts >= MAX_RECONNECT_ATTEMPTS) {
          void reconcile();
          return;
        }
        const delay = Math.min(1000 * 2 ** attempts, 10_000);
        attempts += 1;
        retryTimer = setTimeout(connect, delay);
      };
    };

    connect();

    return () => {
      cancelled = true;
      if (retryTimer !== null) clearTimeout(retryTimer);
      retryTimer = null;
      // close() is a no-op on an already CLOSING/CLOSED socket, so this always
      // releases the current connection, whichever attempt it belongs to.
      if (socket !== null) socket.close();
      socket = null;
    };
  }, [runId]);

  const clear = React.useCallback(() => {
    setEvents([]);
  }, []);

  return { events, connected, error, clear };
}

// ----- Workflow mutations -----

export function useCreateWorkflow(): UseMutationResult<
  WorkflowRead,
  Error,
  WorkflowCreateInput
> {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (payload) =>
      sendJson<WorkflowRead>("POST", "/api/v1/workflows", payload),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["workflows"] });
    },
  });
}

export function useUpdateWorkflow(): UseMutationResult<
  WorkflowRead,
  Error,
  { id: string; patch: WorkflowUpdateInput }
> {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, patch }) =>
      sendJson<WorkflowRead>("PATCH", `/api/v1/workflows/${id}`, patch),
    onSuccess: (_data, vars) => {
      void qc.invalidateQueries({ queryKey: ["workflows"] });
      void qc.invalidateQueries({ queryKey: ["workflow", vars.id] });
    },
  });
}

export function useDeleteWorkflow(): UseMutationResult<void, Error, string> {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id) => sendJson<void>("DELETE", `/api/v1/workflows/${id}`),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["workflows"] });
      void qc.invalidateQueries({ queryKey: ["triggers"] });
      void qc.invalidateQueries({ queryKey: ["scheduler-status"] });
    },
  });
}

export function useRunWorkflow(): UseMutationResult<
  WorkflowRunResult,
  Error,
  { id: string; inputs: Record<string, unknown> }
> {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, inputs }) =>
      sendJson<WorkflowRunResult>("POST", `/api/v1/workflows/${id}/run`, {
        inputs,
      }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["runs"] });
    },
  });
}
