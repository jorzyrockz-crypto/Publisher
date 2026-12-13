/**
 * Tarpapel posters for a Philippine school year — eleven occasions, laid out for the glue.
 *
 * **Why this file exists.** The four tarpapels that used to sit in `programAndTarpapelTemplates.ts`
 * were drawn as single sheets: the one that called itself a 3×2 opened at 816 × 1056, which is *one
 * letter page*. The Tarpaulin Printer slices the page it is handed into the grid
 * (`slicePageIntoTarpapelTiles`), so a page drawn at one sheet's size prints as one sheet, however
 * many sheets the card promises. Their "photo slots" were empty `src` strings that painted nothing at
 * all. All eleven posters here are laid out at **assembled size** on the sheet grid, and every one of
 * them is checked against the real seam geometry by `npm run check:tarpapel`.
 *
 * **The seam rule.** The printer duplicates a glue strip along every cut, so bare text on a seam
 * arrives twice, offset. Text normally stays clear of the glue bands; when a title or footer crosses a
 * vertical band, a continuous backing plate or footer bar must span that seam. `seamBands()` derives
 * the bands from the sheet size and overlap, and `check:tarpapel` verifies the printed geometry.
 * Artwork can cross freely — a photograph with a seam through it is still a photograph.
 *
 * **The composition that follows.** A 3 × 2 banner reads as a triptych, with the title anchored near
 * the center and the footer set on a full-width bar when it needs to span the vertical seams. A 2 × 2
 * portrait has only two columns of ~0.47, too narrow for a title in the middle of the sheet, so those
 * posters are built as *words left, pictures right*: the vertical glue strip is the design's own axis
 * rather than something a letter has to dodge. That is why the portrait posters share a hierarchy —
 * the category should read as a set.
 *
 * **The art.** Everything is already shipped in `public/asset-packs`: school-programs (Buwan ng Wika,
 * Nutrition Month, PTA and faculty meetings), storybook-reading (reading and classroom themes),
 * Christmas (parol and pasko), and champs-underwater (the new reading-corner sea life). Nothing is
 * generated, downloaded or hotlinked; a template is a list of public paths.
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
const UW = './asset-packs/champs-underwater-v1/full/';

/** One shared trophy illustration for the graduation and pep-rally posters. */
const TROPHY = `${SB}sticker-bamboo-trophy-cup.webp`;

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

/*
 * Every sticker's box is cut to its art.
 *
 * `contain` centres a picture in its box, so a box of the wrong shape does not stretch the picture —
 * it surrounds it with a gap nobody sees in the data and everybody sees on the wall, two handshakes
 * floating in a white void. Each box below is therefore written as a width *and* the height that
 * width implies for that bitmap's own shape, at that poster's canvas ratio (410:584 portrait,
 * 871:410 landscape). The numbers come from the generated asset manifest, so they cannot drift from
 * the files; they are written out rather than looked up because a 383-entry map in the app bundle
 * costs every page load a kilobyte to save a designer ten seconds.
 *
 * `check:tarpapel-templates` re-measures each one against the file and fails a box more than 12 % off.
 */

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
 * One editable institutional line on a 3×2 banner.
 *
 * The full-width footer bar backs the text as it passes over the two vertical glue seams, so the
 * attribution prints as one intact line. The text box itself stays 12% in from each side and safely
 * inside the trim edge; schools can replace the placeholders without re-styling the footer.
 */
const bannerFooterLine = (
  bar: string,
  ink: string,
  value: string,
  opts: { y?: number; h?: number; size?: number } = {}
): TarpapelLayer[] => {
  const y = opts.y ?? 0.912;
  const h = opts.h ?? 0.088;
  const padY = Math.min(0.016, h * 0.18);
  return [
    band('footer-bar', bar, y, h),
    text('footer-line', value, { x: 0.12, y: y + padY, w: 0.76, h: h - padY * 2 }, {
      fontSizePt: opts.size ?? 13,
      color: ink,
    }),
  ];
};

/** Two short, seam-safe lines for a year-round classroom banner. */
const bannerFooterPair = (
  bar: string,
  ink: string,
  lines: [string, string],
  opts: { y?: number; h?: number; size?: number } = {}
): TarpapelLayer[] => {
  const y = opts.y ?? 0.9;
  const h = opts.h ?? 0.1;
  const inset = Math.min(0.016, h * 0.16);
  const lineH = (h - inset * 2 - 0.006) / 2;
  return [
    band('footer-bar', bar, y, h),
    text('footer-1', lines[0], { x: 0.12, y: y + inset, w: 0.76, h: lineH }, {
      fontSizePt: opts.size ?? 13,
      color: ink,
    }),
    text('footer-2', lines[1], { x: 0.12, y: y + inset + lineH + 0.006, w: 0.76, h: lineH }, {
      fontSizePt: opts.size ?? 13,
      color: ink,
    }),
  ];
};

/** Two-line 2×2 footer with 12% clear space at both horizontal edges. */
const portraitFooter = (
  bar: string,
  lines: [string, string],
  inks: [string, string],
  opts: { size1?: number; size2?: number; spacing1?: number; spacing2?: number } = {}
): TarpapelLayer[] => [
  band('footer-bar', bar, 0.888, 0.112),
  text('footer-1', lines[0], { x: 0.12, y: 0.902, w: 0.76, h: 0.04 }, {
    fontSizePt: opts.size1 ?? 14,
    color: inks[0],
    spacing: opts.spacing1,
  }),
  text('footer-2', lines[1], { x: 0.12, y: 0.948, w: 0.76, h: 0.038 }, {
    fontSizePt: opts.size2 ?? 13,
    color: inks[1],
    spacing: opts.spacing2,
  }),
];

/* ------------------------------------------------------------------ *
 * 1. Buwan ng Wika — 3 × 2 A4 landscape (871 × 410 mm)
 * ------------------------------------------------------------------ */

/**
 * August, and every Philippine school dresses its gate and its stage for it. The pack's school-entrance
 * backdrop is drawn for exactly this, so it is the ground — a painted school gate, seen straight on.
 *
 * **The design is one centred lockup hung across the gate's own opening.** The first build of this
 * poster tried to keep the type inside the middle column, because the seam rule says no word may
 * cross a glue strip; the result was a translucent maroon box hanging in the sky, a garland clipped at
 * the head, a white floral frame sitting on the tarmac like a forgotten prop, and WIKA at half the
 * size a banner wants. The skill in `docs/skills/tarpapel-design-skill.md` names that pattern and bans
 * it. A banner is read as one wall from four metres away, so the title is one lockup, centred,
 * spanning most of the width — and it crosses both vertical seams **on its own backing card**. That is
 * the rule the gate enforces: bare type never straddles the glue, type on a card is the seam's own
 * cover, because the two halves of the card are glued together and cannot drift apart.
 *
 * **What the second pass changed, and why.** Rendering the poster at 1400 px and looking at it showed
 * three things the geometry could not. The sign was a **cream card on a cream courtyard**: the
 * gate's road and the board's #fdf3dd were the same value, so the card had one visual edge, not four,
 * and the two corners nearest the road dissolved. The banderitas copies were laid *over* the board
 * from corner to corner, and the second one printed inside a clipped white patch — a sticker's own
 * die-cut square showing on a solid panel. And the card's bottom rail carried 137 px of nothing,
 * because the kicker band stopped 20 px short of it while the title above started 12 px from it.
 *
 * So the board is now **glazed dark** (#4b1c0e, the gate's own bamboo-rope brown, darkened) instead of
 * cream: a lit sign against a sunlit courtyard, which is how these actually hang, and the highest
 * contrast on the sheet lands on the eight letters that carry the message. The orange sticker face
 * keeps its die-cut white rim, and the rim is now the only white line inside the frame. The bunting
 * hangs from the board's own top corners, fully inside the panel, and the kicker sits in a gold band
 * with the same padding on all four sides as the title has above it.
 */
