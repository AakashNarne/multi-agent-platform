"use client";

import * as React from "react";
import { Play } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";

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
    <div className="border-t border-faint bg-panel px-6 py-3">
      <div className="flex items-start gap-3">
        {mode === "simple" ? (
          <Input
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !running && !disabled) onRun();
            }}
            placeholder="Ask your workflow a question…"
            className="flex-1 h-10 text-sm"
          />
        ) : (
          <div className="flex-1 space-y-1">
            <Textarea
              rows={3}
              className="font-mono text-xs"
              value={inputsJson}
              onChange={(e) => setInputsJson(e.target.value)}
              placeholder='{ "text": "hello" }'
            />
            {jsonError ? (
              <div className="text-xs text-destructive">{jsonError}</div>
            ) : null}
          </div>
        )}
        <Button
          onClick={onRun}
          disabled={running || disabled}
          className="h-10 px-5 shrink-0"
        >
          <Play className="h-4 w-4 mr-1.5" />
          {running ? "Starting…" : "Run"}
        </Button>
      </div>
      <div className="flex items-center justify-between mt-1.5">
        <span className="text-[10px] text-muted">
          {mode === "simple" ? (
            <>
              Your question is passed to the first step as{" "}
              <span className="font-mono">{"{{ inputs.text }}"}</span>. Running
              saves the workflow first.
            </>
          ) : (
            <>
              Sent as the <span className="font-mono">inputs</span> object —
              templates read keys via{" "}
              <span className="font-mono">{"{{ inputs.<key> }}"}</span>.
            </>
          )}
        </span>
        <button
          type="button"
          onClick={() => setMode(mode === "simple" ? "json" : "simple")}
          className={cn(
            "text-[10px] font-mono transition-colors",
            mode === "json" ? "text-accent" : "text-muted hover:text-foreground",
          )}
        >
          {mode === "simple" ? "advanced: JSON inputs" : "back to simple question"}
        </button>
      </div>
    </div>
  );
}
