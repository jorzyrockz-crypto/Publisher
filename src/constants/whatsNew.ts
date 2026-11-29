/**
 * What changed, in sentences.
 *
 * Authored, not generated from commit subjects: half of any release is behaviour that needs explaining, and
 * a changelog assembled from git reads like plumbing. One release is shown at a time (`CURRENT_RELEASE`);
 * `RELEASE_HISTORY` is kept three deep so the next release has somewhere to go, and so a reader of this file
 * can see what "shipped" has meant lately.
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

export interface WhatsNewRelease {
  /** Also the "seen" key's value: opening the panel stores this string. */
  id: string;
  label: string;
  items: WhatsNewItem[];
}

export const CURRENT_RELEASE: WhatsNewRelease = {
  id: '2026.11',
  label: 'November 2026',
  items: [
    {
      icon: 'layers',
      title: 'Layers is a panel, not a drawer',
      detail:
        'Pin it open and work in it: click, Ctrl-click or Shift-click rows, drag to reorder, drop a layer on another to make a folder. And if the panel covers the page you are working on, the canvas scales it down and centres it in the space left, then puts the view back when you close it — unless you have moved it since.',
    },
    {
      icon: 'brand',
      title: 'The studio has a face',
      detail:
        'The hummingbird is now the app icon, the tab icon, the splash screen and the mark in the top bar — one artwork, scaled, never redrawn. The interface is built around its own six colours: indigo ground, violet, and the mint, coral, amber and lavender of the palette it carries.',
    },
    {
      icon: 'zoom',
      title: 'The view fits the screen you are on',
      detail:
        'The zoom percentage is a menu now — 300 / 200 / 125 / 100 / 75 / 50 / 25 %, Fit and Fill, a tick on where you are — and on a large monitor the chrome itself grows while the artwork keeps its size. Auto by default; Settings › Appearance to override.',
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
    {
      icon: 'print',
      title: 'Tarpaulins in feet, in CMYK, at the right DPI',
      detail:
        'Nine banner cuts from 2 × 3 to 6 × 8 ft, read in feet. Select a picture and the inspector says what resolution you are getting at that size. Export ▸ Commercial PDF has a Colour switch: CMYK converts here — ink held to the material’s limit — so the shop prints your numbers instead of re-converting the design.',
    },
    {
      icon: 'capacity',
      title: 'Room for 150 pages',
      detail:
        'A budget of 150 pages or 4,000 elements, measured rather than guessed, with the reason in the tooltip when you reach it — nothing is dropped silently.',
    },
  ],
};

/** Newest first. Three deep is enough to keep this honest and reviewable. */
export const RELEASE_HISTORY: WhatsNewRelease[] = [CURRENT_RELEASE];
