/**
 * What changed, in sentences.
 *
 * Authored, not generated from commit subjects: half of any release is behaviour that needs explaining, and
 * a changelog assembled from git reads like plumbing. One release is shown at a time (`CURRENT_RELEASE`);
 * `RELEASE_HISTORY` is kept three deep so the next release has somewhere to go, and so a reader of this file
 * can see what "shipped" has meant lately.
 *
 * A release is sliced into groups — New features, Improvements, Look & feel, Important fixes — so the panel
 * can show one group at a time with a chevron next/back and an image where one is applicable. A group
 * without an image is fine: the image is optional, the chevrons are not. `items` is the flattened list
 * (groups in order) kept for checks and any consumer that wants the whole release at once.
 *
 * `docs/whats-new-plan.md` is the reasoning. `npm run check:whatsnew` holds the shape: unique ids,
 * newest-first, a title and a detail on every item, and `CURRENT_RELEASE` at the head of history.
 */

export interface WhatsNewItem {
  /** Glyph key, resolved to a real icon by the panel — this file holds data, not JSX. */
  icon: 'layers' | 'fit' | 'zoom' | 'screen' | 'capacity' | 'type' | 'print' | 'brand';
  title: string;
  detail: string;
}

export interface WhatsNewGroup {
  /** Stable key for the carousel (also the slide's React key). */
  id: string;
  /** Shown as the slide heading, e.g. "New features". */
  title: string;
  /**
   * Optional banner shown above the group's items. Omit it when no image is applicable —
   * the panel renders the chevrons and dots either way. Paths are under `public/`.
   */
  image?: string;
  imageAlt?: string;
  /** `cover` fills the banner (photos); `contain` keeps the whole mark visible (the app icon). */
  imageFit?: 'cover' | 'contain';
  items: WhatsNewItem[];
}

export interface WhatsNewRelease {
  /** Also the "seen" key's value: opening the panel stores this string. */
  id: string;
  label: string;
  /** The release sliced per group — what the panel paginates through. */
  groups: WhatsNewGroup[];
  /** Flattened `groups.flatMap(g => g.items)`, kept so checks and simple consumers need no group logic. */
  items: WhatsNewItem[];
}

const GROUPS_2026_11: WhatsNewGroup[] = [
  {
    id: 'features',
    title: 'New features',
    // The poster is what a first page of StudioPress looks like now: the layers panel open beside the page.
    image: '/home/mini-poster.webp',
    imageAlt: 'A poster laid out in StudioPress, the layers panel beside it',
    imageFit: 'contain',
    items: [
      {
        icon: 'layers',
        title: 'Layers is a panel, not a drawer',
        detail:
          'Pin it open and work in it: click, Ctrl-click or Shift-click rows, drag to reorder, drop a layer on another to make a folder. And if the panel covers the page you are working on, the canvas scales it down and centres it in the space left, then puts the view back when you close it — unless you have moved it since.',
      },
      {
        icon: 'type',
        title: 'WordArt you can take apart',
        detail:
          'Click a WordArt headline and a bar appears for it alone: the preset, the font, fill & stroke, 3D & shadow, the curve. Size, alignment, reset and remove act on the canvas; the rest opens the panel beside the page. A preset is a starting point now — recolour its gradient, thin its rim, deepen the block, or wave the line.',
      },
      {
        icon: 'type',
        title: 'One font style for the whole document',
        detail:
          'Eight type voices — DepEd Prestige, K–3 Classroom, Bold Poster and more — swap titles, names, body and captions together. Old English headers and locked text stay put unless you tick the box. One Undo steps the whole thing back.',
      },
    ],
  },
  {
    id: 'print',
    title: 'Print & export',
    // A tarpapel is the thing this group is about, so the picture earns its place.
    image: '/home/mini-tarpapel.webp',
    imageAlt: 'A tarpapel — a poster printed in tiled sheets and taped up',
    imageFit: 'cover',
    items: [
      {
        icon: 'print',
        title: 'Tarpaulins in feet, in CMYK, at the right DPI',
        detail:
          'Nine banner cuts from 2 × 3 to 6 × 8 ft, read in feet. Select a picture and the inspector says what resolution you are getting at that size. Export ▸ Commercial PDF has a Colour switch: CMYK converts here — ink held to the material’s limit — so the shop prints your numbers instead of re-converting the design.',
      },
    ],
  },
  {
    id: 'improvements',
    title: 'Improvements',
    // No image: nothing shipped that explains "the view fits your screen" better than the sentence does.
    items: [
      {
        icon: 'zoom',
        title: 'The view fits the screen you are on',
        detail:
          'The zoom percentage is a menu now — 300 / 200 / 125 / 100 / 75 / 50 / 25 %, Fit and Fill, a tick on where you are — and on a large monitor the chrome itself grows while the artwork keeps its size. Auto by default; Settings › Appearance to override.',
      },
      {
        icon: 'capacity',
        title: 'Room for 150 pages',
        detail:
          'A budget of 150 pages or 4,000 elements, measured rather than guessed, with the reason in the tooltip when you reach it — nothing is dropped silently.',
      },
    ],
  },
  {
    id: 'look-and-feel',
    title: 'Look & feel',
    image: '/brand/studiopress-icon-512.png',
    imageAlt: 'The StudioPress hummingbird mark',
    imageFit: 'contain',
    items: [
      {
        icon: 'brand',
        title: 'The studio has a face',
        detail:
          'The hummingbird is now the app icon, the tab icon, the splash screen and the mark in the top bar — one artwork, scaled, never redrawn. The interface is built around its own six colours: indigo ground, violet, and the mint, coral, amber and lavender of the palette it carries.',
      },
    ],
  },
];

export const CURRENT_RELEASE: WhatsNewRelease = {
  id: '2026.11',
  label: 'November 2026',
  groups: GROUPS_2026_11,
  items: GROUPS_2026_11.flatMap((group) => group.items),
};

/** Newest first. Three deep is enough to keep this honest and reviewable. */
export const RELEASE_HISTORY: WhatsNewRelease[] = [CURRENT_RELEASE];
