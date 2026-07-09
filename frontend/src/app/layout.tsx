import type { Metadata } from "next";
import type { ReactNode } from "react";
import { GeistSans } from "geist/font/sans";
import { GeistMono } from "geist/font/mono";

import "./globals.css";
import "katex/dist/katex.min.css";
import { ThemeProvider } from "@/components/theme-provider";
import { QueryProvider } from "@/components/query-provider";
import { AccentProvider } from "@/components/preferences/accent-provider";
import { Sidebar } from "@/components/sidebar";
import { Header } from "@/components/header";
import { Backdrop } from "@/components/backdrop";
import { PageTransition } from "@/components/motion/page-transition";

export const metadata: Metadata = {
  title: "Multi-Agent Platform",
  description: "Control surface for the self-hosted multi-agent platform.",
};

/**
 * Pre-paint accent restore: applies the persisted accent scale before first
 * paint so a custom accent never flashes amber. Mirrors
 * lib/theme/accent-scale.ts#applyAccentScales; storage key from
 * lib/theme/storage.ts (inlined — this must run before any bundle loads).
 */
const ACCENT_INIT_SCRIPT = `(function(){try{var s=JSON.parse(localStorage.getItem("map:accent-scale"));if(!s||!s.light||!s.dark)return;var r=document.documentElement.style;var k=Object.keys(s.light);for(var i=0;i<k.length;i++){r.setProperty("--accent-light-"+k[i],String(s.light[k[i]]));if(s.dark[k[i]])r.setProperty("--accent-dark-"+k[i],String(s.dark[k[i]]))}}catch(e){}})();`;

export default function RootLayout({
  children,
}: {
  children: ReactNode;
}): React.ReactElement {
  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={`${GeistSans.variable} ${GeistMono.variable}`}
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: ACCENT_INIT_SCRIPT }} />
      </head>
      <body className="font-sans">
        <ThemeProvider
          attribute="class"
          defaultTheme="dark"
          enableSystem
          disableTransitionOnChange
        >
          <AccentProvider>
            <QueryProvider>
              <Backdrop />
              <div className="relative flex min-h-[100dvh]">
                <Sidebar />
                <div className="flex min-w-0 flex-1 flex-col">
                  <Header />
                  <main className="mx-auto w-full max-w-[1400px] flex-1 px-6 py-8">
                    <PageTransition>{children}</PageTransition>
                  </main>
                </div>
              </div>
            </QueryProvider>
          </AccentProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
