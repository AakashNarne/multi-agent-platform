import type { Metadata } from "next";
import type { ReactNode } from "react";

import "./globals.css";
import { Nav } from "@/components/nav";
import { Footer } from "@/components/footer";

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
    <html lang="en">
      <body>
        <Nav />
        <main>{children}</main>
        <Footer />
      </body>
    </html>
  );
}
