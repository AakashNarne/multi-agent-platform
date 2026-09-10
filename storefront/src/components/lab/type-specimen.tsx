/**
 * The three type roles at the sizes they actually get used at, so the choice is
 * made on real text rather than on a font-menu preview.
 */
export function TypeSpecimen(): React.ReactElement {
  return (
    <div className="grid gap-10 md:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
      <div>
        <div className="lab-mono mb-6 text-xs uppercase tracking-wider text-muted">
          Display
        </div>
        <div className="lab-display space-y-4">
          <div className="text-6xl font-bold leading-none tracking-[-0.035em]">
            Orchestrate
          </div>
          <div className="text-4xl font-bold leading-tight tracking-[-0.03em]">
            Three commands and you&rsquo;re orchestrating.
          </div>
          <div className="text-2xl font-semibold leading-snug tracking-[-0.02em]">
            Own the platform. Skip the per-seat tax.
          </div>
        </div>

        <div className="lab-mono mb-6 mt-12 text-xs uppercase tracking-wider text-muted">
          Text
        </div>
        <p className="max-w-[65ch] leading-relaxed">
          Every step of a run — node started, completed, skipped or failed, each
          LLM message, every tool call — is published to a Redis channel and
          replayed over a websocket when you open the run. Refresh mid-run and
          the console rebuilds itself from the server&rsquo;s snapshot, not from
          whatever your tab happened to be holding.
        </p>
      </div>

      <div>
        <div className="lab-mono mb-6 text-xs uppercase tracking-wider text-muted">
          Mono
        </div>
        <div className="lab-mono space-y-3 text-sm">
          <div className="flex justify-between border-t border-border py-2">
            <span className="text-muted">run_id</span>
            <span>a41f9c2e</span>
          </div>
          <div className="flex justify-between border-t border-border py-2">
            <span className="text-muted">tokens</span>
            <span>18,402</span>
          </div>
          <div className="flex justify-between border-t border-border py-2">
            <span className="text-muted">elapsed</span>
            <span>00:41.68</span>
          </div>
          <div className="flex justify-between border-t border-border py-2">
            <span className="text-muted">provider</span>
            <span>ollama</span>
          </div>
          <p className="pt-4 text-xs leading-relaxed text-muted">
            Digits must line up column to column — that is the whole reason the
            mono face is a decision and not a default.
          </p>
        </div>
      </div>
    </div>
  );
}
