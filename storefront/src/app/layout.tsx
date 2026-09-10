import type { Metadata } from "next";
import type { ReactNode } from "react";

import "./globals.css";
import { fontVariables } from "./fonts";
import { Nav } from "@/components/nav";
import { Footer } from "@/components/footer";
import { MotionRoot } from "@/components/motion/motion-root";
import { DEFAULT_THEME, THEME_COOKIE_KEY, THEME_NAMES } from "@/lib/theme";
import {
  MOTION_ATTRIBUTE,
  MOTION_COOKIE_KEY,
  MOTION_LEVELS,
} from "@/lib/motion-level";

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
 *
 * It also stamps data-anim="on" so globals.css can hide JS-animated elements
 * before first paint — without it, SSR renders a reveal at opacity 1, the
 * effect sets it to 0, and it flashes. Stamped outside the try so a failure in
 * the theme logic cannot leave animations without their from-state; a client
 * with JS off never gets the attribute and sees fully-rendered content.
 */
const THEME_INIT_SCRIPT = `(function(){document.documentElement.dataset.anim="on";try{var C=${JSON.stringify(
  THEME_COOKIE_KEY,
)};var D=${JSON.stringify(DEFAULT_THEME)};var V=${JSON.stringify(
  THEME_NAMES,
)};var t=D;var m=document.cookie.match(new RegExp("(?:^|; )"+C+"=([^;]*)"));if(m){var c=decodeURIComponent(m[1]);if(V.indexOf(c)>=0)t=c}document.documentElement.setAttribute("data-theme",t)}catch(e){}})();`;

/**
 * Pre-paint motion level, read from the same cookie the app writes when
 * someone picks a motion setting in its preferences drawer. The storefront
 * only ever reads it — there is no control here.
 *
 * "full" is the absence of the attribute, so only the two quieter levels are
 * ever stamped; index 0 of the roster is "full", which is what the `> 0`
 * guards.
 */
const MOTION_INIT_SCRIPT = `(function(){try{var C=${JSON.stringify(
  MOTION_COOKIE_KEY,
)};var V=${JSON.stringify(MOTION_LEVELS)};var A=${JSON.stringify(
  MOTION_ATTRIBUTE,
)};var m=document.cookie.match(new RegExp("(?:^|; )"+C+"=([^;]*)"));if(!m)return;var v=decodeURIComponent(m[1]);if(V.indexOf(v)>0)document.documentElement.setAttribute(A,v)}catch(e){}})();`;

export default function RootLayout({
  children,
}: {
  children: ReactNode;
}): React.ReactElement {
  return (
    <html
      lang="en"
      data-theme={DEFAULT_THEME}
      className={fontVariables}
      suppressHydrationWarning
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
        <script dangerouslySetInnerHTML={{ __html: MOTION_INIT_SCRIPT }} />
      </head>
      <body>
        <MotionRoot />
        <Nav />
        <main>{children}</main>
        <Footer />
      </body>
    </html>
  );
}
