import type { Metadata } from "next";
import { Barlow, Barlow_Semi_Condensed, JetBrains_Mono } from "next/font/google";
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

// Self-hosted at build time by next/font, so the desktop app renders offline.
const barlow = Barlow({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  variable: "--font-barlow",
  display: "swap",
});
const barlowCond = Barlow_Semi_Condensed({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  variable: "--font-barlow-cond",
  display: "swap",
});
const jetbrains = JetBrains_Mono({
  subsets: ["latin"],
  weight: ["400", "500"],
  variable: "--font-jetbrains",
  display: "swap",
});

export const metadata: Metadata = {
  title: "Agent Platform",
  description: "Control surface for the self-hosted multi-agent platform.",
};

export default function RootLayout({
  children,
}: {
  children: ReactNode;
}): React.ReactElement {
  return (
    <html
      data-theme="dark"
      suppressHydrationWarning
      lang="en"
      className={`${barlow.variable} ${barlowCond.variable} ${jetbrains.variable}`}
    >
      <head>
        <script
          dangerouslySetInnerHTML={{
            __html: `(function(){try{var m=localStorage.getItem("agent-platform-theme-mode");if(m!=="system"&&m!=="light"&&m!=="dark")m="dark";document.documentElement.dataset.theme=m==="system"?(matchMedia("(prefers-color-scheme: dark)").matches?"dark":"light"):m;}catch(_){}})();`,
          }}
        />
      </head>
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
