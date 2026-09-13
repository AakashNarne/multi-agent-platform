import * as React from "react";




/**
 * The micro-label above a heading. Mono, uppercase, tracked out — the same
 * device the sidebar and the header use for their own labels, so a page reads
 * as part of the same surface rather than as a document dropped into it.
 */
export function Eyebrow({
  children,
}: {
  children: React.ReactNode;
}): React.ReactElement {
  return (
    <span
    >
      {children}
    </span>
  );
}

interface PageHeaderProps {
  /** Short category label. Names the section, not the page's contents. */
  eyebrow: string;
  /** The page's own heading. `<h2>` — the route title in the chrome is the h1. */
  title: string;
  /** One or two sentences on what this page is for. */
  lede: React.ReactNode;
  /** The page's primary action, right-aligned on wide viewports. */
  action?: React.ReactNode;
}

/**
 * Every route opened with a bare lede paragraph and no heading of its own,
 * which left the whole app with exactly one type size in the content area and
 * the only real title stuck in the 15px sticky chrome. This is that missing
 * level: eyebrow, display heading, lede, and a slot for the one action the
 * page exists to offer.
 *
 * It carries its own Reveal so a route does not have to remember to animate
 * its own first block, and so the arrival is identical everywhere.
 */
export function PageHeader({
  eyebrow,
  title,
  lede,
  action,
}: PageHeaderProps): React.ReactElement {
  return (
    
      <div>
        <div>
          <Eyebrow>{eyebrow}</Eyebrow>
          <h2>
            {title}
          </h2>
          <p>{lede}</p>
        </div>
        {action ? <div>{action}</div> : null}
      </div>
    
  );
}
