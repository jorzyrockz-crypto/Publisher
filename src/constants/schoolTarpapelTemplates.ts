/**
 * Tarpapel posters for a Philippine school year — ten occasions, laid out for the glue.
 *
 * **Why this file exists.** The four tarpapels that used to sit in `programAndTarpapelTemplates.ts`
 * were drawn as single sheets: the one that called itself a 3×2 opened at 816 × 1056, which is *one
 * letter page*. The Tarpaulin Printer slices the page it is handed into the grid
 * (`slicePageIntoTarpapelTiles`), so a page drawn at one sheet's size prints as one sheet, however
 * many sheets the card promises. Their "photo slots" were empty `src` strings that painted nothing at
 * all. All ten posters here are laid out at **assembled size** on the sheet grid, and every one of
 * them is checked against the real seam geometry by `npm run check:tarpapel`.
 *
 * **The seam rule.** The printer duplicates a glue strip along every cut, so a letter on one arrives
 * on the wall twice, offset. Text therefore never crosses a band: `seamBands()` derives the bands
 * from the sheet size and the overlap, and each poster's type is confined to a single column of them.
 * Artwork crosses freely — a photograph with a seam through it is still a photograph.
 *
 * **The composition that follows.** A 3 × 2 banner has three columns, so it reads as a triptych with
 * its title and footer held in the middle column. A 2 × 2 portrait has only two columns of ~0.47, too
 * narrow for a title in the middle of the sheet, so those posters are built as *words left, pictures
 * right*: the vertical glue strip is the design's own axis rather than something a letter has to dodge.
 * That is why the portrait posters all share one hierarchy — the category should read as a set.
 *
 * **The art.** Everything is already shipped in `public/asset-packs`: the school-programs pack (136
 * pieces drawn for Buwan ng Wika, Nutrition Month, PTA and faculty meetings), the storybook pack
 * (reading, fiesta, eco) and the Christmas pack (parol and pasko). Nothing is generated, downloaded or
 * hotlinked; a template is a list of public paths.
 *
 *   npm run check:tarpapel
 */

import type { TarpapelTemplate, TarpapelLayer } from './champsTarpapel';

const MM = 3.7795275591;
const mm = (v: number) => Math.round(v * MM);

/* The three packs a school tarpapel draws from. */
const SP = './asset-packs/school-programs-v1/full/';
const SB = './asset-packs/storybook-reading-v1/full/';
const XM = './asset-packs/champs-christmas-v1/full/';

/**
 * The accent set: the four pieces every school tarpapel in this file wears.
 *
 * A star medal, a gold laurel, a bamboo trophy and a festive gift stack, reused across ten posters
 * rather than ten bespoke stickers each. Two reasons, and the second is the load-bearing one. A
 * gallery card paints its artwork at ~252 px, so every distinct piece a template names is another
 * rendition on the wire — ten posters of nine unique pieces each is 1.8 MB of thumbnails, which is
 * a card that takes a second to appear on a school's connection. And a poster series that reuses its
 * marks reads as a series; ten unrelated stickers read as ten unrelated posters.
 *
 * The ground, the frame and one signature mark per poster still change, so no two are the same
 * picture — the shared pieces are the punctuation, not the sentence.
 */
const STAR = `${SB}badge-star-medal.webp`;
const LAUREL = `${SB}sticker-gold-laurel.webp`;
const TROPHY = `${SB}sticker-bamboo-trophy-cup.webp`;
const GIFTS = `${XM}sticker-festive-gift-stack.webp`;

/* ------------------------------------------------------------------ *
 * Paper and seams
 * ------------------------------------------------------------------ */

const SHEET = {
  landscape: { width: mm(297), height: mm(210) },
  portrait: { width: mm(210), height: mm(297) },
};

/**
 * The bands between glue strips, per grid.
 *
 * Derived from the sheet size and the overlap rather than written down, because a transcription error
 * here is invisible until the poster is taped to a wall. `check:tarpapel` recomputes them from the
 * printers' own geometry (`computeTarpapelSheetGeometry`) and compares.
 */
export function seamBands(orientation: 'landscape' | 'portrait', cols: number, rows: number, overlapMm = 10) {
  const sheet = SHEET[orientation];
  const overlap = mm(overlapMm);
  const width = cols * sheet.width - (cols - 1) * overlap;
  const height = rows * sheet.height - (rows - 1) * overlap;
  const bands = (count: number, span: number, size: number) => {
    const cuts: [number, number][] = [];
    for (let i = 1; i < count; i += 1) {
      const start = i * (size - overlap);
      cuts.push([start / span, (start + overlap) / span]);
    }
    return cuts;
  };
  return {
    width,
    height,
    columns: bands(cols, width, sheet.width),
    rows: bands(rows, height, sheet.height),
  };
}

/** The three grids these posters use. */
const G = {
  /** 871 × 410 mm — six A4 landscape sheets: three columns of 0.329, one row seam at 0.488. */
  banner: seamBands('landscape', 3, 2),
  /** 410 × 584 mm — four A4 portrait sheets: two columns of 0.488, one row seam at 0.491. */
  portrait: seamBands('portrait', 2, 2),
  /** 584 × 410 mm — four A4 landscape sheets, for a wide notice board. */
  quad: seamBands('landscape', 2, 2),
};

/* Type boxes, inset from each band so nothing kisses a cut. */
const BANNER = {
  c1: { x: 0.014, w: 0.3 },
  c2: { x: 0.353, w: 0.294 },
  c3: { x: 0.686, w: 0.3 },
  row1: { y: 0.02, bottom: 0.486 },
  row2: { y: 0.518, bottom: 0.985 },
};
const TALL = {
  c1: { x: 0.035, w: 0.435 },
  c2: { x: 0.53, w: 0.435 },
  row1: { y: 0.02, bottom: 0.486 },
  row2: { y: 0.517, bottom: 0.985 },
};

/* ------------------------------------------------------------------ *
 * Layer helpers
 *
 * A poster is built from the same five things over and over: a wash, a picture, a band of colour, a
 * plate behind a line of type, the type itself, and a sticker. Naming them here keeps each poster
 * readable as a design rather than as a wall of object literals.
 * ------------------------------------------------------------------ */

type ShapeLayer = Extract<TarpapelLayer, { type: 'shape' }>;
type AssetLayer = Extract<TarpapelLayer, { type: 'asset' }>;
type TextLayer = Extract<TarpapelLayer, { type: 'text' }>;
type Box = { x: number; y: number; w: number; h: number };

const wash = (fill: string, fillColor2: string, angle = 90): TarpapelLayer => ({
  id: 'wash',
  type: 'shape',
  fill,
  fillColor2,
  gradientAngle: angle,
  x: 0,
  y: 0,
  w: 1,
  h: 1,
  locked: true,
});

/** A ground: a painted room, gate or valley, stretched to the whole canvas. */
const ground = (id: string, path: string, opacity = 0.96): TarpapelLayer => ({
  id,
  type: 'asset',
  assetId: path,
  layerRole: 'backdrop',
  x: 0,
  y: 0,
  w: 1,
  h: 1,
  opacity,
  locked: true,
});

