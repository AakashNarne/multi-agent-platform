"use client";

import * as React from "react";


import { ToolButton } from "@/components/panel/toolbar";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";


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
}: RunComposerProps): React.ReactElement {
  return (
    <div>
      <div>
        <span>
          {mode === "simple" ? "ask" : "inputs"}
        </span>
        {mode === "simple" ? (
          <Input
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !running && !disabled) onRun();
            }}
            placeholder="a question for the first step…"
            aria-label="Question for this workflow"
          />
        ) : (
          <div>
            <Textarea
              rows={3}
              value={inputsJson}
              onChange={(e) => setInputsJson(e.target.value)}
              placeholder='{ "text": "hello" }'
              aria-label="Run inputs as JSON"
            />
            {jsonError !== null ? (
              <div>
                {jsonError}
              </div>
            ) : null}
          </div>
        )}
        <ToolButton
          onClick={onRun}
          disabled={running || disabled}
        >
          
          {running ? "starting" : "run"}
        </ToolButton>
      </div>
      <div>
        <span>
          {mode === "simple" ? (
            <>
              passed to the first step as{" "}
              <span>{"{{ inputs.text }}"}</span> —
              running saves first
            </>
          ) : (
            <>
              sent as the inputs object — templates read{" "}
              <span>
                {"{{ inputs.<key> }}"}
              </span>
            </>
          )}
        </span>
        <button
          type="button"
          onClick={() => setMode(mode === "simple" ? "json" : "simple")}
        >
          {mode === "simple" ? "json inputs" : "simple question"}
        </button>
      </div>
    </div>
  );
}
