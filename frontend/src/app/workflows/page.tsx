"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Pencil, Trash2, GitFork } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { InteractiveCard } from "@/components/motion/interactive-card";
import { Magnetic } from "@/components/motion/magnetic";
import { Reveal } from "@/components/motion/reveal";
import {
  useAgents,
  useCreateWorkflow,
  useDeleteWorkflow,
  useWorkflows,
} from "@/lib/api/hooks";

export default function WorkflowsPage(): React.ReactElement {
  const router = useRouter();
  const { data, isPending, isError, error } = useWorkflows();
  const agents = useAgents();
  const createMutation = useCreateWorkflow();
  const deleteMutation = useDeleteWorkflow();
  const [creating, setCreating] = React.useState(false);
  const [createError, setCreateError] = React.useState<string | null>(null);

  const createBlank = async (): Promise<void> => {
    setCreateError(null);
    const firstAgent = agents.data?.[0];
    if (!firstAgent) {
      setCreateError(
        "Create an agent first. Every workflow node needs an agent to bind to.",
      );
      return;
    }
    setCreating(true);
    try {
      const wf = await createMutation.mutateAsync({
        name: "Untitled workflow",
        description: "",
        // Start with one bound node so the backend validator (which requires
        // at least one node on create) is satisfied. The user immediately
        // re-edits in the builder.
        nodes: [
          {
            id: "n1",
            agent_id: firstAgent.id,
            input: "{{ inputs.text }}",
          },
        ],
        edges: [],
      });
      router.push(`/workflows/${wf.id}`);
    } catch (e) {
      setCreateError((e as Error).message);
    } finally {
      setCreating(false);
    }
  };

  const remove = async (id: string, name: string): Promise<void> => {
    if (!confirm(`Delete workflow "${name}"? Triggers pointing at it will also be deleted.`)) {
      return;
    }
    try {
      await deleteMutation.mutateAsync(id);
    } catch (e) {
      alert(`Delete failed: ${(e as Error).message}`);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-4">
        <p className="text-sm text-muted leading-relaxed max-w-2xl">
          Multi-agent workflows. Each workflow is a DAG of agent nodes with
          optional conditional edges. Click a row to open the visual builder.
        </p>
        <Magnetic strength={0.35}>
          <Button onClick={createBlank} disabled={creating}>
            {creating ? "creating..." : "+ new workflow"}
          </Button>
        </Magnetic>
      </div>

      {createError !== null ? (
        <Card>
          <CardContent className="pt-6 text-xs text-destructive">
            {createError}
          </CardContent>
        </Card>
      ) : null}

      {isPending ? (
        <div className="space-y-3">
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} className="h-28" />
          ))}
        </div>
      ) : isError ? (
        <Card>
          <CardContent className="pt-6 text-sm text-destructive">
            Failed to load workflows: {error.message}
          </CardContent>
        </Card>
      ) : data.length === 0 ? (
        <Card>
          <CardContent className="pt-6 text-sm text-muted">
            No workflows yet. Click <strong>+ new workflow</strong> above.
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-3">
          {data.map((w, i) => (
            <Reveal key={w.id} index={i}>
              <InteractiveCard>
                <div className="p-5 flex items-start justify-between gap-4">
                  <Link
                    href={`/workflows/${w.id}`}
                    className="flex-1 min-w-0 cursor-pointer"
                  >
                    <div className="flex items-center gap-2">
                      <GitFork
                        className="size-4 text-muted shrink-0"
                        strokeWidth={1.75}
                      />
                      <div className="font-semibold">{w.name}</div>
                    </div>
                    <div className="text-xs text-muted mt-1">
                      {w.description || "n/a"}
                    </div>
                    <div className="font-mono text-xs text-muted mt-1">{w.id}</div>
                    <div className="text-xs text-muted mt-2">
                      {w.definition.nodes.length} node
                      {w.definition.nodes.length === 1 ? "" : "s"} ·{" "}
                      {w.definition.edges.length} edge
                      {w.definition.edges.length === 1 ? "" : "s"}
                    </div>
                  </Link>
                  <div className="flex flex-col gap-2 shrink-0">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => router.push(`/workflows/${w.id}`)}
                      aria-label="Open workflow builder"
                    >
                      <Pencil strokeWidth={1.75} /> open
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => remove(w.id, w.name)}
                      className="text-destructive hover:text-destructive"
                      aria-label="Delete workflow"
                    >
                      <Trash2 strokeWidth={1.75} /> delete
                    </Button>
                  </div>
                </div>
              </InteractiveCard>
            </Reveal>
          ))}
        </div>
      )}
    </div>
  );
}