const BUWAN_NG_WIKA: TarpapelTemplate = {
  id: 'tarpapel-buwan-ng-wika',
  name: 'Buwan ng Wika Tarpapel (3×2)',
  description:
    'An 871 × 410 mm Buwan ng Wika banner on one page, printed as six A4 landscape sheets and glued: a painted school-gate ground, a dark glazed signboard hung across the gate carrying WIKA / AT KULTURA / PAMBANSANG BUWAN NG WIKA 2026 as one centred lockup, banderitas garland hanging inside the top corners of the board, the sun medallion and a sampaguita rosette grounded in the outer thirds, and a wide institutional footer line for the school, division and school year.',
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
     * The board. A dark glazed panel, not a cream card: the ground behind it is cream courtyard, and
     * a light card on a light road has no edge to hang from. It spans the centre of the canvas on
     * purpose — both vertical seams and the row seam run behind it, and it is what covers them.
     */
    plate('sign', '#4b1c0e', { x: 0.172, y: 0.030, w: 0.656, h: 0.660 }, { opacity: 0.97, radius: 26, stroke: { color: '#fbbf24', width: 9 } }),
    plate('sign-inner', 'transparent', { x: 0.184, y: 0.042, w: 0.632, h: 0.636 }, { opacity: 1, radius: 18, stroke: { color: '#b45309', width: 4 } }),

    /*
     * Tier 1 — the hero: WIKA at 455 pt, 436 px of cap height, 115 mm on the wall.
     *
     * The ink, not the handles. `layoutText` centres a line's box in its frame and the WordArt rim
     * adds 0.097 em outside the glyph, so a sticker title paints about 1.13 em tall, symmetric about
     * the middle of its own box. Measured on this canvas: WIKA 0.087–0.450, AT KULTURA 0.452–0.558,
     * the gold rule 0.578–0.662 — one block hung in the panel with 69 px of air above it and 45 px
     * under the rule, and a 3 px gap between the two title lines. `check:tarpapel-templates` takes the
     * same measurements on the same faces, so the gap it reports is the gap on the wall.
     */
    wordart('title-wika', 'WIKA', { x: 0.208, y: 0.0575, w: 0.584, h: 0.3400 }, 'sticker-coral', 455),
    /* Tier 2 — the rest of the name, same lockup: the two lines are one block, not two islands. */
    wordart('title-kultura', 'AT KULTURA', { x: 0.208, y: 0.4436, w: 0.584, h: 0.1200 }, 'sticker-coral', 130),
    /* Tier 3 — what the month is: a pale gold rule with the year on it, inside the sign, under the title. */
    band('kicker-band', '#fde68a', 0.5700, 0.0920, { x: 0.212, w: 0.576, radius: 8 }),
    /* 25 pt at page scale is 55 px on this canvas: well clear of the 34 px footer floor, and still
     * less than an eighth of the hero. */
    text('kicker', 'PAMBANSANG BUWAN NG WIKA  •  2026', { x: 0.224, y: 0.5856, w: 0.552, h: 0.0610 }, { fontSizePt: 25, color: '#4a1408', spacing: 2 }),

    /*
     * The marks, grounded. A sun medallion is a wall medallion: it sits on the tarmac under the right
     * eave at the same depth as the planters, not hanging in mid-air under the title. The sampaguita
     * rosette takes the left third, which is otherwise an empty gatepost.
     *
     * Both boxes keep their bitmap's own aspect — the medallion's art is 0.50, the rosette's 0.75 — so
     * `contain` prints the drawing at the size written here. The medallion's bitmap carries a lot of
     * transparent air above and below its coin (the drawing is 0.63 of the frame's height), which is
     * why its box looks three times taller than the mark on the wall; the rosette's ink is 0.99 of its
     * frame, so its box is its drawing.
     */
    art('medallion', `${SP}sp-badge-buwan-ng-wika-sun-medallion-v1.webp`, { x: 0.8125, y: 0.6150, w: 0.0700, h: 0.2985 }, 'sticker'),
    art('rosette', `${SP}sp-badge-buwan-ng-wika-sampaguita-rosette-v1.webp`, { x: 0.0375, y: 0.6950, w: 0.0750, h: 0.2137 }, 'sticker'),

    ...bannerFooterLine(
      '#7f1d1d',
      '#fef3c7',
      '[School Name]  •  Schools Division of [Division]  •  School Year 2026–2027',
      { size: 13 }
    ),
  ],

};

/* ------------------------------------------------------------------ *
 * 2. Reading corner banner — 3 × 2 A4 landscape
 * ------------------------------------------------------------------ */

/**
 * The reading corner is the most-used group in the catalogue and the tarpapel category had no banner
 * for it.
 *
 * **The design is the Buwan board, restated for books.** READING / CORNER / the tagline is one tight
 * lockup on a cream board hung across the middle of the valley, the bunting and the canopy run along
 * the top edge, the two reading children stand in the outer thirds, and the footer carries the grade,
 * the adviser and the year. The pack's gold star medal used to sit at the board's shoulders; a medal
 * belongs on a recognition poster, not on a library banner, so it is gone.
 */
const READING_BANNER: TarpapelTemplate = {
  id: 'tarpapel-reading-corner',
  name: 'Reading Corner Banner (3×2)',
  description:
    'An 871 × 410 mm reading-corner banner on one page, printed as six A4 landscape sheets and glued: a storybook valley under a leaf canopy, a cream board across the middle carrying READING / CORNER / Read, Learn, Grow as one centred lockup, two children reading in the outer thirds under bunting, an owl on the left gatepost, and a two-line footer for grade, adviser and school year.',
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
    art('canopy', `${SB}frame-top-canopy.webp`, { x: 0, y: 0.0, w: 1.0000, h: 0.8464 }, 'frame'),

    /* The board: cream, a teal rule and a gold inner line, hung on the valley. */
    plate('board', '#fffaf0', { x: 0.215, y: 0.05, w: 0.57, h: 0.56 }, { opacity: 0.97, radius: 30, stroke: { color: '#0e7490', width: 9 } }),
    plate('board-inner', 'transparent', { x: 0.229, y: 0.062, w: 0.542, h: 0.536 }, { opacity: 1, radius: 22, stroke: { color: '#f59e0b', width: 4 } }),

    /* Tier 1 and 2 — one lockup, no daylight between the words. */
    wordart('title-reading', 'READING', { x: 0.238, y: 0.082, w: 0.524, h: 0.2 }, 'cartoon-bubble-blue', 262),
    wordart('title-corner', 'CORNER', { x: 0.238, y: 0.272, w: 0.524, h: 0.11 }, 'cartoon-bubble-pink', 140),
    /* Tier 3 — the tagline on a teal rule, and the shelf line under it. */
    band('tagline-band', '#0e7490', 0.418, 0.082, { x: 0.272, w: 0.456, radius: 8 }),
    text('tagline', 'Basa na!  •  Read, Learn, Grow', { x: 0.284, y: 0.438, w: 0.432, h: 0.042 }, { fontSizePt: 15, color: '#ecfeff', font: 'Lora', weight: 'bold' }),
    text('shelf-note', 'Books for every reader, every day', { x: 0.25, y: 0.518, w: 0.5, h: 0.042 }, { fontSizePt: 14, color: '#0f766e', weight: '600' }),

    /* The readers grounded in the outer thirds, an owl on the right-hand bough. */
    art('reader-boy', `${SB}sticker-cartoon-boy-reading.webp`, { x: 0.045, y: 0.47, w: 0.1199, h: 0.4200 }, 'sticker'),
    art('reader-girl', `${SB}sticker-cartoon-girl-reading.webp`, { x: 0.825, y: 0.47, w: 0.1203, h: 0.4200 }, 'sticker'),
    art('owl', `${SB}sticker-reading-owl.webp`, { x: 0.845, y: 0.19, w: 0.0650, h: 0.1500 }, 'sticker'),

    ...bannerFooterPair(
      '#0e7490',
      '#ecfeff',
      [
        'Grade & Section: [Grade & Section]  •  Adviser: [Teacher Name]',
        'School Year 2026–2027',
      ],
      { size: 13 }
    ),
  ],

};

