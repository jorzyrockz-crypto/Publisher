/**
 * What changed, in sentences.
 *
 * Authored, not generated from commit subjects: half of any release is behaviour that needs explaining, and
 * a changelog assembled from git reads like plumbing. One release is shown at a time (`CURRENT_RELEASE`);
 * `RELEASE_HISTORY` is kept three deep so the next release has somewhere to go, and so a reader of this file
 * can see what "shipped" has meant lately.
 *
 * The copy itself lives here, one module away from the chip, so it can travel in the panel's chunk
 * (loaded on first open) rather than in the entry bundle. `whatsNew.ts` is the light module: the types,
 * the id and the label — what a 26 px button and a `localStorage` key actually need at startup.
 *
 * A release is sliced into groups — New features, Improvements, Look & feel, Important fixes — so the panel
 * can show one group at a time with a chevron next/back and an image where one is applicable. A group
 * without an image is fine: the image is optional, the chevrons are not. `items` is the flattened list
 * (groups in order) kept for checks and any consumer that wants the whole release at once.
 *
 * `docs/whats-new-plan.md` is the reasoning. `npm run check:whatsnew` holds the shape: unique ids,
 * newest-first, a title and a detail on every item, and `CURRENT_RELEASE` at the head of history.
 */

import type { WhatsNewGroup, WhatsNewRelease } from './whatsNew';
import { CURRENT_RELEASE_ID, CURRENT_RELEASE_LABEL } from './currentRelease';

const GROUPS_2026_11: WhatsNewGroup[] = [
  {
    id: 'features',
    title: 'New features',
    // Clay banners, in the same language as the tool art on Home: an easel and a stack of panels says
    // "layers, WordArt, type" faster than any screenshot of a toolbar would.
    image: './whats-new/features-clay.webp',
    imageAlt: 'A clay easel holding a rainbow poster beside a stack of layered clay panels',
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
    // Recycled: the tarpapel clay render already shipped for the tool on Home, cut to the banner's frame so
    // it fills the slide without an upscale. Same art, no second render.
    image: './whats-new/print-clay.webp',
    imageAlt: 'A clay printer laying down a tiled tarpapel beside a stack of paper',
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
    image: './whats-new/improvements-clay.webp',
    imageAlt: 'A clay monitor, ruler and magnifying glass, with arrows growing the view to fit',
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
    image: './whats-new/look-clay.webp',
    imageAlt: 'The StudioPress hummingbird in clay, beside its six palette colours',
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
  id: CURRENT_RELEASE_ID,
  label: CURRENT_RELEASE_LABEL,
  groups: GROUPS_2026_11,
  items: GROUPS_2026_11.flatMap((group) => group.items),
};

/** Newest first. Three deep is enough to keep this honest and reviewable. */
export const RELEASE_HISTORY: WhatsNewRelease[] = [CURRENT_RELEASE];
