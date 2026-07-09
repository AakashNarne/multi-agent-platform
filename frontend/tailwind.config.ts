import type { Config } from "tailwindcss";

const config: Config = {
  darkMode: ["class"],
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
          foreground: "hsl(var(--accent-contrast) / <alpha-value>)",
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
      },
      transitionDuration: {
        short: "var(--duration-short)",
        medium: "var(--duration-medium)",
        long: "var(--duration-long)",
        state: "var(--duration-state)",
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
        "fade-up": "fade-up 0.5s cubic-bezier(0.16,1,0.3,1) both",
        "ping-soft": "ping-soft 2s cubic-bezier(0,0,0.2,1) infinite",
        "drift-a": "drift-a 22s ease-in-out infinite",
        "drift-b": "drift-b 28s ease-in-out infinite",
      },
    },
  },
  plugins: [require("tailwindcss-animate")],
};

export default config;
