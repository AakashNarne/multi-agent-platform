"use client";

import * as React from "react";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  CloseGlyph,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import { AgentForm } from "@/components/agents/agent-form";
import {
  blankFormState,
  formStateFromAgent,
  formStateFromDraft,
  toFormPayload,
  type AgentFormState,
} from "@/components/agents/agent-form-state";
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

import styles from "./agent-dialogs.module.css";

function FormError({
  message,
}: {
  message: string | null;
}): React.ReactElement | null {
  if (message === null) return null;
  return (
    <div className={styles.error} role="alert">
      <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true">
        <circle
          cx="7"
          cy="7"
          r="6"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.3"
        />
        <path d="M7 3.6v4.2" stroke="currentColor" strokeWidth="1.4" />
        <circle cx="7" cy="10.1" r="0.9" fill="currentColor" />
      </svg>
      <span>{message}</span>
    </div>
  );
}

/** A request failed: say what happened and that nothing was lost. */
function failed(action: string, err: Error): string {
  return `Couldn’t ${action}: ${err.message}. Your edits are still here; check the local engine is running and try again.`;
}

type DraftTone = "idle" | "ok" | "clarify";

interface CreateAgentDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Called with the new agent after a successful create. */
  onCreated?: (agent: AgentRead) => void;
}

export function CreateAgentDialog({
  open,
  onOpenChange,
  onCreated,
}: CreateAgentDialogProps): React.ReactElement {
  // The requests live here, outside the content, so one still in flight when
  // the dialog closes still reports back (onCreated) as it always has.
  const tools = useTools();
  const mutation = useCreateAgent();
  const draft = useDraftAgent();

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className={styles.wide}>
        {/* The content unmounts when the dialog closes, so every opening
            starts from a blank form without a reset effect. */}
        <CreateAgentForm
          tools={tools}
          mutation={mutation}
          draft={draft}
          onOpenChange={onOpenChange}
          onCreated={onCreated}
        />
      </DialogContent>
    </Dialog>
  );
}

function CreateAgentForm({
  tools,
  mutation,
  draft,
  onOpenChange,
  onCreated,
}: {
  tools: ReturnType<typeof useTools>;
  mutation: ReturnType<typeof useCreateAgent>;
  draft: ReturnType<typeof useDraftAgent>;
  onOpenChange: (open: boolean) => void;
  onCreated?: (agent: AgentRead) => void;
}): React.ReactElement {
  const [state, setState] = React.useState<AgentFormState>(blankFormState);
  const [error, setError] = React.useState<string | null>(null);
  const [description, setDescription] = React.useState("");
  const [draftNote, setDraftNote] = React.useState<{
    tone: DraftTone;
    text: string;
  } | null>(null);

  const runDraft = (): void => {
    const text = description.trim();
    if (!text) return;
    setError(null);
    draft.mutate(
      { description: text },
      {
        onSuccess: (data) => {
          if (data.needs_clarification) {
            // Too vague to design a reliable agent: ask for specifics instead
            // of filling the form with a broken spec.
            setDraftNote({
              tone: "clarify",
              text:
                data.notes ||
                "Say a little more: what it should work on, what it should produce, and any tools it needs.",
            });
            return;
          }
          setState(formStateFromDraft(data));
          setDraftNote({
            tone: "ok",
            text:
              data.source === "fallback"
                ? data.notes ||
                  "A rough draft, made without the AI. Check it below, then create."
                : `Drafted. ${data.notes || "Check it below, then create."}`,
          });
        },
        onError: (err) =>
          setError(
            `The assistant couldn’t draft this: ${err.message}. You can still fill the form in yourself.`,
          ),
      },
    );
  };

  const submit = (): void => {
    const { payload, error: e } = toFormPayload(state);
    if (e !== undefined || payload === undefined) {
      setError(e ?? "Something in the form isn’t right yet.");
      return;
    }
    setError(null);
    mutation.mutate(payload, {
      onSuccess: (created) => {
        if (onCreated !== undefined) onCreated(created);
        else onOpenChange(false);
      },
      onError: (err) => setError(failed("create the agent", err)),
    });
  };

  return (
    <>
      <DialogHeader>
        <DialogTitle>New agent</DialogTitle>
        <DialogDescription>
          Describe it in a sentence and let the assistant fill the form in, or
          fill it in yourself. Only a name and a role are required.
        </DialogDescription>
      </DialogHeader>

      <div className={styles.draft} data-draft-panel>
        <Label htmlFor="agent-describe" className={styles.draftLabel}>
          <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true">
            <path
              d="M2 12l1-3.2L9.6 2.2l2.2 2.2L5.2 11 2 12z"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.2"
            />
            <path
              d="M8.4 3.4l2.2 2.2"
              stroke="currentColor"
              strokeWidth="1.2"
            />
          </svg>
          Draft with AI
        </Label>
        <Textarea
          id="agent-describe"
          rows={2}
          className={styles.draftInput}
          placeholder="e.g. Every morning, check three news sites for stories about solar power and write me a five-line summary."
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) {
              e.preventDefault();
              runDraft();
            }
          }}
        />
        <div className={styles.draftRow}>
          <p
            className={styles.draftNote}
            data-draft-note
            data-tone={draftNote?.tone ?? "idle"}
            aria-live="polite"
          >
            {draft.isPending
              ? "Drafting a name, role, tools and instructions…"
              : (draftNote?.text ??
                "The assistant picks a role, tools and instructions. You review them before anything is created.")}
          </p>
          <Button
            type="button"
            size="sm"
            onClick={runDraft}
            disabled={draft.isPending || description.trim().length === 0}
          >
            {draft.isPending
              ? "Drafting…"
              : state.name !== "" && draftNote?.tone === "ok"
                ? "Draft again"
                : "Draft"}
          </Button>
        </div>
      </div>

      <AgentForm
        value={state}
        onChange={setState}
        tools={tools.data ?? []}
        toolsLoading={tools.isPending}
      />

      <FormError message={error} />
      <DialogFooter className={styles.footer}>
        <Button
          variant="ghost"
          onClick={() => onOpenChange(false)}
          disabled={mutation.isPending}
        >
          Cancel
        </Button>
        <Button
          variant="default"
          onClick={submit}
          disabled={mutation.isPending}
        >
          {mutation.isPending ? "Creating…" : "Create agent"}
        </Button>
      </DialogFooter>
    </>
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
  const tools = useTools();
  const mutation = useUpdateAgent();

  return (
    <Dialog open={open} onOpenChange={(next) => (next ? null : onClose())}>
      <DialogContent className={styles.wide}>
        {/* Keyed by the agent: the form state starts from whichever agent
            the dialog opened for, with no effect copying props into state. */}
        {agent !== null ? (
          <EditAgentForm
            key={agent.id}
            agent={agent}
            tools={tools}
            mutation={mutation}
            onClose={onClose}
          />
        ) : null}
      </DialogContent>
    </Dialog>
  );
}

