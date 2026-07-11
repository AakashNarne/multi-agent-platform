"use client";

import * as React from "react";
import ReactMarkdown, { type Components } from "react-markdown";
import rehypeKatex from "rehype-katex";
import remarkGfm from "remark-gfm";
import remarkMath from "remark-math";

/**
 * Markdown body for agent responses inside the run-console bubble. GFM is on
 * so ASCII pipe tables render as real tables. remark-math + rehype-katex
 * render $inline$ and $$block$$ LaTeX (KaTeX stylesheet imported once in
 * app/layout.tsx, since Next.js only allows global CSS imports there).
 * Links open in a new tab. All styling stays inside the bubble's text-sm
 * scale and the dark-theme tokens (border-faint / bg-canvas / bg-elevated /
 * text-accent) used elsewhere.
 */

const components: Components = {
  h1: ({ children }) => (
    <h1 className="mb-2 mt-3 text-base font-semibold first:mt-0">{children}</h1>
  ),
  h2: ({ children }) => (
    <h2 className="mb-1.5 mt-3 text-[0.95rem] font-semibold first:mt-0">
      {children}
    </h2>
  ),
  h3: ({ children }) => (
    <h3 className="mb-1 mt-2.5 text-sm font-semibold first:mt-0">{children}</h3>
  ),
  h4: ({ children }) => (
    <h4 className="mb-1 mt-2 text-sm font-semibold first:mt-0">{children}</h4>
  ),
  p: ({ children }) => (
    <p className="my-2 leading-relaxed first:mt-0 last:mb-0">{children}</p>
  ),
  ul: ({ children }) => (
    <ul className="my-2 list-disc space-y-1 pl-5 first:mt-0 last:mb-0">
      {children}
    </ul>
  ),
  ol: ({ children }) => (
    <ol className="my-2 list-decimal space-y-1 pl-5 first:mt-0 last:mb-0">
      {children}
    </ol>
  ),
  li: ({ children }) => <li className="leading-relaxed">{children}</li>,
  a: ({ children, href }) => (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className="text-accent underline underline-offset-2 hover:opacity-80"
    >
      {children}
    </a>
  ),
  strong: ({ children }) => (
    <strong className="font-semibold">{children}</strong>
  ),
  em: ({ children }) => <em className="italic">{children}</em>,
  blockquote: ({ children }) => (
    <blockquote className="my-2 border-l-2 border-accent/40 pl-3 italic text-muted">
      {children}
    </blockquote>
  ),
  hr: () => <hr className="my-3 border-faint" />,
  // Block code: the wrapping <pre> gets the panel styling and neutralises the
  // inline-code chip styling on its inner <code>.
  pre: ({ children }) => (
    <pre className="my-2 overflow-x-auto rounded-md border border-faint bg-canvas p-3 font-mono text-xs leading-relaxed [&_code]:rounded-none [&_code]:bg-transparent [&_code]:p-0">
      {children}
    </pre>
  ),
  code: ({ children }) => (
    <code className="rounded bg-canvas px-1 py-0.5 font-mono text-[0.85em]">
      {children}
    </code>
  ),
  table: ({ children }) => (
    <div className="my-2 overflow-x-auto">
      <table className="w-full border-collapse text-xs">{children}</table>
    </div>
  ),
  th: ({ children }) => (
    <th className="border border-faint bg-elevated px-3 py-1.5 text-left font-semibold">
      {children}
    </th>
  ),
  td: ({ children }) => (
    <td className="border border-faint px-3 py-1.5 align-top">{children}</td>
  ),
  tr: ({ children }) => <tr className="even:bg-elevated/60">{children}</tr>,
};

// Some models emit LaTeX's alternate delimiters -- a backslash followed by a
// square bracket for block math, a backslash followed by a parenthesis for
// inline math -- instead of the dollar-sign form remark-math recognizes.
// CommonMark's own backslash-escaping rules eat that backslash before the
// bracket/paren first, so those would otherwise render as plain brackets
// wrapped around raw LaTeX source. Normalize to dollar delimiters before the
// markdown parser ever sees the text.
const BLOCK_MATH_DELIMITERS = /\\\[([\s\S]*?)\\\]/g;
const INLINE_MATH_DELIMITERS = /\\\(([\s\S]*?)\\\)/g;

function normalizeLatexDelimiters(text: string): string {
  return text
    .replace(BLOCK_MATH_DELIMITERS, (_match, expr: string) => `$$${expr}$$`)
    .replace(INLINE_MATH_DELIMITERS, (_match, expr: string) => `$${expr}$`);
}

export function MarkdownContent({
  content,
}: {
  content: string;
}): React.ReactElement {
  return (
    <div className="min-w-0 break-words">
      <ReactMarkdown
        remarkPlugins={[remarkGfm, remarkMath]}
        rehypePlugins={[rehypeKatex]}
        components={components}
      >
        {normalizeLatexDelimiters(content)}
      </ReactMarkdown>
    </div>
  );
}
