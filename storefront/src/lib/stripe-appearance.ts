/**
 * Stripe Elements theming.
 *
 * The card field renders inside a cross-origin iframe, which means it cannot
 * see this document's CSS custom properties — passing `hsl(var(--accent))`
 * resolves to nothing inside the frame. Every value therefore has to be read
 * out of the live document with getComputedStyle and handed over as a concrete
 * colour string. That is a separate code path from lib/motion/tokens.ts, which
 * reads the same kind of properties but keeps them as CSS for the page's own
 * use; this one has to leave the CSS variable world entirely.
 *
 * Without this the field renders in Stripe's default light theme: already
 * inconsistent against the dark theme before the redesign, and a plain white
 * box on the bone ground after it.
 */

import type { Appearance } from "@stripe/stripe-js";

/** `hsl(...)` built from a token holding an "H S% L%" channel triplet. */
function token(styles: CSSStyleDeclaration, name: string, fallback: string): string {
  const raw = styles.getPropertyValue(name).trim();
  return raw === "" ? fallback : `hsl(${raw})`;
}

/**
 * Reads the current theme's tokens off :root. Call it in an effect or an event
 * handler — never during render on the server, where there is no document.
 */
export function stripeAppearance(): Appearance {
  const styles = getComputedStyle(document.documentElement);
  const background = token(styles, "--background", "#efeae6");
  const foreground = token(styles, "--foreground", "#28241f");
  const muted = token(styles, "--muted", "#6c6660");
  const border = token(styles, "--border", "#d3c9c0");
  const accent = token(styles, "--accent", "#3568de");
  const destructive = token(styles, "--destructive", "#b1251b");

  return {
    // "flat" rather than "stripe": no inner shadow and no rounding of its own,
    // which is what lets the field sit flush inside the site's square-cornered
    // chrome instead of reading as an embedded widget.
    theme: "flat",
    variables: {
      colorPrimary: accent,
      colorBackground: background,
      colorText: foreground,
      colorTextSecondary: muted,
      colorTextPlaceholder: muted,
      colorDanger: destructive,
      fontFamily: 'var(--font-inter), ui-sans-serif, system-ui, sans-serif',
      fontSizeBase: "14px",
      borderRadius: "0px",
      spacingUnit: "4px",
    },
    rules: {
      ".Input": {
        border: `1px solid ${border}`,
        boxShadow: "none",
      },
      ".Input:focus": {
        border: `1px solid ${accent}`,
        boxShadow: `0 0 0 1px ${accent}`,
        outline: "none",
      },
      ".Input--invalid": {
        border: `1px solid ${destructive}`,
        boxShadow: "none",
      },
      ".Label": {
        color: muted,
        fontSize: "12px",
      },
      ".Tab, .Block": {
        border: `1px solid ${border}`,
        boxShadow: "none",
      },
      ".Tab--selected": {
        border: `1px solid ${accent}`,
        boxShadow: "none",
      },
    },
  };
}

/**
 * The theme currently stamped on the document, as a key.
 *
 * `appearance` is read once when <Elements> mounts, so a theme flip part-way
 * through checkout needs the provider remounted; keying it on this value is
 * what forces that. Remounting with the same clientSecret is safe server-side
 * (the PaymentIntent is untouched) but does clear anything already typed into
 * the card field — an acceptable trade for the rare mid-checkout theme change,
 * and far better than a field left in the wrong palette.
 */
export function themeKey(): string {
  if (typeof document === "undefined") return "ssr";
  return document.documentElement.dataset["theme"] ?? "ssr";
}
