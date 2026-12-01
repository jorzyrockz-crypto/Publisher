/**
 * Where a kit piece lands on the page.
 *
 * A kit's whole promise is that its pieces fit together: the frame's clear centre is the backdrop's safe area, the
 * sticker's outline is the frame's ink. So a piece must arrive as *itself* — the page's own size for a ground, the
 * page's edge for a border, a readable chip in the middle for a sticker — and it must arrive the same way whether it
 * was picked by layer in the Kit drawer or found by typing "sea" in Stock's search.
 *
 * That is why this is a pure function rather than eight lines inside `AssetPackPanel`. Stock's search can now surface a
 * kit piece (a kit is a set, but "sea" should still find the sea), and two placement paths is exactly how a frame ends
 * up a 260 px chip when it is found by search and page-wide when it is found by layer. One function, one set of
 * numbers, both callers.
 *
 * No DOM, no React, no context — so the rules are checkable without rendering anything, which matters because the
 * interesting parts are the ones a screenshot would never show: `zIndex 0` for a ground (behind everything), `fill`
 * rather than `cover` for a page-drawn frame (a frame inset from the edge is not a frame), and a *centred* chip for a
 * sticker rather than one dropped at the origin.
 */
import type { AssetEntry, AssetLayer } from './assetStore';
import type { ImageElement } from '../types/publisher';

/** The page a piece is being placed on, in design units. */
export interface PlacementPage {
  width: number;
  height: number;
}

/**
 * A piece of kit arrives pristine: no crop, no zoom, no rounded plate inherited from a picture placeholder, nothing to
 * "reset" before it can be used. Those defaults belong to images the user is *framing*; a kit piece was drawn right.
 */
export const PRISTINE_PIECE = {
  borderRadius: 0,
  imageScale: 1,
  imageRotation: 0 as const,
  panX: 0,
  panY: 0,
  maskShape: 'none' as const,
  borderWidth: 0,
  isPlaceholder: false,
};

/** Stickers read at a glance; badges are furniture, and are deliberately smaller. */
const STICKER_MAX = 260;
const BADGE_MAX = 180;

/**
 * The `ImageElement` patch that places `asset` on `page`.
 *
 * Never returns `x`/`y` without a size, never a size without a position, and never a sticker at the origin — the three
 * ways this can look wrong while doing exactly what it was told.
 */
export function piecePlacement(
  asset: Pick<AssetEntry, 'label' | 'layer' | 'width' | 'height' | 'slot' | 'fit'>,
  page: PlacementPage
): Partial<ImageElement> {
  const pageW = page.width;
  const pageH = page.height;
  const ratio = asset.width / Math.max(1, asset.height);
  const centred = { x: 0, y: 0 };
  const base = { ...PRISTINE_PIECE, name: asset.label };

  if (asset.layer === 'backdrop') {
    /* A ground is the page: at the origin, at the page's own size, filled (not fitted — a letterboxed ground is a
       picture of a ground), behind everything, and locked so a click does not drag it while you lay things over it. */
    return {
      ...base,
      ...centred,
      width: pageW,
      height: pageH,
      objectFit: 'cover',
      aspectRatioLocked: false,
      zIndex: 0,
      locked: true,
    };
  }

  if (asset.layer === 'frame' && asset.fit === 'page') {
    /* Drawn as a page: corner clusters belong on the page's corners, so the piece is stretched to the paper. A little
       stretch is invisible in leaves; a frame inset from the edge is not a frame. */
    return {
      ...base,
      ...centred,
      width: pageW,
      height: pageH,
      objectFit: 'fill',
      aspectRatioLocked: false,
      zIndex: 20,
    };
  }

  if (asset.layer === 'frame') {
    /*
     * A strip spans the edge it was drawn for, and its *orientation comes from the artwork*, not from `slot`.
     *
     * Those two disagree in the shipped kits: "Hanging Canopy Leaves" is 1024 × 408 (a horizontal garland) and declares
     * `slot: 'top'`, while "Side Ivy Border" is 244 × 1024 and declares `slot: 'left'`. Trusting the slot name alone
     * meant a wide strip placed in a vertical slot was computed as `pageH × ratio` — 2819 px wide on an 794 px page,
     * with its left edge clamped to zero and its right edge 2000 px off the paper. `check:art-sources` found that by
     * asking for a side border and getting an overflow.
     *
     * So: the artwork decides how it spans (tall art spans the height, wide art spans the width), and `slot` decides
     * which edge it hugs. Both dimensions are clamped to the page, because a frame that leaves the paper is not a
     * frame.
     */
    const vertical = ratio < 1;
    const width = Math.min(pageW, Math.round(vertical ? pageH * ratio : pageW));
    const height = Math.min(pageH, Math.round(vertical ? pageH : pageW / Math.max(0.0001, ratio)));
    const x = asset.slot === 'right' || asset.slot === 'left'
      ? Math.max(0, pageW - width)
      : 0;
    const y = asset.slot === 'bottom' ? Math.max(0, pageH - height) : 0;
    return {
      ...base,
      x: asset.slot === 'left' ? 0 : x,
      y,
      width,
      height,
      objectFit: 'contain',
      aspectRatioLocked: false,
      zIndex: 20,
    };
  }

  /* Stickers and badges: a size that reads without dominating, pinned to the middle of the page so they are found
     immediately rather than scrolled for. */
  const max = asset.layer === 'badge' ? BADGE_MAX : STICKER_MAX;
  const width = Math.round(ratio >= 1 ? max : max * ratio);
  const height = Math.round(ratio >= 1 ? max / ratio : max);
  return {
    ...base,
    x: Math.round((pageW - width) / 2),
    y: Math.round((pageH - height) / 2),
    width,
    height,
    objectFit: 'contain',
    aspectRatioLocked: false,
    zIndex: 20,
  };
}

/** Layer names, singular, for the chip beside a piece found in Stock. */
export const LAYER_NOUN: Record<AssetLayer, string> = {
  backdrop: 'backdrop',
  frame: 'frame',
  sticker: 'sticker',
  badge: 'badge',
};

/**
 * The size a kit piece is *shown* at in a results grid, which is not the size it is placed at.
 *
 * A tile cannot be told to be 794 px wide, but it should have the page's proportions, or a page-drawn frame looks like
 * a picture of nothing while its neighbours look like frames.
 */
export function pieceTileName(asset: Pick<AssetEntry, 'label' | 'layer'>, kitName: string): string {
  return `${asset.label} — ${LAYER_NOUN[asset.layer]} from ${kitName}`;
}
