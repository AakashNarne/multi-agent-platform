"use client";

import * as React from "react";
import Link from "next/link";
import { Pencil, Play, Trash2 } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { InteractiveCard } from "@/components/motion/interactive-card";
import { Magnetic } from "@/components/motion/magnetic";
import { Reveal } from "@/components/motion/reveal";
import {
  CreateAgentDialog,
  DeleteAgentDialog,
  EditAgentDialog,
} from "@/components/agents/agent-dialogs";
import { RunConsole, type ConsoleSubject } from "@/components/agents/run-console";
import { useAgents } from "@/lib/api/hooks";
import type { AgentRead } from "@/lib/api/types";

export default function MyAgentsPage(): React.ReactElement {
  const { data, isPending, isError, error } = useAgents();

  const [showCreate, setShowCreate] = React.useState(false);
  const [editing, setEditing] = React.useState<AgentRead | null>(null);
  const [deleting, setDeleting] = React.useState<AgentRead | null>(null);
  const [subject, setSubject] = React.useState<ConsoleSubject | null>(null);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-4">
        <p className="text-sm text-muted leading-relaxed max-w-2xl">
          Your configured agents. Each agent is a system prompt, a role, an
          allowed tool set, and optional memory + LLM config. Run an agent to
          send a message through it and see the live event tail.
        </p>
        <Magnetic strength={0.35}>
          <Button onClick={() => setShowCreate(true)}>+ new agent</Button>
        </Magnetic>
      </div>

      {isPending ? (
        <div className="space-y-3">
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} className="h-24" />
          ))}
        </div>
      ) : isError ? (
        <Card>
          <CardContent className="pt-6 text-sm text-destructive">
            Failed to load agents: {error.message}
          </CardContent>
        </Card>
      ) : data.length === 0 ? (
        <Card>
          <CardContent className="pt-6 text-sm text-muted">
            No agents yet. Click <strong>+ new agent</strong> above to create
            one, or add a pre-built agent from the{" "}
            <Link href="/agents" className="underline underline-offset-2">
              catalog
            </Link>
            .
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-3">
          {data.map((a, i) => (
            <Reveal key={a.id} index={i}>
            <InteractiveCard>
              <div className="p-5 flex items-start justify-between gap-4">
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="font-semibold">{a.name}</span>
                    {a.template_id !== null ? (
                      <Badge variant="outline" className="font-mono text-[10px]">
                        pre-built
                      </Badge>
                    ) : null}
                  </div>
                  <div className="text-xs text-muted">{a.role}</div>
                  <div className="font-mono text-xs text-muted mt-1">{a.id}</div>
                  <div className="mt-3 flex flex-wrap gap-1">
                    {a.tools.length > 0 ? (
                      a.tools.map((t) => (
                        <Badge key={t} variant="accent" className="font-mono">
                          {t}
                        </Badge>
                      ))
                    ) : (
                      <span className="text-xs text-muted">no tools</span>
                    )}
                  </div>
                </div>
                <div className="flex flex-col gap-2 shrink-0">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setSubject({ kind: "agent", agent: a })}
                    aria-label="Run agent"
                  >
                    <Play /> run
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setEditing(a)}
                    aria-label="Edit agent"
                  >
                    <Pencil /> edit
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => setDeleting(a)}
                    aria-label="Delete agent"
                    className="text-destructive hover:text-destructive"
                  >
                    <Trash2 /> delete
                  </Button>
                </div>
              </div>
            </InteractiveCard>
            </Reveal>
          ))}
        </div>
      )}

      <CreateAgentDialog open={showCreate} onOpenChange={setShowCreate} />
      <EditAgentDialog agent={editing} onClose={() => setEditing(null)} />
      <DeleteAgentDialog agent={deleting} onClose={() => setDeleting(null)} />
      <RunConsole subject={subject} onClose={() => setSubject(null)} />
    </div>
  );
}
