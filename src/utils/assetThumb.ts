/**
 * Small renditions of the template artwork.
 *
 * A template card draws its whole page at about 252 CSS px. The artwork under it is a full
 * 1056×816 plate — one certificate card was pulling 2.4 MB to paint something the size of a
 * postage stamp, and eight cards in view could cost 8 MB on a phone.
 *
 * Every bitmap the catalogue references therefore has a ≤400 px WebP beside it, in a `thumbs/`
 * folder next to the original — `npm run assets:thumbs` makes them, `npm run check` fails (by
 * filename) if one is missing or stale, and `docs/asset-weight.md` is the long version. Only
 * the *preview* renderers ask for them; the canvas and the exporter keep the originals, because
 * that is where the pixels are actually looked at.
 *
 * Decoded size is the real reason. A 1056×816 PNG is 3.4 MB in RAM once the browser unpacks it; the
 * 400 px thumb of the same art is 0.6 MB — and the clipart tiles, at 256 px, are ~0.26 MB. Scaling
 * the kit to hundreds of pieces is a question of never holding the full-res copy for art that is
 * only being *listed*.
 */
const THUMB_DIR = 'thumbs';

/**
 * Asset packs keep their renditions in a `thumbs/` folder beside `full/`, and their thumb is already
 * a WebP — so the pack case swaps the *folder*, not the extension.
 */
const PACK_FULL = '/full/';

/** `./assets/x/foo.png` → `./assets/x/thumbs/foo.webp`, and
 *  `./asset-packs/p/full/foo.webp` → `./asset-packs/p/thumbs/foo.webp`. Anything that is not a
 *  project asset (data URIs, blob URLs, remote photos a user dropped in) comes back untouched.
 *  Preserve the leading `./`: turning it into `/assets/...` works on the dev root but 404s on
 *  GitHub Pages, where the app lives under a project path. */
export function thumbSrc(src: string): string {
  if (!src) return src;
  const projectRelative = src.startsWith('./');
  const clean = projectRelative ? src.slice(1) : src;

  /*
   * A pack piece, before the `./assets/` rule below: a template that dresses its page from the
   * built-in kits would otherwise paint the full-size cut-out on a 252 px gallery card. Measured on
   * the story spread — 258 kB of thumbs instead of 1,335 kB.
   */
  if (clean.startsWith('/asset-packs/')) {
    const at = clean.lastIndexOf(PACK_FULL);
    if (at < 0) return src;
    const thumb = `${clean.slice(0, at)}/${THUMB_DIR}/${clean.slice(at + PACK_FULL.length)}`;
    return projectRelative ? `.${thumb}` : thumb;
  }

  if (!clean.startsWith('/assets/')) return src;
  const slash = clean.lastIndexOf('/');
  if (slash < 0) return src;
  const file = clean.slice(slash + 1);
  const dot = file.lastIndexOf('.');
  if (dot <= 0) return src;
  const thumb = `${clean.slice(0, slash)}/${THUMB_DIR}/${file.slice(0, dot)}.webp`;
  return projectRelative ? `.${thumb}` : thumb;
}

/** The `src` an image element should paint in a renderer of the given fidelity. */
export function assetFor(src: string, variant: AssetVariant): string {
  return variant === 'thumb' ? thumbSrc(src) : src;
}

export type AssetVariant = 'full' | 'thumb';
