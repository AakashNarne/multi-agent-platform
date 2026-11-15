"use client";

import * as React from "react";

import { Dialog, DialogContent } from "@/components/ui/dialog";
import { RunDialog } from "@/components/runs/run-dialog";
import { identityColor, monogram } from "@/components/instrument/identity";
import type { RunRead } from "@/lib/api/types";

import { Briefing } from "./briefing";
import { Composer } from "./composer";
import { ConsoleHeader } from "./console-header";
import { liveWordFor } from "./format";
import { RunRail } from "./run-rail";
import { TranscriptRow } from "./transcript-row";
import type { ConsoleSubject, RunConsoleProps } from "./types";
import { useRunSession } from "./use-run-session";
import s from "./run-console.module.css";

/**
 * The run console.
 *
 * An agent turn is not a text message, it is a run — it consumes tokens,
 * calls tools, takes measurable time, and can fail. So the surface is a
 * reading column (stone, 68ch, ruled turns) with an instrument rail beside it
 * (charcoal, the thing you watch): the run's live readouts, earlier runs and
 * the raw event tape. Tool calls are printed inline in the agent's turn as
 * compact readouts, each with its result folded into a <details>.
 *
 * It keeps the Radix `Dialog` underneath. Focus trap, Esc, overlay dismissal
 * and focus restoration are all load-bearing.
 *
 * Each subject the console opens for gets a fresh session: the session is
 * keyed by a counter that moves when a new subject arrives. Closing (subject
 * → null) keeps the session mounted, so a run still streaming when the
 * console closes keeps folding in and still refreshes the runs lists when it
 * finishes.
 */
export function RunConsole({
  subject,
  onClose,
}: RunConsoleProps): React.ReactElement {
  // React's "storing information from previous renders" pattern: the new
  // session starts in the same render the subject arrives, so an opening
  // console never paints a frame of the previous conversation.
  const [session, setSession] = React.useState<{
    prev: ConsoleSubject | null;
    n: number;
  }>({ prev: subject, n: 0 });
  if (subject !== session.prev) {
    setSession({ prev: subject, n: subject !== null ? session.n + 1 : session.n });
  }

  return <RunConsoleSession key={session.n} subject={subject} onClose={onClose} />;
}

function RunConsoleSession({
  subject,
  onClose,
}: RunConsoleProps): React.ReactElement {
  const open = subject !== null;
  const name =
    subject?.kind === "agent" ? subject.agent.name : subject?.template.name;
  const role =
    subject?.kind === "agent" ? subject.agent.role : subject?.template.role;
  const subjectId =
    subject?.kind === "agent" ? subject.agent.id : (subject?.template.id ?? "");
  const color = identityColor(subjectId);
  const mark = monogram(name ?? "Agent");
  const agentId = subject?.kind === "agent" ? subject.agent.id : null;

  const [selectedRun, setSelectedRun] = React.useState<RunRead | null>(null);
  const [railOpen, setRailOpen] = React.useState(false);
  const session = useRunSession(subject, name);
  const { status, turns, busy, elapsedMs, step } = session;
  const liveWord = liveWordFor(status);

  return (
    <>
      <Dialog open={open} onOpenChange={(next) => (next ? null : onClose())}>
        <DialogContent aria-describedby={undefined} className={s.console}>
          <ConsoleHeader
            name={name}
            role={role}
            color={color}
            mark={mark}
            isPreview={subject?.kind === "template"}
            status={status}
            railOpen={railOpen}
            canExport={session.hasExportable}
            onToggleRail={() => setRailOpen((v) => !v)}
            onExport={session.exportConversation}
          />

          <div className={s.log}>
            <div className={s.thread}>
              {turns.length === 0 ? (
                subject === null ? null : (
                  <Briefing
                    subject={subject}
                    color={color}
                    mark={mark}
                    onPick={session.pick}
                  />
                )
              ) : (
                turns.map((t) => (
                  <TranscriptRow
                    key={t.id}
                    turn={t}
                    busy={busy}
                    agentName={name ?? "Agent"}
                    color={color}
                    mark={mark}
                    live={
                      t.status === "pending"
                        ? { elapsedMs: elapsedMs ?? 0, step }
                        : null
                    }
                    onEdit={session.editUserTurn}
                    onRegenerate={session.regenerate}
                  />
                ))
              )}
              <div ref={session.bottomRef} />
            </div>
          </div>

          <RunRail
            open={railOpen}
            status={status}
            liveWord={liveWord}
            step={step}
            elapsedMs={elapsedMs}
            telemetry={session.telemetry}
            tape={session.tape}
            activeRunId={session.activeRunId}
            streamError={session.streamError}
            agentId={agentId}
            onSelectRun={setSelectedRun}
          />

          <Composer
            name={name}
            input={session.input}
            busy={busy}
            canStop={session.activeRunId !== null}
            stopping={session.stopping}
            taRef={session.taRef}
            onInputChange={session.onInputChange}
            onSend={session.send}
            onStop={session.stop}
          />

          <span className="sr-only" aria-live="polite">
            {status === "running" ? "" : liveWord === "No run yet" ? "" : liveWord}
          </span>
        </DialogContent>
      </Dialog>

      <RunDialog run={selectedRun} onClose={() => setSelectedRun(null)} />
    </>
  );
}
