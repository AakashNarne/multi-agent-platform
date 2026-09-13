import type { Metadata } from "next";
import type { ReactNode } from "react";

import "./globals.css";
// KaTeX's stylesheet, for the $math$ that markdown-content.tsx renders in the
// run console. This is rendering correctness rather than decoration — without
// it fractions and radicals collapse into unreadable inline text. Global CSS
// can only be imported from here.
import "katex/dist/katex.min.css";
import { QueryProvider } from "@/components/query-provider";
import { StartupOverlay } from "@/components/lifecycle/startup-overlay";
import { Shell } from "@/components/shell/shell";

export const metadata: Metadata = {
  title: "Multi-Agent Platform",
  description: "Control surface for the self-hosted multi-agent platform.",
};

export default function RootLayout({
  children,
}: {
  children: ReactNode;
}): React.ReactElement {
  return (
    <html lang="en">
      <body>
        <QueryProvider>
          {/* Desktop-shell splash; renders nothing in a plain browser. */}
          <StartupOverlay />
          <Shell>{children}</Shell>
        </QueryProvider>
      </body>
    </html>
  );
}