/* ------------------------------------------------------------------ *
 * 3. Graduation & recognition backdrop — 3 × 2 A4 landscape
 * ------------------------------------------------------------------ */

/**
 * The stage backdrop that says what the occasion is, on the wall behind the graduates.
 *
 * **This one has to match its description, and the old one did not.** It promised "a deep-navy field
 * under a laurel border" and painted itself navy — and then laid two of the pack's white-interior
 * frames over the whole canvas, which are opaque: the poster was a blue border with a 92 % white
 * middle and a few words floating on it. The deep navy is real now. A five-stop night gradient with a
 * soft star wash, a gold laurel bough in each outer third, the star medal and the open-book medal as
 * the two marks of the occasion, and RECOGNITION / DAY / the honorees as one centred lockup on a
 * navy plate with a gold rule.
 */
const GRADUATION_BACKDROP: TarpapelTemplate = {
  id: 'tarpapel-graduation-backdrop',
  name: 'Graduation & Recognition Backdrop (3×2)',
  description:
    'An 871 × 410 mm graduation stage backdrop on one page, printed as six A4 landscape sheets and glued: a deep-navy night field with a soft star wash, gold laurel boughs in the outer thirds, the laurel-star medal above a centred RECOGNITION / DAY lockup and the open-book medal beside it as the two marks of the occasion, a line honouring excellence and service, and a gold institutional footer line for the school, division and Class of 2026.',
  category: 'Tarpapel',
  packId: 'school-programs-v1',
  thumbnailColor: '#1e3a8a',
  thumbnailGradient: 'linear-gradient(135deg, #0b1027 0%, #1e3a8a 55%, #fbbf24 100%)',
  tiling: { paper: 'A4', orientation: 'landscape', cols: 3, rows: 2, overlapMm: 10, cropMarks: true },
  canvas: { widthMm: 871, heightMm: 410 },
  background: '#0b1027',
  layers: [
    wash('#0b1027', '#1e3a8a', 115),
    /* The star wash is the night sky, not a photograph: a low-opacity field that keeps the type royal. */
    ground('night', `${SB}bg-starlit-night.webp`, 0.34),

    /* The plate: a navy card, because gold type cannot sit on a bare night field at four metres. */
    plate('title-plate', '#0b1027', { x: 0.212, y: 0.108, w: 0.576, h: 0.53 }, { opacity: 0.94, radius: 26, stroke: { color: '#fbbf24', width: 8 } }),
    plate('title-inner', 'transparent', { x: 0.214, y: 0.12, w: 0.572, h: 0.506 }, { opacity: 1, radius: 18, stroke: { color: '#1e3a8a', width: 4 } }),

    /* Tier 1 — RECOGNITION, most of the plate, and DAY locked under it with no gap. */
    wordart('title-recognition', 'RECOGNITION', { x: 0.23, y: 0.142, w: 0.54, h: 0.17 }, 'trophy-gold', 178),
    wordart('title-day', 'DAY', { x: 0.24, y: 0.292, w: 0.52, h: 0.13 }, 'trophy-gold', 236),
    /* Tier 2 — the honour line, on its own gold rule inside the plate. */
    band('honour-band', '#fbbf24', 0.458, 0.09, { x: 0.257, w: 0.486, radius: 8 }),
    text('honorees', 'HONORING EXCELLENCE, LEADERSHIP & SERVICE', { x: 0.268, y: 0.474, w: 0.464, h: 0.04 }, { fontSizePt: 14, color: '#0b1027', spacing: 1.6 }),
    text('kicker', 'CULMINATION  •  SCHOOL YEAR 2026–2027', { x: 0.235, y: 0.556, w: 0.53, h: 0.042 }, { fontSizePt: 15, color: '#fde68a', spacing: 2 }),

    /* The two marks of the occasion, in the outer thirds: a laurel star seal and an open-book medal. */
    art('seal', `${SP}sp-badge-faculty-meeting-laurel-star-v1.webp`, { x: 0.052, y: 0.18, w: 0.0606, h: 0.2600 }, 'sticker'),
    art('medal', `${SP}sp-badge-faculty-meeting-open-book-medal-v1.webp`, { x: 0.813, y: 0.18, w: 0.0606, h: 0.2600 }, 'sticker'),
    /* Gold laurels grounded at the plate's feet, one each side, like a wreath on a lectern. */
    art('laurel-l', `${SB}sticker-gold-laurel.webp`, { x: 0.06, y: 0.53, w: 0.1239, h: 0.2400 }, 'sticker'),
    art('laurel-r', `${SB}sticker-gold-laurel.webp`, { x: 0.81, y: 0.53, w: 0.1239, h: 0.2400 }, 'sticker'),

    ...bannerFooterLine(
      '#fbbf24',
      '#0b1027',
      '[School Name]  •  Schools Division of [Division]  •  Class of 2026',
      { size: 13 }
    ),
  ],

};

/* ------------------------------------------------------------------ *
 * 4. Grand stage backdrop — 3 × 2 A4 landscape
 * ------------------------------------------------------------------ */

/**
 * The catalogue's one true banner: a wide backdrop for the stage itself, so the title is the loudest
 * thing on the wall and everything else is wings and dust.
 *
 * **The design is the awards-night board.** A deep-violet night field with the programme stage held at
 * 34 % behind it; a violet plate across the middle carrying ANNUAL / RECOGNITION / & AWARDS GALA / 2026
 * as one lockup, the year on a gold band; a trophy standing in each outer third at the same depth as
 * the plate; and a violet footer. It used to letter ANNUAL, RECOGNITION and & AWARDS GALA in three
 * different word-art styles at three sizes inside a 0.33 column, which is the definition of "nothing
 * leads" — and it laid a white-interior award-corners frame over the whole canvas at 55 %, so the
 * middle of the poster was a white rectangle with trophies floating on it.
 */
