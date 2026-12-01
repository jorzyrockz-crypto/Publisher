/**
 * What a piece of art *is*, and therefore where you go to find it.
 *
 * Three drawers in this app hand you something to put on a page, and until now nothing said how they differ — so a
 * teacher looking for a bunting saw "Stock", "School Clipart", "Story Kit" and "Visuals" and picked by trial. The
 * distinction is not a matter of taste, and it is not "free vs paid" or "ours vs theirs". It is three questions, asked
 * in this order:
 *
 *   1. **Was it drawn to go with something else?**
 *      A *kit* is a set — a backdrop, the frames cut for it, the stickers drawn over it, the badges that match. The
 *      pieces are only right together: the frame's clear centre is the backdrop's safe area, the sticker's outline is
 *      the frame's ink. A kit therefore arrives as a unit ("Eco-Campaign & Fiesta Awards"), installs once, works
 *      offline, and is browsed by *layer* — backdrop, frame, sticker, badge — because that is the order you stack them.
 *      → **Tools ▸ Story Kit**.
 *
 *   2. **Is it one piece, found by asking for it?**
 *      *Stock* is standalone art you go looking for: a photo of a rice field, an icon of a microscope, a museum
 *      painting. There is no set, no order, and no shared geometry — every piece is complete on its own, and the only
 *      way to find one among thousands is to search and filter by source and licence. → **Stock**.
 *
 *   3. **Is it ours, drawn for school print?**
 *      The studio's own graphics are a fixed catalogue rather than a search: stationery grounds, certificate borders,
 *      dividers, the school clipart set. They are the third case because they are neither a kit nor a search result —
 *      they are the small, hand-checked set the app ships with, and they are offered *inside* the drawer that needs
 *      them (Visuals for shapes and decoration, Tools ▸ School Clipart for the 24-piece set). → **Visuals**, mostly.
 *
 * The one overlap is honest and stays: Stock's **Studio** tab is part of the same shipped catalogue, reachable from
 * the search box so that someone typing "border" is not told to go and look in another drawer. Its pieces also appear
 * in the `All` view, labelled with their source like every other result — a shipped border is a *better* answer to
 * "border" than most of what the network returns, so hiding it from the one view that mixes everything would be
 * filing by provenance instead of by usefulness. They are the only results in Stock that place themselves: a
 * page-sized ground behind everything, because that is what they were drawn for.
 *
 * Brand Kits are not in this family at all: they ship no art. A brand kit is a recipe (colours, faces, a logo) applied
 * to art you already chose, which is why it lives under Brand and not here.
 */

/** The three places art comes from, in the order a reader should think about them. */
export type ArtSourceFamily = 'kit' | 'stock' | 'studio';

export interface ArtSourceCopy {
  /** What the drawer is called wherever it is offered. */
  label: string;
  /** One line, in a card's hint slot: what you get, in the space of a card. */
  hint: string;
  /** One sentence, in the drawer's own header: what it is and what it is not. */
  blurb: string;
  /** The question this family answers, phrased the way a reader would ask it. */
  question: string;
}

/**
 * The vocabulary, in one place.
 *
 * These strings used to be invented per surface — the card said "Backdrops, frames, stickers", the Home shelf said
 * "Asset packs for backdrops, frames and stickers", the drawer said "Stock Art & Clipart" and the rail tab said
 * "Stock", all describing the same two things in four registers. A reader comparing them has to work out whether
 * "art packs" and "asset packs" are the same product (they are). One map means the card and the drawer cannot disagree
 * about what a kit is.
 */
export const ART_SOURCES: Record<ArtSourceFamily, ArtSourceCopy> = {
  kit: {
    label: 'Story Kit',
    hint: 'A set that matches',
    /*
     * "Installed and offline" was wrong, and this is the sentence that taught me so.
     *
     * Three kits ship *inside* the app: they live in `public/asset-packs/`, are listed by the same manifest reader as
     * an imported one, and are fetched rather than installed. So "installed" describes one of the two origins and
     * "offline" described neither — a shipped kit is only in the service worker's cache once its pieces have been
     * viewed, and the manifest itself is explicitly `no-cache`. What a kit *is* has nothing to do with where it came
     * from: it is a set drawn to match. Where it came from is a badge on the card, and two different words for it.
     */
    blurb: 'Backdrops, frames and stickers drawn to go together — browse one kit by layer, in stacking order.',
    question: 'Does it have to match something?',
  },
  stock: {
    label: 'Stock',
    hint: 'One piece, searched',
    /*
     * It names the kits, because it can now find them. A search box that quietly also looks inside the Kits drawer is
     * a search box whose scope a reader has to discover by accident; saying so costs one clause and turns "where is
     * the sea backdrop?" from a trip to another drawer into a typed word.
     */
    blurb:
      'Photos, icons and art from nine libraries, plus pieces from the kits on this device — one piece at a time, searched together.',
    question: 'Do I know what I am looking for?',
  },
  studio: {
    label: 'Studio graphics',
    hint: 'Ours, for school print',
    blurb: 'The small catalogue the app ships with: grounds, borders, dividers and school clipart.',
    question: 'Is it already drawn for this?',
  },
};

/**
 * The two origins a kit can have — and the reason "built-in" needed two words.
 *
 * A *built-in* kit is not installed: it ships in the build, under `public/asset-packs/`, and is read through the same
 * manifest as an imported one. Calling both "built-in" would say a shipped kit and an imported kit are the same kind
 * of thing, when the only thing they share is the format. What a reader needs to know is where it came from and
 * whether it survives a cleared cache, so:
 *
 *   `included` — in the build. Nothing to do, cannot be removed, comes back with the app.
 *   `imported` — a `.zip` this device installed. Stored in IndexedDB, removable, and gone if site data is cleared.
 *
 * Neither is more "real": the store resolves both through one code path, so a kit imported from Home is
 * indistinguishable from one that shipped.
 */
export const KIT_ORIGIN_LABEL: Record<'included' | 'imported', string> = {
  included: 'included',
  imported: 'imported',
};

/** The one place the origin badge is spelled, so the drawer and Home's shelf cannot disagree. */
export const kitOriginLabel = (source: 'builtin' | 'installed'): string =>
  KIT_ORIGIN_LABEL[source === 'builtin' ? 'included' : 'imported'];

/**
 * Where a member of each family is reached from, spelled out for the guide and the checks.
 *
 * Kept as data rather than prose so a later move of a drawer has one place to correct instead of a comment in three
 * components.
 */
export const ART_SOURCE_DOORS: { family: ArtSourceFamily; door: string; note: string }[] = [
  {
    family: 'kit',
    door: 'Tools ▸ Story Kit (rail ▸ Tools, and Home ▸ Story Kits)',
    note: 'Opens in place inside the drawer; the page stays visible while you pick. Individual pieces are also findable from Stock’s search, and land by layer there.',
  },
  {
    family: 'stock',
    door: 'Rail ▸ Stock',
    note: 'The only drawer with a network. Works from the Built-in tab with no connection at all.',
  },
  {
    family: 'studio',
    door: 'Rail ▸ Visuals (shapes, decoration, stickers) · Tools ▸ School Clipart',
    note: 'Offered where it is used rather than as one list, because it is small enough to show in context.',
  },
];