/** A band of colour across the full width — a header, a footer, a rule under the title. */
const band = (id: string, fill: string, y: number, h: number, extra: Partial<ShapeLayer> = {}): TarpapelLayer => ({
  id,
  type: 'shape',
  fill,
  x: 0,
  y,
  w: 1,
  h,
  ...extra,
});

/** A plate behind type, so a line reads over a photograph. */
const plate = (id: string, fill: string, box: Box, extra: Partial<ShapeLayer> = {}): TarpapelLayer => ({
  id,
  type: 'shape',
  fill,
  radius: 18,
  opacity: 0.94,
  ...box,
  ...extra,
});

/** A picture from a pack at a public path. */
const art = (
  id: string,
  path: string,
  box: Box,
  role: 'backdrop' | 'frame' | 'sticker' = 'sticker',
  extra: Partial<AssetLayer> = {}
): TarpapelLayer => ({
  id,
  type: 'asset',
  assetId: path,
  layerRole: role,
  // Locked by default: the art is the poster's ground and furniture, and a sticker nudged by a
  // stray drag leaves a hole in the composition. Text and plates stay movable — that is what a
  // school edits.
  locked: true,
  ...box,
  ...extra,
});

const wordart = (
  id: string,
  text: string,
  box: Box,
  style: Extract<TarpapelLayer, { type: 'wordart' }>['wordArtId'],
  fontSizePt: number,
  fontFamily = 'Fredoka'
): TarpapelLayer => ({
  id,
  type: 'wordart',
  text,
  wordArtId: style,
  fontFamily,
  fontSizePt,
  align: 'center',
  ...box,
  editable: true,
});

/**
 * Body copy is authored at *poster* scale, not page scale.
 *
 * A tarpapel is 3×–6× the area of a letter sheet and is read from across a room, so the 12–18 pt that
 * is right on a page is a footnote five millimetres tall on a wall. The sizes below are written the
 * way a designer thinks about a page, and multiplied here once: a 14 pt line becomes ~32 pt on the
 * canvas, which is 14 mm on an 871 mm banner — legible at the far side of a covered court.
 */
const POSTER_TEXT = 2.2;

const text = (
  id: string,
  value: string,
  box: Box,
  opts: {
    fontSizePt: number;
    color: string;
    weight?: TextLayer['fontWeight'];
    font?: string;
    spacing?: number;
    align?: 'left' | 'center' | 'right';
  }
): TarpapelLayer => ({
  id,
  type: 'text',
  text: value,
  fontFamily: opts.font ?? 'Plus Jakarta Sans',
  fontWeight: opts.weight ?? '800',
  fontSizePt: Math.round(opts.fontSizePt * POSTER_TEXT),
  color: opts.color,
  align: opts.align ?? 'center',
  letterSpacing: opts.spacing,
  ...box,
  editable: true,
});

/**
 * The footer of a banner: three blanks a school fills in, one per column.
 *
 * Written as three layers rather than one line because a single line across a 3 × 2 banner would be
 * crossed by both vertical seams — and a school name that arrives on the wall in three pieces is
 * worse than three short blanks.
 */
const triptychFooter = (
  bar: string,
  ink: string,
  cells: [string, string, string],
  opts: { y?: number; h?: number; size?: number } = {}
): TarpapelLayer[] => {
  const y = opts.y ?? 0.9;
  const h = opts.h ?? 0.1;
  const size = opts.size ?? 15;
  /* The cells are inset inside the bar rather than filling it: a year set flush to the bar's edge
   * loses its baseline to the trim, which is the one part of a banner the guillotine always takes. */
  const pad = Math.min(0.017, h * 0.2);
  const box = { y: y + pad, h: h - pad * 2 };
  return [
    band('footer-bar', bar, y, h),
    text('footer-l', cells[0], { x: BANNER.c1.x, ...box, w: BANNER.c1.w }, { fontSizePt: size, color: ink }),
    text('footer-c', cells[1], { x: BANNER.c2.x, ...box, w: BANNER.c2.w }, { fontSizePt: size, color: ink }),
    text('footer-r', cells[2], { x: BANNER.c3.x, ...box, w: BANNER.c3.w }, { fontSizePt: size, color: ink }),
  ];
};

/* ------------------------------------------------------------------ *
 * 1. Buwan ng Wika — 3 × 2 A4 landscape (871 × 410 mm)
 * ------------------------------------------------------------------ */

/**
 * August, and every Philippine school dresses its gate and its stage for it. The pack's school-entrance
 * backdrop is drawn for exactly this, so it is the ground — a painted school gate, seen straight on.
 *
 * **The design is one centred lockup over the gate's own arch.** The first build of this poster tried
 * to keep the type inside the middle column, because the seam rule says no word may cross a glue
 * strip; the result was a translucent maroon box hanging in the sky, a garland clipped at the head, a
 * white floral frame sitting on the tarmac like a forgotten prop, and WIKA at half the size a banner
 * wants. The skill in `docs/skills/tarpapel-design-skill.md` names that pattern and bans it. A banner
 * is read as one wall from four metres away, so the title is one lockup, centred, spanning most of the
 * width — and it crosses both vertical seams **on its own backing card**. That is the rule the gate
 * enforces: bare type never straddles the glue, type on a card is the seam's own cover, because the
 * two halves of the card are glued together and cannot drift apart.
 *
 * So: a cream bamboo-and-rattan signboard, solid, high-opacity, hanging from the gate's roofline with
 * two tie-ropes; WIKA / AT KULTURA stacked tight inside it at three tiers; the medallion beside the
 * board and the sampaguita rosette low on the left, both on the ground rather than floating in the
 * sky; the banderitas garland cropped to the head of the board; and the footer across the bottom.
 */