const STAGE_BACKDROP: TarpapelTemplate = {
  id: 'tarpapel-tabloid-stage',
  name: 'Grand Stage Backdrop (3×2 Tarpapel)',
  description:
    'An 871 × 410 mm awards-night stage backdrop on one page, printed as six A4 landscape sheets and glued: a deep-violet field with the programme stage behind the lettering, RECOGNITION / & AWARDS GALA as one centred lockup under an annual-programme credit line on a violet plate, the honour line on a gold band, a gold trophy in each outer third, and a one-line institutional footer for the school, division and school year.',
  category: 'Tarpapel',
  packId: 'school-programs-v1',
  thumbnailColor: '#7c3aed',
  thumbnailGradient: 'linear-gradient(135deg, #312e81 0%, #7c3aed 55%, #ec4899 100%)',
  tiling: { paper: 'A4', orientation: 'landscape', cols: 3, rows: 2, overlapMm: 10, cropMarks: true },
  canvas: { widthMm: 871, heightMm: 410 },
  background: '#2b1a63',
  layers: [
    wash('#211047', '#5b21b6', 120),
    ground('stage', `${SP}backdrop-school-program-stage.webp`, 0.3),

    /* The plate, violet with a gold rule: the gold type needs a dark, calm ground at four metres. */
    plate('title-plate', '#1c0f42', { x: 0.196, y: 0.062, w: 0.608, h: 0.43 }, { opacity: 0.95, radius: 26, stroke: { color: '#fbbf24', width: 8 } }),
    plate('title-inner', 'transparent', { x: 0.21, y: 0.075, w: 0.58, h: 0.404 }, { opacity: 1, radius: 18, stroke: { color: '#7c3aed', width: 4 } }),

    /*
     * Two lines and a date: RECOGNITION leads, & AWARDS GALA carries it.
     *
     * ANNUAL used to sit above RECOGNITION in a third style at half the size — three competing
     * treatments in one lockup, which the skill rules out by name. It reads better in the kicker,
     * where "ANNUAL RECOGNITION PROGRAMME" says the same thing in the voice of a credit line, and the
     * plate is left with one clear lead and one subordinate line. The year moves down into the honour
     * band, where a date belongs.
     *
     * Both boxes stand clear of each other on purpose. These faces are not cap-height type: Kaushan's
     * swashes and the gold style's stacked drop-shadows paint well outside the glyph box, so a
     * geometric fit is not a visual fit — the proof is `tarpapel:preview`, not the numbers.
     */
    text('kicker', 'ANNUAL RECOGNITION PROGRAMME  •  2026', { x: 0.222, y: 0.098, w: 0.556, h: 0.036 }, { fontSizePt: 13, color: '#fbbf24', spacing: 4 }),
    wordart('title-recognition', 'RECOGNITION', { x: 0.22, y: 0.168, w: 0.56, h: 0.122 }, 'trophy-gold', 168),
    wordart('title-gala', '& AWARDS GALA', { x: 0.22, y: 0.278, w: 0.56, h: 0.09 }, 'obsidian-gold', 104),
    /* Tier 3 — the honour line, on a gold band where nothing competes with it. */
    band('year-band', '#fbbf24', 0.392, 0.09, { x: 0.286, w: 0.428, radius: 8 }),
    text('sub', 'HONORING EXCELLENCE & CREATIVE SPIRIT', { x: 0.3, y: 0.408, w: 0.4, h: 0.058 }, { fontSizePt: 12, color: '#1c0f42', spacing: 1.2 }),

    /* A trophy standing in each outer third, on the same plane as the plate's feet. */
    art('trophy-l', TROPHY, { x: 0.045, y: 0.5, w: 0.0943, h: 0.3200 }, 'sticker'),
    art('trophy-r', TROPHY, { x: 0.825, y: 0.5, w: 0.0943, h: 0.3200 }, 'sticker'),

    ...bannerFooterLine(
      '#4c1d95',
      '#ede9fe',
      '[School Name]  •  Schools Division of [Division]  •  School Year 2026–2027',
      { size: 13 }
    ),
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
 * **What the render pass changed.** Laid out at 760 px and looked at, the poster had four faults the
 * geometry could not see:
 *
 *   · **MONTH hung over the card's bottom rule.** The two title lines were placed by their frames, and
 *     a sticker word's ink is taller than its frame — 1.13 em against 1.02, because the die-cut rim is
 *     stroked outside the glyph — so the paint ran 0.055 H past the card and printed white through the
 *     pale-green inner line. Both lines are now placed by their measured ink, and the card holds them.
 *   · **A 0.10 H hole under the title.** The masthead sat at the top of a card with 141 px of nothing
 *     below it. The card is now sized to its content, and the block is centred in it.
 *   · **The plate was too small to be the focal point** — 0.44 W on a sheet whose whole composition
 *     points at it. It is now 0.44 W of *drawing* instead of 0.44 W of a mostly-transparent bitmap,
 *     which is 0.68 W of box on the wall, with the baskets pulled in to meet it.
 *   · **GO · GROW · GLOW collided with the footer** and lost its green card stroke to a green bar. The
 *     campaign line is now a scarlet ribbon that matches its own red plate, clears the footer by a
 *     whole type size, and reads on the one warm colour the garden does not already own.
 */
const NUTRITION_MONTH: TarpapelTemplate = {
  id: 'tarpapel-nutrition-month',
  name: 'Nutrition Month Tarpapel (2×2)',
  description:
    'A 410 × 584 mm Nutrition Month poster on one page, printed as four A4 portrait sheets and glued: a school-garden ground, a cream masthead card carrying JULY 2026 / NUTRITION / MONTH as one measured lockup, the year’s theme on a forest ribbon, the healthy plate as a centred focal subject over the glue strip with a fruit basket and a seedling beside it, the Go / Grow / Glow line on a scarlet ribbon, and a two-line footer pairing the school with the event date and venue.',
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
     * The masthead card. A card and not a scrim: solid cream, a forest rule and a pale-green inner
     * line, so the title sits on paper rather than on the schoolhouse it is printed over. Its height
     * is the ink of the three tiers plus 22 px of air above and below — 0.010 .. 0.300 — so the block
     * is centred in it instead of hanging off the top.
     */
    plate('hero-card', '#f7fdf4', { x: 0.031, y: 0.012, w: 0.938, h: 0.324 }, { opacity: 0.97, radius: 34, stroke: { color: '#15803d', width: 10 } }),
    plate('hero-inner', 'transparent', { x: 0.045, y: 0.023, w: 0.910, h: 0.302 }, { opacity: 1, radius: 26, stroke: { color: '#bbf7d0', width: 4 } }),

    /* Tier 3 first: the month and the observance, above the name, the way a masthead reads. */
    text('kicker', 'JULY 2026  •  NATIONAL NUTRITION MONTH', { x: 0.08, y: 0.0340, w: 0.84, h: 0.0420 }, { fontSizePt: 15, color: '#166534', spacing: 3 }),
    /*
     * Tier 1 — two words, one lockup, 0.77 and 0.77 of the width, packed to a 6 px ink gap.
     *
     * Each frame is `1.02 em + 2 × 0.05 em` — the line's own content height — because a sticker word
     * paints *outside* its frame as well as inside it: at 140 pt and 270 pt the die-cut adds 0.097 em
     * on every side, so a frame cut to the cap height lets the white rim print straight through the
     * card rule. Sizing the frame to the line, and the card to the frames, keeps the whole lockup on
     * paper. `check:tarpapel-templates` reports the ink boxes below; these are the numbers it measured.
     */
    wordart('title-nutrition', 'NUTRITION', { x: 0.1, y: 0.1030, w: 0.8, h: 0.0730 }, 'eco-champion', 140),
    wordart('title-month', 'MONTH', { x: 0.1, y: 0.1760, w: 0.8, h: 0.1380 }, 'eco-champion', 225),

    /* Tier 2 — the year's theme, on a ribbon that spans the sheet and covers the seam by design. */
    band('theme-band', '#14532d', 0.3480, 0.0740, { x: 0.035, w: 0.93, radius: 10 }),
    text('theme', 'Healthy Diet, Gawing Habit — for Life!', { x: 0.055, y: 0.3634, w: 0.89, h: 0.0432 }, { fontSizePt: 14, color: '#f0fdf4', font: 'Lora', weight: 'bold' }),

    /*
     * The focal subject. A plate of food is the one picture that says Nutrition Month without a medal:
     * it is centred on the sheet and it straddles the row seam — a photograph with a seam through it is
     * still a photograph. 0.47 W of plate at its own aspect, under the theme ribbon and clear of the
     * campaign line, is the largest thing on the poster that is not the title.
     */
    /*
     * These three bitmaps are 895 × 1200 with the drawing floating in the middle of the frame — the
     * plate's own circle is 725 × 726, i.e. 0.81 of its box's width and 0.61 of its height. `contain`
     * fits the *bitmap*, so a box cut to the circle makes the plate print at four-fifths of the size
     * the spec asks for. The boxes are therefore sized from the ink, not from the drawing: 0.543 W of
     * box is 0.44 W of plate, which is what the composition actually places.
     */
    art('plate', `${SP}sp-sticker-nutrition-month-healthy-plate-v1.webp`, { x: 0.2215, y: 0.3445, w: 0.5430, h: 0.5110 }, 'sticker'),
    art('basket', `${SP}sp-sticker-nutrition-month-fruit-basket-v1.webp`, { x: 0.0450, y: 0.4870, w: 0.2250, h: 0.2117 }, 'sticker'),
    art('seedling', `${SP}sp-sticker-nutrition-month-seedling-watering-can-v1.webp`, { x: 0.7410, y: 0.4830, w: 0.2430, h: 0.2287 }, 'sticker'),

    /*
     * Tier 3 — the campaign's own three words. Scarlet, because it is the one warm colour on the sheet
     * the garden does not already own, it matches the carrots on the plate, and it sits 0.020 H clear
     * of the footer: a card that ends where a bar begins reads as part of the bar.
     */
    band('slogan-ribbon', '#b91c1c', 0.8200, 0.0600, { x: 0.160, w: 0.68, radius: 12 }),
    /* 0.011 H of air above and below the line inside the ribbon — 25 px on this canvas, which is the
     * floor the gate asks for and what keeps a ribbon from looking like a bar with letters cut out. */
    text('slogan', 'GO  •  GROW  •  GLOW', { x: 0.19, y: 0.8310, w: 0.62, h: 0.0380 }, { fontSizePt: 15, color: '#fff7ed', spacing: 3 }),

    /* The school and the event details, pre-styled for immediate reuse. */
    ...portraitFooter(
      '#14532d',
      ['[School Name]  •  Nutrition Month', '[Date]  •  [Venue]'],
      ['#dcfce7', '#bbf7d0']
    ),
  ],

};

/* ------------------------------------------------------------------ *
 * 6. PTA meeting — 2 × 2 A4 portrait
 * ------------------------------------------------------------------ */

/**
 * Every school holds them every quarter and the catalogue served none. A notice board poster, not a
 * banner: it goes up where parents queue, so the date and the room are the loudest things on it.
 *
 * **The design is the nutrition poster's, for a meeting.** A cream card across the top carrying
 * PARENT–TEACHER ASSOCIATION / PTA / MEETING as one centred lockup, the date and room on a violet
 * ribbon, the agenda as the middle zone on a clean white card, the handshake and the circle of chairs
 * grounded in the lower corners, and a violet footer. The left-column version broke its date in half
 * ("[Month] [Day], 202" / "6") and hung an 8 % white-box frame off the top edge as a stamp.
 */
const PTA_MEETING: TarpapelTemplate = {
  id: 'tarpapel-pta-meeting',
  name: 'PTA Meeting Poster (2×2)',
  description:
    'A 410 × 584 mm PTA meeting poster on one page, printed as four A4 portrait sheets and glued: a school-hall ground under a centred cream card carrying PTA / MEETING and the association line, the date and room on a violet ribbon, the agenda on a white card, a handshake and a circle of chairs in the lower corners, and a violet two-line footer pairing the school with the meeting date and venue.',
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

    /* The hero card, across the top of the sheet: solid cream with a violet rule. */
    plate('hero-card', '#fbfaff', { x: 0.031, y: 0.022, w: 0.938, h: 0.278 }, { opacity: 0.97, radius: 34, stroke: { color: '#7c3aed', width: 10 } }),
    plate('hero-inner', 'transparent', { x: 0.045, y: 0.033, w: 0.91, h: 0.256 }, { opacity: 1, radius: 26, stroke: { color: '#ddd6fe', width: 4 } }),
    text('kicker', 'PARENT–TEACHER ASSOCIATION', { x: 0.08, y: 0.046, w: 0.84, h: 0.04 }, { fontSizePt: 13, color: '#4c1d95', spacing: 3 }),
    /* Tier 1 — PTA and MEETING are one lockup, both lines sized to fit the card in one line each. */
    wordart('title-pta', 'PTA', { x: 0.1, y: 0.086, w: 0.8, h: 0.092 }, 'champs-basa-blue', 188),
    wordart('title-meeting', 'MEETING', { x: 0.1, y: 0.174, w: 0.8, h: 0.09 }, 'cartoon-bubble-purple', 188),

    /* Tier 2 — when and where, on a ribbon that spans the sheet and covers the seam by design. */
    band('when-band', '#4c1d95', 0.335, 0.085, { x: 0.035, w: 0.93, radius: 10 }),
    text('when', '[Month] [Day], 2026  •  3:00 PM  •  School Library', { x: 0.055, y: 0.352, w: 0.89, h: 0.05 }, { fontSizePt: 16, color: '#ffffff' }),

    /* The middle zone: the agenda on a white card, with air around it. */
    plate('agenda-card', '#ffffff', { x: 0.09, y: 0.452, w: 0.82, h: 0.2 }, { opacity: 0.96, radius: 24, stroke: { color: '#c4b5fd', width: 6 } }),
    text('agenda-title', 'AGENDA', { x: 0.13, y: 0.468, w: 0.74, h: 0.036 }, { fontSizePt: 14, color: '#4c1d95', spacing: 4 }),
    text('agenda', '[Topic 1]  •  [Topic 2]\n[Topic 3]  •  Open forum\nQ3 General Assembly  •  All parents welcome', { x: 0.13, y: 0.512, w: 0.74, h: 0.125 }, { fontSizePt: 15, color: '#3b0764', weight: '600', font: 'Lato' }),

    /* The marks, grounded in the lower corners rather than stacked down one column. */
    art('handshake', `${SP}sp-sticker-pta-meeting-handshake-v1.webp`, { x: 0.045, y: 0.72, w: 0.2400, h: 0.2259 }, 'sticker'),
    art('chairs', `${SP}sp-sticker-pta-meeting-circle-chairs-v1.webp`, { x: 0.075, y: 0.80, w: 0.1500, h: 0.1412 }, 'sticker'),
    art('badge', `${SP}sp-badge-pta-meeting-partnership-star-v1.webp`, { x: 0.715, y: 0.72, w: 0.2400, h: 0.2259 }, 'sticker'),

    /* The footer pairs the school with the meeting date and venue. */
    ...portraitFooter(
      '#4c1d95',
      ['[School Name]  •  PTA Meeting', '[Date]  •  [Venue]'],
      ['#ede9fe', '#ddd6fe']
    ),
  ],

};

