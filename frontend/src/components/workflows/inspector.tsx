"use client";

import * as React from "react";

import { MarkdownContent } from "@/components/agents/markdown-content";
import { identityColor, monogram } from "@/components/instrument/identity";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import type { AgentRead } from "@/lib/api/types";
import type { NodeFormState } from "@/lib/workflows/translate";

import { ArrowIcon, TrashIcon } from "./icons";
import styles from "./side-panel.module.css";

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
  const agent = agents.find((a) => a.id === form.agentId);
  return (
    <div className={styles.inspector}>
      <header className={styles.subject}>
        <span
          className={styles.subjectMark}
          style={{ background: agent ? identityColor(agent.id) : "transparent" }}
          data-unbound={agent ? undefined : "true"}
          aria-hidden="true"
        >
          {agent ? monogram(agent.name) : "?"}
        </span>
        <span className={styles.subjectText}>
          <span className={styles.subjectName}>{agent?.name ?? "No agent picked"}</span>
          <span className={styles.subjectMeta}>
            step {nodeId}
            {agent ? ` · ${agent.tools.length} ${agent.tools.length === 1 ? "tool" : "tools"}` : ""}
          </span>
        </span>
        <Button variant="ghost" size="sm" className={styles.danger} onClick={onDelete}>
          <TrashIcon size={13} />
          Delete step
        </Button>
      </header>

      <div className={styles.field}>
        <Label htmlFor="node-agent">Agent</Label>
        <select
          id="node-agent"
          value={form.agentId ?? ""}
          onChange={(e) => onChange({ ...form, agentId: e.target.value || null })}
        >
          <option value="">Pick an agent</option>
          {agents.map((a) => (
            <option key={a.id} value={a.id}>
              {a.name}
            </option>
          ))}
        </select>
        <p className={styles.hint}>The agent that does the work for this step.</p>
      </div>

      <div className={styles.field}>
        <Label htmlFor="node-input">What this step is asked</Label>
        <Textarea
          id="node-input"
          rows={4}
          className={styles.code}
          value={form.input}
          onChange={(e) => onChange({ ...form, input: e.target.value })}
          placeholder={"{{ inputs.text }}\nor\nSummarise: {{ scratchpad.fetch }}"}
        />
        <p className={styles.hint}>
          <code>{"{{ inputs.text }}"}</code> is your question. <code>{"{{ scratchpad.<step id> }}"}</code> is an
          earlier step’s answer.
        </p>
      </div>

      <div className={styles.field}>
        <Label htmlFor="node-key">Step ID</Label>
        <Input
          id="node-key"
          className={styles.code}
          value={form.nodeKey}
          onChange={(e) => onChange({ ...form, nodeKey: sanitiseId(e.target.value) })}
          maxLength={64}
        />
        <p className={styles.hint}>
          A short name other steps use to read this one’s answer, as <code>scratchpad.&lt;id&gt;</code>.
        </p>
      </div>

      {output ? (
        <section className={styles.outputBlock}>
          <h3 className={styles.sectionTitle}>Latest answer</h3>
          <div className={styles.markdown}>
            <MarkdownContent content={output} />
          </div>
        </section>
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
    <div className={styles.inspector}>
      <header className={styles.subject}>
        <span className={styles.link}>
          <code>{source}</code>
          <ArrowIcon />
          <code>{target}</code>
        </span>
        <Button variant="ghost" size="sm" className={styles.danger} onClick={onDelete}>
          <TrashIcon size={13} />
          Delete link
        </Button>
      </header>

      <div className={styles.field}>
        <Label htmlFor="edge-cond">Only continue if</Label>
        <Input
          id="edge-cond"
          className={styles.code}
          value={condition ?? ""}
          onChange={(e) => onChange(e.target.value ? e.target.value : null)}
          placeholder="not_empty:scratchpad.fetch"
        />
        <p className={styles.hint}>Leave empty to always pass the answer on.</p>
        <details className={styles.details}>
          <summary>How to write a condition</summary>
          <p>
            Checks: <code>not_empty</code>, <code>empty</code>, <code>equals:k:v</code>, <code>contains:k:s</code>,{" "}
            <code>gt|gte|lt|lte:k:n</code>, <code>matches:k:regex</code>. Combine them with <code>and(...)</code>,{" "}
            <code>or(...)</code> and <code>not(...)</code>.
          </p>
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
