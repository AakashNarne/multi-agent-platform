import { notFound } from "next/navigation";
import type { Metadata } from "next";

import "./lab.css";
import { labFontVariables } from "./fonts";
import { LabShell } from "@/components/lab/lab-shell";
import { Treatment } from "@/components/lab/treatment";
import { HeroA } from "@/components/lab/hero-a";
import { HeroB } from "@/components/lab/hero-b";
import { HeroC } from "@/components/lab/hero-c";

/**
 * Throwaway route for picking a visual direction from real pixels rather than
 * from a description. Deleted, along with components/lab/, once the call is
 * made. Development only — a production build 404s it.
 */
export const metadata: Metadata = {
  title: "Direction lab",
  robots: { index: false, follow: false },
};

export default function LabPage(): React.ReactElement {
  if (process.env.NODE_ENV === "production") notFound();

  return (
    <LabShell fontVariables={labFontVariables}>
      <Treatment
        direction="a"
        name="Graphite & Vermilion"
        note="Instrument panel. One saturated colour, hairline rules, mono specifications."
        hero={<HeroA />}
      />
      <Treatment
        direction="b"
        name="Ink Only"
        note="No brand chroma. Colour is reserved for status; type and motion carry the page."
        hero={<HeroB />}
      />
      <Treatment
        direction="c"
        name="Graphite & Cobalt"
        note="The control — nearest the AI house style, included so rejecting it is a decision."
        hero={<HeroC />}
      />
    </LabShell>
  );
}
