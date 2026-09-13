"use client";

import * as React from "react";

import { MarkdownContent } from "@/components/agents/markdown-content";
import { PaneSection } from "@/components/panel/pane";
import { ToolButton } from "@/components/panel/toolbar";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import type { AgentRead } from "@/lib/api/types";
import type { NodeFormState } from "@/lib/workflows/translate";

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
    <div>
      <div>
        <span>{nodeId}</span>
        <ToolButton
          onClick={onDelete}
        >
          delete step
        </ToolButton>
      </div>

      <div>
        <Label htmlFor="node-key">
          step id
        </Label>
        <Input
          id="node-key"
          value={form.nodeKey}
          onChange={(e) =>
            onChange({ ...form, nodeKey: sanitiseId(e.target.value) })
          }
          maxLength={64}
        />
        <p>
          used by conditions and{" "}
          <span>scratchpad.&lt;id&gt;</span> templates
        </p>
      </div>

      <div>
        <Label htmlFor="node-agent">
          agent
        </Label>
        <select
          id="node-agent"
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
        <p>the agent that runs this step</p>
      </div>

      <div>
        <Label htmlFor="node-input">
          input template
        </Label>
        <Textarea
          id="node-input"
          rows={4}
          value={form.input}
          onChange={(e) => onChange({ ...form, input: e.target.value })}
          placeholder={
            "{{ inputs.text }}\nor\nSummarise: {{ scratchpad.fetch }}"
          }
        />
        <p>
          tokens: <span>{"{{ inputs.<key> }}"}</span> /{" "}
          <span>{"{{ scratchpad.<nodeId> }}"}</span> —
          upstream outputs land in the scratchpad keyed by step id
        </p>
      </div>

      {output ? (
        <PaneSection label="latest output">
          <div>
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
    <div>
      <div>
        <span>
          {source} ▸ {target}
        </span>
        <ToolButton
          onClick={onDelete}
        >
          delete
        </ToolButton>
      </div>

      <div>
        <Label htmlFor="edge-cond">
          run the next step only if
        </Label>
        <Input
          id="edge-cond"
          value={condition ?? ""}
          onChange={(e) => onChange(e.target.value ? e.target.value : null)}
          placeholder="not_empty:scratchpad.fetch"
        />
        <details>
          <summary>
            condition syntax
          </summary>
          <div>
            Empty = always continue. Atomic ops:{" "}
            <span>not_empty</span>,{" "}
            <span>empty</span>,{" "}
            <span>equals:k:v</span>,{" "}
            <span>contains:k:s</span>,{" "}
            <span>gt|gte|lt|lte:k:n</span>,{" "}
            <span>matches:k:regex</span>. Combinators:{" "}
            <span>and(...)</span> /{" "}
            <span>or(...)</span> /{" "}
            <span>not(...)</span>.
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