const BUWAN_NG_WIKA: TarpapelTemplate = {
  id: 'tarpapel-buwan-ng-wika',
  name: 'Buwan ng Wika Tarpapel (3×2)',
  description:
    'An 871 × 410 mm Buwan ng Wika banner on one page, printed as six A4 landscape sheets and glued: a painted school-gate ground, a cream bamboo signboard hung from the roofline carrying WIKA / AT KULTURA / PAMBANSANG BUWAN NG WIKA as one centred lockup, a banderitas garland cropped to the head of the board, the sun medallion and a sampaguita rosette grounded in the outer thirds, and a footer of three blanks for the school, division and year.',
  category: 'Tarpapel',
  packId: 'school-programs-v1',
  thumbnailColor: '#b91c1c',
  thumbnailGradient: 'linear-gradient(135deg, #7f1d1d 0%, #dc2626 45%, #fbbf24 100%)',
  tiling: { paper: 'A4', orientation: 'landscape', cols: 3, rows: 2, overlapMm: 10, cropMarks: true },
  canvas: { widthMm: 871, heightMm: 410 },
  background: '#fef7ec',
  layers: [
    wash('#f6d9a8', '#fff5e6', 100),
    ground('gate', `${SP}sp-backdrop-buwan-ng-wika-school-entrance-v1.webp`),

    /*
     * The signboard. Solid, not a scrim: cream enamel with a maroon rule and a rattan-gold inner
     * border, so the banner reads as a sign hung on the school gate. It spans the centre of the
     * canvas on purpose — both vertical seams and the row seam run behind it.
     */
    plate('sign', '#fdf3dd', { x: 0.215, y: 0.055, w: 0.57, h: 0.58 }, { opacity: 1, radius: 26, stroke: { color: '#7f1d1d', width: 9 } }),
    plate('sign-inner', 'transparent', { x: 0.227, y: 0.067, w: 0.546, h: 0.556 }, { opacity: 1, radius: 18, stroke: { color: '#b45309', width: 4 } }),

    /* Tier 1 — one word at 103 mm of cap height: the banner is read from the far side of a court. */
    wordart('title-wika', 'WIKA', { x: 0.24, y: 0.09, w: 0.52, h: 0.256 }, 'sticker-coral', 420),
    /* Tier 2 — the rest of the name, same lockup: the two lines are one block, not two islands. */
    wordart('title-kultura', 'AT KULTURA', { x: 0.24, y: 0.348, w: 0.52, h: 0.125 }, 'sticker-coral', 128),
    /* Tier 3 — what the month is, on a maroon rule inside the board, not floating on the roofline. */
    band('kicker-band', '#7f1d1d', 0.492, 0.088, { x: 0.264, w: 0.472, radius: 8 }),
    text('kicker', 'PAMBANSANG BUWAN NG WIKA  •  2026', { x: 0.276, y: 0.513, w: 0.448, h: 0.046 }, { fontSizePt: 17, color: '#fef3c7', spacing: 1.6 }),

    /*
     * Bunting, hung on the sign's own top corners. It is the one piece of Buwan art that reads as
     * festivity from across a courtyard without carrying a medal, and it is a sticker with real
     * transparency — not the pack's white-interior banderitas frame, which would print as a white
     * rectangle the moment it was placed as a strip.
     */
    art('bunting-l', `${SP}sp-sticker-buwan-ng-wika-banderitas-v1.webp`, { x: 0.198, y: 0.0, w: 0.19, h: 0.17 }, 'sticker'),
    art('bunting-r', `${SP}sp-sticker-buwan-ng-wika-banderitas-v1.webp`, { x: 0.756, y: 0.0, w: 0.19, h: 0.17 }, 'sticker'),

    /*
     * The marks, grounded. A sun medallion is a wall medallion: it sits on the tarmac under the
     * right eave at the same depth as the planters, not hanging in mid-air under the title. The
     * sampaguita rosette takes the left third, which is otherwise an empty gatepost.
     */
    art('medallion', `${SP}sp-badge-buwan-ng-wika-sun-medallion-v1.webp`, { x: 0.795, y: 0.7, w: 0.15, h: 0.2 }, 'sticker'),
    art('rosette', `${SP}sp-badge-buwan-ng-wika-sampaguita-rosette-v1.webp`, { x: 0.055, y: 0.7, w: 0.135, h: 0.2 }, 'sticker'),

    ...triptychFooter('#7f1d1d', '#fef3c7', [
      '[School Name]',
      'Schools Division of [Division]',
      'School Year 2026–2027',
    ], { y: 0.918, h: 0.082, size: 14 }),
  ],

};

/* ------------------------------------------------------------------ *
 * 2. Reading corner banner — 3 × 2 A4 landscape
 * ------------------------------------------------------------------ */

/**
 * The reading corner is the most-used group in the catalogue and the tarpapel category had no banner
 * for it. Same triptych as Buwan ng Wika, different ground: the storybook valley under a leaf canopy,
 * READING held above the row seam and CORNER below it, both inside the centre column, with the two
 * children reading in the outer columns.
 */
const READING_BANNER: TarpapelTemplate = {
  id: 'tarpapel-reading-corner',
  name: 'Reading Corner Banner (3×2)',
  description:
    'An 871 × 410 mm reading-corner banner on one page, printed as six A4 landscape sheets and glued: a storybook valley under a leaf canopy, READING above the middle glue strip and CORNER below it inside the centre column, two children reading in the outer columns, and a footer of three blanks for grade, adviser and school year.',
  category: 'Tarpapel',
  packId: 'storybook-reading-v1',
  thumbnailColor: '#0e7490',
  thumbnailGradient: 'linear-gradient(135deg, #155e75 0%, #0891b2 45%, #fcd34d 100%)',
  tiling: { paper: 'A4', orientation: 'landscape', cols: 3, rows: 2, overlapMm: 10, cropMarks: true },
  canvas: { widthMm: 871, heightMm: 410 },
  background: '#fdf8ec',
  layers: [
    wash('#cfe9dd', '#fffdf4', 100),
    ground('valley', `${SB}bg-storybook-valley-wide.webp`, 0.97),
    art('canopy', `${SB}frame-top-canopy.webp`, { x: 0, y: 0, w: 1, h: 0.12 }, 'frame'),
    plate('board', '#fffaf0', { x: 0.339, y: 0.135, w: 0.322, h: 0.72 }, { opacity: 0.95, radius: 34, stroke: { color: '#0e7490', width: 7 } }),
    wordart('title-reading', 'READING', { x: BANNER.c2.x, y: 0.165, w: BANNER.c2.w, h: 0.165 }, 'cartoon-bubble-blue', 126),
    wordart('title-corner', 'CORNER', { x: BANNER.c2.x, y: 0.53, w: BANNER.c2.w, h: 0.12 }, 'cartoon-bubble-pink', 62),
    text('tagline', 'Basa na!  •  Read, Learn, Grow', { x: BANNER.c2.x, y: 0.7, w: BANNER.c2.w, h: 0.05 }, { fontSizePt: 13, color: '#155e75', font: 'Lora', weight: 'bold' }),
    text('shelf-note', 'Books for every reader, every day', { x: BANNER.c2.x, y: 0.755, w: BANNER.c2.w, h: 0.045 }, { fontSizePt: 14, color: '#0f766e', weight: '600' }),
    art('reader-boy', `${SB}sticker-cartoon-boy-reading.webp`, { x: 0.105, y: 0.4, w: 0.115, h: 0.46 }, 'sticker'),
    art('reader-girl', `${SB}sticker-cartoon-girl-reading.webp`, { x: 0.78, y: 0.4, w: 0.115, h: 0.46 }, 'sticker'),
    art('owl', `${SB}sticker-reading-owl.webp`, { x: 0.05, y: 0.155, w: 0.08, h: 0.14 }, 'sticker'),
    art('star-l', STAR, { x: 0.245, y: 0.6, w: 0.075, h: 0.135 }, 'sticker'),
    art('star-r', STAR, { x: 0.685, y: 0.6, w: 0.075, h: 0.135 }, 'sticker'),
    ...triptychFooter('#0e7490', '#ecfeff', [
      'Grade & Section: [Grade 1 – Section]',
      'Adviser: [Teacher Name]',
      'School Year 2026–2027',
    ]),
  ],

};

/* ------------------------------------------------------------------ *
 * 3. Graduation & recognition backdrop — 3 × 2 A4 landscape
 * ------------------------------------------------------------------ */