function EditAgentForm({
  agent,
  tools,
  mutation,
  onClose,
}: {
  agent: AgentRead;
  tools: ReturnType<typeof useTools>;
  mutation: ReturnType<typeof useUpdateAgent>;
  onClose: () => void;
}): React.ReactElement {
  const [state, setState] = React.useState<AgentFormState>(() =>
    formStateFromAgent(agent),
  );
  const [error, setError] = React.useState<string | null>(null);

  const submit = (): void => {
    const { payload, error: e } = toFormPayload(state);
    if (e !== undefined || payload === undefined) {
      setError(e ?? "Something in the form isn’t right yet.");
      return;
    }
    setError(null);
    mutation.mutate(
      { id: agent.id, patch: payload },
      {
        onSuccess: () => onClose(),
        onError: (err) => setError(failed("save your changes", err)),
      },
    );
  };

  return (
    <>
      <DialogHeader>
        <DialogTitle>Edit {agent.name}</DialogTitle>
        <DialogDescription>
          Changes apply to its next run. Past runs keep the settings they ran
          with.
        </DialogDescription>
      </DialogHeader>
      <AgentForm
        value={state}
        onChange={setState}
        tools={tools.data ?? []}
        toolsLoading={tools.isPending}
      />
      {agent.memory_config["enabled"] === true ? (
        <MemoryPanel agentId={agent.id} />
      ) : null}
      <FormError message={error} />
      <DialogFooter className={styles.footer}>
        <Button
          variant="ghost"
          onClick={onClose}
          disabled={mutation.isPending}
        >
          Cancel
        </Button>
        <Button
          variant="default"
          onClick={submit}
          disabled={mutation.isPending}
        >
          {mutation.isPending ? "Saving…" : "Save changes"}
        </Button>
      </DialogFooter>
    </>
  );
}

