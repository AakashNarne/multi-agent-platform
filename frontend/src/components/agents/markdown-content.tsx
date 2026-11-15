"use client";

import * as React from "react";
import ReactMarkdown, { type Components } from "react-markdown";
import rehypeKatex from "rehype-katex";
import remarkGfm from "remark-gfm";
import remarkMath from "remark-math";

import s from "./markdown-content.module.css";

/**
 * Markdown body for agent replies in the run console. GFM is on so pipe
 * tables render as real tables. remark-math + rehype-katex render $inline$
 * and $$block$$ LaTeX (KaTeX stylesheet imported once in app/layout.tsx,
 * since Next.js only allows global CSS imports there). Links open in a new
 * tab. Typography lives in markdown-content.module.css and reads its scale
 * from the surrounding text size, so it fits wherever it is dropped.
 */

const components: Components = {
  a: ({ children, href }) => (
    <a href={href} target="_blank" rel="noopener noreferrer">
      {children}
    </a>
  ),
  table: ({ children }) => (
    <div className={s.tableWrap}>
      <table>{children}</table>
    </div>
  ),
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

const REMARK = [remarkGfm, remarkMath];
const REHYPE = [rehypeKatex];

// Memoised on its one string prop: the console re-renders twice a second
// while a run is live, and re-parsing every finished reply each tick is the
// most expensive thing on screen.
export const MarkdownContent = React.memo(function MarkdownContent({
  content,
}: {
  content: string;
}): React.ReactElement {
  return (
    <div className={s.md}>
      <ReactMarkdown
        remarkPlugins={REMARK}
        rehypePlugins={REHYPE}
        components={components}
      >
        {normalizeLatexDelimiters(content)}
      </ReactMarkdown>
    </div>
  );
});
