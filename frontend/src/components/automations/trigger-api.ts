"use client";

/**
 * Trigger mutations. The shared hooks module only reads triggers; writing
 * them lives here, next to the one screen that does it, on the same
 * `rawFetch` path (so the Tauri port and auth header are honoured) and
 * invalidating the same query keys the read hooks use.
 */

import { useMutation, useQueryClient, type UseMutationResult } from "@tanstack/react-query";

import { rawFetch } from "@/lib/api/client";
import type { TriggerRead, TriggerType } from "@/lib/api/types";

export interface TriggerConfigInput {
  expression?: string;
  timezone?: string;
  inputs?: Record<string, unknown>;
}

export interface TriggerCreateInput {
  workflow_id: string;
  name: string;
  type: TriggerType;
  enabled: boolean;
  config: TriggerConfigInput;
}

export interface TriggerUpdateInput {
  name?: string;
  enabled?: boolean;
  config?: TriggerConfigInput;
}

async function send<T>(method: "POST" | "PATCH" | "DELETE", path: string, body?: unknown): Promise<T> {
  const res = await rawFetch(path, {
    method,
    headers: body === undefined ? {} : { "Content-Type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  if (!res.ok) {
    const text = await res.text().catch(() => "");
    let message = text || `The engine answered ${res.status}`;
    try {
      const parsed = JSON.parse(text) as { detail?: unknown };
      if (typeof parsed.detail === "string") message = parsed.detail;
      else if (Array.isArray(parsed.detail)) {
        const first = parsed.detail[0] as { msg?: unknown } | undefined;
        if (first !== undefined && typeof first.msg === "string") message = first.msg;
      }
    } catch {
      // not JSON; keep the raw text
    }
    throw new Error(message);
  }
  const text = await res.text();
  if (text === "") return undefined as T;
  return JSON.parse(text) as T;
}

function useInvalidate(): () => void {
  const qc = useQueryClient();
  return () => {
    void qc.invalidateQueries({ queryKey: ["triggers"] });
    void qc.invalidateQueries({ queryKey: ["scheduler-status"] });
  };
}

export function useCreateTrigger(): UseMutationResult<TriggerRead, Error, TriggerCreateInput> {
  const invalidate = useInvalidate();
  return useMutation({
    mutationFn: (input) => send<TriggerRead>("POST", "/api/v1/triggers", input),
    onSuccess: invalidate,
  });
}

export function useUpdateTrigger(): UseMutationResult<
  TriggerRead,
  Error,
  { id: string; patch: TriggerUpdateInput }
> {
  const invalidate = useInvalidate();
  return useMutation({
    mutationFn: ({ id, patch }) => send<TriggerRead>("PATCH", `/api/v1/triggers/${encodeURIComponent(id)}`, patch),
    onSuccess: invalidate,
  });
}

export function useDeleteTrigger(): UseMutationResult<void, Error, string> {
  const invalidate = useInvalidate();
  return useMutation({
    mutationFn: (id) => send<void>("DELETE", `/api/v1/triggers/${encodeURIComponent(id)}`),
    onSuccess: invalidate,
  });
}

export function useFireTrigger(): UseMutationResult<{ run_id: string; status: string }, Error, string> {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id) => send<{ run_id: string; status: string }>("POST", `/api/v1/triggers/${encodeURIComponent(id)}/fire`),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["triggers"] });
      void qc.invalidateQueries({ queryKey: ["runs"] });
    },
  });
}
