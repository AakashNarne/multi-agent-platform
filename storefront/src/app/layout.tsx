import type { Metadata } from "next";
import type { ReactNode } from "react";

import "./globals.css";
import { Nav } from "@/components/nav";
import { Footer } from "@/components/footer";
import { DEFAULT_THEME, THEME_COOKIE_KEY, THEME_NAMES } from "@/lib/theme";

export const metadata: Metadata = {
  title: "Multi-Agent Platform — self-hostable AI agent orchestration",
  description:
    "A self-hostable platform for building, running, and selling AI agents and workflows. One-time purchase. Local-first. Open dependencies.",
};

/**
 * Pre-paint theme stamp. The storefront has no theme provider, so this script
 * is the only thing that writes data-theme: it reads the shared map_theme
 * cookie and falls back to the default. Running in <head> means the attribute
 * is set before the first paint, so a dark-theme visitor never sees a bone
 * flash. Cookies ignore port, which is what lets a choice made here carry into
 * the app on the same host (THEME.md §Themes).
 */
const THEME_INIT_SCRIPT = `(function(){try{var C=${JSON.stringify(
  THEME_COOKIE_KEY,
)};var D=${JSON.stringify(DEFAULT_THEME)};var V=${JSON.stringify(
  THEME_NAMES,
)};var t=D;var m=document.cookie.match(new RegExp("(?:^|; )"+C+"=([^;]*)"));if(m){var c=decodeURIComponent(m[1]);if(V.indexOf(c)>=0)t=c}document.documentElement.setAttribute("data-theme",t)}catch(e){}})();`;

export default function RootLayout({
  children,
}: {
  children: ReactNode;
}): React.ReactElement {
  return (
    <html lang="en" data-theme={DEFAULT_THEME} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
      </head>
      <body>
        <Nav />
        <main>{children}</main>
        <Footer />
      </body>
    </html>
  );
}
