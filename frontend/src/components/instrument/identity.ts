/**
 * Each agent gets a stable identity colour from its id. Identity colours are
 * deliberately the muted instrument hues and never the state hues (teal, rust,
 * ochre), so "which agent" and "what happened" never collide.
 */
const IDENTITY = ["var(--slate)", "var(--olive)", "var(--clay)", "var(--sage)", "#9b8bb0", "#a39070"];

export function identityColor(id: string): string {
  let h = 0;
  for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) >>> 0;
  return IDENTITY[h % IDENTITY.length] ?? IDENTITY[0]!;
}

/** Two-letter monogram, e.g. "Price Watcher" -> "PW". */
export function monogram(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return "?";
  if (words.length === 1) return words[0]!.slice(0, 2).toUpperCase();
  return (words[0]![0]! + words[1]![0]!).toUpperCase();
}
