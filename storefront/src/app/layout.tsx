import type { Metadata } from "next";
import { Barlow, Barlow_Semi_Condensed, JetBrains_Mono } from "next/font/google";
import type { ReactNode } from "react";

import "./globals.css";
import { Nav } from "@/components/nav";
import { Footer } from "@/components/footer";

const barlow = Barlow({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  variable: "--font-barlow",
  display: "swap",
});
const barlowCond = Barlow_Semi_Condensed({
  subsets: ["latin"],
  weight: ["500"],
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
  title: "Multi-Agent Platform — self-hostable AI agent orchestration",
  description:
    "A self-hostable platform for building, running, and selling AI agents and workflows. One-time purchase. Local-first. Open dependencies.",
};

export default function RootLayout({
  children,
}: {
  children: ReactNode;
}): React.ReactElement {
  return (
    <html
      lang="en"
      data-ground="stone"
      className={`${barlow.variable} ${barlowCond.variable} ${jetbrains.variable}`}
    >
      <body>
        <Nav />
        <main id="main" tabIndex={-1}>{children}</main>
        <Footer />
      </body>
    </html>
  );
}