/* ------------------------------------------------------------------ *
 * 7. Pasko — 2 × 2 A4 portrait
 * ------------------------------------------------------------------ */

/**
 * December, and a whole pack — parol, belen, bibingka, caroling — sits in `public/` used by nothing.
 *
 * **The design is the nutrition poster's, for Christmas.** The parol courtyard as the ground, a cream
 * card across the top carrying MALIGAYANG / PASKO as one centred lockup, the Filipino greeting on a
 * deep-red ribbon, the belen as the focal subject in the middle with the caroling children beside it
 * and the bibingka below, and a red footer. The old version stacked everything in a left column of
 * 0.45 and let the greeting ribbon run out of its own card; the gift stack was the shared accent set's
 * Christmas piece, which is fine here and nowhere else.
 */
const PASKO: TarpapelTemplate = {
  id: 'tarpapel-pasko',
  name: 'Pasko Christmas Tarpapel (2×2)',
  description:
    'A 410 × 584 mm Christmas poster on one page, printed as four A4 portrait sheets and glued: a parol courtyard under a parol garland, a cream card across the top carrying MALIGAYANG / PASKO as one centred lockup, the Filipino greeting on a deep-red ribbon, the belen as the focal subject with the caroling children and bibingka beside it, and a red two-line footer pairing the school with the event date and venue.',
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
    art('garland', `${XM}frame-parol-garland-top.webp`, { x: 0, y: 0, w: 1.0000, h: 0.2544 }, 'frame'),

    /* The hero card: cream, a deep-red rule, an evergreen inner line. */
    plate('hero-card', '#fffaf5', { x: 0.031, y: 0.026, w: 0.938, h: 0.252 }, { opacity: 0.97, radius: 34, stroke: { color: '#b91c1c', width: 10 } }),
    plate('hero-inner', 'transparent', { x: 0.045, y: 0.036, w: 0.91, h: 0.232 }, { opacity: 1, radius: 26, stroke: { color: '#15803d', width: 4 } }),
    text('kicker', 'PASKO 2026  •  SIMBANG GABI', { x: 0.08, y: 0.05, w: 0.84, h: 0.04 }, { fontSizePt: 13, color: '#991b1b', spacing: 3 }),
    /* Tier 1 — MALIGAYANG over PASKO as one lockup, both fitted to the card in one line each. */
    wordart('title-maligayang', 'MALIGAYANG', { x: 0.075, y: 0.099, w: 0.85, h: 0.072 }, 'sticker-teal', 144),
    wordart('title-pasko', 'PASKO', { x: 0.09, y: 0.169, w: 0.82, h: 0.088 }, 'sticker-teal', 186),

    /* Tier 2 — the greeting, on a ribbon that spans the sheet and covers the seam by design. */
    band('greet-band', '#7f1d1d', 0.322, 0.078, { x: 0.035, w: 0.93, radius: 10 }),
    text('greeting', 'Maligayang Pasko at Manigong Bagong Taon!', { x: 0.055, y: 0.338, w: 0.89, h: 0.046 }, { fontSizePt: 15, color: '#fef3c7', font: 'Lora', weight: 'bold' }),

    /* The focal subject: the belen, centred, with the season's own pieces either side. */
    art('belen', `${XM}sticker-belen-nativity-lantern.webp`, { x: 0.26, y: 0.44, w: 0.4800, h: 0.2692 }, 'sticker'),
    art('caroling', `${XM}sticker-caroling-kids.webp`, { x: 0.035, y: 0.47, w: 0.2150, h: 0.1544 }, 'sticker'),
    art('parol', `${XM}sticker-parol-lantern.webp`, { x: 0.755, y: 0.46, w: 0.2001, h: 0.2200 }, 'sticker'),
    art('bibingka', `${XM}sticker-bibingka-puto-bumbong.webp`, { x: 0.775, y: 0.665, w: 0.2000, h: 0.0994 }, 'sticker'),

    /* Tier 3 — the school's line, on its own cream card under the belen. */
    plate('school-card', '#fffaf5', { x: 0.19, y: 0.75, w: 0.62, h: 0.115 }, { opacity: 0.95, radius: 22, stroke: { color: '#b91c1c', width: 6 } }),
    text('school', '[School Name]', { x: 0.215, y: 0.768, w: 0.57, h: 0.042 }, { fontSizePt: 19, color: '#7f1d1d' }),
    text('year', 'School Year 2026–2027', { x: 0.215, y: 0.808, w: 0.57, h: 0.036 }, { fontSizePt: 13, color: '#991b1b', weight: '600' }),

    ...portraitFooter(
      '#7f1d1d',
      ['[School Name]  •  Pasko Celebration', '[Date]  •  [Venue]'],
      ['#fef3c7', '#fecaca'],
      { size1: 13, size2: 13 }
    ),
  ],

};

