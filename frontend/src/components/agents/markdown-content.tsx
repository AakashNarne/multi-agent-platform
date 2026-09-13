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
 * text-accent-text) used elsewhere.
 */

const components: Components = {
  h1: ({ children }) => (
    <h1>{children}</h1>
  ),
  h2: ({ children }) => (
    <h2>
      {children}
    </h2>
  ),
  h3: ({ children }) => (
    <h3>{children}</h3>
  ),
  h4: ({ children }) => (
    <h4>{children}</h4>
  ),
  p: ({ children }) => (
    <p>{children}</p>
  ),
  ul: ({ children }) => (
    <ul>
      {children}
    </ul>
  ),
  ol: ({ children }) => (
    <ol>
      {children}
    </ol>
  ),
  li: ({ children }) => <li>{children}</li>,
  a: ({ children, href }) => (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
    >
      {children}
    </a>
  ),
  strong: ({ children }) => (
    <strong>{children}</strong>
  ),
  em: ({ children }) => <em>{children}</em>,
  blockquote: ({ children }) => (
    <blockquote>
      {children}
    </blockquote>
  ),
  hr: () => <hr />,
  // Block code: the wrapping <pre> gets the panel styling and neutralises the
  // inline-code chip styling on its inner <code>.
  pre: ({ children }) => (
    <pre>
      {children}
    </pre>
  ),
  code: ({ children }) => (
    <code>
      {children}
    </code>
  ),
  table: ({ children }) => (
    <div>
      <table>{children}</table>
    </div>
  ),
  th: ({ children }) => (
    <th>
      {children}
    </th>
  ),
  td: ({ children }) => (
    <td>{children}</td>
  ),
  tr: ({ children }) => <tr>{children}</tr>,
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
    <div>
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