/** An agent's stored long-term memories (only when memory is on), with per-entry and clear-all deletion. */
function MemoryPanel({ agentId }: { agentId: string }): React.ReactElement {
  const memories = useAgentMemories(agentId);
  const deleteOne = useDeleteAgentMemory();
  const clearAll = useClearAgentMemories();
  const [error, setError] = React.useState<string | null>(null);
  const count = memories.data?.length;

  return (
    <details className={styles.memory}>
      <summary className={styles.memorySummary}>
        <svg
          className={styles.chevron}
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
        What it remembers
        {count !== undefined ? (
          <span className={styles.memoryCount}>{count}</span>
        ) : null}
      </summary>
      <div className={styles.memoryBody}>
        <FormError message={error} />
        {memories.isPending ? (
          <div className={styles.memorySkeleton}>
            <Skeleton />
            <Skeleton />
          </div>
        ) : memories.isError ? (
          <p className={styles.muted}>
            Memories couldn’t be loaded: {memories.error.message}
          </p>
        ) : memories.data.length === 0 ? (
          <p className={styles.muted}>
            Nothing yet. Memories build up as this agent finishes runs.
          </p>
        ) : (
          <>
            <ul className={styles.memoryList}>
              {memories.data.map((m) => (
                <li key={m.id} className={styles.memoryItem}>
                  <div className={styles.memoryText}>
                    <p>{m.content}</p>
                    <p className={styles.memoryTime}>
                      {new Date(m.created_at).toLocaleString()}
                    </p>
                  </div>
                  <Button
                    type="button"
                    size="icon"
                    variant="ghost"
                    onClick={() => {
                      setError(null);
                      deleteOne.mutate(
                        { agentId, memoryId: m.id },
                        {
                          onError: (err) =>
                            setError(
                              `Couldn’t forget that memory: ${err.message}. Try again.`,
                            ),
                        },
                      );
                    }}
                    aria-label="Delete memory"
                    title="Forget this"
                  >
                    <CloseGlyph />
                  </Button>
                </li>
              ))}
            </ul>
            <div>
              <Button
                variant="destructive"
                size="sm"
                onClick={() => {
                  setError(null);
                  clearAll.mutate(agentId, {
                    onError: (err) =>
                      setError(
                        `Couldn’t clear memories: ${err.message}. Try again.`,
                      ),
                  });
                }}
                disabled={clearAll.isPending}
              >
                {clearAll.isPending ? "Clearing…" : "Forget everything"}
              </Button>
            </div>
          </>
        )}
      </div>
    </details>
  );
}

interface DeleteAgentDialogProps {
  agent: AgentRead | null;
  onClose: () => void;
  /** Called with the deleted agent's id after a successful delete. */
  onDeleted?: (id: string) => void;
}

export function DeleteAgentDialog({
  agent,
  onClose,
  onDeleted,
}: DeleteAgentDialogProps): React.ReactElement {
  const open = agent !== null;
  const mutation = useDeleteAgent();

  return (
    <Dialog open={open} onOpenChange={(next) => (next ? null : onClose())}>
      <DialogContent>
        {/* Keyed by the agent so a fresh confirmation never shows the last
            one's error. */}
        {agent !== null ? (
          <DeleteAgentConfirm
            key={agent.id}
            agent={agent}
            mutation={mutation}
            onClose={onClose}
            onDeleted={onDeleted}
          />
        ) : null}
      </DialogContent>
    </Dialog>
  );
}

function DeleteAgentConfirm({
  agent,
  mutation,
  onClose,
  onDeleted,
}: {
  agent: AgentRead;
  mutation: ReturnType<typeof useDeleteAgent>;
  onClose: () => void;
  onDeleted?: (id: string) => void;
}): React.ReactElement {
  const [error, setError] = React.useState<string | null>(null);

  const confirm = (): void => {
    const id = agent.id;
    mutation.mutate(id, {
      onSuccess: () => {
        onDeleted?.(id);
        onClose();
      },
      onError: (err) =>
        setError(
          `Couldn’t delete it: ${err.message}. Nothing was removed; try again.`,
        ),
    });
  };

  return (
    <>
      <DialogHeader>
        <DialogTitle className={styles.deleteTitle}>
          Delete {agent.name}?
        </DialogTitle>
        <DialogDescription>
          It stops running and leaves your list. Its past runs stay in your
          history. This can’t be undone.
        </DialogDescription>
      </DialogHeader>
      <FormError message={error} />
      <DialogFooter>
        <Button
          variant="ghost"
          onClick={onClose}
          disabled={mutation.isPending}
        >
          Keep it
        </Button>
        <Button
          variant="destructive"
          onClick={confirm}
          disabled={mutation.isPending}
        >
          {mutation.isPending ? "Deleting…" : "Delete agent"}
        </Button>
      </DialogFooter>
    </>
  );
}
