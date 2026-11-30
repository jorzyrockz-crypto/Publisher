/**
 * The application's identity, in one place.
 *
 * The artwork is the official asset: an origami hummingbird with a palette and a pen nib, delivered as
 * `brand/studiopress-icon-master.png` and shipped as derivatives of exactly that square (see
 * `scripts/build-identity.mjs`). Nothing here redraws it, recolours it or rearranges it — the hexes below are
 * **sampled from it**, which is why the UI can be built around the palette without inventing a second identity.
 *
 * Sampled from the delivered file (patches averaged, not eyedropped from a thumbnail):
 *
 *   · indigo   #180C80  the ground the mark sits on — icons, splash, browser chrome
 *   · violet   #5204BD  the body of the mark
 *   · mint     #86FACF  palette gem
 *   · coral    #FC97C4  palette gem
 *   · amber    #FDDB4B  palette gem
 *   · lavender #E8BEFB  palette gem / the mark's rim light
 *
 * The interactive accent stays `--sp-accent` (#6e56cf): it is the token the whole shell is built on and its
 * contrast ratios are already measured and gated. Identity colour and interaction colour are different jobs —
 * a mint hover state would be pretty and unreadable — so the palette drives surfaces, marks and ground, and the
 * accent keeps driving controls. `docs/identity.md`.
 */

export const BRAND_PALETTE = {
  indigo: '#180C80',
  violet: '#5204BD',
  mint: '#86FACF',
  coral: '#FC97C4',
  amber: '#FDDB4B',
  lavender: '#E8BEFB',
} as const;

/** The splash and icon ground: the indigo, pushed down so white type sits on it without shouting. */
export const BRAND_GROUND = '#0E0730';

export const BRAND = {
  name: 'StudioPress',
  descriptor: 'Desktop Publishing Studio',
  tagline: 'Freedom to Paint',
  /**
   * The mark, at the sizes the app actually paints it. One square, scaled — never stretched.
   *
   * Relative, like every other shipped asset: under `base: './'` the site is served from
   * `/<repo>/` on GitHub Pages, and an absolute `/brand/…` resolves to the domain root instead of the
   * project root. That is a 404 that only appears after deployment, never in `npm run dev`.
   */
  mark: {
    src: './brand/studiopress-icon-192.png',
    srcSet: './brand/studiopress-icon-192.png 192w, ./brand/studiopress-icon-512.png 512w',
    /** Square by definition; the components assert this rather than trusting a class name. */
    aspect: 1,
    /** The artwork's own corner radius, as a fraction of its width. */
    radius: 0.235,
  },
} as const;

/** Every derivative the identity ships, and the pixel size each must be. Checked by `npm run check:identity`. */
export const BRAND_ICONS = [
  { file: 'public/brand/studiopress-icon-512.png', size: 512 },
  { file: 'public/brand/studiopress-icon-192.png', size: 192 },
  { file: 'public/brand/studiopress-icon-180.png', size: 180 },
  { file: 'public/brand/studiopress-icon-maskable-512.png', size: 512 },
  { file: 'public/brand/studiopress-favicon-64.png', size: 64 },
  { file: 'public/brand/studiopress-favicon-32.png', size: 32 },
] as const;