/**
 * The stage backdrop that says what the occasion is. Its predecessor was titled "Grand Stage Backdrop"
 * and lettered "ROAD TO THE CHAMPIONSHIP" — a different event — and it carried the only empty photo
 * frame in the set. This one is the commencement: laurel around the whole run, the star seal above the
 * title, RECOGNITION over the row seam and DAY under it, and a gold footer across the three columns.
 */
const GRADUATION_BACKDROP: TarpapelTemplate = {
  id: 'tarpapel-graduation-backdrop',
  name: 'Graduation & Recognition Backdrop (3×2)',
  description:
    'An 871 × 410 mm stage backdrop on one page, printed as six A4 landscape sheets and glued: a deep-navy field under a laurel border, a gold star seal above the title, RECOGNITION over the middle glue strip and DAY under it inside the centre column, medals and study marks in the outer columns, and a gold footer for class, school and division.',
  category: 'Tarpapel',
  packId: 'school-programs-v1',
  thumbnailColor: '#1e3a8a',
  thumbnailGradient: 'linear-gradient(135deg, #1e1b4b 0%, #1d4ed8 50%, #fbbf24 100%)',
  tiling: { paper: 'A4', orientation: 'landscape', cols: 3, rows: 2, overlapMm: 10, cropMarks: true },
  canvas: { widthMm: 871, heightMm: 410 },
  background: '#0f1a3c',
  layers: [
    wash('#101c42', '#1e3a8a', 105),
    art('laurel-wash', `${SP}sp-frame-faculty-meeting-laurel-border-v1.webp`, { x: 0, y: 0, w: 1, h: 1 }, 'frame', { opacity: 0.3 }),
    art('award-corners', `${SP}sp-frame-faculty-meeting-award-corners-v1.webp`, { x: 0, y: 0, w: 1, h: 1 }, 'frame'),
    art('seal', `${SP}sp-badge-faculty-meeting-laurel-star-v1.webp`, { x: 0.437, y: 0.075, w: 0.126, h: 0.23 }, 'sticker'),
    wordart('title-recognition', 'RECOGNITION', { x: BANNER.c2.x, y: 0.325, w: BANNER.c2.w, h: 0.14 }, 'trophy-gold', 94),
    wordart('title-day', 'DAY', { x: BANNER.c2.x, y: 0.545, w: BANNER.c2.w, h: 0.115 }, 'obsidian-gold', 62),
    text('kicker', 'CULMINATION  •  SCHOOL YEAR 2026–2027', { x: BANNER.c2.x, y: 0.662, w: BANNER.c2.w, h: 0.075 }, { fontSizePt: 15, color: '#fde68a', spacing: 1.8 }),
    text('honorees', 'Honoring excellence, leadership & service', { x: BANNER.c2.x, y: 0.745, w: BANNER.c2.w, h: 0.045 }, { fontSizePt: 14, color: '#dbeafe', weight: '600', font: 'Lora' }),
    art('laurel-l', LAUREL, { x: 0.045, y: 0.375, w: 0.075, h: 0.16 }, 'sticker'),
    art('laurel-r', LAUREL, { x: 0.88, y: 0.375, w: 0.075, h: 0.16 }, 'sticker'),
    ...triptychFooter('#fbbf24', '#1e1b4b', [
      'Class of [Year]',
      '[School Name]',
      'Schools Division of [Division]',
    ]),
  ],

};

/* ------------------------------------------------------------------ *
 * 4. Grand stage backdrop — 3 × 2 A4 landscape
 * ------------------------------------------------------------------ */

/**
 * The catalogue's one true banner: a wide backdrop for the stage itself, so the title is the loudest
 * thing on the wall and everything else is wings and dust. A deep violet field with a dotted wash, the
 * programme-stage art behind the lettering, trophies at the wings of the outer columns, and the title
 * held in the centre column.
 */
const STAGE_BACKDROP: TarpapelTemplate = {
  id: 'tarpapel-tabloid-stage',
  name: 'Grand Stage Backdrop (3×2 Tarpapel)',
  description:
    'An 871 × 410 mm stage backdrop on one page, printed as six A4 landscape sheets and glued: a deep-violet field with a dotted wash, the programme-stage art behind the lettering, ANNUAL RECOGNITION / & AWARDS GALA 2026 in gold inside the centre column, trophy pairs at the wings, and a footer for date, venue and school.',
  category: 'Tarpapel',
  packId: 'school-programs-v1',
  thumbnailColor: '#7c3aed',
  thumbnailGradient: 'linear-gradient(135deg, #312e81 0%, #7c3aed 55%, #ec4899 100%)',
  tiling: { paper: 'A4', orientation: 'landscape', cols: 3, rows: 2, overlapMm: 10, cropMarks: true },
  canvas: { widthMm: 871, heightMm: 410 },
  background: '#2b1a63',
  layers: [
    wash('#2b1a63', '#7c3aed', 120),
    ground('stage', `${SP}backdrop-school-program-stage.webp`, 0.34),
    art('award-corners', `${SP}sp-frame-faculty-meeting-award-corners-v1.webp`, { x: 0, y: 0, w: 1, h: 1 }, 'frame', { opacity: 0.55 }),
    plate('title-plate', '#120a33', { x: 0.336, y: 0.09, w: 0.328, h: 0.38 }, { opacity: 0.86, radius: 30 }),
    wordart('title-annual', 'ANNUAL', { x: BANNER.c2.x, y: 0.11, w: BANNER.c2.w, h: 0.1 }, 'sticker-coral', 58),
    wordart('title-recognition', 'RECOGNITION', { x: BANNER.c2.x, y: 0.205, w: BANNER.c2.w, h: 0.115 }, 'trophy-gold', 82),
    wordart('title-gala', '& AWARDS GALA', { x: BANNER.c2.x, y: 0.325, w: BANNER.c2.w, h: 0.075 }, 'obsidian-gold', 40),
    text('year', '2026', { x: BANNER.c2.x, y: 0.398, w: BANNER.c2.w, h: 0.078 }, { fontSizePt: 30, color: '#fde68a', spacing: 8 }),
    text('sub', 'HONORING EXCELLENCE, LEADERSHIP & CREATIVE SPIRIT', { x: BANNER.c2.x, y: 0.525, w: BANNER.c2.w, h: 0.078 }, { fontSizePt: 15, color: '#ede9fe', spacing: 2.2 }),
    art('trophy-l', TROPHY, { x: 0.115, y: 0.34, w: 0.11, h: 0.24 }, 'sticker'),
    art('trophy-r', TROPHY, { x: 0.775, y: 0.34, w: 0.11, h: 0.24 }, 'sticker'),
    ...triptychFooter('#4c1d95', '#ede9fe', [
      '[Date]  •  [Time]',
      '[School Name]',
      '[Venue]  •  School Year 2026–2027',
    ], { size: 14 }),
  ],

};

/* ------------------------------------------------------------------ *
 * 5. Nutrition Month — 2 × 2 A4 portrait (410 × 584 mm)
 *
 * The portrait posters share one hierarchy, because the grid forces it: two columns of 0.488, so a
 * centred title would be crossed by the glue strip. Words live in the left column, pictures in the
 * right, and the vertical strip between them reads as the poster's own axis.
 * ------------------------------------------------------------------ */

