"use client";

import * as React from "react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";

import { PlayIcon } from "./icons";
import styles from "./run-composer.module.css";

export type ComposerMode = "simple" | "json";

interface RunComposerProps {
  mode: ComposerMode;
  setMode: (m: ComposerMode) => void;
  question: string;
  setQuestion: (q: string) => void;
  inputsJson: string;
  setInputsJson: (s: string) => void;
  onRun: () => void;
  running: boolean;
  disabled: boolean;
  jsonError: string | null;
  /** Put the caret in the question box on mount (arriving from a list "Run"). */
  autoFocus?: boolean;
}

/**
 * Persistent run bar under the canvas. Simple mode sends the question as
 * `{inputs: {text}}` — the convention every node's default template
 * (`{{ inputs.text }}`) reads from. JSON mode exposes the raw inputs object
 * for workflows that template multiple keys.
 */
export function RunComposer({
  mode,
  setMode,
  question,
  setQuestion,
  inputsJson,
  setInputsJson,
  onRun,
  running,
  disabled,
  jsonError,
  autoFocus = false,
}: RunComposerProps): React.ReactElement {
  const questionRef = React.useRef<HTMLInputElement>(null);
  React.useEffect(() => {
    if (autoFocus) questionRef.current?.focus();
  }, [autoFocus]);

  return (
    <div className={styles.composer}>
      <div className={styles.row}>
        <label className={styles.label} htmlFor={mode === "simple" ? "workflow-question" : "workflow-inputs"}>
          {mode === "simple" ? "Ask" : "Inputs"}
        </label>
        {mode === "simple" ? (
          <Input
            id="workflow-question"
            className={styles.input}
            value={question}
            ref={questionRef}
            onChange={(e) => setQuestion(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !running && !disabled) onRun();
            }}
            placeholder="A question for the first step…"
            aria-label="Question for this workflow"
          />
        ) : (
          <div className={styles.json}>
            <Textarea
              id="workflow-inputs"
              rows={3}
              className={styles.code}
              value={inputsJson}
              onChange={(e) => setInputsJson(e.target.value)}
              placeholder='{ "text": "hello" }'
              aria-label="Run inputs as JSON"
              aria-invalid={jsonError !== null}
            />
            {jsonError !== null ? (
              <p role="alert" className={styles.error}>
                {jsonError}
              </p>
            ) : null}
          </div>
        )}
        <Button variant="default" onClick={onRun} disabled={running || disabled} className={styles.run}>
          <PlayIcon />
          {running ? "Starting…" : "Run"}
        </Button>
      </div>
      <div className={styles.foot}>
        <span>
          {disabled
            ? "Add a step before running."
            : mode === "simple"
              ? (
                <>
                  Sent to the first step as <code>{"{{ inputs.text }}"}</code>. Running saves your changes first.
                </>
              )
              : (
                <>
                  Sent as the inputs object. Steps read each key as <code>{"{{ inputs.<key> }}"}</code>.
                </>
              )}
        </span>
        <button
          type="button"
          className={styles.toggle}
          onClick={() => setMode(mode === "simple" ? "json" : "simple")}
        >
          {mode === "simple" ? "Use JSON inputs" : "Use a plain question"}
        </button>
      </div>
    </div>
  );
}
