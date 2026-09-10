"use client";

import * as React from "react";
import { Play } from "lucide-react";

import { ToolButton } from "@/components/panel/toolbar";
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
    <div className="shrink-0 border-t border-faint bg-panel px-2.5 py-2">
      <div className="flex items-start gap-2">
        <span className="shrink-0 pt-1.5 font-mono text-[10px] uppercase tracking-[0.1em] text-metadata">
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
            className="h-7 flex-1 border-faint bg-canvas px-2 text-[12px]"
          />
        ) : (
          <div className="flex-1 space-y-1">
            <Textarea
              rows={3}
              className="border-faint bg-canvas font-mono text-xs"
              value={inputsJson}
              onChange={(e) => setInputsJson(e.target.value)}
              placeholder='{ "text": "hello" }'
              aria-label="Run inputs as JSON"
            />
            {jsonError !== null ? (
              <div className="font-mono text-[11px] text-destructive">
                {jsonError}
              </div>
            ) : null}
          </div>
        )}
        <ToolButton
          onClick={onRun}
          disabled={running || disabled}
          className="h-7 border-accent/50 px-2 text-accent-text hover:bg-accent hover:text-accent-foreground"
        >
          <Play className="size-2.5" strokeWidth={2} />
          {running ? "starting" : "run"}
        </ToolButton>
      </div>
      <div className="mt-1 flex items-center justify-between gap-3 pl-[38px]">
        <span className="min-w-0 truncate font-mono text-[10px] text-metadata">
          {mode === "simple" ? (
            <>
              passed to the first step as{" "}
              <span className="text-accent-text">{"{{ inputs.text }}"}</span> —
              running saves first
            </>
          ) : (
            <>
              sent as the inputs object — templates read{" "}
              <span className="text-accent-text">
                {"{{ inputs.<key> }}"}
              </span>
            </>
          )}
        </span>
        <button
          type="button"
          onClick={() => setMode(mode === "simple" ? "json" : "simple")}
          className={cn(
            "shrink-0 font-mono text-[10px] uppercase tracking-[0.08em] transition-colors duration-motion-standard ease-morph",
            mode === "json"
              ? "text-accent-text"
              : "text-metadata hover:text-foreground",
          )}
        >
          {mode === "simple" ? "json inputs" : "simple question"}
        </button>
      </div>
    </div>
  );
}