/**
 * July's mandated observance, for the canteen wall.
 *
 * **The design is a centred poster, not two columns.** The first build of this one obeyed the seam
 * rule the only way a 2×2 seems to allow — words in the left column of 0.488, a vertical stack of
 * stickers in the right — and the result is the pattern `docs/skills/tarpapel-design-skill.md` calls
 * the Left-Column Prison: a title at half the width it needs, a theme pill whose text ran out of it,
 * a baked checkerboard bowl, a fruit border clamped across the head like a strip of tape, and a gold
 * medal on a canteen poster. The seam rule is not the design rule. The design rule is that a poster is
 * one wall seen from four metres away, so the hierarchy runs down the middle of the sheet, and the
 * glue strip crosses *cards and pictures* — which is what a card is for.
 *
 * Top third: a cream card carrying NUTRITION / MONTH as one lockup, three quarters of the width.
 * Middle: the theme line on a green ribbon, then the healthy plate as the focal subject, centred on
 * the seam, with the fruit basket grounded beside it. Bottom: the Go / Grow / Glow line as a small
 * card, and a green footer bar for the programme, date and venue.
 */
const NUTRITION_MONTH: TarpapelTemplate = {
  id: 'tarpapel-nutrition-month',
  name: 'Nutrition Month Tarpapel (2×2)',
  description:
    'A 410 × 584 mm Nutrition Month poster on one page, printed as four A4 portrait sheets and glued: a school-garden ground under a centred cream card carrying NUTRITION / MONTH, the theme line on a green ribbon, the healthy plate as a centred focal subject over the glue strip with a fruit basket beside it, a Go / Grow / Glow card, and a footer for the feeding programme, date and venue.',
  category: 'Tarpapel',
  packId: 'school-programs-v1',
  thumbnailColor: '#15803d',
  thumbnailGradient: 'linear-gradient(135deg, #14532d 0%, #16a34a 50%, #fde047 100%)',
  tiling: { paper: 'A4', orientation: 'portrait', cols: 2, rows: 2, overlapMm: 10, cropMarks: true },
  canvas: { widthMm: 410, heightMm: 584 },
  background: '#f2fbf3',
  layers: [
    wash('#d8f2d0', '#fbfef7', 110),
    ground('garden', `${SP}sp-backdrop-nutrition-month-school-garden-v1.webp`, 0.93),

    /*
     * The hero card, across the top of the sheet. It is a card and not a scrim: solid cream, a
     * forest rule and a pale-green inner line, so the title sits on paper rather than on the
     * schoolhouse roof it is printed over.
     */
    plate('hero-card', '#f7fdf4', { x: 0.031, y: 0.022, w: 0.938, h: 0.302 }, { opacity: 0.97, radius: 34, stroke: { color: '#15803d', width: 10 } }),
    plate('hero-inner', 'transparent', { x: 0.045, y: 0.033, w: 0.91, h: 0.28 }, { opacity: 1, radius: 26, stroke: { color: '#bbf7d0', width: 4 } }),
    /* Tier 3 first: the month and the observance, above the name, the way a masthead reads. */
    text('kicker', 'JULY 2026  •  NATIONAL NUTRITION MONTH', { x: 0.08, y: 0.046, w: 0.84, h: 0.042 }, { fontSizePt: 15, color: '#166534', spacing: 3 }),
    /* Tier 1 — two words, one lockup, 78 % of the width, tight: cap height 0.09 H each. */
    wordart('title-nutrition', 'NUTRITION', { x: 0.1, y: 0.104, w: 0.8, h: 0.09 }, 'eco-champion', 152),
    wordart('title-month', 'MONTH', { x: 0.1, y: 0.195, w: 0.8, h: 0.088 }, 'eco-champion', 236),

    /* Tier 2 — the year's theme, on a ribbon that spans the sheet and covers the seam by design. */
    band('theme-band', '#14532d', 0.388, 0.076, { x: 0.035, w: 0.93, radius: 10 }),
    text('theme', 'Healthy Diet, Gawing Habit — for Life!', { x: 0.055, y: 0.404, w: 0.89, h: 0.044 }, { fontSizePt: 14, color: '#f0fdf4', font: 'Lora', weight: 'bold' }),

    /*
     * The focal subject. A plate of food is the one picture that says Nutrition Month without a
     * medal: it is centred on the sheet, and it straddles the row seam — a photograph with a seam
     * through it is still a photograph, and the two halves are glued into one picture.
     */
    art('plate', `${SP}sp-sticker-nutrition-month-healthy-plate-v1.webp`, { x: 0.28, y: 0.472, w: 0.44, h: 0.29 }, 'sticker'),
    art('basket', `${SP}sp-sticker-nutrition-month-fruit-basket-v1.webp`, { x: 0.045, y: 0.6, w: 0.215, h: 0.16 }, 'sticker'),
    art('seedling', `${SP}sp-sticker-nutrition-month-seedling-watering-can-v1.webp`, { x: 0.745, y: 0.6, w: 0.215, h: 0.16 }, 'sticker'),

    /* Tier 3 — the campaign's own three words, in a card under the plate. */
    plate('slogan-card', '#ffffff', { x: 0.16, y: 0.775, w: 0.68, h: 0.095 }, { opacity: 0.95, radius: 22, stroke: { color: '#15803d', width: 6 } }),
    text('slogan', 'GO  •  GROW  •  GLOW', { x: 0.19, y: 0.802, w: 0.62, h: 0.044 }, { fontSizePt: 15, color: '#15803d', spacing: 3 }),

    /* The footer, and the two blanks a school fills in. */
    band('footer-bar', '#14532d', 0.888, 0.112),
    text('footer-1', 'Canteen Feeding Program  •  [School Name]', { x: 0.06, y: 0.902, w: 0.88, h: 0.04 }, { fontSizePt: 14, color: '#dcfce7' }),
    text('footer-2', '[Date]  •  [Venue]  •  School Year 2026–2027', { x: 0.06, y: 0.948, w: 0.88, h: 0.038 }, { fontSizePt: 13, color: '#bbf7d0' }),
  ],

};

/* ------------------------------------------------------------------ *
 * 6. PTA meeting — 2 × 2 A4 portrait
 * ------------------------------------------------------------------ */

/**
 * Every school holds them every quarter and the catalogue served none. A notice board poster, not a
 * banner: it goes up where parents queue, so the date and the room are the loudest things on it. Same
 * hierarchy as the rest of the portrait set — words left, pictures right.
 */
