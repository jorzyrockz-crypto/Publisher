/**
 * Swapping two pictures: what travels, and what stays put.
 *
 * "These two are the wrong way round" means the *pictures* are in the wrong frames — not that the frames are in
 * the wrong places. A frame is a design decision (this slot is 4 × 3 with a face crop, that one is a 16:9 band
 * with a sepia wash); a picture is content. So the swap moves content and leaves every framing decision where
 * it is, which is the same rule the collage shuffle follows and the reason both feel like the same gesture.
 *
 * The part that is easy to get wrong is that a picture is more than its `src`:
 *
 *   - `alt` is the description of *these pixels*. Left behind, a screen reader describes picture B with picture
 *     A's words — a bug no screenshot would ever show.
 *   - `originalSrc` is the copy taken before the background was removed. Left behind, "restore background" on B
 *     brings back A's pixels.
 *   - `bgRemoved` says whether the `src` is the cut-out or the photograph. It belongs to the same fact.
 *
 * Everything else in an `ImageElement` — `objectFit`, `imageScale`, `panX`/`panY`, brightness, contrast,
 * saturation, the line-art parameters (`lineDetail`, `lineStrength`, `knockoutWhite`,
 * `lineInkColor`), mask, effect preset,
 * border art, shadow — describes how *this frame* presents whatever picture is in it, and stays. A swap moves
 * pixels, not the treatment: those three numbers ride with the tone fields rather than with `src`, so a frame
 * that has been told to draw line art keeps drawing it over whatever picture arrives — and one that has not
 * is not quietly handed somebody else's ink. They are inert unless the frame's preset is a pixel effect, and
 * like every other treatment they are re-derived from `src` on each render, never baked into it.
 */

import type { ImageElement } from '../types/publisher';

/** The fields that belong to the picture rather than to the frame. */
export interface PictureContents {
  src: string;
  alt?: string;
  originalSrc?: string;
  bgRemoved?: boolean;
}

export const PICTURE_CONTENT_FIELDS = ['src', 'alt', 'originalSrc', 'bgRemoved'] as const;

/** Everything about a picture that travels with it when it changes frames. */
export function pictureContents(element: Pick<ImageElement, keyof PictureContents>): PictureContents {
  return {
    src: element.src,
    alt: element.alt,
    originalSrc: element.originalSrc,
    bgRemoved: element.bgRemoved,
  };
}

/**
 * The two patches that move A's picture into B's frame and B's into A's.
 *
 * Returned as a pair rather than applied, so the caller can hand both to one `updateElementsBatch` — one write,
 * one history entry. Two separate `updateElement` calls would be two undo steps and, worse, a half-swapped page
 * if the user pressed Ctrl+Z once.
 *
 * A missing field is written as `undefined` rather than omitted, so swapping a picture that has an `alt` with
 * one that does not *clears* the description instead of leaving the other picture's words behind.
 */
export function swapPicturePatches(
  a: Pick<ImageElement, 'id'> & Partial<PictureContents>,
  b: Pick<ImageElement, 'id'> & Partial<PictureContents>
): [Record<string, Partial<PictureContents>>, Record<string, Partial<PictureContents>>] {
  const fromA = pictureContents({ src: a.src ?? '', alt: a.alt, originalSrc: a.originalSrc, bgRemoved: a.bgRemoved });
  const fromB = pictureContents({ src: b.src ?? '', alt: b.alt, originalSrc: b.originalSrc, bgRemoved: b.bgRemoved });
  return [
    { [a.id]: { ...fromB } },
    { [b.id]: { ...fromA } },
  ];
}

/**
 * Whether this pair may be swapped at all.
 *
 * Two pictures, both real pictures, and neither of them the page's ground. A backdrop is not "a picture on the
 * page" — it *is* the page's background, and a document can only have one; two of them in a selection means
 * something upstream has already gone wrong, and silently exchanging grounds is not this button's job.
 *
 * The bar hides the button for such a selection, and the context action refuses it, because a keyboard path or
 * a future caller can reach the action without the bar ever being rendered.
 */
export function canSwapPictures(
  elements: Array<Pick<ImageElement, 'type'> & { isPageBackdrop?: boolean }>
): boolean {
  if (elements.length !== 2) return false;
  return elements.every((el) => el.type === 'image' && !el.isPageBackdrop);
}
