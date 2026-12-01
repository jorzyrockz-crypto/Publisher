/**
 * Where an idea's thumbnail comes from.
 *
 * Two shapes of source, one resolver:
 *
 *   · a **built-in pack** (`storybook`) declares its pieces in `manifest.json`, and its thumbs live under
 *     `thumbs/`. The Story Kits shelf already reads it this way, so a re-cut kit keeps working.
 *   · a **flat folder** (`clipart`, `certificates`) has no manifest. Its artwork is `<stem>.png` and its thumbnail
 *     is `thumbs/<stem>.webp` — the convention `assetThumb` uses for every raster the designer can place.
 *
 * The resolver is deliberately tiny and synchronous: it builds a URL, it does not verify one. The gallery renders a
 * notebook card if the URL 404s, so a missing file degrades to something a teacher can still use.
 */
import { IDEA_ART_ROOTS, type IdealArtRef } from '../constants/promptLibraryArt';

/** The `thumbs/` URL for a reference. `assetId` is a pack asset id or a flat-folder file stem. */
export function ideaThumbUrl(ref: IdealArtRef): string {
  const root = IDEA_ART_ROOTS[ref.source];
  const base = root.base.endsWith('/') ? root.base : `${root.base}/`;
  // `base` already begins `./`, which is how the rest of the app refers to bundled artwork — Vite leaves a `./`
  // path alone in a document build. A second `./` here produced `../` and a 404 for every card.
  return `${base}thumbs/${ref.assetId}.webp`;
}

/** The full-size URL, used when a card is being looked at rather than browsed. */
export function ideaFullUrl(ref: IdealArtRef): string {
  const root = IDEA_ART_ROOTS[ref.source];
  const base = root.base.endsWith('/') ? root.base : `${root.base}/`;
  return `${base}full/${ref.assetId}.webp`;
}

/**
 * Whether a reference has a `full/` cut.
 *
 * The packs do; the clipart and certificate folders only ship a thumbnail and an original, and the original's
 * extension is not recorded anywhere machine-readable. So this reports what it knows rather than guessing a path
 * that will 404.
 */
export const ideaHasFull = (ref: IdealArtRef): boolean => IDEA_ART_ROOTS[ref.source].manifest;