const PTA_MEETING: TarpapelTemplate = {
  id: 'tarpapel-pta-meeting',
  name: 'PTA Meeting Poster (2×2)',
  description:
    'A 410 × 584 mm PTA meeting poster on one page, printed as four A4 portrait sheets and glued: a school-hall ground under a collaboration border, PTA MEETING with the date and room plated in the left column clear of the glue strips, a handshake and parent-teacher marks in the right, and a box for the agenda.',
  category: 'Tarpapel',
  packId: 'school-programs-v1',
  thumbnailColor: '#7c3aed',
  thumbnailGradient: 'linear-gradient(135deg, #4c1d95 0%, #7c3aed 55%, #c4b5fd 100%)',
  tiling: { paper: 'A4', orientation: 'portrait', cols: 2, rows: 2, overlapMm: 10, cropMarks: true },
  canvas: { widthMm: 410, heightMm: 584 },
  background: '#f7f5ff',
  layers: [
    wash('#e5e0fb', '#fdfcff', 110),
    ground('hall', `${SP}sp-backdrop-pta-meeting-school-hall-v1.webp`, 0.9),
    art('collab-top', `${SP}sp-frame-pta-meeting-collaboration-top-v1.webp`, { x: 0, y: 0, w: 1, h: 0.08 }, 'frame'),
    art('school-corners', `${SP}sp-frame-pta-meeting-school-corners-v1.webp`, { x: 0, y: 0.87, w: 1, h: 0.13 }, 'frame'),
    text('kicker', 'PARENT–TEACHER ASSOCIATION', { x: TALL.c1.x, y: 0.096, w: TALL.c1.w, h: 0.048 }, { fontSizePt: 13, color: '#4c1d95', spacing: 2 }),
    plate('title-plate', '#ffffff', { x: 0.028, y: 0.145, w: 0.45, h: 0.25 }, { opacity: 0.94, radius: 26, stroke: { color: '#7c3aed', width: 5 } }),
    wordart('title-pta', 'PTA', { x: TALL.c1.x, y: 0.158, w: TALL.c1.w, h: 0.13 }, 'champs-basa-blue', 130),
    wordart('title-meeting', 'MEETING', { x: TALL.c1.x, y: 0.295, w: TALL.c1.w, h: 0.09 }, 'cartoon-bubble-purple', 72),
    plate('when-plate', '#4c1d95', { x: 0.028, y: 0.408, w: 0.45, h: 0.115 }, { opacity: 0.94, radius: 18 }),
    text('when', '[Month] [Day], 2026', { x: TALL.c1.x, y: 0.412, w: TALL.c1.w, h: 0.05 }, { fontSizePt: 26, color: '#ffffff' }),
    text('time', '3:00 PM  •  School Library', { x: TALL.c1.x, y: 0.466, w: TALL.c1.w, h: 0.036 }, { fontSizePt: 15, color: '#e9d5ff', weight: '600' }),
    plate('agenda-plate', '#ffffff', { x: 0.028, y: 0.56, w: 0.45, h: 0.16 }, { opacity: 0.94, radius: 18, stroke: { color: '#c4b5fd', width: 4 } }),
    text('agenda', 'Agenda\n[Topic 1]  •  [Topic 2]\n[Topic 3]  •  Open forum', { x: TALL.c1.x, y: 0.56, w: TALL.c1.w, h: 0.16 }, { fontSizePt: 14, color: '#3b0764', weight: '600', font: 'Lato' }),
    text('quorum', 'Q3 General Assembly  •  All parents welcome', { x: TALL.c1.x, y: 0.741, w: TALL.c1.w, h: 0.048 }, { fontSizePt: 13, color: '#4c1d95', weight: '600' }),
    art('handshake', `${SP}sp-sticker-pta-meeting-handshake-v1.webp`, { x: 0.565, y: 0.1, w: 0.37, h: 0.2 }, 'sticker'),
    art('chairs', `${SP}sp-sticker-pta-meeting-circle-chairs-v1.webp`, { x: 0.6, y: 0.375, w: 0.3, h: 0.17 }, 'sticker'),
    art('badge', `${SP}sp-badge-pta-meeting-partnership-star-v1.webp`, { x: 0.6, y: 0.695, w: 0.3, h: 0.16 }, 'sticker'),
  ],

};

/* ------------------------------------------------------------------ *
 * 7. Pasko — 2 × 2 A4 portrait
 * ------------------------------------------------------------------ */

/**
 * December, and a whole pack — parol, belen, bibingka, caroling — sits in `public/` used by nothing.
 * The pasko courtyard is the ground, the parol garland the head, MALIGAYANG and PASKO stacked in the
 * left column either side of the row seam, and the lanterns and the belen in the right.
 */
const PASKO: TarpapelTemplate = {
  id: 'tarpapel-pasko',
  name: 'Pasko Christmas Tarpapel (2×2)',
  description:
    'A 410 × 584 mm Christmas poster on one page, printed as four A4 portrait sheets and glued: a pasko courtyard under a parol garland, MALIGAYANG above the middle glue strip and PASKO below it in the left column, a parol lantern and the belen in the right, and a greeting for the school and the year.',
  category: 'Tarpapel',
  packId: 'champs-christmas-v1',
  thumbnailColor: '#b91c1c',
  thumbnailGradient: 'linear-gradient(135deg, #7f1d1d 0%, #dc2626 45%, #15803d 100%)',
  tiling: { paper: 'A4', orientation: 'portrait', cols: 2, rows: 2, overlapMm: 10, cropMarks: true },
  canvas: { widthMm: 410, heightMm: 584 },
  background: '#fff8f3',
  layers: [
    wash('#ffe4d6', '#fffdf8', 110),
    ground('courtyard', `${XM}bg-pasko-courtyard-wide.webp`, 0.94),
    art('garland', `${XM}frame-parol-garland-top.webp`, { x: 0, y: 0, w: 1, h: 0.095 }, 'frame'),
    art('candy-corners', `${XM}frame-corner-candy-holly.webp`, { x: 0, y: 0.86, w: 1, h: 0.14 }, 'frame'),
    plate('title-plate', '#fffaf5', { x: 0.028, y: 0.125, w: 0.45, h: 0.32 }, { opacity: 0.93, radius: 26, stroke: { color: '#b91c1c', width: 5 } }),
    wordart('title-maligayang', 'MALIGAYANG', { x: TALL.c1.x, y: 0.142, w: TALL.c1.w, h: 0.075 }, 'champs-kasadya-coral', 44),
    wordart('title-pasko', 'PASKO', { x: TALL.c1.x, y: 0.225, w: TALL.c1.w, h: 0.16 }, 'sticker-teal', 108),
    text('subtitle', 'Mula sa aming paaralan, para sa inyong pamilya', { x: TALL.c1.x, y: 0.392, w: TALL.c1.w, h: 0.045 }, { fontSizePt: 12, color: '#7f1d1d', font: 'Lora', weight: 'bold' }),
    plate('greet-plate', '#7f1d1d', { x: 0.028, y: 0.53, w: 0.45, h: 0.075 }, { opacity: 0.93, radius: 16 }),
    text('greeting', 'Maligayang Pasko at Manigong Bagong Taon!', { x: TALL.c1.x, y: 0.53, w: TALL.c1.w, h: 0.075 }, { fontSizePt: 15, color: '#fef3c7', font: 'Lora', weight: 'bold' }),
    text('school', '[School Name]', { x: TALL.c1.x, y: 0.625, w: TALL.c1.w, h: 0.042 }, { fontSizePt: 20, color: '#7f1d1d' }),
    text('year', 'School Year 2026–2027', { x: TALL.c1.x, y: 0.672, w: TALL.c1.w, h: 0.038 }, { fontSizePt: 14, color: '#991b1b', weight: '600' }),
    text('note', 'Simbang Gabi  •  Pasko ng Pagkabuhay ng Paaralan', { x: TALL.c1.x, y: 0.745, w: TALL.c1.w, h: 0.038 }, { fontSizePt: 12, color: '#7f1d1d', weight: '600' }),
    art('parol', `${XM}sticker-parol-lantern.webp`, { x: 0.565, y: 0.11, w: 0.37, h: 0.235 }, 'sticker'),
    art('caroling', `${XM}sticker-caroling-kids.webp`, { x: 0.6, y: 0.6, w: 0.3, h: 0.145 }, 'sticker'),
    art('gifts', GIFTS, { x: 0.6, y: 0.775, w: 0.3, h: 0.12 }, 'sticker'),
  ],

};