/* ------------------------------------------------------------------ *
 * 8. School welcome — 2 × 2 A4 portrait
 * ------------------------------------------------------------------ */

/**
 * The welcome poster, on the gate the children actually walk through.
 *
 * **The design is the nutrition poster's, for the first day.** The school-gate ground, a cream card
 * across the top carrying WELCOME / STUDENTS! as one centred lockup, the Filipino welcome on a blue
 * ribbon, the children who are arriving as the focal subject with the school's own emblem medal
 * beside them, the blanks a school fills in on a clean white card, and a blue footer. The previous
 * version stacked everything in a left column and clipped "Maligayang pagdating, mag-aaral!" at the
 * card's edge; it also wore a Christmas gift stack and a gold star medal, neither of which belongs on
 * a school welcome.
 */
const WELCOME: TarpapelTemplate = {
  id: 'tarpapel-letter-welcome',
  name: 'School Welcome Tarpapel (2×2)',
  description:
    'A 410 × 584 mm welcome poster on one page, printed as four A4 portrait sheets and glued: a school-gate ground under star bunting, a cream card across the top carrying WELCOME / STUDENTS! as one centred lockup, the Filipino welcome on a blue ribbon, children arriving as the focal subject with the school emblem medal beside them, blanks for school, grade and adviser on a white card, and a blue footer for the school year and motto.',
  category: 'Tarpapel',
  packId: 'school-programs-v1',
  thumbnailColor: '#2563eb',
  thumbnailGradient: 'linear-gradient(135deg, #2563eb 0%, #38bdf8 55%, #fde047 100%)',
  tiling: { paper: 'A4', orientation: 'portrait', cols: 2, rows: 2, overlapMm: 10, cropMarks: true },
  canvas: { widthMm: 410, heightMm: 584 },
  background: '#eff6ff',
  layers: [
    wash('#dbeafe', '#eff6ff', 115),
    ground('gate', `${SP}sp-backdrop-buwan-ng-wika-school-entrance-v1.webp`, 0.92),
    art('bunting', `${SB}frame-bunting-stars.webp`, { x: 0.06, y: 0.004, w: 0.8800, h: 0.1520 }, 'sticker'),

    /* The hero card: cream, a blue rule, a gold inner line. */
    plate('hero-card', '#f8fbff', { x: 0.031, y: 0.048, w: 0.938, h: 0.242 }, { opacity: 0.97, radius: 34, stroke: { color: '#1d4ed8', width: 10 } }),
    plate('hero-inner', 'transparent', { x: 0.045, y: 0.058, w: 0.91, h: 0.222 }, { opacity: 1, radius: 26, stroke: { color: '#fde047', width: 4 } }),
    text('kicker', 'SCHOOL YEAR 2026–2027', { x: 0.08, y: 0.071, w: 0.84, h: 0.038 }, { fontSizePt: 13, color: '#1d4ed8', spacing: 3 }),
    /* Tier 1 — WELCOME over STUDENTS! as one lockup, each fitted to the card in one line. */
    wordart('title-welcome', 'WELCOME', { x: 0.09, y: 0.112, w: 0.82, h: 0.078 }, 'gradient-blue', 150),
    wordart('title-students', 'STUDENTS!', { x: 0.09, y: 0.182, w: 0.82, h: 0.078 }, 'gradient-blue', 150),

    /* Tier 2 — the welcome, on a ribbon that spans the sheet and covers the seam by design. */
    band('welcome-band', '#1d4ed8', 0.305, 0.082, { x: 0.035, w: 0.93, radius: 10 }),
    text('welcome-line', 'Maligayang pagdating, mag-aaral!', { x: 0.055, y: 0.32, w: 0.89, h: 0.05 }, { fontSizePt: 16, color: '#eff6ff', font: 'Lora', weight: 'bold' }),

    /*
     * The focal subject: the children coming in through the gate, the school's own emblem medal
     * beside them. A gold star medal on a welcome poster is the filler the skill rules out.
     */
    art('children', `${SB}story-clipart-child-playgroup-v1.webp`, { x: 0.28, y: 0.42, w: 0.4400, h: 0.1685 }, 'sticker'),
    art('emblem', `${SP}sp-badge-pta-meeting-welcome-medal-v1.webp`, { x: 0.04, y: 0.44, w: 0.2000, h: 0.2835 }, 'sticker'),
    art('books', `${SP}sp-sticker-pta-meeting-parent-teacher-books-v1.webp`, { x: 0.76, y: 0.44, w: 0.2000, h: 0.1883 }, 'sticker'),

    /* The blanks a school fills in, on one clean card under the children. */
    plate('blank-card', '#ffffff', { x: 0.09, y: 0.705, w: 0.82, h: 0.17 }, { opacity: 0.96, radius: 24, stroke: { color: '#bfdbfe', width: 6 } }),
    text('blanks', '[School Name]\n[Grade Level]  •  [Section]\nAdviser: [Teacher Name]', { x: 0.13, y: 0.72, w: 0.74, h: 0.14 }, { fontSizePt: 15, color: '#1e3a8a', weight: '600', font: 'Lato' }),

    ...portraitFooter(
      '#1d4ed8',
      ['DREAM BIG  •  WORK HARD  •  SHINE BRIGHT', 'School Year 2026–2027'],
      ['#eff6ff', '#bfdbfe'],
      { size1: 14, size2: 13, spacing1: 1.4 }
    ),
  ],

};

