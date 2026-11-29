# The application identity

The logo is a delivered artwork, not a drawing in the codebase. Everything the app shows — the browser tab, the
installed icon, the splash screen, the marks in the top bar and the home rail — is that one file, scaled.

- **Source of record:** [`brand/studiopress-icon-master.png`](../brand/studiopress-icon-master.png) — 1254 × 1254,
  exactly as delivered, sitting outside `public/` so it cannot be fetched, edited in place, or shipped.
- **What ships:** [`public/brand/`](../public/brand) — six derivatives, 660 kB total.
- **The palette:** [`src/constants/brand.ts`](../src/constants/brand.ts), and its CSS tokens `--sp-brand-*`.
- **The gate:** `npm run check:identity`.

## The five rules, and where each one is enforced

The brief for the mark is short and every clause is something that quietly stops being true a month later, so
each one has a test rather than a comment.

| Rule | How it is kept | Where |
| --- | --- | --- |
| Preserve the artwork; do not redraw it or change its proportions | the master's sha256 is pinned; every derivative is pixel-compared to a fresh resample of the master (mean channel Δ ≤ 6) | `scripts/check-identity.mjs` |
| Use it as the app icon, the splash identity and the branding reference | `index.html`, `manifest.webmanifest`, `sw.js`, `StudioPressLogo`, `CinematicSplashScreen` | `check:identity` wiring checks |
| Build the UI around its palette | `--sp-brand-*` tokens must equal the sampled hexes | `check:identity` palette checks |
| Keep a clean, premium creative-software aesthetic | the mark is never scaled, framed, glowed or gradient-washed by the app | `StudioPressLogo`, splash CSS |
| Do not stretch, distort or decorate it | `StudioPressLogo` takes one `size` for both axes, `object-contain`; call sites may not pass `width`/`height` or `w-`/`h-` classes | `check:identity` call-site checks |

## Derivatives

All six are square in, square out, produced by `npm run assets:identity`
([`scripts/build-identity.mjs`](../scripts/build-identity.mjs)) with a single uniform scale — no crop of the mark,
no non-uniform resize, no recolour of the hummingbird.

| File | Size | How the black matte is handled |
| --- | --- | --- |
| `studiopress-icon-512.png` | 512 | clipped to the artwork's own corner radius (0.235) → transparent corners |
| `studiopress-icon-192.png` | 192 | same |
| `studiopress-favicon-64.png` / `-32.png` | 64 / 32 | same; small sizes want the transparent corner |
| `studiopress-icon-maskable-512.png` | 512 | full-bleed: matte filled with the sampled indigo `#180C80`, mark inset to 0.80 so Android's mask cannot clip the bird |
| `studiopress-icon-180.png` | 180 | full-bleed (iOS rounds it itself), inset 0.94 |

The delivered file is a squircle on a black matte. On a dark ground the matte is invisible; on a light one it is a
black square, which is why the `any` icons clip at the radius and the maskable/iOS icons fill the matte instead of
clipping it (their platforms mask themselves, and a transparent square would show as letterboxing).

The master is **not** shipped: 1.8 MB, and the largest derivative anyone needs is 512.

## The palette

Sampled from the artwork, not invented:

| Role | Hex | Used for |
| --- | --- | --- |
| deep indigo | `#180C80` | icon ground, browser chrome (`theme-color`), the filled matte |
| ground | `#0E0730` | splash background, manifest `background_color` |
| violet | `#5204BD` | the mark's body; the splash's large colour field |
| mint | `#86FACF` | palette gem; the splash's second field, the end of the progress thread |
| coral | `#FC97C4` | palette gem; home-ground bloom |
| amber | `#FDDB4B` | palette gem; home-ground bloom |
| lavender | `#E8BEFB` | the mark's rim light; the start of the wordmark and progress gradients |

**Identity colour is not interaction colour.** The controls still run on `--sp-accent` (#6e56cf) and its measured
contrast pairs, because a mint button on white is a mint button nobody can read. The palette drives surfaces,
ground, marks, gradients and brand moments; the accent drives affordances. That is why adding the brand tokens did
not repaint every button.

## Changing it

Replacing the mark means a new delivery, and then:

1. replace `brand/studiopress-icon-master.png` with the new file (square, please — the build refuses a non-square
   master);
2. `npm run assets:identity` to rebuild the six derivatives;
3. resample the palette from the artwork and update `BRAND_PALETTE`, `--sp-brand-*` and the table above;
4. update `MASTER_SHA256` in `scripts/check-identity.mjs` — deliberately a manual step, so the hash cannot be
   silently refreshed to launder an edit;
5. `npm run check` (expects `identity: 99/99`).

What is never the answer: hand-drawing the emblem in SVG "so it stays crisp". The old `StudioPressLogo` did
exactly that, and the result was a second, wrong logo living beside the real one.
