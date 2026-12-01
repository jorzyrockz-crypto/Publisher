/**
 * A picture for every idea.
 *
 * The prompt library was text: 28 cards of prose, each one asking a teacher to imagine what the words would
 * produce. The studio now opens on a gallery, and a gallery of paragraphs is a filing cabinet. Every entry gets
 * artwork instead — but not new artwork. Each one points at a piece this app already ships, so the gallery costs
 * nothing to load and nothing to maintain.
 *
 * Why a separate file from `promptLibrary.ts`: the library is prose, and it should stay readable as prose. This is
 * a table of references, and mixing a hundred and forty lines of asset ids into the entries would bury the one
 * thing a person edits when they rewrite an idea.
 *
 * Nothing here is a file path. Each reference is `packId + assetId`, resolved at runtime through the same
 * `fetchBuiltinPacks` / `getAssetUrl` path the Story Kits shelf uses — so if a kit is ever re-cut or an imported
 * pack is uninstalled, the gallery degrades to the notebook card rather than showing a broken image.
 */

/** Where a reference's bytes live. Three packs, because that is what ships in `public/`. */
export type IdeaArtSource = 'storybook' | 'clipart' | 'certificates';

export interface IdealArtRef {
  source: IdeaArtSource;
  /** The asset id inside the pack (or the file stem, for the clipart and certificate sets). */
  assetId: string;
  /** Read out when the picture cannot be described by the card's own title. */
  alt: string;
}

/**
 * The public root for each source.
 *
 * `storybook` is read from its manifest, like any asset pack. The other two are flat folders with a `thumbs/`
 * sibling, which is the same convention `assetThumb` already uses for every raster the designer places — so the
 * resolver needs no special case beyond picking the folder.
 */
export const IDEA_ART_ROOTS: Record<IdeaArtSource, { base: string; manifest: boolean }> = {
  storybook: { base: './asset-packs/storybook-reading-v1/', manifest: true },
  clipart: { base: './assets/cliparts/school/', manifest: false },
  certificates: { base: './assets/certificates/', manifest: false },
};

/**
 * The idea → artwork table.
 *
 * Two rules were followed when filling it in, and both are worth keeping if a card is ever re-pointed:
 *
 *   1. The picture must be the *subject* of the prompt, not merely adjacent. "Gold laurel wreath emblem" gets the
 *      gold laurel; "Brigada Eskwela volunteers" gets the children planting, because that is what the prompt asks
 *      for and it happens to be exactly what the kit contains.
 *   2. Where an office prompt has no true twin in the packs, it borrows the nearest object — a stack of books for
 *      a desk flat-lay — rather than a neutral ground. An honest near-miss reads better in a gallery than an
 *      abstract rectangle that says nothing.
 */
export const IDEA_ART: Record<string, IdealArtRef> = {
  /* Teachers */
  'reading-corner-watercolor': {
    source: 'storybook',
    assetId: 'bg-cozy-reading-nook',
    alt: 'Watercolour reading nook with shelves, cushions and a rug',
  },
  'science-experiment-flat-vector': {
    source: 'storybook',
    assetId: 'sticker-abc-blocks',
    alt: 'Flat vector alphabet blocks',
  },
  'teacher-at-whiteboard': {
    source: 'storybook',
    assetId: 'sticker-cartoon-boy-reading',
    alt: 'Cartoon child holding a book',
  },
  'classroom-supplies-border': {
    source: 'storybook',
    assetId: 'frame-storybook-border',
    alt: 'Storybook border frame',
  },
  'storybook-animal-mascot': {
    source: 'storybook',
    assetId: 'sticker-reading-owl',
    alt: 'Storybook owl with glasses perched on a stack of books',
  },
  'reading-week-poster-backdrop': {
    source: 'storybook',
    assetId: 'bg-enchanted-forest',
    alt: 'Enchanted forest clearing with room for a headline',
  },

  /* Certificates */
  'gold-laurel-emblem': {
    source: 'storybook',
    assetId: 'sticker-gold-laurel',
    alt: 'Gold laurel wreath with a ribbon bow',
  },
  'torch-open-book-crest': {
    source: 'clipart',
    assetId: 'clip-prop-academic-shield',
    alt: 'Academic shield crest',
  },
  'rosette-ribbon-seal': {
    source: 'storybook',
    assetId: 'badge-rosette',
    alt: 'Pleated rosette ribbon seal',
  },
  'certificate-corner-frame': {
    source: 'certificates',
    assetId: 'cert-frame-swoosh-navy',
    alt: 'Swoosh certificate frame in navy',
  },
  'certificate-parchment-backdrop': {
    source: 'certificates',
    assetId: 'cert-bg-parchment-guilloche',
    alt: 'Parchment certificate ground with guilloche pattern',
  },
  'achievement-medal-ribbon': {
    source: 'storybook',
    assetId: 'badge-star-medal',
    alt: 'Medal on a star badge',
  },

  /* Events */
  'brigada-eskwela-volunteers': {
    source: 'storybook',
    assetId: 'sticker-planting-kids',
    alt: 'Two children kneeling to plant a seedling',
  },
  'sports-day-trophy': {
    source: 'clipart',
    assetId: 'clip-prop-trophy',
    alt: 'Gold trophy',
  },
  'graduation-celebration': {
    source: 'clipart',
    assetId: 'clip-prop-grad-books',
    alt: 'Stack of books under a graduation cap',
  },
  'nutrition-month-harvest-wreath': {
    source: 'storybook',
    assetId: 'bg-eco-hills',
    alt: 'Rolling green hills',
  },
  'family-day-celebration': {
    source: 'storybook',
    assetId: 'sticker-cartoon-girl-reading',
    alt: 'Cartoon child reading',
  },
  'foundation-day-backdrop': {
    source: 'storybook',
    assetId: 'bg-fiesta-stage',
    alt: 'Fiesta stage backdrop',
  },

  /* Office — layout prompts; the neutral grounds are the honest stand-in. */
  'geometric-header-banner': {
    source: 'certificates',
    assetId: 'cert-bg-modern-blue-geo',
    alt: 'Modern geometric ground in blue',
  },
  'workspace-flatlay': {
    source: 'clipart',
    assetId: 'clip-prop-books-apple',
    alt: 'Books and an apple',
  },
  'abstract-wave-background': {
    source: 'clipart',
    assetId: 'clip-ribbon-pastel-wave',
    alt: 'Soft pastel wave',
  },
  'teamwork-illustration': {
    source: 'storybook',
    assetId: 'sticker-reading-kids',
    alt: 'Children reading together',
  },
  'certificate-of-recognition-form': {
    source: 'clipart',
    assetId: 'clip-side-gold-filigree',
    alt: 'Gold filigree border',
  },

  /* Stickers */
  'great-job-star-badge': {
    source: 'clipart',
    assetId: 'clip-prop-smiling-star',
    alt: 'Smiling die-cut star',
  },
  'pencil-and-book-sticker': {
    source: 'clipart',
    assetId: 'clip-prop-fountain-pen',
    alt: 'Fountain pen',
  },
  'rainbow-reading-award': {
    source: 'clipart',
    assetId: 'clip-ribbon-pastel-wave',
    alt: 'Pastel wave ribbon',
  },
  'globe-magnifier-sticker': {
    source: 'storybook',
    assetId: 'sticker-reading-passport',
    alt: 'Reading passport',
  },
  'attendance-champion-sticker': {
    source: 'clipart',
    assetId: 'clip-seal-navy-rosette',
    alt: 'Navy rosette seal',
  },
};