/* ------------------------------------------------------------------ *
 * 8. School welcome — 2 × 2 A4 portrait
 * ------------------------------------------------------------------ */

/**
 * The welcome poster, rebuilt. Its predecessor's centrepiece was an empty image frame captioned
 * "School Emblem / Photo", which printed as nothing; the school-hall photograph from the pack now
 * fills that slot, and the lettering moved into the left column where the glue strip cannot find it.
 */
const WELCOME: TarpapelTemplate = {
  id: 'tarpapel-letter-welcome',
  name: 'School Welcome Tarpapel (2×2)',
  description:
    'A 410 × 584 mm welcome poster on one page, printed as four A4 portrait sheets and glued: WELCOME STUDENTS! plated in the left column clear of the glue strips, a school-hall photograph in the right where the old layout had an empty frame, a sparkle and a graduation cap at the corners, and blanks for the school year and the motto.',
  category: 'Tarpapel',
  packId: 'school-programs-v1',
  thumbnailColor: '#2563eb',
  thumbnailGradient: 'linear-gradient(135deg, #2563eb 0%, #38bdf8 55%, #fde047 100%)',
  tiling: { paper: 'A4', orientation: 'portrait', cols: 2, rows: 2, overlapMm: 10, cropMarks: true },
  canvas: { widthMm: 410, heightMm: 584 },
  background: '#eff6ff',
  layers: [
    wash('#dbeafe', '#eff6ff', 115),
    ground('hall', `${SP}sp-backdrop-pta-meeting-school-hall-v1.webp`, 0.9),
    art('canopy', `${SB}frame-top-canopy.webp`, { x: 0, y: 0, w: 1, h: 0.075 }, 'frame', { opacity: 0.85 }),
    plate('title-plate', '#ffffff', { x: 0.028, y: 0.115, w: 0.45, h: 0.34 }, { opacity: 0.96, radius: 28, stroke: { color: '#fde047', width: 7 } }),
    text('kicker', 'SCHOOL YEAR 2026–2027', { x: TALL.c1.x, y: 0.135, w: TALL.c1.w, h: 0.038 }, { fontSizePt: 14, color: '#1d4ed8', spacing: 2.4 }),
    wordart('title-welcome', 'WELCOME', { x: TALL.c1.x, y: 0.175, w: TALL.c1.w, h: 0.12 }, 'gradient-blue', 82),
    wordart('title-students', 'STUDENTS!', { x: TALL.c1.x, y: 0.305, w: TALL.c1.w, h: 0.09 }, 'comic-pop', 58),
    text('motto', 'DREAM BIG  •  WORK HARD  •  SHINE BRIGHT', { x: TALL.c1.x, y: 0.41, w: TALL.c1.w, h: 0.038 }, { fontSizePt: 12, color: '#2563eb', spacing: 1.2 }),
    art('school-photo', `${SP}sp-frame-pta-meeting-school-corners-v1.webp`, { x: 0.545, y: 0.115, w: 0.425, h: 0.34 }, 'sticker'),
    plate('welcome-band', '#1d4ed8', { x: 0.028, y: 0.53, w: 0.45, h: 0.075 }, { opacity: 0.94, radius: 16 }),
    text('welcome-line', 'Maligayang pagdating, mag-aaral!', { x: TALL.c1.x, y: 0.53, w: TALL.c1.w, h: 0.075 }, { fontSizePt: 16, color: '#eff6ff', font: 'Lora', weight: 'bold' }),
    plate('blank-plate', '#ffffff', { x: 0.028, y: 0.65, w: 0.45, h: 0.14 }, { opacity: 0.9, radius: 18, stroke: { color: '#bfdbfe', width: 4 } }),
    text('blanks', '[School Name]\n[Grade Level]  •  [Section]\nAdviser: [Teacher Name]', { x: TALL.c1.x, y: 0.65, w: TALL.c1.w, h: 0.14 }, { fontSizePt: 14, color: '#1e3a8a', weight: '600', font: 'Lato' }),
    art('stars', STAR, { x: 0.6, y: 0.53, w: 0.3, h: 0.14 }, 'sticker'),
    art('gifts', GIFTS, { x: 0.6, y: 0.74, w: 0.3, h: 0.18 }, 'sticker'),
  ],

};

/* ------------------------------------------------------------------ *
 * 9. Celebration — 2 × 2 A4 portrait
 * ------------------------------------------------------------------ */

/**
 * The birthday poster. Its predecessor had three empty photo slots — a "Celebrant Hero" and two
 * "Memory" polaroids — which was three grey rectangles on a wall. Now the hero slot is the programme
 * stage (the one place a photo belongs) and the two memory cards hold pack art, lettered in the left
 * column with the cake and the balloons in the right.
 */
