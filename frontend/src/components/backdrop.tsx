import * as React from "react";

/**
 * Fixed, non-interactive engineered backdrop. A fine dot grid plus two slowly
 * drifting accent blooms give the surface ambient life without any scroll or
 * pointer cost — the blooms animate transform/scale only (GPU), and the whole
 * layer is masked so it never competes with content. Drift auto-disables under
 * prefers-reduced-motion via the global guard in globals.css.
 *
 * Dark mode only: in light mode the texture reads as a grey tint over the
 * white canvas, so the layer is hidden entirely.
 */
export function Backdrop(): React.ReactElement {
  return (
    <div
      aria-hidden
      className="pointer-events-none fixed inset-0 z-0 hidden overflow-hidden dark:block"
    >
      <div
        className="absolute inset-0 opacity-[0.6]"
        style={{
          backgroundImage:
            "radial-gradient(hsl(var(--grid) / 0.05) 1px, transparent 1px)",
          backgroundSize: "32px 32px",
          maskImage:
            "radial-gradient(120% 90% at 12% 0%, black, transparent 75%)",
          WebkitMaskImage:
            "radial-gradient(120% 90% at 12% 0%, black, transparent 75%)",
        }}
      />
      <div
        className="absolute -left-40 -top-48 h-[34rem] w-[34rem] rounded-full opacity-[0.07] blur-3xl animate-drift-a"
        style={{ background: "hsl(var(--accent))", willChange: "transform" }}
      />
      <div
        className="absolute right-0 top-1/3 h-[26rem] w-[26rem] rounded-full opacity-[0.05] blur-3xl animate-drift-b"
        style={{ background: "hsl(var(--accent))", willChange: "transform" }}
      />
    </div>
  );
}
