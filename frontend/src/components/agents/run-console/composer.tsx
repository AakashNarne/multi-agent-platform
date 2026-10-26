import type * as React from "react";

import { Button } from "@/components/ui/button";

import { SendGlyph, StopGlyph } from "./glyphs";
import s from "./run-console.module.css";

interface ComposerProps {
  name: string | undefined;
  input: string;
  busy: boolean;
  canStop: boolean;
  stopping: boolean;
  taRef: React.RefObject<HTMLTextAreaElement | null>;
  onInputChange: (text: string) => void;
  onSend: () => void;
  onStop: () => void;
}

/** The message box under the transcript; Send turns into Stop while busy. */
export function Composer({
  name,
  input,
  busy,
  canStop,
  stopping,
  taRef,
  onInputChange,
  onSend,
  onStop,
}: ComposerProps): React.ReactElement {
  const onKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>): void => {
    if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
      e.preventDefault();
      onSend();
    }
  };

  return (
    <form
      className={s.composer}
      onSubmit={(e) => {
        e.preventDefault();
        onSend();
      }}
    >
      <div className={s.composerInner}>
        <label htmlFor="run-console-input" className="sr-only">
          Message {name ?? "the agent"}
        </label>
        <textarea
          id="run-console-input"
          ref={taRef}
          rows={1}
          className={s.input}
          value={input}
          onChange={(e) => onInputChange(e.target.value)}
          onKeyDown={onKeyDown}
          placeholder={
            busy
              ? `${name ?? "The agent"} is working. Draft your next message; send it when this reply ends.`
              : `Message ${name ?? "the agent"}`
          }
        />
        {busy ? (
          <Button
            type="button"
            variant="destructive"
            className={s.sendButton}
            onClick={onStop}
            disabled={!canStop || stopping}
            aria-label="Stop generating"
          >
            <StopGlyph />
            {stopping ? "Stopping" : "Stop"}
          </Button>
        ) : (
          <Button
            type="submit"
            variant="default"
            className={s.sendButton}
            disabled={input.trim().length === 0}
            aria-label="Send message"
          >
            Send
            <SendGlyph />
          </Button>
        )}
      </div>
      <p className={s.hint}>
        <kbd>Enter</kbd> sends, <kbd>Shift</kbd> + <kbd>Enter</kbd> starts a new line
      </p>
    </form>
  );
}