/* ------------------------------------------------------------------ *
 * 9. Celebration — 2 × 2 A4 portrait
 * ------------------------------------------------------------------ */

/**
 * The class celebration poster — the one a section makes for its own party.
 *
 * **The design is the nutrition poster's, for a party that is not Christmas.** A fiesta-plaza ground
 * under bright kiping garlands, a cream card across the top carrying HAPPY / BIRTHDAY! as one centred
 * lockup, the celebrant's name on a fiesta-pink ribbon, a handa table of fiesta pieces (kiping
 * chandelier, fruit bilao, drum) as the focal subject, the blanks on a clean white card, and a pink
 * footer. It used to wear a Christmas gift stack, a gold star medal and a gold laurel — three things
 * from two other occasions — over a photograph of the stage that belongs to the awards backdrop.
 */
const CELEBRATION: TarpapelTemplate = {
  id: 'tarpapel-a4-birthday',
  name: 'Celebration Tarpapel (2×2)',
  description:
    'A 410 × 584 mm class celebration poster on one page, printed as four A4 portrait sheets and glued: a fiesta-plaza ground under kiping garlands, a cream card across the top carrying HAPPY / BIRTHDAY! as one centred lockup, the celebrant on a fiesta-pink ribbon, a kiping chandelier, fruit bilao and drum as the focal subject, blanks for the celebrant, date and venue on a white card, and a pink two-line footer for the celebrant, host, event date and venue.',
  category: 'Tarpapel',
  packId: 'school-programs-v1',
  thumbnailColor: '#f43f5e',
  thumbnailGradient: 'linear-gradient(135deg, #f43f5e 0%, #fbbf24 55%, #fef3c7 100%)',
  tiling: { paper: 'A4', orientation: 'portrait', cols: 2, rows: 2, overlapMm: 10, cropMarks: true },
  canvas: { widthMm: 410, heightMm: 584 },
  background: '#fff1f2',
  layers: [
    wash('#ffe4e6', '#fef3c7', 130),
    ground('plaza', `${SB}bg-fiesta-plaza-wide.webp`, 0.9),
    art('bunting', `${SB}frame-bunting-stars.webp`, { x: 0.06, y: 0.0, w: 0.8800, h: 0.1520 }, 'sticker'),

    /* The hero card: cream, a fiesta-pink rule, a gold inner line. */
    plate('hero-card', '#fffafd', { x: 0.031, y: 0.042, w: 0.938, h: 0.238 }, { opacity: 0.97, radius: 34, stroke: { color: '#e11d48', width: 10 } }),
    plate('hero-inner', 'transparent', { x: 0.045, y: 0.052, w: 0.91, h: 0.218 }, { opacity: 1, radius: 26, stroke: { color: '#fbbf24', width: 4 } }),
    text('kicker', 'A DAY TO CELEBRATE', { x: 0.08, y: 0.064, w: 0.84, h: 0.036 }, { fontSizePt: 13, color: '#be123c', spacing: 3 }),
    /* Tier 1 — HAPPY over BIRTHDAY! as one lockup, each fitted to the card in one line. */
    wordart('title-happy', 'HAPPY', { x: 0.09, y: 0.104, w: 0.82, h: 0.078 }, 'comic-pop', 172),
    wordart('title-birthday', 'BIRTHDAY!', { x: 0.09, y: 0.179, w: 0.82, h: 0.078 }, 'comic-pop', 172),

    /* Tier 2 — who the party is for, on a ribbon across the sheet. */
    band('name-band', '#e11d48', 0.298, 0.082, { x: 0.035, w: 0.93, radius: 10 }),
    text('honoree', '[Celebrant Name]', { x: 0.055, y: 0.313, w: 0.89, h: 0.05 }, { fontSizePt: 19, color: '#fff1f2' }),

    /* The focal subject: the handa, the way a Filipino party actually looks. */
    art('kiping', `${SB}sticker-pahiyas-kiping-chandelier.webp`, { x: 0.33, y: 0.4, w: 0.3400, h: 0.2903 }, 'sticker'),
    art('bilao', `${SB}sticker-lechon-fruit-bilao.webp`, { x: 0.04, y: 0.46, w: 0.2350, h: 0.1278 }, 'sticker'),
    art('drum', `${SB}sticker-fiesta-drum-lyre.webp`, { x: 0.735, y: 0.46, w: 0.2250, h: 0.1458 }, 'sticker'),

    /* Tier 3 — when and where, on one clean white card. */
    plate('detail-card', '#ffffff', { x: 0.09, y: 0.685, w: 0.82, h: 0.18 }, { opacity: 0.96, radius: 24, stroke: { color: '#fecdd3', width: 6 } }),
    text('details', '[Date]  •  [Time]\n[Venue]  •  [Grade Level] – [Section]\nHosted by the class adviser', { x: 0.13, y: 0.705, w: 0.74, h: 0.142 }, { fontSizePt: 15, color: '#9f1239', weight: '600', font: 'Lato' }),

    ...portraitFooter(
      '#be123c',
      ['Celebrant: [Name]  •  Hosted by [Class/Teacher]', '[Date]  •  [Venue]'],
      ['#fff1f2', '#fecdd3'],
      { size1: 13, size2: 13 }
    ),
  ],

};

/* ------------------------------------------------------------------ *
 * 10. Pep rally — 2 × 2 A4 portrait
 * ------------------------------------------------------------------ */

/**
 * Intramurals week: the poster the crowd holds up on the bleachers.
 *
 * **The design is the nutrition poster's, in school colours.** The outdoor assembly ground as the
 * ground, a gold-framed navy card across the top carrying GO TIGERS! and CHAMPIONS as one lockup,
 * the cheer on a burnt-orange ribbon, the trophy and the team's own drum as the focal subject, the
 * roster on a clean navy card, and a navy footer. The old version was six separate boxes stacked down
 * a 0.44 column with six different type treatments; it also pasted a Buwan ng Wika school gate onto a
 * sports poster — the "unrelated mini-photo" the skill rules out by name.
 */
