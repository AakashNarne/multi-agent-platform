"use client";

/**
 * Library: the prebuilt agents. A ruled catalogue, one plate per template:
 * the small machine its tools make, what it does, what it needs, and the two
 * verbs — Try (nothing saved) and Install (an editable copy that runs here).
 */

import * as React from "react";
import Link from "next/link";
import { animate, stagger } from "animejs";

import { Fold, RouteShell, Segmented } from "@/components/panel";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { ToolAssembly } from "@/components/agents/tool-glyph";
import { MODEL_WORDS, PLAN_WORDS, abilitySentence } from "@/components/agents/library-copy";
import { useAgents, useAgentTemplates, useInstallTemplate } from "@/lib/api/hooks";
import type { AgentTemplate } from "@/lib/api/types";
import { EASE, useAnimeScope } from "@/lib/motion";

import styles from "./prebuilt-gallery.module.css";

interface PrebuiltGalleryProps {
  /** Opens a preview chat with the template — nothing is installed. */
  onTryTemplate: (template: AgentTemplate) => void;
  /** Install a template (shared with the preview sheet so both agree on state). */
  installer: TemplateInstaller;
}

export interface TemplateInstaller {
  /** Template id -> installed agent id. */
  installed: ReadonlyMap<string, string>;
  pendingId: string | null;
  failure: { id: string; message: string } | null;
  justInstalled: string | null;
  install: (t: AgentTemplate) => void;
}

/** Install state for the whole library, so the row and the preview sheet agree. */
export function useTemplateInstaller(): TemplateInstaller {
  const agents = useAgents();
  const mutation = useInstallTemplate();
  const [pendingId, setPendingId] = React.useState<string | null>(null);
  const [failure, setFailure] = React.useState<{ id: string; message: string } | null>(null);
  const [justInstalled, setJustInstalled] = React.useState<string | null>(null);

  const installed = React.useMemo(() => {
    const map = new Map<string, string>();
    for (const a of agents.data ?? []) {
      if (a.template_id !== null) map.set(a.template_id, a.id);
    }
    return map;
  }, [agents.data]);

  const install = (t: AgentTemplate): void => {
    if (installed.has(t.id) || pendingId !== null) return;
    setFailure(null);
    setPendingId(t.id);
    mutation.mutate(t.id, {
      onSuccess: () => setJustInstalled(t.id),
      onError: (err) => setFailure({ id: t.id, message: err.message }),
      onSettled: () => setPendingId(null),
    });
  };

  return { installed, pendingId, failure, justInstalled, install };
}

const ALL = "__all__";

export function PrebuiltGallery({ onTryTemplate, installer }: PrebuiltGalleryProps): React.ReactElement {
  const templates = useAgentTemplates();
  const [category, setCategory] = React.useState<string>(ALL);
  const { installed, pendingId, failure, justInstalled, install } = installer;

  const rows = React.useMemo(() => templates.data ?? [], [templates.data]);
  const categories = React.useMemo(() => {
    const counts = new Map<string, number>();
    for (const t of rows) counts.set(t.category, (counts.get(t.category) ?? 0) + 1);
    return [...counts.entries()].sort((a, b) => a[0].localeCompare(b[0]));
  }, [rows]);
  const visible = category === ALL ? rows : rows.filter((t) => t.category === category);

  const ready = rows.length > 0;
  const listRef = useAnimeScope<HTMLOListElement>(
    ({ reduced }) => {
      if (!ready || reduced) return;
      animate("[data-row]", {
        opacity: [0, 1],
        y: [10, 0],
        duration: 520,
        delay: stagger(45),
        ease: EASE.out,
      });
      animate("[data-part]", {
        opacity: [0, 1],
        duration: 420,
        delay: stagger(30, { start: 160 }),
        ease: EASE.out,
      });
    },
    [ready],
  );

  const installedCount = rows.filter((t) => installed.has(t.id)).length;
  const allIn = ready && installedCount === rows.length;
  const headline = allIn ? "Every prebuilt agent is installed" : "Prebuilt agents, ready to run";
  const lede = allIn
    ? "They all run on your computer now. Change any of them from Your agents."
    : "Each one is set up for a single job. Try it to see how it answers — nothing is saved. Install it and it runs here on your computer, where you can change it like one of your own.";

  return (
    <RouteShell>
      <Fold
        headline={headline}
        lede={lede}
        figures={
          ready
            ? [
                { label: "Available", value: rows.length },
                { label: "Installed", value: installedCount },
                { label: "Categories", value: categories.length },
              ]
            : undefined
        }
        actions={
          <Button asChild>
            <Link href="/agents">Your agents</Link>
          </Button>
        }
      />

      <section className={styles.catalog} aria-labelledby="catalog-title">
        <header className={styles.catalogHead}>
          <h2 id="catalog-title">Catalogue</h2>
          {categories.length > 1 ? (
            <div className={styles.filter}>
            <Segmented
              label="Category"
              value={category}
              onChange={setCategory}
              options={[
                { label: "All", value: ALL },
                ...categories.map(([name]) => ({ label: name, value: name })),
              ]}
            />
            </div>
          ) : null}
        </header>

        {templates.isError ? (
          <div className={styles.notice} role="alert">
            <p>
              <strong>The prebuilt agents didn’t load.</strong> The local engine may not be running (
              {templates.error.message}). Start it, then try again.
            </p>
            <Button size="sm" onClick={() => void templates.refetch()}>
              Try again
            </Button>
          </div>
        ) : templates.isPending ? (
          <ol className={styles.list} aria-label="Loading prebuilt agents" aria-busy="true">
            {[0, 1, 2, 3, 4].map((i) => (
              <li key={i} className={styles.row}>
                <Skeleton className={styles.skGlyph} />
                <div className={styles.main}>
                  <Skeleton className={styles.skName} />
                  <Skeleton className={styles.skLine} />
                </div>
              </li>
            ))}
          </ol>
        ) : rows.length === 0 ? (
          <div className={styles.notice}>
            <p>No prebuilt agents came with this install. You can still write one of your own in a minute.</p>
            <Button asChild size="sm" variant="default">
              <Link href="/agents?new=1">Write an agent</Link>
            </Button>
          </div>
        ) : (
          <ol ref={listRef} className={styles.list} aria-label="Prebuilt agents">
            {visible.map((t) => (
              <TemplateRow
                key={t.id}
                template={t}
                agentId={installed.get(t.id) ?? null}
                fresh={justInstalled === t.id}
                pending={pendingId === t.id}
                blocked={pendingId !== null && pendingId !== t.id}
                error={failure?.id === t.id ? failure.message : null}
                onTry={onTryTemplate}
                onInstall={install}
              />
            ))}
          </ol>
        )}
      </section>
    </RouteShell>
  );
}

