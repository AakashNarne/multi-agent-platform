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
        foreground: "hsl(var(--foreground) / <alpha-value>)",
        muted: "hsl(var(--muted) / <alpha-value>)",
        accent: {
          DEFAULT: "hsl(var(--accent) / <alpha-value>)",
          foreground: "hsl(var(--accent-foreground) / <alpha-value>)",
        },
        border: "hsl(var(--border) / <alpha-value>)",
        ring: "hsl(var(--ring) / <alpha-value>)",
        destructive: "hsl(var(--destructive) / <alpha-value>)",
      },
      fontFamily: {
        sans: ["ui-sans-serif", "system-ui", "-apple-system", "SF Pro Text", "sans-serif"],
        display: ["ui-sans-serif", "system-ui", "-apple-system", "SF Pro Display", "sans-serif"],
        mono: ["ui-monospace", "SFMono-Regular", "Menlo", "monospace"],
      },
      letterSpacing: {
        tightest: "-0.04em",
      },
      borderRadius: {
        lg: "0",
        md: "0",
        sm: "0",
      },
    },
  },
  plugins: [require("tailwindcss-animate")],
};

export default config;
