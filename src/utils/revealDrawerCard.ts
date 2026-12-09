/**
 * Bring one card of the Edit drawer into view.
 *
 * The canvas bar's **Effects** button used to open the Inspector. For a shape it opens the drawer now, and a
 * button called Effects that opens a long panel at its top is a button that did not take you where it said:
 * the Effects card sits below Shape, Quick styles, Paint and Outline, which at 296 px is most of a screen.
 * So the card that answers the button carries `data-drawer-card="…"` (`DrawerCard`'s `id`), and this scrolls
 * the drawer to it.
 *
 * Two things it is careful about:
 *
 *   · **The card may not exist yet.** Asking for the drawer and asking for a card happen in one click, and the
 *     panel mounts a frame or three later — more if its chunk is still arriving. It looks again on every
 *     frame for about two-thirds of a second and then gives up quietly: the drawer is open either way, which is
 *     the worse outcome only by one scroll.
 *   · **It scrolls the nearest scroller itself** instead of calling `scrollIntoView`. `scrollIntoView` also
 *     scrolls every ancestor that can scroll — including the `overflow: hidden` shells a full-screen app is
 *     built from, which can be moved programmatically even though the user cannot move them. A shifted shell is
 *     a far worse bug than a card left below the fold.
 */

/** The attribute `DrawerCard` writes for an `id`, and the one this reads. One name, so they cannot drift. */
export const DRAWER_CARD_ATTR = 'data-drawer-card';

/** The shape panel's Effects card — the one the canvas bar's Effects button asks for. */
export const SHAPE_EFFECTS_CARD = 'shape-effects';

/** The Corners card — where the canvas bar's Corners button lands, on a shape or a picture. */
export const CORNERS_CARD = 'corners';

/** The text panel's Effects card — the same button's answer for a text box. */
export const TEXT_EFFECTS_CARD = 'text-effects';

/** The sticker panel's first card — where the canvas bar's Sticker button lands, since the whole panel is a sticker's effects. */
export const STICKER_CARD = 'sticker';

/** The sticker panel's Background card — where a failed Remove BG from the canvas bar sends you, in place of the deleted Inspector card. */
export const STICKER_BACKGROUND_CARD = 'sticker-background';

const FRAMES_TO_WAIT = 40;
/** A little air above the card's label, so it reads as the top of what you landed on rather than touching the edge. */
const BREATHING_ROOM = 12;

/** The nearest ancestor that scrolls vertically, whether or not it has anything to scroll yet. */
const nearestScroller = (el: HTMLElement): HTMLElement | null => {
  for (let node = el.parentElement; node; node = node.parentElement) {
    const { overflowY } = getComputedStyle(node);
    if (overflowY === 'auto' || overflowY === 'scroll') return node;
  }
  return null;
};

export function revealDrawerCard(id: string, frames = FRAMES_TO_WAIT): void {
  let left = frames;

  const look = () => {
    const card = document.querySelector<HTMLElement>(`[${DRAWER_CARD_ATTR}="${id}"]`);
    const scroller = card ? nearestScroller(card) : null;
    // `scrollHeight > clientHeight` is the "there is somewhere to go" test. While the panel is still mounting it
    // can be false for a frame or two, so it is a reason to look again, not a reason to stop.
    if (card && scroller && scroller.scrollHeight > scroller.clientHeight) {
      const top =
        card.getBoundingClientRect().top -
        scroller.getBoundingClientRect().top +
        scroller.scrollTop -
        BREATHING_ROOM;
      const calm = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
      scroller.scrollTo({ top: Math.max(0, top), behavior: calm ? 'auto' : 'smooth' });
      return;
    }
    if (--left > 0) requestAnimationFrame(look);
  };

  requestAnimationFrame(look);
}