const PEP_RALLY: TarpapelTemplate = {
  id: 'tarpapel-legal-pep',
  name: 'Sports & Pep Rally Tarpapel (2×2)',
  description:
    'A 410 × 584 mm pep-rally poster on one page, printed as four A4 portrait sheets and glued: the school assembly ground under the flag, a navy card with a gold rule carrying GO TIGERS! / CHAMPIONS as one centred lockup, the cheer on a burnt-orange ribbon, a gold trophy and the team drum as the focal subject, the roster on a navy card, and a year-round footer with a team motto and school year.',
  category: 'Tarpapel',
  packId: 'school-programs-v1',
  thumbnailColor: '#ea580c',
  thumbnailGradient: 'linear-gradient(135deg, #0f172a 0%, #ea580c 60%, #facc15 100%)',
  tiling: { paper: 'A4', orientation: 'portrait', cols: 2, rows: 2, overlapMm: 10, cropMarks: true },
  canvas: { widthMm: 410, heightMm: 584 },
  background: '#0f172a',
  layers: [
    wash('#0f172a', '#43220a', 150),
    ground('grounds', `${SP}sp-backdrop-pta-meeting-outdoor-assembly-v1.webp`, 0.42),

    /* The hero card: navy with a gold rule, because gold type needs a dark calm ground. */
    plate('hero-card', '#101a30', { x: 0.031, y: 0.022, w: 0.938, h: 0.264 }, { opacity: 0.96, radius: 34, stroke: { color: '#facc15', width: 10 } }),
    plate('hero-inner', 'transparent', { x: 0.045, y: 0.033, w: 0.91, h: 0.242 }, { opacity: 1, radius: 26, stroke: { color: '#ea580c', width: 4 } }),
    text('kicker', 'INTRAMURALS', { x: 0.08, y: 0.046, w: 0.84, h: 0.038 }, { fontSizePt: 13, color: '#fdba74', spacing: 3 }),
    /* Tier 1 — the cheer, loudest thing on the wall; no event year keeps this display reusable. */
    wordart('title-go', 'GO TIGERS!', { x: 0.09, y: 0.086, w: 0.82, h: 0.09 }, 'fire', 150),
    wordart('title-champions', 'CHAMPIONS', { x: 0.09, y: 0.157, w: 0.82, h: 0.072 }, 'trophy-gold', 92),

    /* Tier 2 — the chant, on a ribbon that spans the sheet and covers the seam by design. */
    band('cheer-band', '#ea580c', 0.318, 0.082, { x: 0.035, w: 0.93, radius: 10 }),
    text('cheer', 'LET’S GO, TIGERS!  HOO-AH!', { x: 0.055, y: 0.333, w: 0.89, h: 0.05 }, { fontSizePt: 17, color: '#fff7ed', spacing: 1.5 }),

    /* The focal subject: the trophy the team is playing for, and its own drum beside it. */
    art('trophy', TROPHY, { x: 0.33, y: 0.42, w: 0.3200, h: 0.3556 }, 'sticker'),
    art('drum', `${SB}sticker-fiesta-drum-lyre.webp`, { x: 0.045, y: 0.45, w: 0.2200, h: 0.1425 }, 'sticker'),
    art('medal', `${SB}badge-star-medal.webp`, { x: 0.755, y: 0.45, w: 0.2000, h: 0.2835 }, 'sticker'),

    /* Tier 3 — the roster, on a navy card with a gold hairline. */
    plate('roster-card', '#101a30', { x: 0.09, y: 0.695, w: 0.82, h: 0.17 }, { opacity: 0.94, radius: 24, stroke: { color: '#facc15', width: 6 } }),
    text('roster', 'TEAM ROSTER\n[Player 1]  •  [Player 2]  •  [Player 3]\nCoach: [Name]', { x: 0.13, y: 0.715, w: 0.74, h: 0.13 }, { fontSizePt: 15, color: '#fef9c3', weight: '600', font: 'Lato' }),

    ...portraitFooter(
      '#7c2d12',
      ['GO TIGERS  •  PLAY WITH HEART', 'School Year 2026–2027'],
      ['#fed7aa', '#fdba74'],
      { size1: 14, size2: 13 }
    ),
  ],

};

/* ------------------------------------------------------------------ *
 * 11. Dive Into Reading banner — 3 × 2 A4 landscape
 * ------------------------------------------------------------------ */

/**
 * A year-round reading-corner banner: an open seabed arch, the headline held on a bright reef sign,
 * aquatic readers on the outer thirds, and editable class/adviser credit with the school year.
 *
 * The signboard is continuous across both vertical glue strips, so the title is never printed over bare
 * glue. The title itself stays above the horizontal middle glue strip; the character bases begin below it.
 */
const DIVE_INTO_READING_BANNER: TarpapelTemplate = {
  id: 'tarpapel-dive-into-reading',
  name: 'Dive Into Reading Banner (3×2)',
  description:
    'An 871 × 410 mm underwater reading-corner banner on one page, printed as six A4 landscape sheets and glued: a sunlit reef arch framed by a pearl-and-shell canopy and coral seabed, DIVE INTO / READING on a wide bright signboard backing the vertical glue strips while the title stays above the horizontal middle glue strip, a scuba reader and reading turtle grounded on the seabed with a book-whale and manta ray above, and a two-line footer for grade, adviser and school year.',
  category: 'Tarpapel',
  packId: 'champs-underwater-v1',
  thumbnailColor: '#0284c7',
  thumbnailGradient: 'linear-gradient(135deg, #38bdf8 0%, #0284c7 50%, #f472b6 100%)',
  tiling: { paper: 'A4', orientation: 'landscape', cols: 3, rows: 2, overlapMm: 10, cropMarks: true },
  canvas: { widthMm: 871, heightMm: 410 },
  background: '#e0f7fa',
  layers: [
    ground('seabed-bg', `${UW}bg-seabed-reading-arch-wide.webp`, 0.96),
    art('ocean-canopy', `${UW}frame-ocean-top.webp`, { x: 0.1200, y: 0.0000, w: 0.7600, h: 0.4982 }, 'frame'),
    art('coral-floor', `${UW}frame-coral-bottom.webp`, { x: 0.0000, y: 0.5311, w: 1.0000, h: 0.4689 }, 'frame'),

    /* Small bookish sea-life marks flank, rather than crowd, the headline. */
    art('book-whale', `${UW}sticker-book-whale.webp`, { x: 0.0750, y: 0.1800, w: 0.0838, h: 0.2200 }, 'sticker'),
    art('manta-ray', `${UW}sticker-manta-ray-magic.webp`, { x: 0.7950, y: 0.1900, w: 0.1316, h: 0.2100 }, 'sticker'),

    /* The bright plaque is the calm, seam-bridging ground for the title. */
    plate(
      'title-board',
      '#f0fdff',
      { x: 0.1900, y: 0.0550, w: 0.6200, h: 0.4300 },
      { opacity: 0.98, radius: 30, stroke: { color: '#075985', width: 10 } }
    ),
    /* The words stay above the horizontal seam; the signboard safely bridges the vertical glue strips. */
    wordart('title-dive', 'DIVE INTO', { x: 0.2900, y: 0.0850, w: 0.4200, h: 0.2000 }, 'cartoon-bubble-blue', 180),
    wordart('title-reading', 'READING', { x: 0.2900, y: 0.2450, w: 0.4200, h: 0.2000 }, 'cartoon-bubble-pink', 180),

    /* The two readers ground the lower corners above the ready-to-edit footer. */
    art('scuba-kid', `${UW}sticker-scuba-kid-reader.webp`, { x: 0.0450, y: 0.5100, w: 0.2148, h: 0.3900 }, 'sticker'),
    art('reading-turtle', `${UW}sticker-reading-turtle.webp`, { x: 0.7850, y: 0.4900, w: 0.1701, h: 0.4100 }, 'sticker'),

    ...bannerFooterPair(
      '#075985',
      '#ecfeff',
      [
        'Grade & Section: [Grade & Section]  •  Adviser: [Teacher Name]',
        'School Year 2026–2027',
      ],
      { size: 13 }
    ),
  ],
};

/**
 * Assembled in reading order: the five banner-scale posters, then the six notice-board ones. The ids
 * are the catalogue's own — the first four shipped before this file existed and must not move.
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
  DIVE_INTO_READING_BANNER,
];

/** Exported for the gate, so it can recompute the bands rather than trust the comments above. */
export const TARPAPEL_GRIDS = G;
