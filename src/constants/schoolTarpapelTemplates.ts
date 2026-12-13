/**
 * Tarpapel posters for a Philippine school year — laid out for the glue.
 *
 * **Why this file exists.** All posters here are laid out at **assembled size** on the sheet grid,
 * and every one of them is checked against the real seam geometry by `npm run check:tarpapel`.
 *
 * **The seam rule.** The printer duplicates a glue strip along every cut, so bare text on a seam
 * arrives twice, offset. Text stays clear of the glue bands unless backed by a continuous plate or
 * full-width footer bar spanning the seam. `seamBands()` derives the bands from the sheet size and
 * overlap, and `check:tarpapel` verifies the printed geometry.
 */

import type { TarpapelTemplate, TarpapelLayer } from './champsTarpapel';

const MM = 3.7795275591;
const mm = (v: number) => Math.round(v * MM);

/* The asset packs a school tarpapel draws from. */
const SP = './asset-packs/school-programs-v1/full/';
const SB = './asset-packs/storybook-reading-v1/full/';
const XM = './asset-packs/champs-christmas-v1/full/';
const UW = './asset-packs/champs-underwater-v1/full/';

/** Shared trophy illustration for the stage and pep-rally posters. */
const TROPHY = `${SB}sticker-bamboo-trophy-cup.webp`;

/* ------------------------------------------------------------------ *
 * Paper and seams
 * ------------------------------------------------------------------ */

const SHEET = {
  landscape: { width: mm(297), height: mm(210) },
  portrait: { width: mm(210), height: mm(297) },
};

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

const plate = (id: string, fill: string, box: Box, extra: Partial<ShapeLayer> = {}): TarpapelLayer => ({
  id,
  type: 'shape',
  fill,
  radius: 18,
  opacity: 0.94,
  ...box,
  ...extra,
});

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

const BUWAN_NG_WIKA: TarpapelTemplate = {
  id: 'tarpapel-buwan-ng-wika',
  name: 'Buwan ng Wika Tarpapel (3×2)',
  description:
    'An 871 × 410 mm Buwan ng Wika banner on one page, printed as six A4 landscape sheets and glued: a painted school-gate ground, a warm cream signboard framed in maroon and gold carrying WIKA / AT KULTURA / PAMBANSANG BUWAN NG WIKA 2026 as one centred lockup, banderitas garlands at the top corners of the board, a sampaguita rosette and sun medallion grounded in the outer thirds, and an institutional footer line.',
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

    /* Warm ivory signboard framed in deep maroon and gold so the coral sticker title pops cleanly. */
    plate('sign', '#fff9ec', { x: 0.172, y: 0.030, w: 0.656, h: 0.660 }, { opacity: 0.97, radius: 26, stroke: { color: '#7f1d1d', width: 9 } }),
    plate('sign-inner', 'transparent', { x: 0.184, y: 0.042, w: 0.632, h: 0.636 }, { opacity: 1, radius: 18, stroke: { color: '#d97706', width: 4 } }),

    /* Banderitas garlands framing the top corners of the signboard (1455 × 736 -> exact h = 0.1558 at w = 0.1450). */
    art('banderitas-l', `${SP}sp-sticker-buwan-ng-wika-banderitas-v1.webp`, { x: 0.1620, y: 0.0160, w: 0.1450, h: 0.1558 }, 'sticker'),
    art('banderitas-r', `${SP}sp-sticker-buwan-ng-wika-banderitas-v1.webp`, { x: 0.6930, y: 0.0160, w: 0.1450, h: 0.1558 }, 'sticker'),

    /* Centred hero lockup — separated cleanly so WIKA and AT KULTURA never touch. */
    wordart('title-wika', 'WIKA', { x: 0.212, y: 0.056, w: 0.576, h: 0.325 }, 'sticker-coral', 430),
    wordart('title-kultura', 'AT KULTURA', { x: 0.212, y: 0.405, w: 0.576, h: 0.125 }, 'sticker-coral', 128),

    /* Maroon observance ribbon with balanced padding inside the bottom of the plaque. */
    band('kicker-band', '#7f1d1d', 0.562, 0.090, { x: 0.212, w: 0.576, radius: 10 }),
    text('kicker', 'PAMBANSANG BUWAN NG WIKA  •  2026', { x: 0.224, y: 0.578, w: 0.552, h: 0.058 }, { fontSizePt: 23, color: '#fef3c7', spacing: 2 }),

    /* Cultural emblems grounded in the outer thirds (720 × 1454 medallion, 895 × 1200 rosette). */
    art('rosette', `${SP}sp-badge-buwan-ng-wika-sampaguita-rosette-v1.webp`, { x: 0.0375, y: 0.6950, w: 0.0750, h: 0.2136 }, 'sticker'),
    art('medallion', `${SP}sp-badge-buwan-ng-wika-sun-medallion-v1.webp`, { x: 0.8125, y: 0.6140, w: 0.0700, h: 0.3003 }, 'sticker'),

    ...bannerFooterLine(
      '#7f1d1d',
      '#fef3c7',
      '[School Name]  •  Schools Division of [Division]  •  School Year 2026–2027',
      { size: 13 }
    ),
  ],
};

