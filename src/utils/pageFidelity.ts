/**
 * How much of the live DOM the canvas is allowed to paint.
 *
 * The editor draws a page as real elements — a text box is a `<div>` with type in it, a picture is an
 * `<img>`, a WordArt sign is a stack of drop shadows. That is the right call: it is what makes the page
 * look like the page, and it is why nothing in this app has to re-export a preview. It is also expensive
 * in a way that is easy to miss, because the cost is not the document, it is *the pages you are not
 * looking at*.
 *
 * A school booklet is eight to twenty pages. In the artboard and continuous views every one of those
 * pages mounts its full element tree, and every element is a composited box with a border radius, often a
 * `filter`, sometimes a `backdrop-filter`. On a desktop GPU that is a few milliseconds a frame nobody
 * notices. On a low-end tablet — an Intel HD on a 2-in-1, a Chromebook, an older iPad — it is the
 * difference between the page tracking your finger and lagging half a beat behind it, and it is paid
 * again on every zoom step and every selection.
 *
 * So a page that is not the active one starts *lighter*, and is promoted to the full render the moment it
 * is either worked on or looked at closely:
 *
 *   · **The active page** is always full — that is the page being edited, and it has to be exact.
 *   · **A page in view** is full. `useInView` is the same hook Home uses for its cards.
 *   · **Anything else** paints an approximation: the page's ground, its pictures, and pale bars where the
 *     text was. At the zoom and distance that put it off-screen — or in the filmstrip margin of an
 *     artboard — that reads as a page. At reading distance it does not, which is why the promotion is
 *     gated on being in view rather than on a timer.
 *
 * The approximation is deliberately not a generic placeholder: it keeps the *layout*. A reader who
 * glances at a spread can see there is a heading and three columns, which is the whole job of a page you
 * are not editing. `docs/tablet-performance.md` is the long version, including what was measured.
 */

import type { ImageElement, Page, PublisherElement, TextElement } from '../types/publisher';

/** What a page is drawn with. `fast` is the approximation; `full` is the real element tree. */
export type PageFidelity = 'full' | 'fast';

export interface PageFidelityInput {
  /** The page being edited. Never degraded. */
  isActive: boolean;
  /** Whether the page has scrolled near the viewport, from `useInView`. */
  inView: boolean;
  /** Zoom, as a fraction (1 = 100 %). */
  zoom: number;
  /** Below this a page is too small on screen for its text to be read anyway. */
  fullAtZoom?: number;
}

/** Zoom at which an inactive page is worth drawing in full, even off screen. */
export const FULL_FIDELITY_ZOOM = 0.85;

/**
 * Which fidelity an inactive page should use.
 *
 * The rule is one sentence: full when it is being edited, full when it is on screen, full when the zoom
 * is high enough that somebody is reading it, fast otherwise. The zoom arm is what keeps "fit the whole
 * document" legible — at 40 % a fast page and a full page differ by nothing, at 150 % they differ by
 * everything.
 */
export function pageFidelity({ isActive, inView, zoom, fullAtZoom = FULL_FIDELITY_ZOOM }: PageFidelityInput): PageFidelity {
  if (isActive) return 'full';
  if (inView) return 'full';
  if (!Number.isFinite(zoom) || zoom >= fullAtZoom) return 'full';
  return 'fast';
}

/** The elements a full page paints: everything visible except connectors, which are drawn as one SVG. */
export function paintableElements(elements: PublisherElement[]): PublisherElement[] {
  return elements.filter((el) => el.visible !== false && el.type !== 'connector');
}

/**
 * Elements worth showing in a fast page.
 *
 * Pictures carry the page's identity — the photograph is what makes a page recognisable at a glance —
 * and they are already the cheap part (one `<img>` against a decoded texture the browser caches). Text is
 * the expensive part: every text element is a `<div>` with its own font, line-height, letter-spacing and
 * often a shadow. Shapes and accents go: their silhouette is usually a colour block a bar stands in for.
 */
export function fastPageElements(elements: PublisherElement[]): {
  images: ImageElement[];
  text: TextElement[];
} {
  const paints = paintableElements(elements);
  return {
    images: paints.filter((el): el is ImageElement => el.type === 'image'),
    text: paints.filter((el): el is TextElement => el.type === 'text'),
  };
}

/** One bar for one line of text, in the text element's own box. */
export interface TextBar {
  /** Fraction of the text box's width the line occupies. */
  fraction: number;
  /** Top and height, in the text element's own pixels. */
  top: number;
  height: number;
}

/**
 * The bars a text element is approximated with.
 *
 * Line height comes from the element's own type size rather than from measurement: this runs for pages
 * that are off screen, and a `getBoundingClientRect` per text box would be exactly the layout work the
 * fast path exists to avoid. The line count is the box height divided by the line height, capped — a
 * 600 px paragraph does not need 40 bars to read as a paragraph.
 *
 * Bar widths vary by line and are deterministic (a hash of the index, not `Math.random`), so the page does
 * not shimmer between renders.
 */
export function textBars(el: Pick<TextElement, 'width' | 'height' | 'fontSize' | 'text'>): TextBar[] {
  const size = Math.max(6, el.fontSize || 14);
  const lineHeight = Math.max(size * 1.15, 8);
  const lines = Math.max(1, Math.min(24, Math.round(el.height / lineHeight)));
  const hasCopy = Boolean((el.text || '').trim());
  return Array.from({ length: lines }, (_, index) => {
    // A deterministic wobble: 92 %, 78 %, 85 % … never a full line and never a stub.
    const wobble = ((index * 37) % 19) / 100;
    const last = index === lines - 1 && lines > 1;
    const fraction = Math.min(0.98, Math.max(0.3, (last ? 0.55 : 0.92) - wobble));
    return {
      fraction: hasCopy ? fraction : 0.4,
      top: Math.round(index * lineHeight),
      height: Math.max(2, Math.round(size * 0.62)),
    };
  }).filter((bar) => bar.top + bar.height <= Math.max(4, el.height));
}

/**
 * The masthead rule a fast page is stamped with, as a percentage of the page's shorter side.
 *
 * Small enough to be a caption, large enough to be read on a 26 % artboard tile, where the page itself is
 * 200 px wide. It says “this page is drawn light” rather than leaving somebody to wonder why a heading is
 * a grey bar.
 */
export const FAST_PAGE_BADGE = 'Reduced for speed';

/** Whether the whole document is inside the margin of error — used to decide whether to say so at all. */
export function shouldAnnounceFastPages(pages: Page[], zoom: number): boolean {
  return zoom < FULL_FIDELITY_ZOOM && pages.length > 1;
}
