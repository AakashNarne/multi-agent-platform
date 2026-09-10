"use client";

import * as React from "react";

import { MarkdownContent } from "@/components/agents/markdown-content";
import { PaneSection } from "@/components/panel/pane";
import { ToolButton } from "@/components/panel/toolbar";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import type { AgentRead } from "@/lib/api/types";
import type { NodeFormState } from "@/components/workflows/translate";

/**
 * The right-hand pane of the builder: what the selected step or connection is,
 * and the controls that change it.
 *
 * Same properties-inspector shape as the agent form — a mono label above each
 * control and a hairline between fields — so a click on the canvas lands on a
 * surface that reads like the rest of the app rather than like a settings
 * dialog embedded in a diagram.
 */

const HINT = "text-[10px] leading-snug text-metadata";
const FIELD_LABEL =
  "font-mono text-[10px] uppercase tracking-[0.08em] text-metadata";
const CONTROL = "h-7 border-faint bg-canvas px-2 font-mono text-[11px]";

interface NodeInspectorProps {
  nodeId: string;
  form: NodeFormState;
  agents: AgentRead[];
  onChange: (next: NodeFormState) => void;
  onDelete: () => void;
  /** This step's output from the latest run, shown so a click on a green node answers "what did this step produce". */
  output?: string | null;
}

export function NodeInspector({
  nodeId,
  form,
  agents,
  onChange,
  onDelete,
  output,
}: NodeInspectorProps): React.ReactElement {
  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-2">
        <span className="font-mono text-[11px] text-accent-text">{nodeId}</span>
        <ToolButton
          onClick={onDelete}
          className="text-destructive hover:bg-destructive/10 hover:text-destructive"
        >
          delete step
        </ToolButton>
      </div>

      <div className="space-y-1">
        <Label htmlFor="node-key" className={FIELD_LABEL}>
          step id
        </Label>
        <Input
          id="node-key"
          value={form.nodeKey}
          onChange={(e) =>
            onChange({ ...form, nodeKey: sanitiseId(e.target.value) })
          }
          maxLength={64}
          className={CONTROL}
        />
        <p className={HINT}>
          used by conditions and{" "}
          <span className="font-mono">scratchpad.&lt;id&gt;</span> templates
        </p>
      </div>

      <div className="space-y-1">
        <Label htmlFor="node-agent" className={FIELD_LABEL}>
          agent
        </Label>
        <select
          id="node-agent"
          className="flex h-7 w-full border border-faint bg-canvas px-2 font-mono text-[11px]"
          value={form.agentId ?? ""}
          onChange={(e) =>
            onChange({ ...form, agentId: e.target.value || null })
          }
        >
          <option value="">pick an agent</option>
          {agents.map((a) => (
            <option key={a.id} value={a.id}>
              {a.name} ({a.id.slice(0, 8)})
            </option>
          ))}
        </select>
        <p className={HINT}>the agent that runs this step</p>
      </div>

      <div className="space-y-1">
        <Label htmlFor="node-input" className={FIELD_LABEL}>
          input template
        </Label>
        <Textarea
          id="node-input"
          rows={4}
          className="border-faint bg-canvas font-mono text-[11px]"
          value={form.input}
          onChange={(e) => onChange({ ...form, input: e.target.value })}
          placeholder={
            "{{ inputs.text }}\nor\nSummarise: {{ scratchpad.fetch }}"
          }
        />
        <p className={HINT}>
          tokens: <span className="font-mono">{"{{ inputs.<key> }}"}</span> /{" "}
          <span className="font-mono">{"{{ scratchpad.<nodeId> }}"}</span> —
          upstream outputs land in the scratchpad keyed by step id
        </p>
      </div>

      {output ? (
        <PaneSection label="latest output">
          <div className="max-h-64 overflow-y-auto border border-faint bg-canvas p-2 text-xs">
            <MarkdownContent content={output} />
          </div>
        </PaneSection>
      ) : null}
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
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-2">
        <span className="min-w-0 truncate font-mono text-[11px] text-accent-text">
          {source} ▸ {target}
        </span>
        <ToolButton
          onClick={onDelete}
          className="text-destructive hover:bg-destructive/10 hover:text-destructive"
        >
          delete
        </ToolButton>
      </div>

      <div className="space-y-1">
        <Label htmlFor="edge-cond" className={FIELD_LABEL}>
          run the next step only if
        </Label>
        <Input
          id="edge-cond"
          value={condition ?? ""}
          onChange={(e) => onChange(e.target.value ? e.target.value : null)}
          placeholder="not_empty:scratchpad.fetch"
          className={CONTROL}
        />
        <details className={HINT}>
          <summary className="cursor-pointer select-none font-mono uppercase tracking-[0.08em] hover:text-foreground">
            condition syntax
          </summary>
          <div className="mt-1 leading-relaxed">
            Empty = always continue. Atomic ops:{" "}
            <span className="font-mono">not_empty</span>,{" "}
            <span className="font-mono">empty</span>,{" "}
            <span className="font-mono">equals:k:v</span>,{" "}
            <span className="font-mono">contains:k:s</span>,{" "}
            <span className="font-mono">gt|gte|lt|lte:k:n</span>,{" "}
            <span className="font-mono">matches:k:regex</span>. Combinators:{" "}
            <span className="font-mono">and(...)</span> /{" "}
            <span className="font-mono">or(...)</span> /{" "}
            <span className="font-mono">not(...)</span>.
          </div>
        </details>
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
