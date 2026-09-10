import type { Config } from "tailwindcss";

const config: Config = {
  // Dark is selected by an explicit [data-theme="dark"] stamp, never by the OS,
  // and is now the DEFAULT theme rather than the opt-in — so a bare `:root` with
  // no stamp is dark too. Keeps the existing `dark:` variants working unchanged
  // (THEME.md §Themes). Note this means a `dark:` variant is the common case and
  // an unprefixed utility is the light one, which is the reverse of the usual
  // Tailwind assumption: prefer the semantic colour tokens, which need neither.
  darkMode: ["selector", '[data-theme="dark"]'],
  content: ["./src/**/*.{ts,tsx}"],
  theme: {
    container: {
      center: true,
      padding: "1.5rem",
      screens: { "2xl": "1400px" },
    },
    extend: {
      colors: {
        // Semantic tokens only (THEME.md). Primitives (--gray-*,
        // --accent-light/dark-*) never appear here or in JSX.
        canvas: "hsl(var(--bg-canvas) / <alpha-value>)",
        panel: "hsl(var(--bg-wash) / <alpha-value>)",
        elevated: "hsl(var(--bg-elevated) / <alpha-value>)",
        hover: "hsl(var(--bg-hover) / <alpha-value>)",
        faint: "hsl(var(--border-default) / <alpha-value>)",
        muted: "hsl(var(--text-muted) / <alpha-value>)",
        metadata: "hsl(var(--text-metadata) / <alpha-value>)",
        secondary: "hsl(var(--text-secondary) / <alpha-value>)",
        accent: {
          DEFAULT: "hsl(var(--accent) / <alpha-value>)",
          // --accent-fg, not --accent-contrast: it resolves to the on-colour
          // the accent generator computed for the user's own accent, falling
          // back to --accent-contrast when no custom accent is set. A pale
          // picked accent therefore gets dark ink instead of unreadable white.
          foreground: "hsl(var(--accent-fg) / <alpha-value>)",
        },
        "accent-text": "hsl(var(--text-accent) / <alpha-value>)",
        foreground: "hsl(var(--text-primary) / <alpha-value>)",
        background: "hsl(var(--bg-elevated) / <alpha-value>)",
        destructive: {
          DEFAULT: "hsl(var(--status-destructive) / <alpha-value>)",
          foreground: "hsl(var(--accent-contrast) / <alpha-value>)",
        },
        success: "hsl(var(--status-success) / <alpha-value>)",
        warning: "hsl(var(--status-warning) / <alpha-value>)",
        border: "hsl(var(--border-default) / <alpha-value>)",
        "border-strong": "hsl(var(--border-strong) / <alpha-value>)",
        input: "hsl(var(--border-default) / <alpha-value>)",
        ring: "hsl(var(--ring-focus) / <alpha-value>)",
        // Agent lifecycle state palette (THEME.md §state). Separate from the
        // brand accent and the status-* set; consumed by future status dots /
        // badges — not applied to any screen in this token pass.
        state: {
          idle: "hsl(var(--state-idle) / <alpha-value>)",
          thinking: "hsl(var(--state-thinking) / <alpha-value>)",
          awaiting: "hsl(var(--state-awaiting) / <alpha-value>)",
          running: "hsl(var(--state-running) / <alpha-value>)",
          success: "hsl(var(--state-success) / <alpha-value>)",
          failed: "hsl(var(--state-failed) / <alpha-value>)",
        },
        // Categorical chart series. Separate from both the brand accent and
        // the status set on purpose: a chart that borrows either will silently
        // put two adjacent series in the same hue the next time the palette
        // moves. Recharts reads these as hsl() strings in SVG attributes, which
        // the browser re-resolves on a theme flip without a re-render.
        chart: {
          1: "hsl(var(--chart-1) / <alpha-value>)",
          2: "hsl(var(--chart-2) / <alpha-value>)",
          3: "hsl(var(--chart-3) / <alpha-value>)",
          4: "hsl(var(--chart-4) / <alpha-value>)",
          5: "hsl(var(--chart-5) / <alpha-value>)",
        },
        // The saturated siblings of the ramp above. Large graphics only —
        // instrument strokes and fills, an accent bar, a display-size
        // headline. Anything at label size or below takes `chart-N`, which is
        // the one that passes AA as text.
        display: {
          1: "hsl(var(--chart-1-display) / <alpha-value>)",
          2: "hsl(var(--chart-2-display) / <alpha-value>)",
          3: "hsl(var(--chart-3-display) / <alpha-value>)",
          4: "hsl(var(--chart-4-display) / <alpha-value>)",
          5: "hsl(var(--chart-5-display) / <alpha-value>)",
        },
      },
      // The type scale (styles/theme/typography.css, generated from
      // design/tokens.json). Seven fixed steps plus the fluid hero, each
      // carrying its own line-height and tracking. New work picks a step; a
      // `text-[13px]` bracket value is a bug, because it is exactly how the app
      // ended up with no hierarchy in the first place.
      fontSize: {
        hero: ["var(--text-hero)", { lineHeight: "var(--leading-hero)", letterSpacing: "var(--tracking-hero)" }],
        display: ["var(--text-display)", { lineHeight: "var(--leading-display)", letterSpacing: "var(--tracking-display)" }],
        title: ["var(--text-title)", { lineHeight: "var(--leading-title)", letterSpacing: "var(--tracking-title)" }],
        section: ["var(--text-section)", { lineHeight: "var(--leading-section)", letterSpacing: "var(--tracking-section)" }],
        lede: ["var(--text-lede)", { lineHeight: "var(--leading-lede)", letterSpacing: "var(--tracking-lede)" }],
        body: ["var(--text-body)", { lineHeight: "var(--leading-body)", letterSpacing: "var(--tracking-body)" }],
        dense: ["var(--text-dense)", { lineHeight: "var(--leading-dense)", letterSpacing: "var(--tracking-dense)" }],
        label: ["var(--text-label)", { lineHeight: "var(--leading-label)", letterSpacing: "var(--tracking-label)" }],
      },
      fontFamily: {
        sans: [
          "var(--font-inter)",
          "-apple-system",
          "BlinkMacSystemFont",
          "system-ui",
          "sans-serif",
        ],
        display: [
          "var(--font-inter-tight)",
          "var(--font-inter)",
          "ui-sans-serif",
          "sans-serif",
        ],
        mono: ["var(--font-jetbrains-mono)", "ui-monospace", "SFMono-Regular", "Menlo", "monospace"],
        // Terminal-inspired micro-labels. Same face as mono — one loaded mono
        // rather than whatever `ui-monospace` resolves to per OS, which was
        // three different advance widths and broke label alignment.
        metadata: ["var(--font-jetbrains-mono)", "ui-monospace", "SFMono-Regular", "Menlo", "monospace"],
      },
      letterSpacing: {
        // Inter Tight is already a tight cut; -0.04em on top of it collides
        // the counters. This is the residual optical correction, not a
        // substitute for a display face. Mirrors the storefront's config.
        tightest: "-0.02em",
      },
      // Four radii, one per kind of thing (design/tokens.json → geometry).
      // `mark` is a status square or badge, `control` is anything pressed or
      // typed into, `surface` is anything floating above the page, `grid` is
      // square because a rounded data table is the clearest tell of a generic
      // dashboard. The lg/md/sm ladder stays pointed at --radius (= control)
      // so shadcn components keep working.
      borderRadius: {
        mark: "var(--radius-mark)",
        control: "var(--radius-control)",
        surface: "var(--radius-surface)",
        grid: "var(--radius-grid)",
        lg: "var(--radius)",
        md: "max(0px, calc(var(--radius) - 2px))",
        sm: "max(0px, calc(var(--radius) - 4px))",
      },
      // The elevation ladder (styles/theme/elevation.css). A shadow means the
      // surface is above the page — resting card, hovered card, floating
      // menu, modal. A panel that is part of the page takes none.
      boxShadow: {
        contact: "var(--shadow-contact)",
        lift: "var(--shadow-lift)",
        float: "var(--shadow-float)",
        overlay: "var(--shadow-overlay)",
      },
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
        // Motion tiers (styles/theme/motion.css). Preferred vocabulary for new
        // work: pick a tier, never a literal duration.
        fast: "var(--motion-fast)",
        "motion-standard": "var(--motion-standard)",
        morph: "var(--motion-morph)",
        // The gated fourth tier. Available as a utility so a CSS-only signature
        // moment can use it, but the six moments it exists for are named in
        // design/tokens.json §motion — nothing else may reach for it.
        signature: "var(--motion-signature)",
      },
      keyframes: {
        "fade-up": {
          from: { opacity: "0", transform: "translateY(8px)" },
          to: { opacity: "1", transform: "translateY(0)" },
        },
        "ping-soft": {
          "0%": { transform: "scale(1)", opacity: "0.5" },
          "75%, 100%": { transform: "scale(2.2)", opacity: "0" },
        },
        // The status mark's running state. Opacity only: a 6px square that
        // scales lands on half pixels and blurs against the hairline grid.
        "pulse-mark": {
          "0%, 100%": { opacity: "1" },
          "50%": { opacity: "0.35" },
        },
        shimmer: {
          "100%": { transform: "translateX(100%)" },
        },
        "drift-a": {
          "0%, 100%": { transform: "translate(0, 0) scale(1)" },
          "50%": { transform: "translate(8rem, 5rem) scale(1.15)" },
        },
        "drift-b": {
          "0%, 100%": { transform: "translate(0, 0) scale(1)" },
          "50%": { transform: "translate(-7rem, 4rem) scale(0.9)" },
        },
        // A hairline travelling left to right across a band, the way a sweep
        // line crosses a scope face. Transform only — no layout, no repaint of
        // anything under it.
        sweep: {
          "0%": { transform: "translateX(-100%)" },
          "100%": { transform: "translateX(100%)" },
        },
        breathe: {
          "0%, 100%": { opacity: "0.25" },
          "50%": { opacity: "0.6" },
        },
      },
      animation: {
        // Durations and curves are read from the motion singleton, never
        // restated here — including the ambient ones, which are an order of
        // magnitude slower than any UI tier and so live in the --ambient-*
        // group rather than in the tier ladder.
        "fade-up": "fade-up var(--motion-morph) var(--ease-morph) both",
        "ping-soft": "ping-soft 2s var(--ease-out) infinite",
        "pulse-mark": "pulse-mark 1.4s var(--ease-standard) infinite",
        "drift-a": "drift-a var(--ambient-drift) ease-in-out infinite",
        "drift-b": "drift-b var(--ambient-drift) ease-in-out infinite",
        // Ambient surface motion. Durations come from the motion singleton's
        // --ambient-* group, which goes to 0s (a full stop, not a speed-up) at
        // motion levels reduced/off and under the OS preference.
        sweep: "sweep var(--ambient-sweep) linear infinite",
        breathe: "breathe var(--ambient-breathe) ease-in-out infinite",
      },
    },
  },
  plugins: [require("tailwindcss-animate")],
};

export default config;