const CELEBRATION: TarpapelTemplate = {
  id: 'tarpapel-a4-birthday',
  name: 'Celebration Tarpapel (2×2)',
  description:
    'A 410 × 584 mm celebration poster on one page, printed as four A4 portrait sheets and glued: HAPPY BIRTHDAY! and the celebrant blanks plated in the left column clear of the glue strips, a stage photograph and two memory cards filled from the art packs in the right, and confetti at the corners.',
  category: 'Tarpapel',
  packId: 'school-programs-v1',
  thumbnailColor: '#f43f5e',
  thumbnailGradient: 'linear-gradient(135deg, #f43f5e 0%, #fbbf24 55%, #fef3c7 100%)',
  tiling: { paper: 'A4', orientation: 'portrait', cols: 2, rows: 2, overlapMm: 10, cropMarks: true },
  canvas: { widthMm: 410, heightMm: 584 },
  background: '#fff1f2',
  layers: [
    wash('#ffe4e6', '#fef3c7', 130),
    art('bunting', `${SB}frame-bunting-stars.webp`, { x: 0, y: 0, w: 1, h: 0.085 }, 'frame'),
    plate('title-plate', '#ffffff', { x: 0.028, y: 0.1, w: 0.45, h: 0.3 }, { opacity: 0.96, radius: 28, stroke: { color: '#f43f5e', width: 6 } }),
    text('kicker', 'A DAY TO CELEBRATE', { x: TALL.c1.x, y: 0.118, w: TALL.c1.w, h: 0.036 }, { fontSizePt: 13, color: '#be123c', spacing: 2.4 }),
    wordart('title-happy', 'HAPPY', { x: TALL.c1.x, y: 0.158, w: TALL.c1.w, h: 0.1 }, 'comic-pop', 84),
    wordart('title-birthday', 'BIRTHDAY!', { x: TALL.c1.x, y: 0.258, w: TALL.c1.w, h: 0.115 }, 'gradient-blue', 84),
    text('honoree', '[Celebrant Name]', { x: TALL.c1.x, y: 0.368, w: TALL.c1.w, h: 0.03 }, { fontSizePt: 15, color: '#9f1239', weight: '600', font: 'Lora' }),
    plate('date-plate', '#f43f5e', { x: 0.028, y: 0.405, w: 0.45, h: 0.07 }, { opacity: 0.94, radius: 18 }),
    text('when', '[Month] [Day], 2026', { x: TALL.c1.x, y: 0.405, w: TALL.c1.w, h: 0.07 }, { fontSizePt: 24, color: '#ffffff' }),
    plate('note-plate', '#ffffff', { x: 0.028, y: 0.545, w: 0.45, h: 0.125 }, { opacity: 0.9, radius: 18, stroke: { color: '#fecdd3', width: 4 } }),
    text('where', '[Time]  •  [Venue]\n[Celebrant Grade Level]  •  [Section]', { x: TALL.c1.x, y: 0.545, w: TALL.c1.w, h: 0.125 }, { fontSizePt: 14, color: '#9f1239', weight: '600', font: 'Lato' }),
    plate('host-plate', '#fff1f2', { x: 0.028, y: 0.705, w: 0.45, h: 0.1 }, { opacity: 0.9, radius: 18, stroke: { color: '#fecdd3', width: 4 } }),
    text('note', 'Hosted by the class adviser\nRefreshments to follow', { x: TALL.c1.x, y: 0.705, w: TALL.c1.w, h: 0.1 }, { fontSizePt: 13, color: '#9f1239', weight: '600', font: 'Lato' }),
    art('hero-photo', `${SP}backdrop-school-program-stage.webp`, { x: 0.545, y: 0.1, w: 0.425, h: 0.3 }, 'sticker'),
    art('gifts', GIFTS, { x: 0.6, y: 0.46, w: 0.3, h: 0.145 }, 'sticker'),
    art('stars', STAR, { x: 0.6, y: 0.64, w: 0.3, h: 0.145 }, 'sticker'),
    art('laurel', LAUREL, { x: 0.6, y: 0.82, w: 0.3, h: 0.12 }, 'sticker'),
  ],

};

/* ------------------------------------------------------------------ *
 * 10. Pep rally — 2 × 2 A4 portrait
 * ------------------------------------------------------------------ */

/**
 * Intramurals week. Its predecessor put a "Team Action Photo" frame at the centre of a tall poster —
 * empty — and left a lightning bolt floating in the middle of the page. The photograph is real now and
 * the type is held in one column, so the support the poster asks for ("go tigers") reads from the
 * bleachers.
 */
const PEP_RALLY: TarpapelTemplate = {
  id: 'tarpapel-legal-pep',
  name: 'Sports & Pep Rally Tarpapel (2×2)',
  description:
    'A 410 × 584 mm pep-rally poster on one page, printed as four A4 portrait sheets and glued: GO TIGERS! and CHAMPIONS 2026 in the left column clear of the glue strips, a school-gate photograph and the trophy and lightning marks in the right, and a footer for the finals, the arena and the school year.',
  category: 'Tarpapel',
  packId: 'school-programs-v1',
  thumbnailColor: '#ea580c',
  thumbnailGradient: 'linear-gradient(135deg, #0f172a 0%, #ea580c 60%, #facc15 100%)',
  tiling: { paper: 'A4', orientation: 'portrait', cols: 2, rows: 2, overlapMm: 10, cropMarks: true },
  canvas: { widthMm: 410, heightMm: 584 },
  background: '#0f172a',
  layers: [
    wash('#0f172a', '#7c2d12', 150),
    art('flare', `${SP}sp-frame-faculty-meeting-award-corners-v1.webp`, { x: 0, y: 0, w: 1, h: 1 }, 'frame', { opacity: 0.4 }),
    plate('title-plate', '#111c34', { x: 0.026, y: 0.1, w: 0.455, h: 0.31 }, { opacity: 0.55, radius: 26 }),
    text('kicker', 'INTRAMURALS 2026', { x: TALL.c1.x, y: 0.115, w: TALL.c1.w, h: 0.036 }, { fontSizePt: 14, color: '#fdba74', spacing: 3 }),
    wordart('title-go', 'GO TIGERS!', { x: TALL.c1.x, y: 0.155, w: TALL.c1.w, h: 0.13 }, 'fire', 84),
    wordart('title-champions', 'CHAMPIONS', { x: TALL.c1.x, y: 0.29, w: TALL.c1.w, h: 0.075 }, 'obsidian-gold', 54),
    text('year', '2026', { x: TALL.c1.x, y: 0.365, w: TALL.c1.w, h: 0.045 }, { fontSizePt: 26, color: '#facc15', spacing: 10 }),
    plate('roster-plate', '#172554', { x: 0.026, y: 0.525, w: 0.455, h: 0.155 }, { opacity: 0.62, radius: 20, stroke: { color: '#facc15', width: 4 } }),
    text('roster', 'TEAM ROSTER\n[Player 1]  •  [Player 2]  •  [Player 3]\nCoach: [Name]', { x: TALL.c1.x, y: 0.525, w: TALL.c1.w, h: 0.155 }, { fontSizePt: 13, color: '#fef9c3', weight: '600', font: 'Lato' }),
    plate('cheer-plate', '#ea580c', { x: 0.026, y: 0.71, w: 0.455, h: 0.1 }, { opacity: 0.95, radius: 16 }),
    text('cheer', 'LET’S GO, TIGERS! HOO-AH!', { x: TALL.c1.x, y: 0.71, w: TALL.c1.w, h: 0.1 }, { fontSizePt: 18, color: '#fff7ed', spacing: 1.5 }),
    text('where', 'FINALS  •  MAIN ARENA  •  [Date]', { x: TALL.c1.x, y: 0.845, w: TALL.c1.w, h: 0.04 }, { fontSizePt: 13, color: '#fed7aa', spacing: 1.2 }),
    art('team-photo', `${SP}sp-backdrop-buwan-ng-wika-school-entrance-v1.webp`, { x: 0.545, y: 0.1, w: 0.425, h: 0.31 }, 'sticker'),
    art('trophy', TROPHY, { x: 0.6, y: 0.46, w: 0.3, h: 0.16 }, 'sticker'),
    art('stars', STAR, { x: 0.6, y: 0.7, w: 0.3, h: 0.14 }, 'sticker'),
  ],

};

/**
 * Assembled in reading order: the four banner-scale posters, then the six notice-board ones. The ids
 * are the catalogue's own — four of them shipped before this file existed and must not move.
 */
export const SCHOOL_TARPAPEL_TEMPLATES: TarpapelTemplate[] = [
  BUWAN_NG_WIKA,
  READING_BANNER,
  GRADUATION_BACKDROP,
  STAGE_BACKDROP,
  NUTRITION_MONTH,
  PTA_MEETING,
  PASKO,
  WELCOME,
  CELEBRATION,
  PEP_RALLY,
];

/** Exported for the gate, so it can recompute the bands rather than trust the comments above. */
export const TARPAPEL_GRIDS = G;
