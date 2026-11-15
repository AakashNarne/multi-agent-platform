"use client";

import * as React from "react";
import { animate, stagger } from "animejs";

import { Readout, ReadoutGroup } from "@/components/panel/readout";
import { useAnimeScope } from "@/lib/motion";

import { TOOL_LABELS, idStyle, str, suggestionsFor } from "./format";
import { ArrowGlyph, Chevron } from "./glyphs";
import type { ConsoleSubject } from "./types";
import s from "./run-console.module.css";

/**
 * What the transcript shows before the first message: who this agent is,
 * what it can use, and a couple of ways to start.
 */
export function Briefing({
  subject,
  color,
  mark,
  onPick,
}: {
  subject: ConsoleSubject;
  color: string;
  mark: string;
  onPick: (text: string) => void;
}): React.ReactElement {
  const isAgent = subject.kind === "agent";
  const name = isAgent ? subject.agent.name : subject.template.name;
  const tools = isAgent ? subject.agent.tools : subject.template.tools;
  const goals = isAgent ? subject.agent.goals : subject.template.goals;
  const instructions = isAgent
    ? subject.agent.instructions
    : subject.template.instructions;

  const ref = useAnimeScope<HTMLDivElement>(({ reduced }) => {
    if (reduced || ref.current === null) return;
    animate(ref.current.querySelectorAll("[data-rise]"), {
      opacity: [0, 1],
      y: [8, 0],
      duration: 520,
      delay: stagger(50),
      ease: "out(4)",
    });
  }, []);

  return (
    <div className={s.brief} ref={ref}>
      <div className={s.briefHead} data-rise>
        <span className={s.briefMark} style={idStyle(color)} aria-hidden="true">
          {mark}
        </span>
        <div>
          <h3 className={s.briefTitle}>Ask {name} something</h3>
          {goals.trim() !== "" ? <p className={s.briefLede}>{goals}</p> : null}
        </div>
      </div>

      <div className={s.suggestions} data-rise>
        {suggestionsFor(tools).map((text) => (
          <button
            key={text}
            type="button"
            className={s.suggestion}
            onClick={() => onPick(text)}
          >
            <span>{text}</span>
            <ArrowGlyph />
          </button>
        ))}
      </div>

      <div className={s.briefFacts} data-rise>
        <ReadoutGroup>
          <SubjectFacts subject={subject} />
          <Readout label="Tools">
            {tools.length === 0 ? (
              "None, answers from the model only"
            ) : (
              <span className={s.toolList}>
                {tools.map((t) => (
                  <span key={t} className={s.toolTag} title={TOOL_LABELS[t] ?? t}>
                    {t}
                  </span>
                ))}
              </span>
            )}
          </Readout>
        </ReadoutGroup>
      </div>

      {instructions.trim() !== "" ? (
        <details className={s.instructions} data-rise>
          <summary>
            <Chevron />
            Its instructions
          </summary>
          <p>{instructions}</p>
        </details>
      ) : null}
    </div>
  );
}

/** The readouts that differ between a saved agent and a template preview. */
function SubjectFacts({ subject }: { subject: ConsoleSubject }): React.ReactElement {
  if (subject.kind === "agent") {
    const llm = subject.agent.llm_config;
    const memoryOn = subject.agent.memory_config["enabled"] === true;
    return (
      <>
        <Readout label="Model" mono>
          {str(llm, "model") ?? "App default"}
        </Readout>
        <Readout label="Provider" mono>
          {str(llm, "provider") ?? "App default"}
        </Readout>
        <Readout label="Memory">{memoryOn ? "On, remembers past runs" : "Off"}</Readout>
      </>
    );
  }
  return (
    <>
      <Readout label="Category">{subject.template.category}</Readout>
      <Readout label="Model tier" mono>
        {subject.template.model_tier}
      </Readout>
      <Readout label="Saves">Nothing, this is a preview</Readout>
    </>
  );
}
