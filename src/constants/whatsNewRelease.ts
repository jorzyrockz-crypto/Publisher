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
          'Pin it open and work in it: click, Ctrl-click or Shift-click rows, drag to reorder, drop a layer on another to make a folder. If the panel covers the page you are working on, the canvas scales it down and centres it in the space left, then puts the view back when you close it — unless you have moved it since.',
      },
      {
        icon: 'type',
        title: 'One font style for the whole document',
        detail:
          "Eight type voices — DepEd Prestige, K–3 Classroom, Bold Poster and more — swap titles, names, body and captions together. Old English headers and locked text stay put unless you tick the box, and one Undo steps the whole thing back. WordArt opens the same way: click a headline and a bar appears for it alone — preset, font, fill & stroke, 3D & shadow, the curve — so a preset is a starting point you can recolour and reshape.", 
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
      title: 'Merge & Print runs class sets, tickets and cards at size',
      detail:
        "One design, many items. Merge & Print takes a class list, a CSV or its own # Sequence numbering — TKT-001 through TKT-020 in three-digit steps — and lays out 1, 2, 4, 8 or 10 to a sheet, with Card fit — Fit, Fill or Stretch — and equal cut lines at 1/2, 1/4, 1/8 or a 2 × 5 card grid, remembered the next time you open it. No list? Skip to print copies, or File ▸ Print Sheets (N-Up), and it opens in Repeat with a full sheet of copies ready to print. A tarpapel reads in sheets, S1, S2, S3, a tick on every seam your printer actually cuts, tarpaulins in feet at the resolution you are getting, and Commercial PDF converts to CMYK here so the shop prints your numbers.",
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
          'The zoom percentage is a menu now — 300 / 200 / 125 / 100 / 75 / 50 / 25 %, Fit and Fill, a tick on where you are — and on a large monitor the chrome itself grows while the artwork keeps its size. Auto by default; Settings › Appearance to override. A document holds 150 pages or 4,000 elements, measured rather than guessed, and the tooltip says why when you reach it.',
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

/**
 * The six items a teacher would actually notice, authored rather than listed.
 *
 * The ruler work (#55–#60) is the kind of release that reads as plumbing in a git log — "seams advance by
 * printable − overlap" is not a sentence anybody wants. What it *means* is that the ruler finally points at the
 * paper, the grid switch does something, a tarpapel counts its sheets, and no template's last line falls off the
 * sheet. So the items are the four things you can see, not the twenty things that were changed.
 *
 * The banner is recycled — `look-clay.webp` runs a ruler right beside the palette it already carries, which is
 * the whole point of recycling: no second render, and the same clay language as the other groups.
 */
const GROUPS_2026_11_RULERS: WhatsNewGroup = {
  id: 'precision',
  title: 'Precision on the page',
  image: './whats-new/look-clay.webp',
  imageAlt: 'The StudioPress hummingbird in clay beside a clay ruler and its six palette colours',
  items: [
    {
      icon: 'fit',
      title: 'The ruler points at the paper, and the grid holds on',
      detail:
        "Zero sits on your page's edge at 75 %, at 125 %, scrolled, with both panels open — measured from the paper itself, not guessed from padding. The blue hairline follows the pointer across every artboard, a click drops a guide, and the Grid switch finally snaps: half an inch on paper, six on a banner, on drag and on resize.",
    },
    {
      icon: 'type',
      title: 'Templates that do not clip',
      detail:
        'Twenty-seven text boxes in the bundled templates ran past the margin or cut their own last line — a name, a letterhead, a footer. Every one fits now, and a check measures all 572 boxes so the next template cannot quietly regress it.',
    },
  ],
};

/**
 * November, kept whole.
 *
 * History is not decoration: `CURRENT_RELEASE_ID` is also the key the chip stores when somebody presses
 * `Got it`, so a release that keeps its id is a release nobody who has already read it will ever be shown
 * again. November's notes are frozen here with their own label, so December can carry a new id and light
 * the dot for everybody who has seen the old one.
 */
const RELEASE_2026_11: WhatsNewRelease = {
  id: '2026.11',
  label: 'November 2026',
  groups: [...GROUPS_2026_11, GROUPS_2026_11_RULERS],
  items: [...GROUPS_2026_11, GROUPS_2026_11_RULERS].flatMap((group) => group.items),
};

const GROUPS_2026_12_TEMPLATES: WhatsNewGroup = {
  id: 'templates',
  title: 'Templates that read as designed',
  // Recycled: the easel-and-panels banner is the same clay language as the rest of the release, and the
  // stack of panels is the right picture for a page whose parts now get chosen rather than guessed.
  image: './whats-new/features-clay.webp',
  imageAlt: 'A clay easel holding a rainbow poster beside a stack of layered clay panels',
  items: [
    {
      icon: 'type',
      title: 'The headline is chosen, not guessed',
      detail:
        "A poster's largest text is not always its title — a recipient's name, a quotation, a date can all be set bigger. The composer reads the page and picks the headline by what the words are, so a name is not mistaken for the title and a large quotation is not promoted to it on its own. Styling you applied yourself is kept, and where the copy cannot be set safely, your template is kept rather than cut.",
    },
    {
      icon: 'layers',
      title: 'Swiss Grid, and a collage that waits for a photograph',
      detail:
        'Two new design directions for the templates that suit them: a Swiss grid that sets the page on a strict column rhythm, and a photo collage that only appears when the page already carries an image to build around. A page without a photograph never gets one invented for it, and neither direction overwrites text you wrote yourself.',
    },
    {
      icon: 'fit',
      title: 'Body copy has a floor, not a squeeze',
      detail:
        'Long copy used to be shrunk a point at a time until it cleared the footer, which on a small flyer meant paragraphs set at 9 point. There is a floor now: when the copy cannot fit above the footer at a readable size, the studio leaves your template exactly as it is rather than shrinking type nobody could read.',
    },
  ],
};

const GROUPS_2026_12_IDEAS: WhatsNewGroup = {
  id: 'design-ideas',
  title: 'Design Ideas',
  // Recycled: a monitor, a ruler and a magnifying glass is the picture of looking at a page closely, which
  // is what ranking alternatives is.
  image: './whats-new/improvements-clay.webp',
  imageAlt: 'A clay monitor, a ruler and a magnifying glass, with arrows fanning out around them',
  items: [
    {
      icon: 'screen',
      title: 'Ideas for the page you are actually on',
      detail:
        'Ask for ideas and the studio ranks alternatives for this page — an editorial composition, a centred lockup, a Swiss grid — and tells you what each one does before you commit to it. Your text, your photographs and your artwork travel with the suggestion, so what you are choosing between is your page laid out differently, not a different page.',
    },
  ],
};

const GROUPS_2026_12_CERTIFICATES: WhatsNewGroup = {
  id: 'certificates',
  title: 'Certificates',
  /*
   * The only group that had no banner, so paging to it dropped a hundred pixels of picture and the card shrank
   * under the reader's eye — the third slide looked like a different, smaller card rather than the same one.
   *
   * Not a new render: this is one of the app's own certificate grounds (`cert-bg-maroon-heritage`), cropped to
   * the banner band and titled by the type its own template sets, so the picture says what the group says.
   */
  image: './whats-new/certificates-paper.webp',
  imageAlt: 'A certificate in cream and maroon, titled "Certificate of Achievement" and awarded to Maria Clara Santos',
  items: [
    {
      icon: 'fit',
      title: 'A long name fits its certificate',
      detail:
        'Four and five-word names used to run past the frame or drop onto a second line the layout had never reserved room for. Names are now measured and fitted through the layout passes, logo slots keep their place, and the space the QR footer needs is held for it instead of being taken by the name.',
    },
  ],
};

/** December's template release, kept intact when the editor fixes became their own patch release. */
const RELEASE_2026_12: WhatsNewRelease = {
  id: '2026.12',
  label: 'December 2026',
  groups: [GROUPS_2026_12_TEMPLATES, GROUPS_2026_12_IDEAS, GROUPS_2026_12_CERTIFICATES],
  items: [GROUPS_2026_12_TEMPLATES, GROUPS_2026_12_IDEAS, GROUPS_2026_12_CERTIFICATES].flatMap(
    (group) => group.items,
  ),
};

const GROUPS_2026_12_1_WORDART: WhatsNewGroup = {
  id: 'wordart-editing',
  title: 'WordArt editing',
  // The easel, coloured layers and pencil are the studio's existing artwork for editing a design.
  image: './whats-new/features-clay.webp',
  imageAlt: 'A clay easel holding a rainbow poster beside coloured layers and a pencil',
  items: [
    {
      icon: 'fit',
      title: 'Move WordArt as soon as you finish editing',
      detail:
        'The text editor no longer covers the selection controls. Drag the rim, resize or rotate your WordArt immediately — even while its text editor is open — and the words you edited stay exactly as you left them.',
    },
    {
      icon: 'type',
      title: 'Backspace changes text, not your pictures',
      detail:
        'While you are editing WordArt, Backspace and Delete no longer remove the photograph or other selected objects behind it. Your picture stays on the page as you type, move the design, save and export.',
    },
  ],
};

const GROUPS_2026_12_1_CLIPART: WhatsNewGroup = {
  id: 'school-clipart',
  title: 'School Clipart',
  // A monitor and magnifying glass suit a clipart library that can be browsed and searched again.
  image: './whats-new/improvements-clay.webp',
  imageAlt: 'A clay monitor and magnifying glass for browsing the School Clipart library',
  items: [
    {
      icon: 'layers',
      title: 'All 72 School Clipart pictures now appear',
      detail:
        'Open Tools › School Clipart or Visuals › Stickers › School Kit to browse, filter, search and insert the complete set. Thumbnails now load on project sites, and a missing preview falls back to the original picture instead of hiding it.',
    },
  ],
};

const GROUPS_2026_12_1 = [GROUPS_2026_12_1_WORDART, GROUPS_2026_12_1_CLIPART];

/** The editor fixes, kept intact now that a later patch is the current one. */
const RELEASE_2026_12_1: WhatsNewRelease = {
  id: '2026.12.1',
  label: 'December 2026 · Editor fixes',
  groups: GROUPS_2026_12_1,
  items: GROUPS_2026_12_1.flatMap((group) => group.items),
};

/* ------------------------------------------------------------------ *
 * December 2026 · patch 2 — the story spread, and lighter cards
 * ------------------------------------------------------------------ */

const GROUPS_2026_12_2_STORY: WhatsNewGroup = {
  id: 'story-spread',
  title: 'Story Spread',
  // The easel again: this release is a new page to make, and the studio's own clay language for that.
  image: './whats-new/features-clay.webp',
  imageAlt: 'A clay easel holding a rainbow poster beside a stack of layered clay panels',
  items: [
    {
      icon: 'type',
      title: 'A story page for reading out loud',
      detail:
        'Home ▸ Reading Corner has a fourth sheet: the Read-Aloud Story Spread. Picture at the top, story underneath, on one A4 page printed as a page — cream margins, a double rule, and a title, three paragraphs and a line for who read it. Every word is a text box you can select and change.',
    },
    {
      icon: 'fit',
      title: 'The picture is set into the page, not behind it',
      detail:
        'A children\u2019s book prints its picture inside a border rather than pushing it to the edges, so this sheet does: the forest scene is clipped to an oval with the Shape mask, squared to the painting so nothing is cropped away, and the toadstool bookshop sits on the clearing\u2019s floor. Move the oval and the picture goes with it.',
    },
  ],
};

const GROUPS_2026_12_2_CARDS: WhatsNewGroup = {
  id: 'lighter-cards',
  title: 'Lighter gallery cards',
  // The monitor and magnifier already say "browsing a library" — the same art the clipart note uses.
  image: './whats-new/improvements-clay.webp',
  imageAlt: 'A clay monitor and magnifying glass for browsing the template gallery',
  items: [
    {
      icon: 'screen',
      title: 'Kit artwork no longer downloads twice',
      detail:
        'A template dressed from the built-in kits used to fetch its full-size cut-outs just to draw a 250 px card in the gallery — 1.4 MB for one story page. Cards now ask for the small rendition beside each piece, which is 242 kB for the same card, so Home stays quick on a school connection.',
    },
    {
      icon: 'layers',
      title: 'Tarpapel artwork stays where it was drawn',
      detail:
        'The readers on the Reading Corner banner and the bamboo band over the cultural tarpapel are part of the design, so they are locked now: clicking one selects the layer instead of dragging a reader off the banner when you meant to move the page. Text stays editable everywhere.',
    },
  ],
};

const GROUPS_2026_12_2 = [GROUPS_2026_12_2_STORY, GROUPS_2026_12_2_CARDS];

const RELEASE_2026_12_2: WhatsNewRelease = {
  id: '2026.12.2',
  label: 'December 2026 · Story Spread',
  groups: GROUPS_2026_12_2,
  items: GROUPS_2026_12_2.flatMap((group) => group.items),
};

/* ------------------------------------------------------------------ *
 * December 2026 · patch 3 — collections, corners, and the wheel
 * ------------------------------------------------------------------ */

/*
 * Three colour-and-shape tools, in the order a person meets them: the panel now has fixed palettes to start from,
 * shapes and pictures take six corner treatments, and the row above the panel — which had a `+` that re-picked the
 * colour already in use — is a wheel. The notes say what each one *does*, because "curated collections" is a phrase
 * that means nothing until you have seen a Pastel swatch land on a shape.
 */
const GROUPS_2026_12_3_COLLECTIONS: WhatsNewGroup = {
  id: 'collections',
  title: 'Collections',
  image: './whats-new/colour-collections.webp',
  imageAlt: 'A clay paint palette, two gradient clay tiles and a fan of colour swatch cards',
  items: [
    {
      icon: 'palette',
      title: 'Six palettes that are already a look',
      detail:
        'The colour panel suggests colours mined from your own page, which is right when you have no idea and useless when you have decided: a neon sports day, a kraft-paper bulletin board, a formal certificate. Collections adds six fixed sets of eight — Pastel, Neon, Earth, Jewel, Retro and Minimal — and every swatch is exactly the colour it says, on any document. Open any colour control and the strip is above Suggestions; the one you used last is still there when you come back.',
    },
    {
      icon: 'fit',
      title: 'Gradients on the things that can actually hold one',
      detail:
        'Sixteen two-stop gradients, in the same strip behind a Gradients pill — Aurora, Sunset, Ocean, Midnight and the rest. It appears for the colours that can really be a gradient: a shape fill, a pattern ground, the page behind your design, and a WordArt face. A stroke, a pattern ink, a letter, a table cell or a QR colour is one colour by nature, so the pill is simply not there rather than there and doing nothing. One press paints the whole gradient as one step, and one Undo takes it off.',
    },
    {
      icon: 'type',
      title: 'Readable where it has to be, exact where it does not',
      detail:
        'A pale Pastel is lovely as a shape and unreadable as a word, so the panel treats the two differently: a fill or a page keeps the exact swatch you pressed and shows its contrast beside it, while text is nudged to the 4.5:1 that WCAG asks for and marked so you know it moved. A colour you chose by hand also stops following the theme, so switching schemes later will not repaint it.',
    },
  ],
};

const GROUPS_2026_12_3_CORNERS: WhatsNewGroup = {
  id: 'corners',
  title: 'Corners',
  image: './whats-new/corner-styles.webp',
  imageAlt: 'Six clay tiles with different corner treatments above a clay ruler and a corner tool',
  items: [
    {
      icon: 'corners',
      title: 'Six corners, not one radius',
      detail:
        'Round + in the shape bar only ever gave you a radius. A card, a ticket, a leaf-shaped label and a soft app icon are four different corners, so shapes now offer Square, Round, Cut, Ticket, Leaf and Squircle, and the corner you pick is drawn the same way on the canvas, in the preview, and in the export. Set each corner separately when one shape needs a ticket notch on two sides only.',
    },
    {
      icon: 'screen',
      title: 'Pictures take the same corners',
      detail:
        'The same six styles are in the picture panel, above Crop to shape, so a photograph can sit in a rounded frame without being masked by hand. Documents and templates made before this release draw exactly as they did — the corner style is stored only when you choose one.',
    },
  ],
};

const GROUPS_2026_12_3_WHEEL: WhatsNewGroup = {
  id: 'colour-wheel',
  title: 'Any colour at all',
  image: './whats-new/colour-wheel.webp',
  imageAlt: 'A clay colour wheel with a pointer on the rim, beside a clay slider',
  items: [
    {
      icon: 'palette',
      title: 'The colour wheel is the colour you are choosing',
      detail:
        'That round button in Current colours used to re-pick the colour it was already showing, which is the one thing a button there could not usefully do. Press it now and a wheel unfolds: drag round the disc for hue and strength, slide the bar for lightness, and the panel follows. It opens on your scheme’s own indigo rather than a stray red, because that is where these documents’ colour usually lives.',
    },
  ],
};

const GROUPS_2026_12_3 = [
  GROUPS_2026_12_3_COLLECTIONS,
  GROUPS_2026_12_3_CORNERS,
  GROUPS_2026_12_3_WHEEL,
];

/* ------------------------------------------------------------------ *
 * December 2026 · patch 4 — files from outside become pages
 * ------------------------------------------------------------------ */

/*
 * Two groups, because importing a drawing and importing a document are two different promises. An SVG arrives as
 * objects you can click; a PDF arrives as the page it was printed to look like. The notes have to say which is which,
 * or the first person to import a Publisher file and find a picture where they expected paragraphs will call it broken.
 */
const GROUPS_2026_12_4_VECTOR: WhatsNewGroup = {
  id: 'import-svg',
  title: 'Drawings become layers',
  image: './whats-new/import-clay.webp',
  imageAlt: 'A stack of clay pages feeding a folded clay page, beside three clay pages carrying a circle, a triangle and a star',
  items: [
    {
      icon: 'layers',
      title: 'An SVG is shapes, type and pictures — not a picture',
      detail:
        'File ▸ Open ▸ Import a file takes a drawing and puts it on the page you are working on, as the things it is actually made of: a rectangle is a shape with its own fill and corner radius, a circle is a circle, a word is a text box you can retype, an embedded picture is an image layer. Grouped artwork keeps its arrangement, a gradient keeps its first colour, and a shape with no fill or no outline arrives with neither rather than a black edge nobody drew.',
    },
    {
      icon: 'fit',
      title: 'It fits the sheet, whoever drew it',
      detail:
        'A logo drawn on a 24 px canvas and a poster drawn on a 2000 px one both land inside the page with a margin to spare, centred and in proportion: the drawing scales to the paper, not the paper to the drawing. Nothing arrives off canvas and nothing arrives three times too big, and the placement is ordinary — drag it, resize it, delete one layer of it.',
    },
  ],
};

const GROUPS_2026_12_4_PDF: WhatsNewGroup = {
  id: 'import-pdf',
  title: 'PDFs, page for page',
  image: './whats-new/pdf-pages.webp',
  imageAlt: 'Five clay pages fanned out like a hand of cards, with a clay magnifying glass reading the words on the front one',
  items: [
    {
      icon: 'print',
      title: 'A PDF arrives at paper size, as many pages as it has',
      detail:
        'A Letter PDF becomes a Letter page at the size this studio prints — not a page a quarter too small, which is what happens when a program treats points as pixels. Ten pages become ten pages, laid out beside each other on the canvas and named by the paper they are. A single page drops onto the page you are already on.',
    },
    {
      icon: 'type',
      title: 'The words are still words',
      detail:
        'Each page comes in as a crisp high-resolution picture of itself, so a complicated layout survives exactly as it was designed — and on top of it, every line of text as a text box in its right place, so a paragraph you need to change is your paragraph to change. Editable text is a tick you can turn off when the picture alone is what you want. Either way the whole import is one Undo.',
    },
  ],
};

const GROUPS_2026_12_4 = [GROUPS_2026_12_4_VECTOR, GROUPS_2026_12_4_PDF];

/** December's fourth patch, kept whole now that a fifth is the current one. */
const RELEASE_2026_12_4: WhatsNewRelease = {
  id: '2026.12.4',
  label: 'December 2026 · Import SVG & PDF',
  groups: GROUPS_2026_12_4,
  items: GROUPS_2026_12_4.flatMap((group) => group.items),
};

/* ------------------------------------------------------------------ *
 * December 2026 · patch 5 — smart guides that say what they mean
 * ------------------------------------------------------------------ */

/*
 * Snapping is invisible work: people do not ask for it, they ask why the boxes will not line up. So the notes are
 * about the three moments a person notices — the group that jumps, the row with an uneven gap, and the resize that
 * lands a pixel off — and what each one does now.
 */
const GROUPS_2026_12_5_GUIDES: WhatsNewGroup = {
  id: 'smart-guides',
  title: 'Guides that say what they mean',
  image: './whats-new/smart-guides.webp',
  imageAlt: 'Three clay tiles in a row with equal gaps, joined by a pink alignment rod and bracketed gaps with floating pills',
  items: [
    {
      icon: 'fit',
      title: 'The gap is measured while you drag',
      detail:
        'Drop a box between two others and it settles so both gaps are equal, with the two distances bracketed and counted in pixels — so a row of five is a row of five, not a row of five-ish. Drop one past the end of an existing pair and it holds that pair’s own gap instead of guessing a new one. The brackets and the pill are the measurement, so nothing has to be checked afterwards in the Inspector.',
    },
    {
      icon: 'screen',
      title: 'The line shows which box it belongs to',
      detail:
        'A smart guide used to be one pink line across the whole sheet, which told you something had lined up but not what with. It now runs solid between the two boxes it joins, with a badge saying which of your edges found it — left, centre or right. Guides still pull the same six screen pixels whether you are zoomed out at 25 % looking at the whole poster or zoomed in at 200 % nudging one label, so the feel never changes with the zoom.',
    },
  ],
};

const GROUPS_2026_12_5_MOVING: WhatsNewGroup = {
  id: 'snap-fixes',
  title: 'Moving and resizing that behave',
  image: './whats-new/snap-move.webp',
  imageAlt: 'Three clay tiles travelling together as one group, with a pink alignment rod and a corner bracket at the edge being dragged',
  items: [
    {
      icon: 'layers',
      title: 'A group moves as one, not onto itself',
      detail:
        'Dragging three boxes together used to let the group snap to the boxes inside the group, so the selection jumped a hundred pixels towards itself and would not sit against anything else. Every box in the gesture is now left out of its own snap targets, so a group lines up against the page and the other objects the way a single box always did.',
    },
    {
      icon: 'corners',
      title: 'Resizing lands on the line too',
      detail:
        'Edges used to snap only to the grid, so a box could be dragged onto a header’s left edge and then resized straight off it. Every handle — the four sides and all four corners — now snaps the edge you are pulling to another object’s edges and centres, and shows the same guide while it does. A hidden layer is not a target any more; a locked one is, because a locked frame is exactly what you align the rest of the page against. Hold Alt to place anything by hand.',
    },
  ],
};

const GROUPS_2026_12_5 = [GROUPS_2026_12_5_GUIDES, GROUPS_2026_12_5_MOVING];

/**
 * December 2026 · patch 5 is the release before this one.
 *
 * It stays in this file under its own name rather than being deleted: `RELEASE_TOPICS` in `check:whatsnew` holds
 * every release in the three-deep window to its vocabulary, and a release whose sentences vanished could not be
 * checked. It is also the answer to "what did smart guides actually say", which is a question worth being able to
 * answer a month later.
 */
const RELEASE_2026_12_5: WhatsNewRelease = {
  id: '2026.12.5',
  label: 'December 2026 · Smart Guides',
  groups: GROUPS_2026_12_5,
  items: GROUPS_2026_12_5.flatMap((group) => group.items),
};

/* ------------------------------------------------------------------ *
 * December 2026 · patch 6 — six templates that take the document's colour
 * ------------------------------------------------------------------ */

/*
 * The notes are about a thing nobody has seen before, so they are written the way a person meets it: press a
 * template, press a palette, watch the page change. The mechanism (`themeLinks`) is mentioned once and only in the
 * service of the behaviour — "linked" is the word that explains why a colour stays put, and it is the word the
 * editor uses.
 */
const GROUPS_2026_12_6_STARTERS: WhatsNewGroup = {
  id: 'theme-starters',
  title: 'Six templates that take your colours',
  image: './whats-new/theme-templates.webp',
  imageAlt: 'Two identical clay layout cards side by side, one indigo and white, the other emerald and cream, showing the same design in two colour schemes',
  items: [
    {
      icon: 'corners',
      title: 'Six layouts that reskin themselves',
      detail:
        'A flyer, a certificate, a two-column newsletter, a promo poster, a workshop handout and an invitation — each drawn so that every band, badge, divider, seal and table row follows the document’s colour scheme. Pick one, then pick a palette, and the whole page changes colour in one undo step: no element is selected, no shape is hunted down, and not a single word moves.',
    },
    {
      icon: 'palette',
      title: 'The accent is built for every palette',
      detail:
        'A themed page is only as good as its worst scheme, so the ink on these templates was chosen against all six palettes rather than the one you happen to be looking at. White type sits only on primary and dark, near-black only on light and the page, and the bright accents take true black — which is the one value that stays readable on amber, sky, yellow, rose and both greens.',
    },
    {
      icon: 'layers',
      title: 'Your own colours are left alone',
      detail:
        'Only the fields a template marked as themed follow the scheme. Recolour a band by hand from anywhere but the Theme group and that band becomes yours: it keeps the colour you gave it through every later palette change, while the rest of the page carries on following the theme.',
    },
  ],
};

const GROUPS_2026_12_6_PALETTES: WhatsNewGroup = {
  id: 'theme-palettes',
  title: 'Palettes you can trust',
  image: './whats-new/theme-schemes.webp',
  imageAlt: 'A row of six clay paint chips in indigo, sky, terracotta, plum, emerald and slate, with a larger amber and cream two-tone chip in front',
  items: [
    {
      icon: 'screen',
      title: 'One switch, one undo',
      detail:
        'Changing the colour scheme is a single step in the history, not one per element. Whole documents recolour together — page ground, gradients, pattern ink, tables and every themed shape — so undoing a palette change puts the document back exactly as it was, including the scheme it was using, rather than leaving a half-recoloured page behind.',
    },
  ],
};

const GROUPS_2026_12_6 = [GROUPS_2026_12_6_STARTERS, GROUPS_2026_12_6_PALETTES];

/** December's sixth patch, kept whole now that a seventh is the current one. */
const RELEASE_2026_12_6: WhatsNewRelease = {
  id: '2026.12.6',
  label: 'December 2026 · Themed Templates',
  groups: GROUPS_2026_12_6,
  items: GROUPS_2026_12_6.flatMap((group) => group.items),
};

/* ------------------------------------------------------------------ *
 * December 2026 · patch 7 — Publisher files, without a parser
 * ------------------------------------------------------------------ */

/*
 * The notes are written the way a person meets the feature, because the mechanism is the least interesting part of it:
 * they have a `.pub`, and until now the answer was "save it as PDF first". They still may have to — the conversion is
 * something whoever runs the install switches on — so the notes say that plainly rather than pretending the file opens
 * by itself.
 *
 * The banner is a new clay render: a folder, one sheet travelling along an arrow, and three finished pages with a tick.
 * That is the whole feature, and no part of it is a screenshot of a toolbar.
 */
const GROUPS_2026_12_7_PUB: WhatsNewGroup = {
  id: 'pub-import',
  title: 'SVG & PDF import (no direct .pub)',
  image: './whats-new/pub-import.webp',
  imageAlt:
    'A clay folder releasing a sheet that travels along a mint arrow to a stack of three finished pages, with a mint tick above them',
  items: [
    {
      icon: 'print',
      title: 'SVG and PDF import straight into pages',
      detail:
        'Import SVG or PDF brings drawings and documents in as pages: a crisp picture of each sheet with its text as text boxes over it, on a page the paper’s own size, and one Undo takes it all back.',
    },
    {
      icon: 'type',
      title: 'The words stay yours to change',
      detail:
        'Use the Editable text checkbox on import so a headline to fix is a text box you can type into. Turn it off and the page arrives as one flat picture.',
    },
    {
      icon: 'fit',
      title: 'Microsoft Publisher (.pub) is not opened directly',
      detail:
        'Publisher’s binary format is closed and undocumented, so StudioPress does not read .pub files natively. Open them in LibreOffice Draw, export as PDF, and import that instead — unless your install explicitly enables an external converter service.',
    },
  ],
};

/*
 * The second slide is the honest half of the feature. A `.pub` cannot be read by this app, so the file is converted to
 * PDF first by a service the operator runs — and on an install without that service this is the whole experience. So
 * the slide is about where a converted publication lands and what a failed conversion leaves behind, in sentences,
 * because the one thing worse than a missing feature is a spinner that stops with no explanation.
 */
const GROUPS_2026_12_7_FALLBACK: WhatsNewGroup = {
  id: 'pub-fallback',
  title: 'After you pick the file',
  image: './whats-new/pub-fallback.webp',
  imageAlt:
    'A clay folder, a mint speech bubble with three lines in it, and an arrow leading to a cream page with a coral corner',
  items: [
    {
      icon: 'layers',
      title: 'One file, and the same pages as the PDF you import',
      detail:
        'A multi-page PDF never merges onto the page you have open: it arrives as pages of its own. A four-page newsletter is four pages you can reorder and print.',
    },
    {
      icon: 'screen',
      title: 'A failed conversion leaves nothing behind',
      detail:
        'If the converter is down or hands back something that is not a PDF, the import stops before a layer is written — no half-imported page, nothing extra in the history. The message says which happened.',
    },
  ],
};

const GROUPS_2026_12_7 = [GROUPS_2026_12_7_PUB, GROUPS_2026_12_7_FALLBACK];

/* ------------------------------------------------------------------ *
 * December 2026 · patch 7 — document import, kept in the release history
 * ------------------------------------------------------------------ */

const RELEASE_2026_12_7: WhatsNewRelease = {
  id: '2026.12.7',
  label: 'December 2026 · Document Import',
  groups: GROUPS_2026_12_7,
  items: GROUPS_2026_12_7.flatMap((group) => group.items),
};

/* ------------------------------------------------------------------ *
 * December 2026 · patch 8 — programmes for the occasion
 * ------------------------------------------------------------------ */
const GROUPS_2026_12_8: WhatsNewGroup[] = [
  {
    id: 'event-programs',
    title: 'Programs for the occasion',
    image: './whats-new/event-programs.webp',
    imageAlt: 'An open navy ceremony program booklet with a gold laurel emblem and an editable schedule beside it',
    items: [
      {
        icon: 'print',
        title: 'Four-page programs for the moments that matter',
        detail:
          'Graduation and conference programs have been redesigned as four-page booklets, joined by new Recognition & Honors, concert, wedding and cultural-festival programs. Each has editable schedules and details to make your own before printing.',
      },
      {
        icon: 'type',
        title: 'A roster for every kind of recognition',
        detail:
          'The honors program has an editable roster for Highest Honors, High Honors, Honors and special awards, with space for learner names and grade levels, alongside committee acknowledgements.',
      },
    ],
  },
  {
    id: 'program-details',
    title: 'Details that are ready to make your own',
    image: './whats-new/theme-templates.webp',
    imageAlt: 'Two identical clay layout cards showing the same design in indigo and emerald palettes',
    items: [
      {
        icon: 'layers',
        title: 'A conference agenda with check-in details',
        detail:
          'The conference booklet separates its morning agenda from afternoon workshops and adds a networking-break callout, venue and Wi-Fi details, plus an editable QR code. Replace the sample QR destination with your event link before printing.',
      },
      {
        icon: 'palette',
        title: 'The workshop handout follows your theme',
        detail:
          'The workshop handout carries theme-linked colour through its header accents and takeaway panel, while keeping the readable contrast chosen for each palette. Its agenda and text remain editable.',
      },
    ],
  },
];

const RELEASE_2026_12_8: WhatsNewRelease = {
  id: '2026.12.8',
  label: 'December 2026 · Event Programs',
  groups: GROUPS_2026_12_8,
  items: GROUPS_2026_12_8.flatMap((group) => group.items),
};

/* ------------------------------------------------------------------ *
 * December 2026 · patch 9 — classroom corners & charts
 * ------------------------------------------------------------------ */
const GROUPS_2026_12_9: WhatsNewGroup[] = [
  {
    id: 'classroom-artwork',
    title: 'Illustrations for classroom posters',
    image: './whats-new/theme-templates.webp',
    imageAlt: 'Two matching clay layout cards in indigo and emerald, illustrating the new classroom template artwork',
    items: [
      {
        icon: 'brand',
        title: 'Seven DepEd classroom pages get matching artwork',
        detail:
          'The birthday chart, four-up nameplates, classroom rules poster and four mandatory classroom corners now have artwork chosen for their subject: celebrations, care, gardening, safety and STEM.',
      },
      {
        icon: 'layers',
        title: 'A ten-piece classroom kit, sorted by layer',
        detail:
          'The new pack has a cream classroom-board backdrop, a transparent pencil-and-star nameplate frame, seven classroom stickers and a navy-and-gold merit badge. Add each piece independently from the Story Kit panel.',
      },
    ],
  },
  {
    id: 'editable-classroom-pages',
    title: 'Artwork leaves the words editable',
    image: './whats-new/features-clay.webp',
    imageAlt: 'A clay easel with a rainbow artwork beside neatly stacked pastel clay shapes',
    items: [
      {
        icon: 'type',
        title: 'Artwork stays behind your editable words',
        detail:
          'The illustrations contain no lettering, so school names, learner names, rules and schedules remain crisp editable text. The nameplate frame keeps its middle transparent for each student’s name.',
      },
    ],
  },
];

const RELEASE_2026_12_9: WhatsNewRelease = {
  id: '2026.12.9',
  label: 'December 2026 · Classroom Artwork',
  groups: GROUPS_2026_12_9,
  items: GROUPS_2026_12_9.flatMap((group) => group.items),
};

/* ------------------------------------------------------------------ *
 * December 2026 · patch 10 — frames and badges for themed packs
 * ------------------------------------------------------------------ */
const GROUPS_2026_12_10: WhatsNewGroup[] = [
  {
    id: 'reading-corner-frames',
    title: 'Frames for storytime pages',
    image: './whats-new/theme-templates.webp',
    imageAlt: 'Two clay layout cards in indigo and emerald, illustrating the new reading-corner frame additions',
    items: [
      {
        icon: 'corners',
        title: 'Two new frames for a reading nook',
        detail:
          'Reading Corner now includes a portrait page border with storybooks, pothos and fairy lights, plus a moon-and-stars banner frame. Both have transparent centers so a classroom name or directions can sit above them.',
      },
      {
        icon: 'layers',
        title: 'A cozy storybook sticker joins the kit',
        detail:
          'An open book on a knitted cushion, with gentle sparkles above the pages, is a separate Reading Corner sticker. Move it independently of the new frames and other page elements.',
      },
    ],
  },
  {
    id: 'themed-pack-badges',
    title: 'Badges for three themed packs',
    image: './whats-new/features-clay.webp',
    imageAlt: 'A clay easel with a rainbow poster beside neatly stacked pastel clay slabs',
    items: [
      {
        icon: 'brand',
        title: 'Six blank badges for awards and labels',
        detail:
          'Cultural, underwater and Valentine’s Day kits each gain two blank badges: woven hablon and ribbon rosettes, seashell and compass seals, and a rose wax heart and satin rosette. Add your own level or award wording.',
      },
      {
        icon: 'palette',
        title: 'A capiz parol completes the cultural set',
        detail:
          'A miniature five-point parol in capiz cream, crimson and gold joins the Cultural Motifs stickers. The updated pack keeps it alongside the existing woven frames, heritage backdrops and classroom pieces.',
      },
    ],
  },
];

const RELEASE_2026_12_10: WhatsNewRelease = {
  id: '2026.12.10',
  label: 'December 2026 · Pack Frames & Badges',
  groups: GROUPS_2026_12_10,
  items: GROUPS_2026_12_10.flatMap((group) => group.items),
};

/* ------------------------------------------------------------------ *
 * December 2026 · patch 11 — science, math and robotics kit expansion
 * ------------------------------------------------------------------ */
const GROUPS_2026_12_11: WhatsNewGroup[] = [
  {
    id: 'school-stem-kit',
    title: 'More room to explore STEM',
    image: './whats-new/theme-templates.webp',
    imageAlt: 'Two clay layout cards in indigo and emerald representing new STEM classroom kit artwork',
    items: [
      {
        icon: 'layers',
        title: 'Ten new pieces expand the STEM kit to twenty',
        detail:
          'The Science, Math & Robotics pack adds a discovery-classroom backdrop, two blueprint and circuit frames, five science-and-engineering stickers, and two blank award badges. Existing pack art and metadata stay in place.',
      },
      {
        icon: 'brand',
        title: 'New experiments for engineering and physics',
        detail:
          'Students can illustrate a bridge-building challenge, a schoolyard weather station, a water-filter experiment, a lever-and-pulley model or a cheerful coding robot with separate movable stickers.',
      },
    ],
  },
  {
    id: 'stem-award-badges',
    title: 'Space for student names and awards',
    image: './whats-new/features-clay.webp',
    imageAlt: 'A clay easel beside pastel clay shapes, representing blank STEM award badges ready for school wording',
    items: [
      {
        icon: 'type',
        title: 'Blank centers keep award wording editable',
        detail:
          'The new award medallions and page frames are text-free, with open centers for learner names, levels and school-specific wording. Add them separately from the Story Kit panel.',
      },
    ],
  },
];

const RELEASE_2026_12_11: WhatsNewRelease = {
  id: '2026.12.11',
  label: 'December 2026 · STEM Kit Expansion',
  groups: GROUPS_2026_12_11,
  items: GROUPS_2026_12_11.flatMap((group) => group.items),
};

/* ------------------------------------------------------------------ *
 * December 2026 · patch 12 — DRRM & school health kit expansion
 * ------------------------------------------------------------------ */
const GROUPS_2026_12_12: WhatsNewGroup[] = [
  {
    id: 'school-preparedness',
    title: 'More visuals for school preparedness',
    image: './whats-new/theme-templates.webp',
    imageAlt: 'Two clay layout cards in indigo and emerald representing new school-safety kit artwork',
    items: [
      {
        icon: 'layers',
        title: 'Ten new pieces expand DRRM & School Health to twenty',
        detail:
          'The updated kit adds a wellness-and-response room backdrop, two clinic and evacuation frames, five health and preparedness stickers, and two blank safety and wellness badges. Existing emergency-drill and clinic artwork stays in place.',
      },
      {
        icon: 'brand',
        title: 'Flood readiness and response-team stickers',
        detail:
          'A flood-ready supply bundle and student emergency volunteers join the safety set, with solar radio, water, rope and protective gear shown without embedded wording.',
      },
    ],
  },
  {
    id: 'school-health-wellness',
    title: 'Health and wellbeing for every learner',
    image: './whats-new/features-clay.webp',
    imageAlt: 'A clay easel and pastel clay shapes representing school wellness artwork with editable wording',
    items: [
      {
        icon: 'type',
        title: 'Text-free health art keeps your instructions editable',
        detail:
          'A school nurse checkup, dental-care set and calm-breathing illustration can sit beside your own school guidance. Blank badge centers and frame openings leave names and award wording editable.',
      },
    ],
  },
];

const RELEASE_2026_12_12: WhatsNewRelease = {
  id: '2026.12.12',
  label: 'December 2026 · DRRM & School Health Kit',
  groups: GROUPS_2026_12_12,
  items: GROUPS_2026_12_12.flatMap((group) => group.items),
};

/* ------------------------------------------------------------------ *
 * December 2026 · patch 13 — back-to-school, PTA and enrollment kit
 * ------------------------------------------------------------------ */
const GROUPS_2026_12_13: WhatsNewGroup[] = [
  {
    id: 'welcome-and-pta-artwork',
    title: 'A warm welcome for the new school year',
    image: './whats-new/theme-templates.webp',
    imageAlt: 'Two clay school layout cards in indigo and emerald, representing welcome and PTA artwork',
    items: [
      {
        icon: 'layers',
        title: 'A ten-piece Back-to-School, PTA & Enrollment kit',
        detail:
          'The new built-in pack brings two welcome and PTA backdrops, a school-supplies frame, six school and family stickers, and a blank enrollment seal. Pick a single piece and layer it with your own school details.',
      },
      {
        icon: 'brand',
        title: 'School supplies and family-partnership stickers',
        detail:
          'A packed backpack, books and apple, study notebook, yellow bus, welcoming schoolhouse and parent-teacher partnership icon add movable accents for enrollment and community notices.',
      },
    ],
  },
  {
    id: 'editable-school-welcome',
    title: 'Your school name and meeting details stay editable',
    image: './whats-new/features-clay.webp',
    imageAlt: 'A clay easel beside pastel clay forms, illustrating a blank badge and editable school welcome art',
    items: [
      {
        icon: 'type',
        title: 'Text-free artwork leaves room for your words',
        detail:
          'The backdrops, supplies border, stickers and enrollment badge contain no baked-in wording. Add school names, dates, PTA details and enrollment instructions as editable text.',
      },
    ],
  },
];

const RELEASE_2026_12_13: WhatsNewRelease = {
  id: '2026.12.13',
  label: 'December 2026 · Back-to-School & PTA',
  groups: GROUPS_2026_12_13,
  items: GROUPS_2026_12_13.flatMap((group) => group.items),
};

/* ------------------------------------------------------------------ *
 * December 2026 · patch 14 — Earth Day, Clean & Green & Zero-Waste
 * ------------------------------------------------------------------ */
const GROUPS_2026_12_14: WhatsNewGroup[] = [
  {
    id: 'earth-day-green-pack',
    title: 'Earth Day art, ready in the kit picker',
    image: './whats-new/theme-templates.webp',
    imageAlt: 'Two clay layout cards in green and amber representing a new Earth Day asset pack',
    items: [
      {
        icon: 'layers',
        title: 'A ten-piece Earth Day pack, built in',
        detail:
          'Earth Day, Clean & Green & Zero-Waste adds two backdrops, a botanical page frame, six earth-care stickers and a blank champion badge. The new pack is available directly in the picker instead of requiring a ZIP import.',
      },
      {
        icon: 'brand',
        title: 'Six small ways to picture greener habits',
        detail:
          'Use Earth in caring hands, recycling bins, a seedling kit, a reusable produce tote, renewable energy and a birdhouse garden as separate stickers for campaign pages.',
      },
    ],
  },
  {
    id: 'editable-earth-day-campaigns',
    title: 'Keep campaign wording yours',
    image: './whats-new/features-clay.webp',
    imageAlt: 'A clay easel and pastel shapes representing a clean green page with editable school campaign wording',
    items: [
      {
        icon: 'type',
        title: 'Text-free art leaves Earth Day details editable',
        detail:
          'The backdrops, botanical border, stickers and badge have no embedded wording, so school names, clean-up dates and zero-waste pledges remain editable.',
      },
    ],
  },
];

const RELEASE_2026_12_14: WhatsNewRelease = {
  id: '2026.12.14',
  label: 'December 2026 · Earth Day & Zero-Waste',
  groups: GROUPS_2026_12_14,
  items: GROUPS_2026_12_14.flatMap((group) => group.items),
};

/* ------------------------------------------------------------------ *
 * December 2026 · patch 15 — Filipino civic and heritage pack
 * ------------------------------------------------------------------ */
const GROUPS_2026_12_15: WhatsNewGroup[] = [
  {
    id: 'filipino-civic-heritage',
    title: 'A new kit for Filipino civic celebrations',
    image: './whats-new/theme-templates.webp',
    imageAlt: 'Two clay layout cards in navy and crimson representing Filipino civic and heritage artwork',
    items: [
      {
        icon: 'layers',
        title: 'A ten-piece Buwan ng Wika & Heritage pack',
        detail:
          'The new built-in kit contains two civic backdrops, a transparent landscape certificate frame, six Filipino heritage stickers, and a blank medallion badge. It is separate from the Champs Cultural Motifs pack.',
      },
      {
        icon: 'brand',
        title: 'Symbols for language, literature and Independence Day',
        detail:
          'Layer the eight-ray sun and three stars, flag-color ribbon, sampaguita garland, bahay kubo, bamboo and abaca fan, and blank-page quill book as individual stickers.',
      },
    ],
  },
  {
    id: 'editable-heritage-pages',
    title: 'Heritage designs keep event wording open',
    image: './whats-new/features-clay.webp',
    imageAlt: 'A clay easel with crimson, navy and gold shapes representing editable heritage celebration pages',
    items: [
      {
        icon: 'type',
        title: 'Text-free art for school-specific celebrations',
        detail:
          'The parchment, stage backdrop, certificate border and badge contain no baked-in lettering. Add your own Buwan ng Wika theme, school name, program details and award wording.',
      },
    ],
  },
];

const RELEASE_2026_12_15: WhatsNewRelease = {
  id: '2026.12.15',
  label: 'December 2026 · Filipino Heritage & Civic',
  groups: GROUPS_2026_12_15,
  items: GROUPS_2026_12_15.flatMap((group) => group.items),
};

/* ------------------------------------------------------------------ *
 * December 2026 · patch 16 — Nutrition Month and healthy habits
 * ------------------------------------------------------------------ */
const GROUPS_2026_12_16: WhatsNewGroup[] = [
  {
    id: 'nutrition-month-pack',
    title: 'Nutrition Month art, ready in the kit picker',
    image: './whats-new/theme-templates.webp',
    imageAlt: 'Two clay layout cards in leafy green and mango gold representing Nutrition Month artwork',
    items: [
      {
        icon: 'layers',
        title: 'A ten-piece Nutrition Month kit, built in',
        detail:
          'Nutrition Month & Healthy Habits adds two school-garden and healthy-meal backdrops, a leafy page frame, six Filipino food and wellness stickers, and a blank champion medallion. The complete kit is available directly in the picker.',
      },
      {
        icon: 'brand',
        title: 'Picture healthy choices with familiar Filipino food',
        detail:
          'Layer a bayong of fruit, local leafy vegetables, a balanced rice-and-fish plate, calamansi water, a school garden and wholesome home cooking as separate stickers.',
      },
    ],
  },
  {
    id: 'editable-nutrition-campaigns',
    title: 'Make every school’s nutrition message its own',
    image: './whats-new/features-clay.webp',
    imageAlt: 'A clay easel beside leafy green and mango-colored forms representing editable nutrition campaign art',
    items: [
      {
        icon: 'type',
        title: 'Text-free artwork leaves campaign details editable',
        detail:
          'The garden and meal backdrops, leaf frame, stickers and badge contain no baked-in wording. Add your school’s Nutrition Month theme, event schedule, healthy-habit pledge and award text.',
      },
    ],
  },
];

const RELEASE_2026_12_16: WhatsNewRelease = {
  id: '2026.12.16',
  label: 'December 2026 · Nutrition Month & Healthy Habits',
  groups: GROUPS_2026_12_16,
  items: GROUPS_2026_12_16.flatMap((group) => group.items),
};

/* ------------------------------------------------------------------ *
 * December 2026 · patch 17 — kindergarten, early grades and moving up
 * ------------------------------------------------------------------ */
const GROUPS_2026_12_17: WhatsNewGroup[] = [
  {
    id: 'early-grades-moving-up-kit',
    title: 'A playful kit for Kinder through early grades',
    image: './whats-new/theme-templates.webp',
    imageAlt: 'Two clay layout cards in sky blue and butter yellow representing kindergarten and Moving Up art',
    items: [
      {
        icon: 'layers',
        title: 'A ten-piece Kindergarten & Moving Up kit',
        detail:
          'The new built-in pack includes two sunny storybook backdrops, a scalloped toy-block frame, six playful learning and celebration stickers, and a blank kindergarten rosette. It is ready in the picker for Kinder, Grade 1–3, learning corners and Moving Up ceremonies.',
      },
      {
        icon: 'brand',
        title: 'Little details for early learning milestones',
        detail:
          'Add blank toy blocks, a teddy graduate, toy train, rainbow crayons, book-loving owl, or puzzle and pinwheel stickers to classroom and ceremony designs.',
      },
    ],
  },
  {
    id: 'editable-moving-up-designs',
    title: 'Keep each school’s celebration words editable',
    image: './whats-new/features-clay.webp',
    imageAlt: 'A clay easel and pastel shapes representing editable early-grade ceremony typography',
    items: [
      {
        icon: 'type',
        title: 'Text-free art leaves room for school details',
        detail:
          'The backdrops, toy-block border, stickers and rosette have no baked-in wording. Add class names, school identity, ceremony schedules and Moving Up headlines as editable typography.',
      },
    ],
  },
];

const RELEASE_2026_12_17: WhatsNewRelease = {
  id: '2026.12.17',
  label: 'December 2026 · Kindergarten & Moving Up',
  groups: GROUPS_2026_12_17,
  items: GROUPS_2026_12_17.flatMap((group) => group.items),
};

/* ------------------------------------------------------------------ *
 * December 2026 · patch 18 — school clubs, journalism and digital citizenship
 * ------------------------------------------------------------------ */
const GROUPS_2026_12_18: WhatsNewGroup[] = [
  {
    id: 'school-clubs-digital-kit',
    title: 'A modern toolkit for student clubs and digital creation',
    image: './whats-new/theme-templates.webp',
    imageAlt: 'Two clay layout cards in indigo and cyan representing school clubs, journalism and technology artwork',
    items: [
      {
        icon: 'layers',
        title: 'A ten-piece School Clubs & Digital kit',
        detail:
          'The built-in pack adds two modern editorial backdrops, a telemetry-accented page frame, six campus-press, broadcasting, robotics, ICT and esports stickers, and a blank hexagonal club crest.',
      },
      {
        icon: 'brand',
        title: 'Make room for journalism, broadcast and ICT clubs',
        detail:
          'Layer a press camera, studio microphone, friendly robot, laptop with abstract interface bars, fountain pen and blank broadsheet, or esports controller as individual accents.',
      },
    ],
  },
  {
    id: 'editable-club-designs',
    title: 'Keep club titles and event copy yours',
    image: './whats-new/features-clay.webp',
    imageAlt: 'A clay easel and indigo, cyan, slate and amber shapes representing editable student club artwork',
    items: [
      {
        icon: 'type',
        title: 'Text-free assets protect editable typography',
        detail:
          'The geometric backdrops, tech frame, press illustrations and crest have no baked-in event wording. Add club names, debate topics, school identifiers and digital-citizenship messages as editable text.',
      },
    ],
  },
];

const RELEASE_2026_12_18: WhatsNewRelease = {
  id: '2026.12.18',
  label: 'December 2026 · School Clubs & Digital Citizenship',
  groups: GROUPS_2026_12_18,
  items: GROUPS_2026_12_18.flatMap((group) => group.items),
};

/* ------------------------------------------------------------------ *
 * December 2026 · patch 19 — student and teacher classroom actions
 * ------------------------------------------------------------------ */
const GROUPS_2026_12_19: WhatsNewGroup[] = [
  {
    id: 'classroom-human-actions',
    title: 'More human moments for classroom storytelling',
    image: './whats-new/theme-templates.webp',
    imageAlt: 'Two clay layout cards in warm classroom colors representing new student and teacher action illustrations',
    items: [
      {
        icon: 'layers',
        title: 'Ten reusable Student & Teacher action stickers',
        detail:
          'The new built-in character pack adds students reading, presenting, experimenting, painting, collaborating, graduating, raising a hand and supporting one another, alongside teacher mentoring and encouragement scenes.',
      },
      {
        icon: 'brand',
        title: 'Show everyday learning and inclusive leadership',
        detail:
          'Use diverse Filipino and Asian school characters for science activities, teamwork, participation, classroom creativity, graduation, mentoring and inclusive friendship moments.',
      },
    ],
  },
  {
    id: 'editable-human-action-scenes',
    title: 'Character stickers leave the message to you',
    image: './whats-new/features-clay.webp',
    imageAlt: 'A clay easel and warm pastel shapes representing reusable student and teacher action stickers',
    items: [
      {
        icon: 'type',
        title: 'Text-free illustrations keep layouts flexible',
        detail:
          'Each character scene is a separate cut-out sticker with no baked-in wording. Combine actions with your own editable lesson titles, school messages, program copy and award details.',
      },
    ],
  },
];

const RELEASE_2026_12_19: WhatsNewRelease = {
  id: '2026.12.19',
  label: 'December 2026 · Classroom Human Actions',
  groups: GROUPS_2026_12_19,
  items: GROUPS_2026_12_19.flatMap((group) => group.items),
};

/* ------------------------------------------------------------------ *
 * December 2026 · patch 20 — school sports and intramurals actions
 * ------------------------------------------------------------------ */
const GROUPS_2026_12_20: WhatsNewGroup[] = [
  {
    id: 'sports-intramurals-actions',
    title: 'Bring movement to sports-day layouts',
    image: './whats-new/theme-templates.webp',
    imageAlt: 'Two clay layout cards in cobalt and coral representing dynamic school-sports action stickers',
    items: [
      {
        icon: 'layers',
        title: 'Ten School Sports & Intramurals action stickers',
        detail:
          'The new built-in pack adds dynamic student actions for relay, volleyball, basketball, soccer, badminton, sepak takraw, table tennis, safe arnis practice, hurdles and swimming.',
      },
      {
        icon: 'brand',
        title: 'From team sports to Filipino martial arts',
        detail:
          'Use expressive athlete illustrations in PE notices, intramurals pages and sports-festival designs, including sepak takraw and safely practiced arnis alongside familiar team sports.',
      },
    ],
  },
  {
    id: 'editable-sports-day-art',
    title: 'Keep team names and event details editable',
    image: './whats-new/features-clay.webp',
    imageAlt: 'A clay easel and sporty color shapes representing editable school intramurals designs',
    items: [
      {
        icon: 'type',
        title: 'Text-free action art leaves room for your details',
        detail:
          'Each sports illustration is a separate cut-out sticker with no baked-in wording. Add team names, event schedules, scores and school identifiers as editable text.',
      },
    ],
  },
];

const RELEASE_2026_12_20: WhatsNewRelease = {
  id: '2026.12.20',
  label: 'December 2026 · School Sports & Intramurals',
  groups: GROUPS_2026_12_20,
  items: GROUPS_2026_12_20.flatMap((group) => group.items),
};

/* ------------------------------------------------------------------ *
 * December 2026 · patch 21 — school action sticker packs
 * ------------------------------------------------------------------ */
const GROUPS_2026_12_21: WhatsNewGroup[] = [
  {
    id: 'school-campus-actions',
    title: 'Bring the energy of everyday campus life into designs',
    image: './asset-packs/school-campus-actions-v1/full/campus-action-school-arrival.webp',
    imageAlt: 'Two students walking to school together with their backpacks',
    items: [
      {
        icon: 'layers',
        title: 'Ten School Campus action stickers',
        detail:
          'The text-free built-in set spans school-gate welcome, flag ceremony, campus tours, library checkout, assembly setup, student forums, office and canteen service, bulletin-board help and school arrival.',
      },
      {
        icon: 'brand',
        title: 'Student moments for school-wide communication',
        detail:
          'Use the isolated student and staff illustrations in orientation, assembly, library, service and campus-life designs while keeping all school messaging editable.',
      },
    ],
  },
  {
    id: 'school-community-service-actions',
    title: 'Celebrate the people who make a school community',
    image: './asset-packs/school-community-actions-v1/full/community-action-school-garden-planting.webp',
    imageAlt: 'Two students planting seedlings together in a school garden',
    items: [
      {
        icon: 'layers',
        title: 'Ten school community and service action stickers',
        detail:
          'The new built-in set includes garden planting, Brigada Eskwela painting and sweeping, recycling, disaster preparedness, supply sharing, peer first aid, water service and inclusive access.',
      },
      {
        icon: 'brand',
        title: 'Text-free cut-outs for real school actions',
        detail:
          'Use the separate illustrations in community, outreach, safety and service designs, then add event names and school details as editable text.',
      },
    ],
  },
  {
    id: 'school-arts-mapeh-actions',
    title: 'Make room for arts and MAPEH moments',
    image: './whats-new/theme-templates.webp',
    imageAlt: 'Two clay layout cards in colorful stage and studio tones representing student arts actions',
    items: [
      {
        icon: 'layers',
        title: 'Ten School Arts & MAPEH action stickers',
        detail:
          'The new built-in set includes student actions for painting, clay sculpture, guitar, hand drum, choir, theater, Filipino folk dance, photography, paper crafts and contemporary dance.',
      },
      {
        icon: 'brand',
        title: 'Illustrations for visual arts, music and performance',
        detail:
          'Layer creative students into school exhibits, MAPEH programs, music showcases, theater announcements and cultural dance celebrations as separate die-cut stickers.',
      },
    ],
  },
  {
    id: 'editable-arts-event-designs',
    title: 'Keep show details and school messages editable',
    image: './whats-new/features-clay.webp',
    imageAlt: 'A clay easel with colorful shapes representing editable student arts and performance designs',
    items: [
      {
        icon: 'type',
        title: 'Text-free art keeps event typography clear',
        detail:
          'Each arts illustration is a separate cut-out sticker without baked-in lettering. Add exhibit titles, performer names, event schedules and school details as editable text.',
      },
    ],
  },
];

const RELEASE_2026_12_21: WhatsNewRelease = {
  id: '2026.12.21',
  label: 'December 2026 · School Action Stickers',
  groups: GROUPS_2026_12_21,
  items: GROUPS_2026_12_21.flatMap((group) => group.items),
};

/* ------------------------------------------------------------------ *
 * December 2026 · patch 22 — teacher life and school events
 * ------------------------------------------------------------------ */
const GROUPS_2026_12_22: WhatsNewGroup[] = [
  {
    id: 'teacher-life-and-school-events',
    title: 'Celebrate the work and people behind every school day',
    image: './asset-packs/school-teacher-life-actions-v1/full/teacher-life-action-lac-collaboration.webp',
    imageAlt: 'Three educators collaborating around a laptop and lesson binders',
    items: [
      {
        icon: 'layers',
        title: 'Ten Teacher Life & School Events action stickers',
        detail:
          'The text-free set spans workshop presenting, LAC collaboration, lesson planning, school-office work, PTA partnership, recognition, event welcome, student care, ribbon openings and Teachers’ Day appreciation.',
      },
      {
        icon: 'brand',
        title: 'Educator moments for seminars, memos and appreciation',
        detail:
          'Layer separate illustrations into INSET, LAC, PTA, faculty, office and school-event designs, from an administrator at a laptop to a teacher receiving flowers.',
      },
      {
        icon: 'type',
        title: 'Keep all school-specific wording editable',
        detail:
          'Every action remains a text-free cut-out sticker, leaving seminar titles, meeting details, school names and appreciation messages crisp and editable above the art.',
      },
    ],
  },
  {
    id: 'editable-teacher-event-copy',
    title: 'Make each staff gathering feel like your school',
    image: './asset-packs/school-teacher-life-actions-v1/full/teacher-life-action-ribbon-opening.webp',
    imageAlt: 'Two school leaders holding a blank ribbon archway',
    items: [
      {
        icon: 'type',
        title: 'Keep LAC and INSET details easy to update',
        detail:
          'Add your own facilitator names, school calendar, session topic, venue and PTA details as editable typography instead of flattening them into an illustration.',
      },
    ],
  },
];

const RELEASE_2026_12_22: WhatsNewRelease = {
  id: '2026.12.22',
  label: 'December 2026 · Teacher Life & School Events',
  groups: GROUPS_2026_12_22,
  items: GROUPS_2026_12_22.flatMap((group) => group.items),
};

/* ------------------------------------------------------------------ *
 * December 2026 · patch 23 — elementary boys
 * ------------------------------------------------------------------ */
const GROUPS_2026_12_23: WhatsNewGroup[] = [
  {
    id: 'elementary-boys-characters',
    title: 'Bring everyday pupil moments into school designs',
    image: './whats-new/elementary-boys-banner.webp',
    imageAlt: 'An elementary boy waving with a backpack on a soft school-themed banner',
    items: [
      {
        icon: 'layers',
        title: 'Ten Elementary Boys character stickers',
        detail:
          'Mix and match a backpack greeting, storybook reading, star-sticker celebration, joyful jump, notebook writing, nature exploration, raised hand, basketball, library books and Barong-inspired cultural outfit.',
      },
      {
        icon: 'brand',
        title: 'Flexible cut-outs for charts, flyers and classroom corners',
        detail:
          'Use the friendly pupil poses across elementary classroom charts, school flyers, tarpapels, certificates, reading corners, sports designs and cultural celebrations.',
      },
    ],
  },
  {
    id: 'elementary-boys-editable-copy',
    title: 'Keep pupil names and school messages editable',
    image: './whats-new/elementary-boys-reading-banner.webp',
    imageAlt: 'An elementary boy reading an open book on a soft school-themed banner',
    items: [
      {
        icon: 'type',
        title: 'Text-free characters leave room for your wording',
        detail:
          'Every boy is a separate transparent cut-out without baked-in captions. The notebooks, storybook and library-book covers are blank, so add crisp editable names, labels and school messages in your design.',
      },
    ],
  },
];

const RELEASE_2026_12_23: WhatsNewRelease = {
  id: '2026.12.23',
  label: 'December 2026 · Elementary Boys',
  groups: GROUPS_2026_12_23,
  items: GROUPS_2026_12_23.flatMap((group) => group.items),
};

/* ------------------------------------------------------------------ *
 * December 2026 · patch 24 — elementary girls
 * ------------------------------------------------------------------ */
const GROUPS_2026_12_24: WhatsNewGroup[] = [
  {
    id: 'elementary-girls-characters',
    title: 'Make room for every curious, creative pupil',
    image: './whats-new/elementary-girls-banner.webp',
    imageAlt: 'An elementary girl greeting her school community on a soft banner',
    items: [
      {
        icon: 'layers',
        title: 'Ten Elementary Girls character stickers',
        detail:
          'Mix and match a backpack greeting, picture-book reading, blank certificate, painting, hijab and notebooks, jump rope, globe exploration, plant care, class-program speaking and modern Filipiniana outfit.',
      },
      {
        icon: 'brand',
        title: 'Flexible character art for classroom and community designs',
        detail:
          'Layer the friendly pupil cut-outs into school flyers, classroom corners, charts, certificates, art displays, reading activities, program materials and cultural celebrations.',
      },
    ],
  },
  {
    id: 'elementary-girls-editable-copy',
    title: 'Keep every pupil message ready to personalize',
    image: './whats-new/elementary-girls-reading-banner.webp',
    imageAlt: 'An elementary girl reading an open picture book on a soft banner',
    items: [
      {
        icon: 'type',
        title: 'Text-free characters keep school wording editable',
        detail:
          'Every girl is a separate transparent cut-out without baked-in captions. Blank storybook pages, certificate and notebook covers leave space for crisp editable names, labels and school messages.',
      },
    ],
  },
];

const RELEASE_2026_12_24: WhatsNewRelease = {
  id: '2026.12.24',
  label: 'December 2026 · Elementary Girls',
  groups: GROUPS_2026_12_24,
  items: GROUPS_2026_12_24.flatMap((group) => group.items),
};

/* ------------------------------------------------------------------ *
 * December 2026 · patch 25 — teacher characters
 * ------------------------------------------------------------------ */
const GROUPS_2026_12_25: WhatsNewGroup[] = [
  {
    id: 'teacher-characters-male-female',
    title: 'Put familiar educators at the heart of school designs',
    image: './whats-new/teacher-characters-banner.webp',
    imageAlt: 'A male teacher points toward a blank idea bubble on a soft school-themed banner',
    items: [
      {
        icon: 'layers',
        title: 'Ten Teacher Characters action stickers',
        detail:
          'The 10-pose pack balances five male and five female educators: textbook welcome, laptop and mug, Barong, pointer with blank idea bubble, PE coach, female welcome, storybook reading, presenter at a blank easel, star award ribbon, and a hijab-wearing teacher with tablet and folder.',
      },
      {
        icon: 'brand',
        title: 'Teacher moments for lessons, recognition and ceremonies',
        detail:
          'Layer approachable educator cut-outs into classroom materials, faculty notices, sports events, reading programs, award designs, graduation and school ceremonies.',
      },
    ],
  },
  {
    id: 'teacher-characters-editable-copy',
    title: 'Keep classroom text and school details editable',
    image: './whats-new/teacher-characters-female-banner.webp',
    imageAlt: 'A female teacher reading an open storybook on a soft school-themed banner',
    items: [
      {
        icon: 'type',
        title: 'Text-free cut-outs keep your typography crisp',
        detail:
          'Every educator is a separate transparent cut-out without baked-in lettering; blank bubbles, notebooks, book pages, easel, ribbon and clipboard leave school-specific wording ready to edit.',
      },
    ],
  },
];

const RELEASE_2026_12_25: WhatsNewRelease = {
  id: '2026.12.25',
  label: 'December 2026 · Teacher Characters',
  groups: GROUPS_2026_12_25,
  items: GROUPS_2026_12_25.flatMap((group) => group.items),
};

/* ------------------------------------------------------------------ *
 * December 2026 · patch 26 — parents and community members
 * ------------------------------------------------------------------ */
const GROUPS_2026_12_26: WhatsNewGroup[] = [
  {
    id: 'parents-community-characters',
    title: 'Bring families and local partners into school designs',
    image: './whats-new/community-characters-banner.webp',
    imageAlt: 'Four community stakeholders standing together on a soft school-themed banner',
    items: [
      {
        icon: 'layers',
        title: 'Ten Parents & Community character stickers',
        detail:
          'The text-free set includes a mother with a tote, a father helping a child, a welcoming parent couple, lola with fruit, lolo reading, a Brigada volunteer, a local farmer, a health worker, a safety officer and four partners standing together.',
      },
      {
        icon: 'brand',
        title: 'Ready-made partners for PTA, Brigada and family day',
        detail:
          'Layer parents, elders, volunteers, growers, health workers and safety officers into enrollment flyers, PTA materials, Brigada Eskwela, Gulayan, Nutrition Month, DRRM and community partnership designs.',
      },
    ],
  },
  {
    id: 'parents-community-editable-copy',
    title: 'Keep community messages open for local details',
    image: './whats-new/community-characters-family-banner.webp',
    imageAlt: 'A father helping a child with a backpack on a soft family-school banner',
    items: [
      {
        icon: 'type',
        title: 'Text-free people keep local wording editable',
        detail:
          'Every community figure is a separate transparent cut-out without baked-in captions, leaving school names, event dates, partner credits and local calls to action ready to add as editable text.',
      },
    ],
  },
];

const RELEASE_2026_12_26: WhatsNewRelease = {
  id: '2026.12.26',
  label: 'December 2026 · Parents & Community',
  groups: GROUPS_2026_12_26,
  items: GROUPS_2026_12_26.flatMap((group) => group.items),
};

/* ------------------------------------------------------------------ *
 * December 2026 · patch 27 — performance & social poster polish
 * ------------------------------------------------------------------ */
const GROUPS_2026_12_27: WhatsNewGroup[] = [
  {
    id: 'performance-and-stability',
    title: 'Smoother editing & previews',
    image: './whats-new/improvements-clay.webp',
    imageAlt: 'A clay monitor, ruler and magnifying glass, with arrows growing the view to fit',
    items: [
      {
        icon: 'zoom',
        title: 'Faster autosave and smoother canvas gestures',
        detail:
          'Autosave now skips redundant workspace serialization when nothing changed, photo-pan drags commit as a single undo step instead of flooding history, and transient resize or rotate frames no longer force extra tab syncs.',
      },
      {
        icon: 'type',
        title: 'Accurate gradient print previews and contrast checks',
        detail:
          'Print Sheet Preview and template cards now render page gradients beneath patterns, Design Ideas measures text contrast against the page gradient instead of assuming white, and system fonts no longer trigger blocked Google Fonts requests.',
      },
      {
        icon: 'layers',
        title: 'Direct links into Kits & Clipart',
        detail:
          'Opening a Story Kit from Home now jumps straight to the Kits & Clipart tab inside the Stock drawer, and WordArt preset tiles skip layout observers when they do not use a backdrop plate.',
      },
    ],
  },
  {
    id: 'social-polish-and-ui',
    title: 'Social sizing & editor clarity',
    image: './whats-new/look-clay.webp',
    imageAlt: 'The StudioPress hummingbird in clay, beside its six palette colours',
    items: [
      {
        icon: 'fit',
        title: 'Instagram & Facebook 4:5 portrait size',
        detail:
          'Added the 1080 × 1350 px portrait preset alongside square posts, and updated page-size selectors and Multi-Size pickers to show readable dimensions instead of raw internal slugs.',
      },
      {
        icon: 'palette',
        title: 'Clearer toolbars, dark-mode contrast and Inspector pointers',
        detail:
          'Ruler labels and text-colour chips are easier to read in dark mode, the WordArt bar scrolls cleanly without crushing labels, the right Inspector points to the Edit drawer for moved controls, and Rotate 90° and Remove BG behave honestly.',
      },
    ],
  },
];

export const CURRENT_RELEASE: WhatsNewRelease = {
  id: CURRENT_RELEASE_ID,
  label: CURRENT_RELEASE_LABEL,
  groups: GROUPS_2026_12_27,
  items: GROUPS_2026_12_27.flatMap((group) => group.items),
};

/** Newest first. Three deep is enough to keep this honest and reviewable. */
export const RELEASE_HISTORY: WhatsNewRelease[] = [CURRENT_RELEASE, RELEASE_2026_12_26, RELEASE_2026_12_25];
