import type { Config } from "tailwindcss";

const config: Config = {
  // Dark is selected by an explicit [data-theme="dark"] stamp, never by the OS,
  // matching the in-product frontend (THEME.md §Themes).
  darkMode: ["selector", '[data-theme="dark"]'],
  content: ["./src/**/*.{ts,tsx}"],
  theme: {
    container: {
      center: true,
      padding: "1.5rem",
      screens: { "2xl": "1280px" },
    },
    extend: {
      colors: {
        // Minimalistic-but-bold. Values come from globals.css, which mirrors
        // the in-product palette so buyers see one coherent product identity
        // before and after purchase (THEME.md §Themes).
        // <alpha-value> so the /N opacity modifiers used across the site
        // (border-foreground/10, bg-destructive/5) actually resolve.
        background: "hsl(var(--background) / <alpha-value>)",
        // Elevated ground for cards and panels. Mirrors the frontend's
        // --bg-elevated so a card reads the same before and after purchase.
        surface: "hsl(var(--surface) / <alpha-value>)",
        foreground: "hsl(var(--foreground) / <alpha-value>)",
        muted: "hsl(var(--muted) / <alpha-value>)",
        accent: {
          DEFAULT: "hsl(var(--accent) / <alpha-value>)",
          foreground: "hsl(var(--accent-foreground) / <alpha-value>)",
          // --accent is a FILL token (4.20:1 on the bone ground). Anything that
          // renders accent as text uses this instead — same split as the
          // frontend, same reason. See THEME.md.
          text: "hsl(var(--text-accent) / <alpha-value>)",
        },
        border: "hsl(var(--border) / <alpha-value>)",
        ring: "hsl(var(--ring) / <alpha-value>)",
        destructive: "hsl(var(--destructive) / <alpha-value>)",
      },
      // Loaded in app/fonts.ts via next/font, so each face is self-hosted and
      // metric-matched to its fallback. The literal stacks are the pre-swap
      // fallbacks only — the variables are what actually render.
      fontFamily: {
        sans: ["var(--font-inter)", "ui-sans-serif", "system-ui", "sans-serif"],
        display: ["var(--font-inter-tight)", "var(--font-inter)", "ui-sans-serif", "sans-serif"],
        mono: ["var(--font-jetbrains-mono)", "ui-monospace", "SFMono-Regular", "Menlo", "monospace"],
      },
      letterSpacing: {
        // Inter Tight is already a tight cut; -0.04em on top of it collides
        // the counters. This is the residual optical correction, not a
        // substitute for a display face.
        tightest: "-0.02em",
      },
      // Bound to the same CSS custom properties anime.js reads, so a CSS
      // transition and a JS animation collapse together when motion is
      // reduced — there is one switch, not two. Mirrors the frontend's config.
      transitionTimingFunction: {
        standard: "var(--ease-standard)",
        apple: "var(--ease-apple-web)",
        out: "var(--ease-out)",
        jarvis: "var(--ease-jarvis)",
        morph: "var(--ease-morph)",
      },
      transitionDuration: {
        short: "var(--duration-short)",
        medium: "var(--duration-medium)",
        long: "var(--duration-long)",
        state: "var(--duration-state)",
        // Motion tiers. Preferred vocabulary for new work: pick a tier, never
        // a literal duration.
        fast: "var(--motion-fast)",
        standard: "var(--motion-standard)",
        morph: "var(--motion-morph)",
      },
      // Hardcoded rather than driven by --radius: the storefront carries no
      // palette.css. Keep these in step with frontend/tailwind.config.ts, whose
      // ladder resolves to the same 6 / 4 / 2px.
      borderRadius: {
        lg: "0.375rem",
        md: "0.25rem",
        sm: "0.125rem",
      },
    },
  },
  plugins: [require("tailwindcss-animate")],
};

export default config;
