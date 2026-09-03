import type { Config } from "tailwindcss";

const config: Config = {
  // Dark is selected by an explicit [data-theme="dark"] stamp, never by the OS.
  // Keeps the existing `dark:` variants working unchanged (THEME.md §Themes).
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
      },
      fontFamily: {
        sans: [
          "var(--font-inter)",
          "-apple-system",
          "BlinkMacSystemFont",
          "system-ui",
          "sans-serif",
        ],
        mono: ["ui-monospace", "SF Mono", "SFMono-Regular", "Menlo", "monospace"],
        // Terminal-inspired micro-labels (USEJARVIS skin). Reuses the mono
        // stack — no new font dependency (jarvis's Spline Sans Mono not added).
        metadata: ["ui-monospace", "SF Mono", "SFMono-Regular", "Menlo", "monospace"],
      },
      borderRadius: {
        lg: "var(--radius)",
        md: "calc(var(--radius) - 2px)",
        sm: "calc(var(--radius) - 4px)",
      },
      boxShadow: {
        sm: "var(--shadow-sm)",
        md: "var(--shadow-md)",
        glow: "var(--shadow-glow)",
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
      },
      animation: {
        // Durations and curves are read from the motion singleton, never
        // restated here. The two drift animations are ambient background
        // motion an order of magnitude slower than any UI tier, so they keep
        // their own duration and the plain ease-in-out keyword.
        "fade-up": "fade-up var(--motion-morph) var(--ease-morph) both",
        "ping-soft": "ping-soft 2s var(--ease-out) infinite",
        "drift-a": "drift-a 22s ease-in-out infinite",
        "drift-b": "drift-b 28s ease-in-out infinite",
      },
    },
  },
  plugins: [require("tailwindcss-animate")],
};

export default config;
