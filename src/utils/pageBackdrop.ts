/**
 * Page backdrops — one image behind everything, per page, or on every page at once.
 *
 * Kept out of `PublisherContext` for the usual reason: this is arithmetic and element construction, and the context's
 * job is history and state. `applyBackdropToPages` is pure — given pages and a specification it returns new pages,
 * with no reference to React, storage or the active page — which is what lets `check:backdrop-studio` hold it to its
 * rules without a DOM.
 *
 * Three rules, and each one exists because of a specific way this goes wrong in practice:
 *
 *   1. **Exact page geometry.** The element is the page, at the page's pixels. A 768² picture covered into a
 *      portrait A4 throws away 46 % of its height, and that is precisely the bug Backdrop Studio was built to end.
 *   2. **Locked by default.** A backdrop is the only element whose position is the *page's* position. Pick it up by
 *      accident mid-layout and the ground slides out from under the design. `locked` stops the canvas picking it up;
 *      it stays in the layers list, so it is still editable deliberately.
 *   3. **Replace, never stack.** Applying a second backdrop replaces the first. Without this, the element that is
 *      hidden behind the new one stays in the document — a full-page bitmap, byte-identical in cost to the visible
 *      one, that nobody can see or click. Two applications and a handout is carrying three page-sized images.
 */
import type { ImageElement, Page, PublisherElement } from '../types/publisher';

export interface PageBackdropSpec {
  /** The data URL the studio rendered. */
  src: string;
  /** Shown in the layers list. Says which motif drew it, so a page with three backdrops tried is readable. */
  name: string;
  /** `active` writes to the page being edited; `all` writes to every page in the document. */
  scope: 'active' | 'all';
  /** Default true. See rule 2 above. */
  locked?: boolean;
  /** The Backdrop Studio motif, kept for the layers list. */
  motif?: string;
  /** The seed, so a backdrop can be re-opened rather than merely re-rolled. */
  seed?: number;
}

/**
 * Is this element already the page's ground?
 *
 * Two tests, because two kinds of backdrop exist: the tagged ones this round creates, and the ones `Set BG` inserted
 * before the tag was added. The second test is deliberately narrow — full page, at the origin, behind everything —
 * so that a photograph a teacher happened to stretch to the page is not mistaken for a backdrop and deleted by the
 * next Apply.
 */
export function isPageBackdropElement(el: PublisherElement, page: Pick<Page, 'width' | 'height'>): boolean {
  if (el.type !== 'image') return false;
  const img = el as ImageElement;
  if (img.isPageBackdrop) return true;
  return (
    img.x === 0 &&
    img.y === 0 &&
    img.width === page.width &&
    img.height === page.height &&
    img.zIndex === 0 &&
    !img.locked // a locked full-page element predates the tag only if the tag was not available; keep it safe
  );
}

/** A backdrop id has to be stable enough to replace but unique across pages in one apply. */
let backdropCounter = 0;
const nextBackdropId = (pageId: string): string => {
  backdropCounter += 1;
  return `bg-${pageId}-${Date.now().toString(36)}-${backdropCounter}`;
};

/**
 * The element. Separate from the page so the "Insert as Image" path can build the same thing unlocked and movable
 * from one description, rather than a second copy of these eight fields.
 */
export function buildPageBackdrop(spec: PageBackdropSpec, page: Page): ImageElement {
  return {
    id: nextBackdropId(page.id),
    type: 'image',
    name: spec.name,
    src: spec.src,
    x: 0,
    y: 0,
    width: page.width,
    height: page.height,
    rotation: 0,
    zIndex: 0,
    locked: spec.locked ?? true,
    objectFit: 'cover',
    borderWidth: 0,
    aspectRatioLocked: true,
    maskShape: 'none',
    isPlaceholder: false,
    isPageBackdrop: true,
    backdropMotif: spec.motif,
    // A backdrop is not a sticker and must not inherit sticker finish from a previous insert path.
    isSticker: false,
  };
}

/**
 * Every page, with the backdrop applied where the scope says. Returns a new array; untouched pages keep their
 * identity so React and the history diff see the smallest possible change.
 *
 * `activeIndex` is passed rather than inferred because this function has no idea which page is being edited — and
 * the difference between "page 2 of 5" and "the page you are looking at" is the whole meaning of `scope: 'active'`.
 */
export function applyBackdropToPages(
  pages: Page[],
  activeIndex: number,
  spec: PageBackdropSpec
): Page[] {
  return pages.map((page, index) => {
    const targeted = spec.scope === 'all' || index === activeIndex;
    if (!targeted) return page;

    const kept = page.elements.filter((el) => !isPageBackdropElement(el, page));
    const backdrop = buildPageBackdrop(spec, page);
    /* The backdrop goes first, so a later "send to back" by the teacher cannot put it in front of a sticker. */
    return { ...page, elements: [backdrop, ...kept] };
  });
}

/** How many pages the scope would touch — what the button's label says, so "All pages (5)" is measured, not guessed. */
export function scopeCount(scope: 'active' | 'all', pageCount: number): number {
  return scope === 'all' ? Math.max(1, pageCount) : 1;
}