export function Tick(): React.ReactElement {
  return (
    <svg width="10" height="10" viewBox="0 0 10 10" aria-hidden="true">
      <path d="M1.5 5.2 4 7.6 8.6 2.4" fill="none" stroke="currentColor" strokeWidth="1.5" />
    </svg>
  );
}

export function Spinner(): React.ReactElement {
  return <span className={styles.spinner} aria-hidden="true" />;
}

function TemplateRow({
  template: t,
  agentId,
  fresh,
  pending,
  blocked,
  error,
  onTry,
  onInstall,
}: {
  template: AgentTemplate;
  agentId: string | null;
  fresh: boolean;
  pending: boolean;
  blocked: boolean;
  error: string | null;
  onTry: (t: AgentTemplate) => void;
  onInstall: (t: AgentTemplate) => void;
}): React.ReactElement {
  const isInstalled = agentId !== null;
  const hasBrief = t.role.trim() !== "" || t.goals.trim() !== "" || t.instructions.trim() !== "";
  return (
    <li className={styles.row} data-row data-installed={isInstalled ? "true" : undefined}>
      <div className={styles.glyph}>
        <ToolAssembly tools={t.tools} size={28} />
      </div>

      <div className={styles.main}>
        <h3 className={styles.name}>{t.name}</h3>
        <p className={styles.summary}>{t.summary}</p>
        <p className={styles.abilities}>{abilitySentence(t.tools)}</p>
        {hasBrief ? (
          <details className={styles.brief}>
            <summary>What it’s told to do</summary>
            <dl>
              {t.role.trim() !== "" ? (
                <>
                  <dt>Role</dt>
                  <dd>{t.role}</dd>
                </>
              ) : null}
              {t.goals.trim() !== "" ? (
                <>
                  <dt>Goals</dt>
                  <dd>{t.goals}</dd>
                </>
              ) : null}
              {t.instructions.trim() !== "" ? (
                <>
                  <dt>Instructions</dt>
                  <dd>{t.instructions}</dd>
                </>
              ) : null}
            </dl>
          </details>
        ) : null}
      </div>

      <div className={styles.facts}>
        <span className={styles.category}>{t.category}</span>
        <span className={styles.badges}>
          <Badge title="The lowest plan that can run it">{PLAN_WORDS[t.min_tier]}</Badge>
          <Badge title="How capable a model it asks for">{MODEL_WORDS[t.model_tier]}</Badge>
        </span>
      </div>

      <div className={styles.actions}>
        <Button size="sm" onClick={() => onTry(t)} aria-label={`Try ${t.name}`}>
          Try
        </Button>
        {isInstalled ? (
          <span className={styles.installed}>
            <span className={styles.installedMark} data-fresh={fresh ? "true" : undefined}>
              <Tick />
              Installed
            </span>
            <Link href={`/agents?agent=${agentId}`} className={styles.open} aria-label={`Open ${t.name}`}>
              Open
            </Link>
          </span>
        ) : (
          <Button
            size="sm"
            variant="default"
            onClick={() => onInstall(t)}
            disabled={pending || blocked}
            aria-busy={pending}
            aria-label={`Install ${t.name}`}
          >
            {pending ? (
              <>
                <Spinner />
                Installing
              </>
            ) : error !== null ? (
              "Retry install"
            ) : (
              "Install"
            )}
          </Button>
        )}
      </div>

      {error !== null ? (
        <p className={styles.error} role="alert">
          Couldn’t install {t.name}: {error}. Check that the local engine is running, then retry.
        </p>
      ) : null}
    </li>
  );
}
