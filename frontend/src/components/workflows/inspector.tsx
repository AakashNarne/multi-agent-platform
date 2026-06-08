"use client";

import * as React from "react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import type { AgentRead } from "@/lib/api/types";
import type { NodeFormState } from "@/components/workflows/translate";

interface NodeInspectorProps {
  nodeId: string;
  form: NodeFormState;
  agents: AgentRead[];
  onChange: (next: NodeFormState) => void;
  onDelete: () => void;
}

export function NodeInspector({
  nodeId,
  form,
  agents,
  onChange,
  onDelete,
}: NodeInspectorProps): React.ReactElement {
  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-semibold">Node</h3>
        <Button variant="ghost" size="sm" onClick={onDelete} className="text-destructive">
          delete
        </Button>
      </div>
      <div className="font-mono text-[10px] text-muted">{nodeId}</div>

      <div className="space-y-1">
        <Label htmlFor="node-key">Node ID</Label>
        <Input
          id="node-key"
          value={form.nodeKey}
          onChange={(e) =>
            onChange({ ...form, nodeKey: sanitiseId(e.target.value) })
          }
          maxLength={64}
        />
        <div className="text-[10px] text-muted">
          stable identifier referenced by edges and{" "}
          <span className="font-mono">scratchpad.&lt;id&gt;</span> templates
        </div>
      </div>

      <div className="space-y-1">
        <Label htmlFor="node-agent">Agent</Label>
        <select
          id="node-agent"
          className="flex h-9 w-full border border-faint bg-canvas px-3 py-1 text-sm"
          value={form.agentId ?? ""}
          onChange={(e) => onChange({ ...form, agentId: e.target.value || null })}
        >
          <option value="">Pick an agent</option>
          {agents.map((a) => (
            <option key={a.id} value={a.id}>
              {a.name} ({a.id.slice(0, 8)})
            </option>
          ))}
        </select>
      </div>

      <div className="space-y-1">
        <Label htmlFor="node-input">Input template</Label>
        <Textarea
          id="node-input"
          rows={4}
          className="font-mono text-xs"
          value={form.input}
          onChange={(e) => onChange({ ...form, input: e.target.value })}
          placeholder={"{{ inputs.text }}\nor\nSummarise: {{ scratchpad.fetch }}"}
        />
        <div className="text-[10px] text-muted leading-snug">
          Tokens: <span className="font-mono">{"{{ inputs.<key> }}"}</span> /{" "}
          <span className="font-mono">{"{{ scratchpad.<nodeId> }}"}</span>.
          Upstream node outputs land in the scratchpad keyed by node id.
        </div>
      </div>
    </div>
  );
}

interface EdgeInspectorProps {
  source: string;
  target: string;
  condition: string | null;
  onChange: (condition: string | null) => void;
  onDelete: () => void;
}

export function EdgeInspector({
  source,
  target,
  condition,
  onChange,
  onDelete,
}: EdgeInspectorProps): React.ReactElement {
  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-semibold">Edge</h3>
        <Button variant="ghost" size="sm" onClick={onDelete} className="text-destructive">
          delete
        </Button>
      </div>
      <div className="font-mono text-[11px] text-muted">
        {source} → {target}
      </div>
      <div className="space-y-1">
        <Label htmlFor="edge-cond">Condition (optional)</Label>
        <Input
          id="edge-cond"
          value={condition ?? ""}
          onChange={(e) => onChange(e.target.value ? e.target.value : null)}
          placeholder="not_empty:scratchpad.fetch"
          className="font-mono text-xs"
        />
        <div className="text-[10px] text-muted leading-snug">
          Empty = always traverse. Atomic ops: <span className="font-mono">not_empty</span>,{" "}
          <span className="font-mono">empty</span>, <span className="font-mono">equals:k:v</span>,{" "}
          <span className="font-mono">contains:k:s</span>,{" "}
          <span className="font-mono">gt|gte|lt|lte:k:n</span>,{" "}
          <span className="font-mono">matches:k:regex</span>. Combinators:{" "}
          <span className="font-mono">and(...)</span> / <span className="font-mono">or(...)</span> /{" "}
          <span className="font-mono">not(...)</span>.
        </div>
      </div>
    </div>
  );
}

function sanitiseId(raw: string): string {
  // Allow only letters / digits / underscore / hyphen, lowercase, so template
  // tokens like {{ scratchpad.n1 }} always resolve cleanly.
  return raw
    .toLowerCase()
    .replace(/[^a-z0-9_-]/g, "_")
    .slice(0, 64);
}
