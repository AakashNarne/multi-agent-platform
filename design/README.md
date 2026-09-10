# design/

Source of truth for the values the storefront and the in-product frontend must
agree on, plus the generator that writes them into both apps.

## Why this exists

`CLAUDE.md` says the two apps share no component code on purpose, and that is
the right call — but it leaves a handful of constants duplicated by hand: the
theme roster, the `map_theme` cookie key, the motion tiers, the `map_motion`
motion-level roster, and the eight colour roles the storefront mirrors from the
frontend's semantic tokens.

Those duplicates fail *silently* when they drift. Both apps' pre-paint scripts
validate a stored theme against their own copy of `THEME_NAMES` and fall back
to their own default, so shipping a theme rename to only one app does not throw
— the cross-app handoff just quietly stops working, and nobody notices until a
user mentions their theme keeps resetting.

A pnpm workspace with a shared `packages/tokens` was rejected: it creates a
build-order dependency between two apps that are meant to be independent, and
the storefront deploys to Vercel with `storefront/` as the project root, which
a workspace sibling would break.

So: generate, commit, and verify. Both apps still contain plain committed
CSS/TS and build standalone with zero knowledge of each other.

## Usage

```bash
node design/build-tokens.mjs     # write the generated regions
node design/check-tokens.mjs     # CI gate — exit 1 on drift
```

Run `check-tokens.mjs` alongside `pnpm lint && pnpm typecheck && pnpm build`.

## The region model

The generator does not own whole files. It owns marked regions inside them:

```css
/* @tokens:begin motion */
  --motion-fast: 120ms;
/* @tokens:end motion */
```

```ts
// @tokens:begin roster
export const THEME_NAMES = ["graphite", "dark"] as const;
// @tokens:end roster
```

Everything outside the markers is hand-authored and preserved. This matters:
`frontend/src/styles/theme/palette.css` carries 236 lines of prose recording
measured contrast ratios and the reasoning behind each value. Regenerating it
wholesale from JSON would throw all of that away, so the palette stays
hand-authored and only the genuinely duplicated values are generated.

Regions emit *declarations only* — never an opening or closing brace. The
enclosing `:root { }` is hand-authored, so a generated region can never
unbalance the CSS.

## Currently generated

| File | Region | Contents |
|---|---|---|
| `frontend/src/lib/theme/themes.ts` | `roster` | `THEME_NAMES`, `DEFAULT_THEME`, cookie key + max-age, `THEME_LABELS` |
| `storefront/src/lib/theme.ts` | `roster` | the same, minus labels |
| `frontend/src/styles/theme/motion.css` | `motion`, `motion-reduced`, `motion-level` | tiers, eases, durations, the reduced-motion override, the user's own motion setting |
| `storefront/src/app/globals.css` | `motion`, `motion-reduced`, `motion-level` | the same three blocks, so both apps animate identically |
| `frontend/src/lib/motion/level.ts` | `motion-roster` | `MOTION_LEVELS`, `DEFAULT_MOTION_LEVEL`, the `map_motion` cookie key + max-age, the `data-motion` attribute |
| `storefront/src/lib/motion-level.ts` | `motion-roster` | the same |
| `storefront/src/app/globals.css` | `palette` | the storefront's eight colour roles per theme |

## Adding a region

1. Put the marker pair in the target file, around the block it should own.
2. Add an entry to `REGIONS` in `build-tokens.mjs` with a `render()`.
3. Run `node design/build-tokens.mjs` and confirm the diff is what you wanted.

## Not yet generated

`frontend/src/styles/theme/palette.css` and `elevation.css` are still
hand-authored, and stayed that way through the Phase 2 palette replacement.
The reason held up: palette.css is ~30 semantic roles per theme, each carrying
a measured contrast ratio and the reasoning behind the value, and only eight of
them have a counterpart in the storefront. Generating it would mean encoding
that prose in JSON to get it back out again.

What is enforced instead is the join between the two: the `mirrors` field on
each entry in `tokens.json → storefrontPalette` records which frontend semantic
token each storefront role tracks. Those eight values are generated into the
storefront and hand-kept in the frontend, so a change to one of the eight still
has to be made in two places — `mirrors` is what tells you which two.

## The motion lint rule

Both apps carry a `no-restricted-syntax` rule in `.eslintrc.json` that rejects a
literal `duration` or `ease` inside `animate`, `createTimeline`, `createTimer`,
`createAnimatable` and `createDraggable` calls. Durations and curves belong to
the token layer, which is what lets the reduced-motion media query collapse
every animation at once; a call site that restates its own numbers opts out of
that silently. The fix at any flagged line is to spread a tier:
`animate(el, { opacity: [0, 1], ...tier("morph") })`.

`frontend/.eslintrc.json` used to downgrade that rule to a warning for
`src/components/motion/count-up.tsx`: `motion/react` also exported a function
named `animate`, and the selector matches on callee name alone, so it could not
tell the two libraries apart. That file is now on anime.js, the `motion`
package is gone from both apps, and the `overrides` block was deleted with it —
the rule errors everywhere. (ESLint's flat-legacy JSON schema rejects unknown
keys, including a `comment` key, which is why this note lives here rather than
in the config file.)