/* ------------------------------------------------------------------ *
 * 2. Reading corner banner — 3 × 2 A4 landscape (871 × 410 mm)
 * ------------------------------------------------------------------ */

const READING_BANNER: TarpapelTemplate = {
  id: 'tarpapel-reading-corner',
  name: 'Reading Corner Banner (3×2)',
  description:
    'An 871 × 410 mm reading-corner banner on one page, printed as six A4 landscape sheets and glued: a storybook valley under a leaf canopy, a cream board across the middle carrying READING / CORNER / Basa na! • Read, Learn, Grow as one centred lockup, two children reading in the outer thirds with an owl grounded beside them, and a two-line classroom footer.',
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

    /* Cream signboard framed in teal and warm gold, sized to give all three text tiers breathing room. */
    plate('board', '#fffaf0', { x: 0.210, y: 0.045, w: 0.580, h: 0.595 }, { opacity: 0.97, radius: 30, stroke: { color: '#0e7490', width: 9 } }),
    plate('board-inner', 'transparent', { x: 0.223, y: 0.057, w: 0.554, h: 0.571 }, { opacity: 1, radius: 22, stroke: { color: '#f59e0b', width: 4 } }),

    /* Separated title lockup — READING ends at 0.250, CORNER sits at 0.272–0.397, ribbon starts at 0.432. */
    wordart('title-reading', 'READING', { x: 0.235, y: 0.075, w: 0.530, h: 0.175 }, 'cartoon-bubble-blue', 228),
    wordart('title-corner', 'CORNER', { x: 0.235, y: 0.272, w: 0.530, h: 0.125 }, 'cartoon-bubble-pink', 148),
    band('tagline-band', '#0e7490', 0.432, 0.082, { x: 0.268, w: 0.464, radius: 10 }),
    text('tagline', 'Basa na!  •  Read, Learn, Grow', { x: 0.280, y: 0.451, w: 0.440, h: 0.044 }, { fontSizePt: 15, color: '#ecfeff', font: 'Lora', weight: 'bold' }),
    text('shelf-note', 'Books for every reader, every day', { x: 0.250, y: 0.542, w: 0.500, h: 0.044 }, { fontSizePt: 14, color: '#0f766e', weight: '600' }),

    /* Readers grounded in the outer thirds, plus owl (614 × 667) grounded on the left grass beside the boy. */
    art('reader-boy', `${SB}sticker-cartoon-boy-reading.webp`, { x: 0.042, y: 0.470, w: 0.1199, h: 0.4200 }, 'sticker'),
    art('owl', `${SB}sticker-reading-owl.webp`, { x: 0.165, y: 0.695, w: 0.0720, h: 0.1662 }, 'sticker'),
    art('reader-girl', `${SB}sticker-cartoon-girl-reading.webp`, { x: 0.835, y: 0.470, w: 0.1203, h: 0.4200 }, 'sticker'),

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

const GRADUATION_BACKDROP: TarpapelTemplate = {
  id: 'tarpapel-graduation-backdrop',
  name: 'Graduation & Recognition Backdrop (3×2)',
  description:
    'An 871 × 410 mm graduation stage backdrop on one page, printed as six A4 landscape sheets and glued: a deep-navy night field with a soft star wash, symmetric laurel medals and gold wreaths in the outer thirds, RECOGNITION / DAY as one centred gold lockup on a navy plaque, a line honouring excellence and service, and a gold institutional footer line.',
  category: 'Tarpapel',
  packId: 'school-programs-v1',
  thumbnailColor: '#1e3a8a',
  thumbnailGradient: 'linear-gradient(135deg, #0b1027 0%, #1e3a8a 55%, #fbbf24 100%)',
  tiling: { paper: 'A4', orientation: 'landscape', cols: 3, rows: 2, overlapMm: 10, cropMarks: true },
  canvas: { widthMm: 871, heightMm: 410 },
  background: '#0b1027',
  layers: [
    wash('#0b1027', '#1e3a8a', 115),
    ground('night', `${SB}bg-starlit-night.webp`, 0.34),

    /* Deep-navy plaque with gold outer frame and royal-blue inner hairline. */
    plate('title-plate', '#0b1027', { x: 0.212, y: 0.100, w: 0.576, h: 0.550 }, { opacity: 0.94, radius: 26, stroke: { color: '#fbbf24', width: 8 } }),
    plate('title-inner', 'transparent', { x: 0.224, y: 0.112, w: 0.552, h: 0.526 }, { opacity: 1, radius: 18, stroke: { color: '#1e3a8a', width: 4 } }),

    /* Separated gold lockup — RECOGNITION (0.135–0.290) and DAY (0.308–0.433). */
    wordart('title-recognition', 'RECOGNITION', { x: 0.230, y: 0.135, w: 0.540, h: 0.155 }, 'trophy-gold', 176),
    wordart('title-day', 'DAY', { x: 0.240, y: 0.308, w: 0.520, h: 0.125 }, 'trophy-gold', 228),

    band('honour-band', '#fbbf24', 0.462, 0.088, { x: 0.257, w: 0.486, radius: 8 }),
    text('honorees', 'HONORING EXCELLENCE, LEADERSHIP & SERVICE', { x: 0.268, y: 0.478, w: 0.464, h: 0.042 }, { fontSizePt: 14, color: '#0b1027', spacing: 1.6 }),
    text('kicker', 'CULMINATION  •  SCHOOL YEAR 2026–2027', { x: 0.235, y: 0.568, w: 0.530, h: 0.042 }, { fontSizePt: 15, color: '#fde68a', spacing: 2 }),

    /* Mirror-symmetric medals and gold laurel wreaths in the outer thirds. */
    art('seal', `${SP}sp-badge-faculty-meeting-laurel-star-v1.webp`, { x: 0.0520, y: 0.180, w: 0.0606, h: 0.2600 }, 'sticker'),
    art('medal', `${SP}sp-badge-faculty-meeting-open-book-medal-v1.webp`, { x: 0.8874, y: 0.180, w: 0.0606, h: 0.2600 }, 'sticker'),
    art('laurel-l', `${SB}sticker-gold-laurel.webp`, { x: 0.0580, y: 0.530, w: 0.1239, h: 0.2400 }, 'sticker'),
    art('laurel-r', `${SB}sticker-gold-laurel.webp`, { x: 0.8181, y: 0.530, w: 0.1239, h: 0.2400 }, 'sticker'),

    ...bannerFooterLine(
      '#fbbf24',
      '#0b1027',
      '[School Name]  •  Schools Division of [Division]  •  Class of 2026',
      { size: 13 }
    ),
  ],
};

/* ------------------------------------------------------------------ *
 * 4. Grand stage backdrop — 3 × 2 A4 landscape (871 × 410 mm)
 * ------------------------------------------------------------------ */

const STAGE_BACKDROP: TarpapelTemplate = {
  id: 'tarpapel-tabloid-stage',
  name: 'Grand Stage Backdrop (3×2 Tarpapel)',
  description:
    'An 871 × 410 mm awards-night stage backdrop on one page, printed as six A4 landscape sheets and glued: a deep-violet field with the programme stage behind the lettering, RECOGNITION / & AWARDS GALA as one centred lockup under an annual-programme credit line on a violet plate, the honour line on a gold band, symmetric gold trophies in the outer thirds, and a one-line institutional footer.',
  category: 'Tarpapel',
  packId: 'school-programs-v1',
  thumbnailColor: '#7c3aed',
  thumbnailGradient: 'linear-gradient(135deg, #312e81 0%, #7c3aed 55%, #ec4899 100%)',
  tiling: { paper: 'A4', orientation: 'landscape', cols: 3, rows: 2, overlapMm: 10, cropMarks: true },
  canvas: { widthMm: 871, heightMm: 410 },
  background: '#2b1a63',
  layers: [
    wash('#211047', '#5b21b6', 120),
    ground('stage', `${SP}backdrop-school-program-stage.webp`, 0.32),

    /* Taller deep-violet plaque with gold frame so RECOGNITION and & AWARDS GALA sit cleanly separated. */
    plate('title-plate', '#1c0f42', { x: 0.196, y: 0.055, w: 0.608, h: 0.515 }, { opacity: 0.95, radius: 26, stroke: { color: '#fbbf24', width: 8 } }),
    plate('title-inner', 'transparent', { x: 0.210, y: 0.068, w: 0.580, h: 0.489 }, { opacity: 1, radius: 18, stroke: { color: '#7c3aed', width: 4 } }),

    text('kicker', 'ANNUAL RECOGNITION PROGRAMME  •  2026', { x: 0.222, y: 0.088, w: 0.556, h: 0.038 }, { fontSizePt: 14, color: '#fbbf24', spacing: 3 }),
    wordart('title-recognition', 'RECOGNITION', { x: 0.215, y: 0.145, w: 0.570, h: 0.145 }, 'trophy-gold', 172),
    wordart('title-gala', '& AWARDS GALA', { x: 0.215, y: 0.308, w: 0.570, h: 0.105 }, 'obsidian-gold', 112),

    band('year-band', '#fbbf24', 0.438, 0.088, { x: 0.270, w: 0.460, radius: 8 }),
    text('sub', 'HONORING EXCELLENCE & CREATIVE SPIRIT', { x: 0.285, y: 0.453, w: 0.430, h: 0.058 }, { fontSizePt: 13, color: '#1c0f42', spacing: 1.4 }),

    /* Mirror-symmetric trophies in the outer thirds (641 × 1024 -> exact h = 0.3200 at w = 0.0943). */
    art('trophy-l', TROPHY, { x: 0.0550, y: 0.490, w: 0.0943, h: 0.3200 }, 'sticker'),
    art('trophy-r', TROPHY, { x: 0.8507, y: 0.490, w: 0.0943, h: 0.3200 }, 'sticker'),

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
 * ------------------------------------------------------------------ */

const NUTRITION_MONTH: TarpapelTemplate = {
  id: 'tarpapel-nutrition-month',
  name: 'Nutrition Month Tarpapel (2×2)',
  description:
    'A 410 × 584 mm Nutrition Month poster on one page, printed as four A4 portrait sheets and glued: a school-garden ground, a cream masthead card carrying JULY 2026 / NUTRITION / MONTH as one measured lockup, the year’s theme on a forest ribbon, the healthy plate as a centred focal subject with a fruit basket and seedling beside it, GO • GROW • GLOW on a scarlet ribbon, and a two-line footer.',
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

    plate('hero-card', '#f7fdf4', { x: 0.031, y: 0.012, w: 0.938, h: 0.324 }, { opacity: 0.97, radius: 34, stroke: { color: '#15803d', width: 10 } }),
    plate('hero-inner', 'transparent', { x: 0.045, y: 0.023, w: 0.910, h: 0.302 }, { opacity: 1, radius: 26, stroke: { color: '#bbf7d0', width: 4 } }),

    text('kicker', 'JULY 2026  •  NATIONAL NUTRITION MONTH', { x: 0.08, y: 0.0340, w: 0.84, h: 0.0420 }, { fontSizePt: 15, color: '#166534', spacing: 3 }),
    wordart('title-nutrition', 'NUTRITION', { x: 0.1, y: 0.1030, w: 0.8, h: 0.0730 }, 'eco-champion', 140),
    wordart('title-month', 'MONTH', { x: 0.1, y: 0.1760, w: 0.8, h: 0.1380 }, 'eco-champion', 225),

    band('theme-band', '#14532d', 0.3480, 0.0740, { x: 0.035, w: 0.93, radius: 10 }),
    text('theme', 'Healthy Diet, Gawing Habit — for Life!', { x: 0.055, y: 0.3634, w: 0.89, h: 0.0432 }, { fontSizePt: 14, color: '#f0fdf4', font: 'Lora', weight: 'bold' }),

    art('plate', `${SP}sp-sticker-nutrition-month-healthy-plate-v1.webp`, { x: 0.2215, y: 0.3445, w: 0.5430, h: 0.5110 }, 'sticker'),
    art('basket', `${SP}sp-sticker-nutrition-month-fruit-basket-v1.webp`, { x: 0.0450, y: 0.4870, w: 0.2250, h: 0.2117 }, 'sticker'),
    art('seedling', `${SP}sp-sticker-nutrition-month-seedling-watering-can-v1.webp`, { x: 0.7410, y: 0.4830, w: 0.2430, h: 0.2287 }, 'sticker'),

    band('slogan-ribbon', '#b91c1c', 0.8200, 0.0600, { x: 0.160, w: 0.68, radius: 12 }),
    text('slogan', 'GO  •  GROW  •  GLOW', { x: 0.19, y: 0.8310, w: 0.62, h: 0.0380 }, { fontSizePt: 15, color: '#fff7ed', spacing: 3 }),

    ...portraitFooter(
      '#14532d',
      ['[School Name]  •  Nutrition Month', '[Date]  •  [Venue]'],
      ['#dcfce7', '#bbf7d0']
    ),
  ],
};

/* ------------------------------------------------------------------ *
 * 6. PTA meeting — 2 × 2 A4 portrait (410 × 584 mm)
 * ------------------------------------------------------------------ */

const PTA_MEETING: TarpapelTemplate = {
  id: 'tarpapel-pta-meeting',
  name: 'PTA Meeting Poster (2×2)',
  description:
    'A 410 × 584 mm PTA meeting poster on one page, printed as four A4 portrait sheets and glued: a school-hall ground under a centred cream card carrying PARENT–TEACHER ASSOCIATION / PTA / MEETING, the date and room on a violet ribbon, the agenda on a white card, a balanced trio of partnership illustrations grounded above the footer, and a violet two-line footer.',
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

    /* Expanded slightly so PTA and MEETING sit cleanly separated inside the card. */
    plate('hero-card', '#fbfaff', { x: 0.031, y: 0.018, w: 0.938, h: 0.296 }, { opacity: 0.97, radius: 34, stroke: { color: '#7c3aed', width: 10 } }),
    plate('hero-inner', 'transparent', { x: 0.045, y: 0.029, w: 0.910, h: 0.274 }, { opacity: 1, radius: 26, stroke: { color: '#ddd6fe', width: 4 } }),
    text('kicker', 'PARENT–TEACHER ASSOCIATION', { x: 0.08, y: 0.040, w: 0.84, h: 0.038 }, { fontSizePt: 13, color: '#4c1d95', spacing: 3 }),
    wordart('title-pta', 'PTA', { x: 0.10, y: 0.084, w: 0.80, h: 0.098 }, 'champs-basa-blue', 176),
    wordart('title-meeting', 'MEETING', { x: 0.10, y: 0.194, w: 0.80, h: 0.098 }, 'cartoon-bubble-purple', 166),

    /* Date & room ribbon with clean separation below the hero card. */
    band('when-band', '#4c1d95', 0.332, 0.082, { x: 0.035, w: 0.93, radius: 10 }),
    text('when', '[Month] [Day], 2026  •  3:00 PM  •  School Library', { x: 0.055, y: 0.348, w: 0.89, h: 0.050 }, { fontSizePt: 15, color: '#ffffff' }),

    /* Agenda card in the middle zone. */
    plate('agenda-card', '#ffffff', { x: 0.09, y: 0.436, w: 0.82, h: 0.205 }, { opacity: 0.96, radius: 24, stroke: { color: '#c4b5fd', width: 6 } }),
    text('agenda-title', 'AGENDA', { x: 0.13, y: 0.452, w: 0.74, h: 0.036 }, { fontSizePt: 14, color: '#4c1d95', spacing: 4 }),
    text('agenda', '[Topic 1]  •  [Topic 2]\n[Topic 3]  •  Open forum\nQ3 General Assembly  •  All parents welcome', { x: 0.13, y: 0.496, w: 0.74, h: 0.128 }, { fontSizePt: 15, color: '#3b0764', weight: '600', font: 'Lato' }),

    /* Balanced trio grounded cleanly above the footer bar (895 × 1200 -> exact h = 0.2165 at w = 0.2300, 0.2306 at w = 0.2450). */
    art('handshake', `${SP}sp-sticker-pta-meeting-handshake-v1.webp`, { x: 0.055, y: 0.662, w: 0.2300, h: 0.2165 }, 'sticker'),
    art('chat', `${SP}sp-sticker-pta-meeting-parent-teacher-chat-v1.webp`, { x: 0.3775, y: 0.648, w: 0.2450, h: 0.2306 }, 'sticker'),
    art('badge', `${SP}sp-badge-pta-meeting-partnership-star-v1.webp`, { x: 0.715, y: 0.662, w: 0.2300, h: 0.2165 }, 'sticker'),

    ...portraitFooter(
      '#4c1d95',
      ['[School Name]  •  PTA Meeting', '[Date]  •  [Venue]'],
      ['#ede9fe', '#ddd6fe']
    ),
  ],
};

/* ------------------------------------------------------------------ *
 * 7. Pasko — 2 × 2 A4 portrait (410 × 584 mm)
 * ------------------------------------------------------------------ */

const PASKO: TarpapelTemplate = {
  id: 'tarpapel-pasko',
  name: 'Pasko Christmas Tarpapel (2×2)',
  description:
    'A 410 × 584 mm Christmas poster on one page, printed as four A4 portrait sheets and glued: a parol courtyard under a parol garland, a cream card across the top carrying MALIGAYANG / PASKO as one centred lockup, the Filipino greeting on a deep-red ribbon, the belen as the focal subject with caroling children, parol and bibingka beside it, an event-details card below, and a red institutional footer.',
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

    plate('hero-card', '#fffaf5', { x: 0.031, y: 0.024, w: 0.938, h: 0.264 }, { opacity: 0.97, radius: 34, stroke: { color: '#b91c1c', width: 10 } }),
    plate('hero-inner', 'transparent', { x: 0.045, y: 0.034, w: 0.910, h: 0.244 }, { opacity: 1, radius: 26, stroke: { color: '#15803d', width: 4 } }),
    text('kicker', 'PASKO 2026  •  SIMBANG GABI', { x: 0.08, y: 0.048, w: 0.84, h: 0.038 }, { fontSizePt: 13, color: '#991b1b', spacing: 3 }),
    wordart('title-maligayang', 'MALIGAYANG', { x: 0.075, y: 0.095, w: 0.85, h: 0.072 }, 'sticker-teal', 142),
    wordart('title-pasko', 'PASKO', { x: 0.09, y: 0.178, w: 0.82, h: 0.088 }, 'sticker-teal', 184),

    band('greet-band', '#7f1d1d', 0.318, 0.078, { x: 0.035, w: 0.93, radius: 10 }),
    text('greeting', 'Maligayang Pasko at Manigong Bagong Taon!', { x: 0.055, y: 0.334, w: 0.89, h: 0.046 }, { fontSizePt: 15, color: '#fef3c7', font: 'Lora', weight: 'bold' }),

    art('belen', `${XM}sticker-belen-nativity-lantern.webp`, { x: 0.26, y: 0.435, w: 0.4800, h: 0.2692 }, 'sticker'),
    art('caroling', `${XM}sticker-caroling-kids.webp`, { x: 0.035, y: 0.465, w: 0.2150, h: 0.1544 }, 'sticker'),
    art('parol', `${XM}sticker-parol-lantern.webp`, { x: 0.755, y: 0.455, w: 0.2001, h: 0.2200 }, 'sticker'),
    art('bibingka', `${XM}sticker-bibingka-puto-bumbong.webp`, { x: 0.775, y: 0.660, w: 0.2000, h: 0.0994 }, 'sticker'),

    /* Event schedule card below the Belen so the school name isn't duplicated above the footer. */
    plate('event-card', '#fffaf5', { x: 0.16, y: 0.742, w: 0.68, h: 0.124 }, { opacity: 0.95, radius: 22, stroke: { color: '#b91c1c', width: 6 } }),
    text('event-when', '[Date]  •  [Time]', { x: 0.19, y: 0.760, w: 0.62, h: 0.042 }, { fontSizePt: 17, color: '#7f1d1d' }),
    text('event-where', '[Venue]  •  All students & families welcome', { x: 0.19, y: 0.804, w: 0.62, h: 0.040 }, { fontSizePt: 13, color: '#991b1b', weight: '600', font: 'Lato' }),

    ...portraitFooter(
      '#7f1d1d',
      ['[School Name]  •  Pasko Celebration', 'School Year 2026–2027'],
      ['#fef3c7', '#fecaca'],
      { size1: 13, size2: 13 }
    ),
  ],
};

