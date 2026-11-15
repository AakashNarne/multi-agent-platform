import type * as React from "react";

import { Button } from "@/components/ui/button";
import { DialogTitle } from "@/components/ui/dialog";
import { type Status } from "@/components/runs/run-status";
import { StatusChip } from "@/components/instrument/status-chip";

import { idStyle } from "./format";
import { ExportGlyph, GaugeGlyph } from "./glyphs";
import s from "./run-console.module.css";

interface ConsoleHeaderProps {
  name: string | undefined;
  role: string | undefined;
  color: string;
  mark: string;
  isPreview: boolean;
  status: Status;
  railOpen: boolean;
  canExport: boolean;
  onToggleRail: () => void;
  onExport: () => void;
}

export function ConsoleHeader({
  name,
  role,
  color,
  mark,
  isPreview,
  status,
  railOpen,
  canExport,
  onToggleRail,
  onExport,
}: ConsoleHeaderProps): React.ReactElement {
  return (
    <header className={s.head}>
      <span className={s.headMark} style={idStyle(color)} aria-hidden="true">
        {mark}
      </span>
      <div className={s.headText}>
        <DialogTitle className={s.title}>{name ?? "Agent"}</DialogTitle>
        {role ? <p className={s.role}>{role}</p> : null}
      </div>
      <div className={s.headMeta}>
        {isPreview ? (
          <span className={s.preview}>Preview, nothing is saved</span>
        ) : null}
        <StatusChip status={status}>
          {status === "idle" ? "Ready" : undefined}
        </StatusChip>
        <Button
          variant="ghost"
          size="sm"
          className={s.railToggle}
          onClick={onToggleRail}
          aria-expanded={railOpen}
        >
          <GaugeGlyph />
          {railOpen ? "Conversation" : "Run details"}
        </Button>
        <Button
          variant="ghost"
          size="sm"
          onClick={onExport}
          disabled={!canExport}
          aria-label="Export conversation"
          title="Download the conversation as a Markdown file"
        >
          <ExportGlyph />
          <span className={s.exportWord}>Export</span>
        </Button>
      </div>
    </header>
  );
}
