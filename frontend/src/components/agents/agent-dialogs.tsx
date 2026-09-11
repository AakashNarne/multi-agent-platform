"use client";

import * as React from "react";
import { Sparkles } from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  AgentForm,
  blankFormState,
  formStateFromAgent,
  formStateFromDraft,
  toFormPayload,
  type AgentFormState,
} from "@/components/agents/agent-form";
import { Trash2 } from "lucide-react";
import { draftArrival } from "@/lib/motion/sequences";
import { useAnimeScope } from "@/lib/motion/use-anime-scope";
import {
  useAgentMemories,
  useClearAgentMemories,
  useCreateAgent,
  useDeleteAgentMemory,
  useDraftAgent,
  useTools,
  useUpdateAgent,
  useDeleteAgent,
} from "@/lib/api/hooks";
import type { AgentRead } from "@/lib/api/types";

interface CreateAgentDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function CreateAgentDialog({
  open,
  onOpenChange,
}: CreateAgentDialogProps): React.ReactElement {
  const [state, setState] = React.useState<AgentFormState>(blankFormState);
  const [error, setError] = React.useState<string | null>(null);
  const [description, setDescription] = React.useState("");
  const [draftNote, setDraftNote] = React.useState<string | null>(null);
  const tools = useTools();
  const mutation = useCreateAgent();
  const draft = useDraftAgent();

  // A counter rather than a boolean: drafting twice must replay the sequence,
  // and the scope has to be rebuilt each time so the previous run's inline
  // styles are reverted before the next one reads them.
  const [draftSeq, setDraftSeq] = React.useState(0);
  const grantedRef = React.useRef<string[]>([]);
  const { ref: bodyRef } = useAnimeScope<HTMLDivElement>(
    (self) => {
      const root = self.root as HTMLDivElement | null;
      if (root === null || draftSeq === 0 || document.hidden) return;
      draftArrival({
        panel: root.querySelector("[data-draft-panel]"),
        note: root.querySelector("[data-draft-note]"),
        fields: root.querySelectorAll("[data-field]"),
        // The Radix checkbox renders a button; the label around it is a grid
        // cell, and scaling that would push its neighbours.
        grants: grantedRef.current.flatMap((name) => {
          const el = root.querySelector(`[data-tool="${name}"] button`);
          return el === null ? [] : [el];
        }),
      });
    },
    [draftSeq],
  );

  // Reset whenever the dialog opens so the form doesn't carry stale data
  // from a previous create / cancel cycle.
  React.useEffect(() => {
    if (open) {
      setState(blankFormState());
      setError(null);
      setDescription("");
      setDraftNote(null);
      setDraftSeq(0);
    }
  }, [open]);

  const runDraft = (): void => {
    const text = description.trim();
    if (!text) return;
    setError(null);
    draft.mutate(
      { description: text },
      {
        onSuccess: (data) => {
          if (data.needs_clarification) {
            // Too vague to design a reliable agent — ask for specifics instead
            // of populating the form with a broken spec.
            setDraftNote(
              data.notes ||
                "Please describe the task, its inputs/outputs, and any tools it needs.",
            );
            return;
          }
          const drafted = formStateFromDraft(data);
          setState(drafted);
          grantedRef.current = drafted.tools;
          setDraftSeq((n) => n + 1);
          setDraftNote(
            data.source === "fallback"
              ? data.notes || "Heuristic draft. Review and edit, then create."
              : "Drafted. " + (data.notes || "Review and edit, then create."),
          );
        },
        onError: (err) => setError(err.message),
      },
    );
  };

  const submit = (): void => {
    const { payload, error: e } = toFormPayload(state);
    if (e !== undefined || payload === undefined) {
      setError(e ?? "form invalid");
      return;
    }
    setError(null);
    mutation.mutate(payload, {
      onSuccess: () => onOpenChange(false),
      onError: (err) => setError(err.message),
    });
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>New agent</DialogTitle>
          <DialogDescription>
            Describe what you want in plain English and let the assistant draft
            it, or fill the form yourself. Name and role are required.
          </DialogDescription>
        </DialogHeader>

        <div ref={bodyRef} className="contents">
          <div
            data-draft-panel
            className=" border border-accent/30 bg-accent/[0.06] p-3"
          >
            <Label
              htmlFor="agent-describe"
              className="flex items-center gap-1.5 text-accent-text"
            >
              <Sparkles className="size-3.5" strokeWidth={1.75} />
              Draft with AI
            </Label>
            <Textarea
              id="agent-describe"
              rows={2}
              className="mt-1.5"
              placeholder="e.g. Watch a Postgres table for new support tickets, summarize each, and save a daily digest to a file."
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            />
            <div className="mt-2 flex items-center justify-between gap-3">
              <p
                data-draft-note
                className="min-w-0 flex-1 truncate text-xs text-muted"
              >
                {draftNote ??
                  "The assistant picks a role, tools, and instructions for you."}
              </p>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={runDraft}
                disabled={draft.isPending || description.trim().length === 0}
              >
                <Sparkles strokeWidth={1.75} />
                {draft.isPending ? "Drafting..." : "Draft"}
              </Button>
            </div>
        </div>

        <AgentForm
          value={state}
          onChange={setState}
          tools={tools.data ?? []}
          toolsLoading={tools.isPending}
        />
        </div>
        {error !== null ? (
          <div className="text-xs text-destructive">{error}</div>
        ) : null}
        <DialogFooter className="gap-2">
          <Button
            variant="outline"
            onClick={() => onOpenChange(false)}
            disabled={mutation.isPending}
          >
            Cancel
          </Button>
          <Button onClick={submit} disabled={mutation.isPending}>
            {mutation.isPending ? "Creating..." : "Create agent"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

interface EditAgentDialogProps {
  agent: AgentRead | null;
  onClose: () => void;
}

export function EditAgentDialog({
  agent,
  onClose,
}: EditAgentDialogProps): React.ReactElement {
  const open = agent !== null;
  const [state, setState] = React.useState<AgentFormState>(blankFormState);
  const [error, setError] = React.useState<string | null>(null);
  const tools = useTools();
  const mutation = useUpdateAgent();

  React.useEffect(() => {
    if (agent !== null) {
      setState(formStateFromAgent(agent));
      setError(null);
    }
  }, [agent]);

  const submit = (): void => {
    if (agent === null) return;
    const { payload, error: e } = toFormPayload(state);
    if (e !== undefined || payload === undefined) {
      setError(e ?? "form invalid");
      return;
    }
    setError(null);
    mutation.mutate(
      { id: agent.id, patch: payload },
      {
        onSuccess: () => onClose(),
        onError: (err) => setError(err.message),
      },
    );
  };

  return (
    <Dialog open={open} onOpenChange={(next) => (next ? null : onClose())}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Edit agent</DialogTitle>
          <DialogDescription>
            Changes apply on save. Past runs are preserved untouched.
          </DialogDescription>
        </DialogHeader>
        <AgentForm
          value={state}
          onChange={setState}
          tools={tools.data ?? []}
          toolsLoading={tools.isPending}
        />
        {agent !== null && agent.memory_config.enabled === true ? (
          <MemoryPanel agentId={agent.id} />
        ) : null}
        {error !== null ? (
          <div className="text-xs text-destructive">{error}</div>
        ) : null}
        <DialogFooter className="gap-2">
          <Button
            variant="outline"
            onClick={onClose}
            disabled={mutation.isPending}
          >
            Cancel
          </Button>
          <Button onClick={submit} disabled={mutation.isPending}>
            {mutation.isPending ? "Saving..." : "Save changes"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/** Lists an agent's stored long-term memories (only rendered when
 * `memory_config.enabled`) with per-entry and clear-all deletion. */
function MemoryPanel({ agentId }: { agentId: string }): React.ReactElement {
  const memories = useAgentMemories(agentId);
  const deleteOne = useDeleteAgentMemory();
  const clearAll = useClearAgentMemories();
  const [error, setError] = React.useState<string | null>(null);

  return (
    <details className=" border p-3">
      <summary className="cursor-pointer text-sm font-medium">
        Memory{memories.data ? ` (${memories.data.length})` : ""}
      </summary>
      <div className="mt-3 space-y-2">
        {error !== null ? (
          <p className="text-xs text-destructive">{error}</p>
        ) : null}
        {memories.isPending ? (
          <div className="text-xs text-muted">loading…</div>
        ) : memories.data === undefined || memories.data.length === 0 ? (
          <div className="text-xs text-muted">
            No memories stored yet — they build up as this agent completes runs.
          </div>
        ) : (
          <>
            <div className="flex justify-end">
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  setError(null);
                  clearAll.mutate(agentId, {
                    onError: (err) => setError(err.message),
                  });
                }}
                disabled={clearAll.isPending}
              >
                {clearAll.isPending ? "Clearing..." : "Clear all"}
              </Button>
            </div>
            <ul className="max-h-56 space-y-2 overflow-y-auto">
              {memories.data.map((m) => (
                <li
                  key={m.id}
                  className="flex items-start justify-between gap-2 border border-faint bg-canvas p-2 text-xs"
                >
                  <div className="min-w-0 flex-1">
                    <p className="line-clamp-3 whitespace-pre-wrap break-words text-foreground">
                      {m.content}
                    </p>
                    <p className="mt-1 font-mono text-[10px] text-muted">
                      {new Date(m.created_at).toLocaleString()}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setError(null);
                      deleteOne.mutate(
                        { agentId, memoryId: m.id },
                        { onError: (err) => setError(err.message) },
                      );
                    }}
                    aria-label="Delete memory"
                    title="Delete"
                    className="shrink-0 p-1 text-muted hover:bg-elevated hover:text-destructive"
                  >
                    <Trash2 className="size-3.5" strokeWidth={1.75} />
                  </button>
                </li>
              ))}
            </ul>
          </>
        )}
      </div>
    </details>
  );
}

interface DeleteAgentDialogProps {
  agent: AgentRead | null;
  onClose: () => void;
}

export function DeleteAgentDialog({
  agent,
  onClose,
}: DeleteAgentDialogProps): React.ReactElement {
  const open = agent !== null;
  const mutation = useDeleteAgent();
  const [error, setError] = React.useState<string | null>(null);

  React.useEffect(() => {
    if (agent !== null) setError(null);
  }, [agent]);

  const confirm = (): void => {
    if (agent === null) return;
    mutation.mutate(agent.id, {
      onSuccess: () => onClose(),
      onError: (err) => setError(err.message),
    });
  };

  return (
    <Dialog open={open} onOpenChange={(next) => (next ? null : onClose())}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Delete agent?</DialogTitle>
          <DialogDescription>
            {agent === null ? null : (
              <>
                <span className="font-mono">{agent.name}</span> will be removed.
                Past runs stay in the database (they only carry the agent&apos;s
                id as a UUID, not a foreign key) so history is preserved. This
                action cannot be undone.
              </>
            )}
          </DialogDescription>
        </DialogHeader>
        {error !== null ? (
          <div className="text-xs text-destructive">{error}</div>
        ) : null}
        <DialogFooter className="gap-2">
          <Button
            variant="outline"
            onClick={onClose}
            disabled={mutation.isPending}
          >
            Cancel
          </Button>
          <Button
            variant="destructive"
            onClick={confirm}
            disabled={mutation.isPending}
          >
            {mutation.isPending ? "Deleting..." : "Delete agent"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