/* ------------------------------------------------------------------ *
 * 8. School welcome — 2 × 2 A4 portrait (410 × 584 mm)
 * ------------------------------------------------------------------ */

const WELCOME: TarpapelTemplate = {
  id: 'tarpapel-letter-welcome',
  name: 'School Welcome Tarpapel (2×2)',
  description:
    'A 410 × 584 mm welcome poster on one page, printed as four A4 portrait sheets and glued: a school-gate ground under star bunting, a cream card across the top carrying WELCOME / STUDENTS! as one centred lockup, the Filipino welcome on a blue ribbon, children arriving as the focal subject with the school emblem medal beside them, blanks for school, grade and adviser on a white card, and a blue footer.',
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

    plate('hero-card', '#f8fbff', { x: 0.031, y: 0.046, w: 0.938, h: 0.252 }, { opacity: 0.97, radius: 34, stroke: { color: '#1d4ed8', width: 10 } }),
    plate('hero-inner', 'transparent', { x: 0.045, y: 0.056, w: 0.910, h: 0.232 }, { opacity: 1, radius: 26, stroke: { color: '#fde047', width: 4 } }),
    text('kicker', 'SCHOOL YEAR 2026–2027', { x: 0.08, y: 0.068, w: 0.84, h: 0.038 }, { fontSizePt: 13, color: '#1d4ed8', spacing: 3 }),
    wordart('title-welcome', 'WELCOME', { x: 0.09, y: 0.110, w: 0.82, h: 0.078 }, 'gradient-blue', 148),
    wordart('title-students', 'STUDENTS!', { x: 0.09, y: 0.196, w: 0.82, h: 0.078 }, 'gradient-blue', 148),

    band('welcome-band', '#1d4ed8', 0.314, 0.082, { x: 0.035, w: 0.93, radius: 10 }),
    text('welcome-line', 'Maligayang pagdating, mag-aaral!', { x: 0.055, y: 0.329, w: 0.89, h: 0.050 }, { fontSizePt: 16, color: '#eff6ff', font: 'Lora', weight: 'bold' }),

    art('children', `${SB}story-clipart-child-playgroup-v1.webp`, { x: 0.28, y: 0.425, w: 0.4400, h: 0.1685 }, 'sticker'),
    art('emblem', `${SP}sp-badge-pta-meeting-welcome-medal-v1.webp`, { x: 0.04, y: 0.445, w: 0.2000, h: 0.2835 }, 'sticker'),
    art('books', `${SP}sp-sticker-pta-meeting-parent-teacher-books-v1.webp`, { x: 0.76, y: 0.445, w: 0.2000, h: 0.1883 }, 'sticker'),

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
 * 9. Celebration — 2 × 2 A4 portrait (410 × 584 mm)
 * ------------------------------------------------------------------ */

const CELEBRATION: TarpapelTemplate = {
  id: 'tarpapel-a4-birthday',
  name: 'Celebration Tarpapel (2×2)',
  description:
    'A 410 × 584 mm class celebration poster on one page, printed as four A4 portrait sheets and glued: a fiesta-plaza ground under star bunting, a cream card across the top carrying HAPPY / BIRTHDAY! as one centred lockup, the celebrant on a fiesta-pink ribbon, a kiping chandelier, fruit bilao and drum as the focal subject, blanks for date and venue on a white card, and a pink two-line footer.',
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

    plate('hero-card', '#fffafd', { x: 0.031, y: 0.042, w: 0.938, h: 0.250 }, { opacity: 0.97, radius: 34, stroke: { color: '#e11d48', width: 10 } }),
    plate('hero-inner', 'transparent', { x: 0.045, y: 0.052, w: 0.910, h: 0.230 }, { opacity: 1, radius: 26, stroke: { color: '#fbbf24', width: 4 } }),
    text('kicker', 'A DAY TO CELEBRATE', { x: 0.08, y: 0.064, w: 0.84, h: 0.036 }, { fontSizePt: 13, color: '#be123c', spacing: 3 }),
    wordart('title-happy', 'HAPPY', { x: 0.09, y: 0.104, w: 0.82, h: 0.078 }, 'comic-pop', 170),
    wordart('title-birthday', 'BIRTHDAY!', { x: 0.09, y: 0.190, w: 0.82, h: 0.078 }, 'comic-pop', 170),

    band('name-band', '#e11d48', 0.308, 0.082, { x: 0.035, w: 0.93, radius: 10 }),
    text('honoree', '[Celebrant Name]', { x: 0.055, y: 0.323, w: 0.89, h: 0.050 }, { fontSizePt: 19, color: '#fff1f2' }),

    art('kiping', `${SB}sticker-pahiyas-kiping-chandelier.webp`, { x: 0.33, y: 0.405, w: 0.3400, h: 0.2903 }, 'sticker'),
    art('bilao', `${SB}sticker-lechon-fruit-bilao.webp`, { x: 0.04, y: 0.465, w: 0.2350, h: 0.1278 }, 'sticker'),
    art('drum', `${SB}sticker-fiesta-drum-lyre.webp`, { x: 0.735, y: 0.465, w: 0.2250, h: 0.1458 }, 'sticker'),

    plate('detail-card', '#ffffff', { x: 0.09, y: 0.692, w: 0.82, h: 0.175 }, { opacity: 0.96, radius: 24, stroke: { color: '#fecdd3', width: 6 } }),
    text('details', '[Date]  •  [Time]\n[Venue]  •  [Grade Level] – [Section]\nHosted by the class adviser', { x: 0.13, y: 0.710, w: 0.74, h: 0.140 }, { fontSizePt: 15, color: '#9f1239', weight: '600', font: 'Lato' }),

    ...portraitFooter(
      '#be123c',
      ['Celebrant: [Name]  •  Hosted by [Class/Teacher]', '[Date]  •  [Venue]'],
      ['#fff1f2', '#fecdd3'],
      { size1: 13, size2: 13 }
    ),
  ],
};

/* ------------------------------------------------------------------ *
 * 10. Pep rally — 2 × 2 A4 portrait (410 × 584 mm)
 * ------------------------------------------------------------------ */

const PEP_RALLY: TarpapelTemplate = {
  id: 'tarpapel-legal-pep',
  name: 'Sports & Pep Rally Tarpapel (2×2)',
  description:
    'A 410 × 584 mm pep-rally poster on one page, printed as four A4 portrait sheets and glued: the school assembly ground under the flag, a navy card with a gold rule carrying GO TIGERS! / CHAMPIONS as one centred lockup, the cheer on a burnt-orange ribbon, a gold trophy, drum and star medal in the middle zone, the team roster on a navy card, and a year-round motto footer.',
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

    /* Taller hero card so GO TIGERS! (0.086–0.180) and CHAMPIONS (0.194–0.276) sit cleanly separated. */
    plate('hero-card', '#101a30', { x: 0.031, y: 0.020, w: 0.938, h: 0.278 }, { opacity: 0.96, radius: 34, stroke: { color: '#facc15', width: 10 } }),
    plate('hero-inner', 'transparent', { x: 0.045, y: 0.031, w: 0.910, h: 0.256 }, { opacity: 1, radius: 26, stroke: { color: '#ea580c', width: 4 } }),
    text('kicker', 'INTRAMURALS', { x: 0.08, y: 0.042, w: 0.84, h: 0.036 }, { fontSizePt: 13, color: '#fdba74', spacing: 3 }),
    wordart('title-go', 'GO TIGERS!', { x: 0.09, y: 0.086, w: 0.82, h: 0.094 }, 'fire', 146),
    wordart('title-champions', 'CHAMPIONS', { x: 0.09, y: 0.194, w: 0.82, h: 0.082 }, 'trophy-gold', 96),

    band('cheer-band', '#ea580c', 0.318, 0.082, { x: 0.035, w: 0.93, radius: 10 }),
    text('cheer', 'LET’S GO, TIGERS!  HOO-AH!', { x: 0.055, y: 0.333, w: 0.89, h: 0.050 }, { fontSizePt: 17, color: '#fff7ed', spacing: 1.5 }),

    /* Trophy centered (641 × 1024 -> exact h = 0.3588 at w = 0.3200), flanked symmetrically by drum and star medal. */
    art('trophy', TROPHY, { x: 0.340, y: 0.415, w: 0.3200, h: 0.3588 }, 'sticker'),
    art('drum', `${SB}sticker-fiesta-drum-lyre.webp`, { x: 0.045, y: 0.495, w: 0.2200, h: 0.1425 }, 'sticker'),
    art('medal', `${SB}badge-star-medal.webp`, { x: 0.755, y: 0.440, w: 0.2000, h: 0.2835 }, 'sticker'),

    plate('roster-card', '#101a30', { x: 0.09, y: 0.700, w: 0.82, h: 0.168 }, { opacity: 0.94, radius: 24, stroke: { color: '#facc15', width: 6 } }),
    text('roster', 'TEAM ROSTER\n[Player 1]  •  [Player 2]  •  [Player 3]\nCoach: [Name]', { x: 0.13, y: 0.718, w: 0.74, h: 0.132 }, { fontSizePt: 15, color: '#fef9c3', weight: '600', font: 'Lato' }),

    ...portraitFooter(
      '#7c2d12',
      ['GO TIGERS  •  PLAY WITH HEART', 'School Year 2026–2027'],
      ['#fed7aa', '#fdba74'],
      { size1: 14, size2: 13 }
    ),
  ],
};

/* ------------------------------------------------------------------ *
 * Exported catalogue
 * ------------------------------------------------------------------ */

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

export const TARPAPEL_GRIDS = G;
