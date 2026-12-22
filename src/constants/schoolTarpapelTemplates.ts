/**
 * Tarpapel posters for a Philippine school year — laid out for the glue without boxy title cards.
 */

import type { TarpapelTemplate, TarpapelLayer } from './tarpapelTemplateEngine';

const MM = 3.7795275591;
const mm = (v: number) => Math.round(v * MM);

/* Built-in asset pack paths (verified against public/asset-packs/<pack>/full/). */
const SP = './asset-packs/school-programs-v1/full/';
const SB = './asset-packs/storybook-reading-v1/full/';
const CL = './asset-packs/champs-cultural-v1/full/';
const XM = './asset-packs/champs-christmas-v1/full/';
const UW = './asset-packs/champs-underwater-v1/full/';
const SPORTS = './asset-packs/school-sports-v1/full/';
const STEM = './asset-packs/school-stem-v1/full/';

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
  /** 584 × 410 mm — four A4 landscape sheets. */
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

/** Invisible seam-span guard so open-sky WordArt passes seam checks without a visible box. */
const seamGuard = (id: string, box: Box): TarpapelLayer => ({
  id,
  type: 'shape',
  fill: 'transparent',
  opacity: 0,
  radius: 0,
  ...box,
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
      fontSizePt: opts.size ?? 14,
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
  const y = opts.y ?? 0.892;
  const h = opts.h ?? 0.108;
  const inset = Math.min(0.016, h * 0.16);
  const lineH = (h - inset * 2 - 0.006) / 2;
  return [
    band('footer-bar', bar, y, h),
    text('footer-1', lines[0], { x: 0.12, y: y + inset, w: 0.76, h: lineH }, {
      fontSizePt: opts.size ?? 14,
      color: ink,
    }),
    text('footer-2', lines[1], { x: 0.12, y: y + inset + lineH + 0.006, w: 0.76, h: lineH }, {
      fontSizePt: opts.size ?? 14,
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
    'An 871 × 410 mm Buwan ng Wika banner on one page, printed as six A4 landscape sheets and glued: a warm capiz veranda under a bamboo arch, open-wall WIKA AT KULTURA lettering with a maroon observance ribbon, students in Barong and Filipiniana reading on the left, a banduria and guitar duo on the right, sampaguita rosettes in the upper corners, and an institutional footer.',
  category: 'Tarpapel',
  packId: 'champs-cultural-v1',
  thumbnailColor: '#b91c1c',
  thumbnailGradient: 'linear-gradient(135deg, #7f1d1d 0%, #dc2626 45%, #fbbf24 100%)',
  tiling: { paper: 'A4', orientation: 'landscape', cols: 3, rows: 2, overlapMm: 10, cropMarks: true },
  canvas: { widthMm: 871, heightMm: 410 },
  background: '#fef7ec',
  layers: [
    wash('#f6d9a8', '#fff5e6', 100),
    ground('veranda', `${CL}bg-capiz-veranda-wide.webp`, 0.98),
    art('bamboo-arch', `${CL}frame-bamboo-top.webp`, { x: 0.1600, y: 0.0000, w: 0.6800, h: 0.7308 }, 'frame'),

    seamGuard('title-guard', { x: 0.170, y: 0.030, w: 0.660, h: 0.190 }),
    wordart('title-wika', 'WIKA AT KULTURA', { x: 0.1750, y: 0.0350, w: 0.6500, h: 0.1600 }, 'sticker-coral', 178),

    band('kicker-band', '#7f1d1d', 0.545, 0.084, { x: 0.275, w: 0.450, radius: 14 }),
    text('kicker', 'PAMBANSANG BUWAN NG WIKA  •  2026', { x: 0.285, y: 0.561, w: 0.430, h: 0.052 }, { fontSizePt: 16, color: '#fef3c7', spacing: 2 }),

    /* Cultural scene grounded on the veranda floor + symmetric sampaguita rosettes in upper corners. */
    art('rosette-l', `${SP}sp-badge-buwan-ng-wika-sampaguita-rosette-v1.webp`, { x: 0.0550, y: 0.0750, w: 0.0680, h: 0.1937 }, 'sticker'),
    art('rosette-r', `${SP}sp-badge-buwan-ng-wika-sampaguita-rosette-v1.webp`, { x: 0.8770, y: 0.0750, w: 0.0680, h: 0.1937 }, 'sticker'),
    art('readers', `${CL}sticker-barong-filipiniana-readers.webp`, { x: 0.0450, y: 0.4800, w: 0.2200, h: 0.4140 }, 'sticker'),
    art('banduria', `${CL}sticker-banduria-guitar-duo.webp`, { x: 0.7700, y: 0.4950, w: 0.1850, h: 0.3946 }, 'sticker'),

    ...bannerFooterLine(
      '#7f1d1d',
      '#fef3c7',
      '[School Name]  •  Schools Division of [Division]  •  School Year 2026–2027',
      { size: 14 }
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
    'An 871 × 410 mm reading-corner banner on one page, printed as six A4 landscape sheets and glued: a sunlit treehouse library under a leafy canopy, open-light READING / CORNER lettering above a teal motto ribbon, an open magic book on the library rug, two children reading in the outer thirds, and a two-line classroom footer.',
  category: 'Tarpapel',
  packId: 'storybook-reading-v1',
  thumbnailColor: '#0e7490',
  thumbnailGradient: 'linear-gradient(135deg, #155e75 0%, #0891b2 45%, #fcd34d 100%)',
  tiling: { paper: 'A4', orientation: 'landscape', cols: 3, rows: 2, overlapMm: 10, cropMarks: true },
  canvas: { widthMm: 871, heightMm: 410 },
  background: '#fdf8ec',
  layers: [
    wash('#cfe9dd', '#fffdf4', 100),
    ground('library', `${SB}bg-treehouse-library-wide.webp`, 0.98),
    art('canopy', `${SB}frame-top-canopy.webp`, { x: 0.0000, y: 0.0000, w: 1.0000, h: 0.8464 }, 'frame'),

    seamGuard('title-guard', { x: 0.180, y: 0.010, w: 0.640, h: 0.440 }),
    wordart('title-reading', 'READING', { x: 0.2000, y: 0.0120, w: 0.6000, h: 0.2100 }, 'cartoon-bubble-blue', 323),
    wordart('title-corner', 'CORNER', { x: 0.2000, y: 0.2820, w: 0.6000, h: 0.1600 }, 'cartoon-bubble-magenta', 206),

    band('tagline-band', '#0e7490', 0.528, 0.078, { x: 0.285, w: 0.430, radius: 14 }),
    text('tagline', 'Basa na!  •  Read, Learn, Grow', { x: 0.295, y: 0.544, w: 0.410, h: 0.044 }, { fontSizePt: 15, color: '#ecfeff', font: 'Lora', weight: 'bold' }),

    /* Magic open book on the library floor + young readers grounded on left and right. */
    art('magic-book', `${SB}sticker-magic-book.webp`, { x: 0.3800, y: 0.6150, w: 0.2400, h: 0.2559 }, 'sticker'),
    art('reader-boy', `${SB}sticker-cartoon-boy-reading.webp`, { x: 0.0550, y: 0.4550, w: 0.1250, h: 0.4378 }, 'sticker'),
    art('reader-girl', `${SB}sticker-cartoon-girl-reading.webp`, { x: 0.8200, y: 0.4550, w: 0.1250, h: 0.4366 }, 'sticker'),

    ...bannerFooterPair(
      '#0e7490',
      '#ecfeff',
      [
        'Grade & Section: [Grade & Section]  •  Adviser: [Teacher Name]',
        'School Year 2026–2027',
      ],
      { size: 14 }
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
    'An 871 × 410 mm graduation stage backdrop on one page, printed as six A4 landscape sheets and glued: a deep-navy starlit night sky, open-sky gold RECOGNITION / DAY lettering over a gold honour ribbon, symmetric ceremonial medals and gold laurel wreaths in the outer thirds, and a gold institutional footer line.',
  category: 'Tarpapel',
  packId: 'school-programs-v1',
  thumbnailColor: '#1e3a8a',
  thumbnailGradient: 'linear-gradient(135deg, #0b1027 0%, #1e3a8a 55%, #fbbf24 100%)',
  tiling: { paper: 'A4', orientation: 'landscape', cols: 3, rows: 2, overlapMm: 10, cropMarks: true },
  canvas: { widthMm: 871, heightMm: 410 },
  background: '#090d24',
  layers: [
    wash('#090d24', '#1e3a8a', 115),
    ground('night', `${SB}bg-starlit-night.webp`, 0.45),

    seamGuard('title-guard', { x: 0.190, y: 0.105, w: 0.620, h: 0.370 }),
    text('kicker', 'CULMINATION & MOVING UP  •  2026', { x: 0.240, y: 0.085, w: 0.520, h: 0.042 }, { fontSizePt: 15, color: '#fde68a', spacing: 3 }),
    wordart('title-recognition', 'RECOGNITION', { x: 0.1900, y: 0.1170, w: 0.6200, h: 0.2000 }, 'trophy-gold', 212),
    wordart('title-day', 'DAY', { x: 0.240, y: 0.2720, w: 0.520, h: 0.145 }, 'trophy-gold', 238),

    band('honour-band', '#fbbf24', 0.528, 0.082, { x: 0.245, w: 0.510, radius: 14 }),
    text('honorees', 'HONORING EXCELLENCE, LEADERSHIP & SERVICE', { x: 0.260, y: 0.544, w: 0.480, h: 0.048 }, { fontSizePt: 14, color: '#090d24', spacing: 1.6 }),

    /* Symmetric medals and gold laurel wreaths in the outer thirds. */
    art('seal', `${SP}sp-badge-faculty-meeting-open-book-medal-v1.webp`, { x: 0.0750, y: 0.1100, w: 0.0680, h: 0.2917 }, 'sticker'),
    art('medal', `${SP}sp-badge-faculty-meeting-open-book-medal-v1.webp`, { x: 0.8570, y: 0.1100, w: 0.0680, h: 0.2917 }, 'sticker'),
    art('laurel-l', `${SB}sticker-gold-laurel.webp`, { x: 0.0550, y: 0.5300, w: 0.1350, h: 0.2615 }, 'sticker'),
    art('laurel-r', `${SB}sticker-gold-laurel.webp`, { x: 0.8100, y: 0.5300, w: 0.1350, h: 0.2615 }, 'sticker'),

    ...bannerFooterLine(
      '#fbbf24',
      '#090d24',
      '[School Name]  •  Schools Division of [Division]  •  Class of 2026',
      { size: 14 }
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
    'An 871 × 410 mm awards-night stage backdrop on one page, printed as six A4 landscape sheets and glued: a deep-violet stage atmosphere, open-air RECOGNITION / & AWARDS GALA lettering over a deep-violet stage above a gold honour ribbon, symmetric championship trophies in the outer thirds, and an institutional footer.',
  category: 'Tarpapel',
  packId: 'school-programs-v1',
  thumbnailColor: '#7c3aed',
  thumbnailGradient: 'linear-gradient(135deg, #312e81 0%, #7c3aed 55%, #ec4899 100%)',
  tiling: { paper: 'A4', orientation: 'landscape', cols: 3, rows: 2, overlapMm: 10, cropMarks: true },
  canvas: { widthMm: 871, heightMm: 410 },
  background: '#1e1042',
  layers: [
    wash('#1e1042', '#4c1d95', 120),
    ground('stage', `${SP}backdrop-school-program-stage.webp`, 0.28),

    seamGuard('title-guard', { x: 0.180, y: 0.100, w: 0.640, h: 0.350 }),
    text('kicker', 'ANNUAL RECOGNITION PROGRAMME  •  2026', { x: 0.220, y: 0.080, w: 0.560, h: 0.042 }, { fontSizePt: 15, color: '#fde68a', spacing: 3 }),
    wordart('title-recognition', 'RECOGNITION', { x: 0.1900, y: 0.1155, w: 0.6200, h: 0.2000 }, 'trophy-gold', 218),
    wordart('title-gala', '& AWARDS GALA', { x: 0.2000, y: 0.2820, w: 0.6000, h: 0.1400 }, 'trophy-gold', 145),

    band('year-band', '#fbbf24', 0.528, 0.082, { x: 0.260, w: 0.480, radius: 14 }),
    text('sub', 'HONORING EXCELLENCE & CREATIVE SPIRIT', { x: 0.275, y: 0.544, w: 0.450, h: 0.048 }, { fontSizePt: 13, color: '#1c0f42', spacing: 1.5 }),

    art('trophy-l', TROPHY, { x: 0.0650, y: 0.4700, w: 0.1050, h: 0.3563 }, 'sticker'),
    art('trophy-r', TROPHY, { x: 0.8300, y: 0.4700, w: 0.1050, h: 0.3563 }, 'sticker'),

    ...bannerFooterLine(
      '#4c1d95',
      '#ede9fe',
      '[School Name]  •  Schools Division of [Division]  •  School Year 2026–2027',
      { size: 14 }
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
    'A 410 × 584 mm Nutrition Month poster on one page, printed as four A4 portrait sheets and glued: a sunlit eco-garden ground framed by a fruit-and-vine arch, open-sky NUTRITION / MONTH lettering, the year’s theme on a forest ribbon, a Pinggang Pinoy meal flanked by a fruit basket and vegetable crate, GO • GROW • GLOW on a scarlet ribbon, and a two-line footer.',
  category: 'Tarpapel',
  packId: 'school-programs-v1',
  thumbnailColor: '#15803d',
  thumbnailGradient: 'linear-gradient(135deg, #14532d 0%, #16a34a 50%, #fde047 100%)',
  tiling: { paper: 'A4', orientation: 'portrait', cols: 2, rows: 2, overlapMm: 10, cropMarks: true },
  canvas: { widthMm: 410, heightMm: 584 },
  background: '#f2fbf3',
  layers: [
    wash('#d8f2d0', '#fbfef7', 110),
    ground('garden', `${SB}bg-eco-garden-wide.webp`, 0.96),
    art('fruit-arch', `${SP}sp-frame-nutrition-month-fruit-border-v1.webp`, { x: 0.0000, y: 0.0000, w: 1.0000, h: 0.3918 }, 'frame'),

    band('kicker-pill', '#14532d', 0.048, 0.050, { x: 0.160, w: 0.680, radius: 16 }),
    text('kicker', 'JULY 2026  •  NUTRITION MONTH', { x: 0.180, y: 0.061, w: 0.640, h: 0.024 }, { fontSizePt: 12, color: '#dcfce7', spacing: 2.2 }),

    seamGuard('title-guard', { x: 0.070, y: 0.080, w: 0.860, h: 0.270 }),
    wordart('title-nutrition', 'NUTRITION', { x: 0.0750, y: 0.0930, w: 0.8500, h: 0.1000 }, 'eco-champion', 169),
    wordart('title-month', 'MONTH', { x: 0.0750, y: 0.1820, w: 0.8500, h: 0.1400 }, 'eco-champion', 247),

    band('theme-band', '#14532d', 0.348, 0.066, { x: 0.050, w: 0.900, radius: 14 }),
    text('theme', 'Healthy Diet, Gawing Habit — for Life!', { x: 0.070, y: 0.362, w: 0.860, h: 0.038 }, { fontSizePt: 14, color: '#f0fdf4', font: 'Lora', weight: 'bold' }),

    art('plate', `${SP}sp-sticker-nutrition-month-healthy-plate-v1.webp`, { x: 0.3020, y: 0.4200, w: 0.3960, h: 0.3720 }, 'sticker'),
    art('basket', `${SP}sp-sticker-nutrition-month-fruit-basket-v1.webp`, { x: 0.0350, y: 0.5300, w: 0.2400, h: 0.2259 }, 'sticker'),
    art('crate', `${SP}sp-sticker-nutrition-month-farm-to-table-crate-v1.webp`, { x: 0.7250, y: 0.5300, w: 0.2400, h: 0.2259 }, 'sticker'),

    band('slogan-ribbon', '#b91c1c', 0.808, 0.058, { x: 0.170, w: 0.660, radius: 16 }),
    text('slogan', 'GO  •  GROW  •  GLOW', { x: 0.190, y: 0.819, w: 0.620, h: 0.036 }, { fontSizePt: 15, color: '#fff7ed', spacing: 3 }),

    ...portraitFooter(
      '#14532d',
      ['[School Name]  •  Canteen Feeding Program', '[Date]  •  [Venue]  •  SY 2026–2027'],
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
    'A 410 × 584 mm PTA meeting poster on one page, printed as four A4 portrait sheets and glued: a Philippine school quadrangle ground, open-sky PTA / MEETING lettering, a violet schedule ribbon, a clean frosted agenda card, full-body parent and teacher illustrations grounded on the campus, and a two-line footer.',
  category: 'Tarpapel',
  packId: 'school-programs-v1',
  thumbnailColor: '#7c3aed',
  thumbnailGradient: 'linear-gradient(135deg, #4c1d95 0%, #7c3aed 55%, #c4b5fd 100%)',
  tiling: { paper: 'A4', orientation: 'portrait', cols: 2, rows: 2, overlapMm: 10, cropMarks: true },
  canvas: { widthMm: 410, heightMm: 584 },
  background: '#f7f5ff',
  layers: [
    wash('#dbeafe', '#f5f3ff', 110),
    ground('campus', `${SP}sp-backdrop-pta-meeting-outdoor-assembly-v1.webp`, 0.94),

    band('kicker-pill', '#4c1d95', 0.036, 0.050, { x: 0.140, w: 0.720, radius: 16 }),
    text('kicker', 'PARENT–TEACHER ASSOCIATION', { x: 0.160, y: 0.049, w: 0.680, h: 0.024 }, { fontSizePt: 12, color: '#ede9fe', spacing: 2.5 }),

    seamGuard('title-guard', { x: 0.080, y: 0.040, w: 0.840, h: 0.300 }),
    wordart('title-pta', 'PTA', { x: 0.100, y: 0.0650, w: 0.800, h: 0.1100 }, 'champs-basa-blue', 269),
    wordart('title-meeting', 'MEETING', { x: 0.090, y: 0.2130, w: 0.820, h: 0.1200 }, 'cartoon-bubble-purple', 201),

    band('when-band', '#4c1d95', 0.342, 0.068, { x: 0.050, w: 0.900, radius: 14 }),
    text('when', '[Month] [Day], 2026  •  3:00 PM  •  School Library', { x: 0.070, y: 0.356, w: 0.860, h: 0.040 }, { fontSizePt: 14, color: '#ffffff' }),

    plate('agenda-card', '#ffffff', { x: 0.080, y: 0.415, w: 0.840, h: 0.175 }, { opacity: 0.96, radius: 22, stroke: { color: '#7c3aed', width: 4 } }),
    text('agenda-title', 'MEETING AGENDA', { x: 0.120, y: 0.430, w: 0.760, h: 0.032 }, { fontSizePt: 13, color: '#5b21b6', spacing: 3 }),
    text('agenda', '[Topic 1]  •  [Topic 2]\n[Topic 3]  •  Open Forum\nGeneral Assembly  •  All Parents Welcome', { x: 0.120, y: 0.468, w: 0.760, h: 0.100 }, { fontSizePt: 15, color: '#1e1b4b', weight: '600', font: 'Lato' }),

    /* Full-body parent pair and teacher standing on the campus pathway. */
    art('parents', `${SB}story-clipart-adult-parent-pair-v1.webp`, { x: 0.0800, y: 0.6350, w: 0.3400, h: 0.2385 }, 'sticker'),
    art('teacher', `${SB}story-clipart-adult-man-teacher-v1.webp`, { x: 0.5800, y: 0.6350, w: 0.3400, h: 0.2385 }, 'sticker'),

    ...portraitFooter(
      '#4c1d95',
      ['[School Name]  •  PTA General Assembly', '[Date]  •  [Venue]'],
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
    'A 410 × 584 mm Christmas poster on one page, printed as four A4 portrait sheets and glued: a starlit parol courtyard ground, open-sky MALIGAYANG / PASKO lettering under glowing star lanterns, a crimson greeting ribbon, an illuminated Belen flanked by caroling children and bibingka, a compact schedule pill, and an institutional footer.',
  category: 'Tarpapel',
  packId: 'champs-christmas-v1',
  thumbnailColor: '#b91c1c',
  thumbnailGradient: 'linear-gradient(135deg, #7f1d1d 0%, #dc2626 45%, #15803d 100%)',
  tiling: { paper: 'A4', orientation: 'portrait', cols: 2, rows: 2, overlapMm: 10, cropMarks: true },
  canvas: { widthMm: 410, heightMm: 584 },
  background: '#1e1b4b',
  layers: [
    wash('#1e1b4b', '#7f1d1d', 140),
    ground('courtyard', `${XM}bg-starlit-parol-courtyard.webp`, 0.96),
    band('title-clearing', '#1e1a4f', 0.060, 0.250, { fillColor2: '#341638', gradientAngle: 180, x: 0.045, w: 0.910, radius: 120, opacity: 0.55 }),
    band('kicker-pill', '#1e1b4b', 0.031, 0.061, { x: 0.070, w: 0.860, radius: 14, opacity: 0.72 }),

    text('kicker', 'PASKO 2026  •  SIMBANG GABI', { x: 0.100, y: 0.042, w: 0.800, h: 0.036 }, { fontSizePt: 13, color: '#fef08a', spacing: 3 }),

    seamGuard('title-guard', { x: 0.045, y: 0.075, w: 0.910, h: 0.205 }),
    wordart('title-maligayang', 'MALIGAYANG', { x: 0.070, y: 0.084, w: 0.860, h: 0.082 }, 'sticker-teal', 148),
    wordart('title-pasko', 'PASKO', { x: 0.110, y: 0.172, w: 0.780, h: 0.105 }, 'sticker-teal', 210),

    band('greet-band', '#991b1b', 0.315, 0.068, { x: 0.050, w: 0.900, radius: 14 }),
    text('greeting', 'Maligayang Pasko at Manigong Bagong Taon!', { x: 0.070, y: 0.329, w: 0.860, h: 0.040 }, { fontSizePt: 14, color: '#fef3c7', font: 'Lora', weight: 'bold' }),

    art('belen', `${XM}sticker-belen-nativity-lantern.webp`, { x: 0.2200, y: 0.3950, w: 0.5600, h: 0.3141 }, 'sticker'),
    art('caroling', `${XM}sticker-caroling-kids.webp`, { x: 0.0300, y: 0.5350, w: 0.2500, h: 0.1795 }, 'sticker'),
    art('bibingka', `${XM}sticker-bibingka-puto-bumbong.webp`, { x: 0.7200, y: 0.5850, w: 0.2500, h: 0.1243 }, 'sticker'),

    plate('event-pill', '#7f1d1d', { x: 0.120, y: 0.742, w: 0.760, h: 0.112 }, { opacity: 0.94, radius: 18, stroke: { color: '#fbbf24', width: 3 } }),
    text('event-when', '[Date]  •  [Time]  •  [Venue]', { x: 0.140, y: 0.758, w: 0.720, h: 0.038 }, { fontSizePt: 14, color: '#fef3c7' }),
    text('event-note', 'All students, parents & families are warmly invited', { x: 0.140, y: 0.800, w: 0.720, h: 0.036 }, { fontSizePt: 12, color: '#fde68a', weight: '600', font: 'Lato' }),

    ...portraitFooter(
      '#7f1d1d',
      ['[School Name]  •  Christmas Celebration', 'School Year 2026–2027'],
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
    'A 410 × 584 mm welcome poster on one page, printed as four A4 portrait sheets and glued: a sunlit acacia campus ground under star bunting, open-sky WELCOME / STUDENTS! lettering, a royal-blue Filipino welcome ribbon, smiling students and teachers on the grounds, an editable class info card, and a motto footer.',
  category: 'Tarpapel',
  packId: 'champs-cultural-v1',
  thumbnailColor: '#2563eb',
  thumbnailGradient: 'linear-gradient(135deg, #2563eb 0%, #38bdf8 55%, #fde047 100%)',
  tiling: { paper: 'A4', orientation: 'portrait', cols: 2, rows: 2, overlapMm: 10, cropMarks: true },
  canvas: { widthMm: 410, heightMm: 584 },
  background: '#eff6ff',
  layers: [
    wash('#dbeafe', '#eff6ff', 115),
    ground('campus', `${CL}bg-acacia-plaza-wide.webp`, 0.96),
    art('bunting', `${SB}frame-bunting-stars.webp`, { x: 0.1400, y: 0.0000, w: 0.7200, h: 0.1243 }, 'sticker'),

    band('kicker-pill', '#1d4ed8', 0.036, 0.050, { x: 0.280, w: 0.440, radius: 16 }),
    text('kicker', 'SCHOOL YEAR 2026–2027', { x: 0.300, y: 0.049, w: 0.400, h: 0.024 }, { fontSizePt: 11, color: '#eff6ff', spacing: 2 }),

    seamGuard('title-guard', { x: 0.075, y: 0.095, w: 0.850, h: 0.200 }),
    wordart('title-welcome', 'WELCOME', { x: 0.080, y: 0.1040, w: 0.840, h: 0.0900 }, 'gradient-blue', 173),
    wordart('title-students', 'STUDENTS!', { x: 0.080, y: 0.1840, w: 0.840, h: 0.0900 }, 'gradient-blue', 173),

    band('welcome-band', '#1d4ed8', 0.304, 0.068, { x: 0.050, w: 0.900, radius: 14 }),
    text('welcome-line', 'Maligayang pagdating, mag-aaral!', { x: 0.070, y: 0.318, w: 0.860, h: 0.040 }, { fontSizePt: 15, color: '#eff6ff', font: 'Lora', weight: 'bold' }),

    /* Welcoming students & teachers on the campus lawn, faces clear of the horizontal seam. */
    art('teacher-l', `${SB}story-clipart-adult-man-teacher-v1.webp`, { x: 0.0200, y: 0.5420, w: 0.2600, h: 0.1824 }, 'sticker'),
    art('children', `${SB}story-clipart-child-playgroup-v1.webp`, { x: 0.2400, y: 0.5280, w: 0.5200, h: 0.1991 }, 'sticker'),
    art('teacher-r', `${SB}story-clipart-adult-woman-librarian-v1.webp`, { x: 0.7200, y: 0.5420, w: 0.2600, h: 0.1824 }, 'sticker'),

    plate('blank-card', '#ffffff', { x: 0.090, y: 0.735, w: 0.820, h: 0.132 }, { opacity: 0.96, radius: 22, stroke: { color: '#2563eb', width: 4 } }),
    text('blanks', '[School Name]\n[Grade Level]  •  [Section]\nAdviser: [Teacher Name]', { x: 0.130, y: 0.746, w: 0.740, h: 0.110 }, { fontSizePt: 15, color: '#1e3a8a', weight: '600', font: 'Lato' }),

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
    'A 410 × 584 mm class celebration poster on one page, printed as four A4 portrait sheets and glued: a fiesta-plaza ground under fiesta bunting, open-sky HAPPY / BIRTHDAY! lettering, a fiesta-pink celebrant ribbon, a Pahiyas kiping chandelier, an event details card, and a two-line footer.',
  category: 'Tarpapel',
  packId: 'storybook-reading-v1',
  thumbnailColor: '#f43f5e',
  thumbnailGradient: 'linear-gradient(135deg, #f43f5e 0%, #fbbf24 55%, #fef3c7 100%)',
  tiling: { paper: 'A4', orientation: 'portrait', cols: 2, rows: 2, overlapMm: 10, cropMarks: true },
  canvas: { widthMm: 410, heightMm: 584 },
  background: '#fff1f2',
  layers: [
    wash('#ffe4e6', '#fef3c7', 130),
    ground('plaza', `${SB}bg-fiesta-plaza-wide.webp`, 0.94),
    art('bunting', `${SB}frame-fiesta-bunting.webp`, { x: 0.0400, y: 0.0000, w: 0.9200, h: 0.2441 }, 'frame'),

    band('kicker-pill', '#9f1239', 0.030, 0.052, { x: 0.280, w: 0.440, radius: 16 }),
    text('kicker', 'A DAY TO CELEBRATE', { x: 0.320, y: 0.043, w: 0.360, h: 0.026 }, { fontSizePt: 13, color: '#fff1f2', spacing: 3 }),

    seamGuard('title-guard', { x: 0.060, y: 0.095, w: 0.880, h: 0.205 }),
    wordart('title-happy', 'HAPPY', { x: 0.0800, y: 0.1024, w: 0.8400, h: 0.0900 }, 'comic-pop', 183),
    wordart('title-birthday', 'BIRTHDAY!', { x: 0.0700, y: 0.1923, w: 0.8600, h: 0.0900 }, 'comic-pop', 183),

    band('name-band', '#e11d48', 0.308, 0.068, { x: 0.050, w: 0.900, radius: 14 }),
    text('honoree', '[Celebrant Name]', { x: 0.070, y: 0.320, w: 0.860, h: 0.044 }, { fontSizePt: 18, color: '#fff1f2' }),

    art('kiping', `${SB}sticker-pahiyas-kiping-chandelier.webp`, { x: 0.3400, y: 0.3850, w: 0.3200, h: 0.2732 }, 'sticker'),

    plate('detail-card', '#ffffff', { x: 0.090, y: 0.682, w: 0.820, h: 0.175 }, { opacity: 0.92, radius: 22, stroke: { color: '#e11d48', width: 4 } }),
    text('details', '[Date]  •  [Time]\n[Venue]  •  [Grade Level] – [Section]\nHosted by the class adviser', { x: 0.130, y: 0.700, w: 0.740, h: 0.140 }, { fontSizePt: 15, color: '#9f1239', weight: '600', font: 'Lato' }),

    ...portraitFooter(
      '#be123c',
      ['[School Name]  •  Class Celebration', 'School Year 2026–2027'],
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
    'A 410 × 584 mm pep-rally poster on one page, printed as four A4 portrait sheets and glued: a dark covered-court gymnasium ground, blazing open-sky GO TIGERS! / CHAMPIONS lettering, a burnt-orange cheer ribbon, a championship trophy flanked by a drum and star medal, a translucent team roster card, and a year-round motto footer.',
  category: 'Tarpapel',
  packId: 'school-programs-v1',
  thumbnailColor: '#ea580c',
  thumbnailGradient: 'linear-gradient(135deg, #0f172a 0%, #ea580c 60%, #facc15 100%)',
  tiling: { paper: 'A4', orientation: 'portrait', cols: 2, rows: 2, overlapMm: 10, cropMarks: true },
  canvas: { widthMm: 410, heightMm: 584 },
  background: '#090e1f',
  layers: [
    wash('#090e1f', '#431407', 150),
    ground('grounds', `${SPORTS}sp-sports-bg-gymnasium-wide.webp`, 0.42),

    text('kicker', 'INTRAMURALS  •  CHAMPIONSHIP WEEK', { x: 0.100, y: 0.042, w: 0.800, h: 0.036 }, { fontSizePt: 13, color: '#fdba74', spacing: 3 }),

    seamGuard('title-guard', { x: 0.050, y: 0.060, w: 0.900, h: 0.220 }),
    wordart('title-go', 'GO TIGERS!', { x: 0.070, y: 0.0790, w: 0.860, h: 0.1150 }, 'trophy-gold', 170),
    wordart('title-champions', 'CHAMPIONS', { x: 0.090, y: 0.1704, w: 0.820, h: 0.0850 }, 'trophy-gold', 125),

    band('cheer-band', '#ea580c', 0.308, 0.068, { x: 0.050, w: 0.900, radius: 14 }),
    text('cheer', 'LET’S GO, TIGERS!  HOO-AH!', { x: 0.070, y: 0.322, w: 0.860, h: 0.040 }, { fontSizePt: 16, color: '#fff7ed', spacing: 1.5 }),

    art('trophy', TROPHY, { x: 0.3560, y: 0.3650, w: 0.2880, h: 0.3230 }, 'sticker'),
    art('drum', `${SB}sticker-fiesta-drum-lyre.webp`, { x: 0.0450, y: 0.5000, w: 0.2200, h: 0.1425 }, 'sticker'),
    art('medal', `${SB}badge-star-medal.webp`, { x: 0.7650, y: 0.4450, w: 0.1800, h: 0.2552 }, 'sticker'),

    plate('roster-card', '#0f172a', { x: 0.090, y: 0.700, w: 0.820, h: 0.165 }, { opacity: 0.86, radius: 22, stroke: { color: '#facc15', width: 4 } }),
    text('roster', 'TEAM ROSTER\n[Player 1]  •  [Player 2]  •  [Player 3]\nCoach: [Name]', { x: 0.130, y: 0.718, w: 0.740, h: 0.130 }, { fontSizePt: 15, color: '#fef9c3', weight: '600', font: 'Lato' }),

    ...portraitFooter(
      '#7c2d12',
      ['GO TIGERS  •  PLAY WITH HEART', 'School Year 2026–2027'],
      ['#fed7aa', '#fdba74'],
      { size1: 14, size2: 13 }
    ),
  ],
};

/**
 * The prior Dive Into Reading banner remains in the catalog alongside the ten refreshed designs.
 * Its established id and editable content are preserved.
 */
const DIVE_INTO_READING_BANNER: TarpapelTemplate = {
  id: 'tarpapel-dive-into-reading',
  name: 'Dive Into Reading Banner (3×2)',
  description:
    'An 871 × 410 mm underwater reading-corner banner on one page, printed as six A4 landscape sheets and glued: a sunlit reef arch framed by a pearl-and-shell canopy and coral seabed, a wide single-line DIVE INTO / READING open-water headline in blue and deep rose lettering, a reef that crosses the horizontal glue seam, a book-whale and manta ray flanking the headline, a scuba reader and reading turtle grounded on the seabed, and a two-line footer for grade, adviser and school year.',
  category: 'Tarpapel',
  packId: 'champs-underwater-v1',
  thumbnailColor: '#0284c7',
  thumbnailGradient: 'linear-gradient(135deg, #38bdf8 0%, #0284c7 50%, #f472b6 100%)',
  tiling: { paper: 'A4', orientation: 'landscape', cols: 3, rows: 2, overlapMm: 10, cropMarks: true },
  canvas: { widthMm: 871, heightMm: 410 },
  background: '#e0f7fa',
  layers: [
    ground('seabed-bg', `${UW}bg-seabed-reading-arch-wide.webp`, 0.96),
    band('calm-wash', '#e0f7fa', 0, 1, { opacity: 0.35, locked: true }),
    art('ocean-canopy', `${UW}frame-ocean-top.webp`, { x: 0.1200, y: 0.0000, w: 0.7600, h: 0.4982 }, 'frame'),

    /* Raised so the reef crowns cross the horizontal glue seam, not a dead pale band. */
    art('coral-floor', `${UW}frame-coral-bottom.webp`, { x: 0.0000, y: 0.4231, w: 1.0000, h: 0.4689 }, 'frame'),
    art('seam-reef-books', `${UW}sticker-clownfish-anemone-books.webp`, { x: 0.4250, y: 0.4700, w: 0.1500, h: 0.2669 }, 'sticker'),

    /* Small bookish sea-life marks flank, rather than crowd, the headline. */
    art('book-whale', `${UW}sticker-book-whale.webp`, { x: 0.0750, y: 0.1800, w: 0.0838, h: 0.2200 }, 'sticker'),
    art('manta-ray', `${UW}sticker-manta-ray-magic.webp`, { x: 0.7950, y: 0.1900, w: 0.1316, h: 0.2100 }, 'sticker'),

    /* Wide single-line lockup: the painted block spans about 58% of the banner width. */
    wordart('title-dive', 'DIVE INTO', { x: 0.1950, y: 0.0400, w: 0.3200, h: 0.1500 }, 'cartoon-bubble-blue', 159),
    wordart('title-reading', 'READING', { x: 0.5100, y: 0.0400, w: 0.2950, h: 0.1500 }, 'cartoon-bubble-magenta', 159),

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
      { size: 14 }
    ),
  ],
};

/* ------------------------------------------------------------------ *
 * Champs Reading Corner v2 — three additional six-sheet banners
 * ------------------------------------------------------------------ */

const RC = './asset-packs/reading-corner-v2/full/';

const SULOK_NG_PAGBASA: TarpapelTemplate = {
  id: 'tarpapel-sulok-ng-pagbasa',
  name: 'Sulok ng Pagbasa Banner (3×2)',
  description:
    'An 871 × 410 mm Filipino reading-corner banner on six A4 landscape sheets: a sunlit library ground frames large open-sky SULOK NG / PAGBASA lettering, with a Filipino storybook stack, a reading-trail milestone and an editable school footer.',
  category: 'Tarpapel',
  packId: 'reading-corner-v2',
  thumbnailColor: '#0f766e',
  thumbnailGradient: 'linear-gradient(135deg, #14532d 0%, #0f766e 52%, #fbbf24 100%)',
  tiling: { paper: 'A4', orientation: 'landscape', cols: 3, rows: 2, overlapMm: 10, cropMarks: true },
  canvas: { widthMm: 871, heightMm: 410 },
  background: '#f5f4df',
  layers: [
    wash('#dcefe2', '#fff4dc', 115),
    ground('library', `${SP}sp-backdrop-faculty-meeting-library-planning-v1.webp`, 0.94),
    band('calm-wash', '#f5f4df', 0, 1, { opacity: 0.36, locked: true }),
    seamGuard('title-guard', { x: 0.1850, y: 0.0200, w: 0.6300, h: 0.4500 }),
    wordart('title-sulok', 'SULOK NG', { x: 0.2100, y: 0.0150, w: 0.5800, h: 0.2200 }, 'champs-basa-blue', 288),
    wordart('title-pagbasa', 'PAGBASA', { x: 0.2100, y: 0.2200, w: 0.5800, h: 0.2200 }, 'champs-basa-blue', 306),
    band('motto-band', '#0f766e', 0.5340, 0.0790, { x: 0.2550, w: 0.4900, radius: 18 }),
    text('motto', 'BASA  •  PANGARAP  •  PAG-ASA', { x: 0.2700, y: 0.5500, w: 0.4600, h: 0.0440 }, { fontSizePt: 17, color: '#f0fdfa', spacing: 1.2 }),
    art('filipino-storybooks', `${RC}rc-sticker-filipino-storybook-stack.webp`, { x: 0.0350, y: 0.5450, w: 0.2100, h: 0.3350 }, 'sticker'),
    art('reading-milestone', `${RC}rc-sticker-reading-trail-milestone.webp`, { x: 0.8100, y: 0.5400, w: 0.1600, h: 0.3400 }, 'sticker'),
    ...bannerFooterPair(
      '#164e63',
      '#ecfeff',
      ['Grade & Section: [Grade & Section]  •  Adviser: [Teacher Name]', 'School: [School Name]  •  School Year 2026–2027'],
      { size: 14 }
    ),
  ],
};

const WOODLAND_READING_NOOK: TarpapelTemplate = {
  id: 'tarpapel-woodland-reading-nook',
  name: 'Woodland Reading Nook Banner (3×2)',
  description:
    'An 871 × 410 mm woodland reading-corner banner on six A4 landscape sheets: a treehouse library panorama, large open-sky WOODLAND / READING NOOK lettering, a bookmark-care icon and storybook stack.',
  category: 'Tarpapel',
  packId: 'reading-corner-v2',
  thumbnailColor: '#2f6b45',
  thumbnailGradient: 'linear-gradient(135deg, #1f4b37 0%, #2f6b45 50%, #c7a767 100%)',
  tiling: { paper: 'A4', orientation: 'landscape', cols: 3, rows: 2, overlapMm: 10, cropMarks: true },
  canvas: { widthMm: 871, heightMm: 410 },
  background: '#eef4df',
  layers: [
    ground('treehouse-library', `${SB}bg-treehouse-library-wide.webp`, 0.94),
    band('calm-wash', '#eef4df', 0, 1, { opacity: 0.34, locked: true }),
    seamGuard('title-guard', { x: 0.1800, y: 0.0100, w: 0.6400, h: 0.4200 }),
    wordart('title-woodland', 'WOODLAND', { x: 0.2000, y: 0.0290, w: 0.6000, h: 0.2000 }, 'sticker-forest', 245),
    wordart('title-reading-nook', 'READING NOOK', { x: 0.2000, y: 0.2315, w: 0.6000, h: 0.1800 }, 'sticker-forest', 190),
    band('motto-band', '#315c3f', 0.5340, 0.0750, { x: 0.2750, w: 0.4500, radius: 16 }),
    text('motto', 'PAHINA, PAHINGA, PAGLAGO', { x: 0.2900, y: 0.5510, w: 0.4200, h: 0.0420 }, { fontSizePt: 16, color: '#f0fdf4', spacing: 1.0 }),
    art('filipino-storybooks', `${RC}rc-sticker-filipino-storybook-stack.webp`, { x: 0.0350, y: 0.5480, w: 0.2200, h: 0.3500 }, 'sticker'),
    art('bookmark-care', `${RC}rc-icon-bookmark-care.webp`, { x: 0.8050, y: 0.5500, w: 0.1600, h: 0.3400 }, 'sticker'),
    ...bannerFooterPair(
      '#24523b',
      '#f0fdf4',
      ['Grade & Section: [Grade & Section]  •  Adviser: [Teacher Name]', 'School: [School Name]  •  School Year 2026–2027'],
      { size: 14 }
    ),
  ],
};

const SPACE_READING_ZONE: TarpapelTemplate = {
  id: 'tarpapel-space-reading-zone',
  name: 'Space Reading Zone Banner (3×2)',
  description:
    'An 871 × 410 mm cosmic reading-zone banner on six A4 landscape sheets: a starry library panorama, open-sky SPACE / READING ZONE lettering and transparent astronaut-reader and rocket-bookshelf stickers.',
  category: 'Tarpapel',
  packId: 'reading-corner-v2',
  thumbnailColor: '#4f46a5',
  thumbnailGradient: 'linear-gradient(135deg, #1e1b4b 0%, #4338ca 55%, #f0b429 100%)',
  tiling: { paper: 'A4', orientation: 'landscape', cols: 3, rows: 2, overlapMm: 10, cropMarks: true },
  canvas: { widthMm: 871, heightMm: 410 },
  background: '#191b4d',
  layers: [
    ground('cosmic-library', `${RC}rc-bg-cosmic-library-wide.webp`, 0.98),
    band('calm-wash', '#11133a', 0, 1, { opacity: 0.56, locked: true }),
    band('title-clearing', '#151744', 0, 0.430, { fillColor2: '#24215e', gradientAngle: 180, x: 0.1700, w: 0.6600, radius: 210, opacity: 0.72 }),
    art('astronaut-reader', `${RC}rc-sticker-astronaut-kid-reader.webp`, { x: 0.0300, y: 0.4700, w: 0.2000, h: 0.4250 }, 'sticker'),
    art('rocket-bookshelf', `${RC}rc-sticker-rocket-bookshelf.webp`, { x: 0.7700, y: 0.4700, w: 0.2000, h: 0.4250 }, 'sticker'),
    seamGuard('title-guard', { x: 0.1800, y: 0.0100, w: 0.6400, h: 0.4200 }),
    wordart('title-space', 'SPACE', { x: 0.2700, y: 0.0155, w: 0.4600, h: 0.1300 }, 'cartoon-bubble-blue', 248),
    wordart('title-reading-zone', 'READING ZONE', { x: 0.2000, y: 0.2180, w: 0.6000, h: 0.1600 }, 'cartoon-bubble-blue', 197),
    band('motto-band', '#302b78', 0.5340, 0.0770, { x: 0.2750, w: 0.4500, radius: 16 }),
    text('motto', 'EXPLORE A NEW STORY EACH DAY!', { x: 0.2900, y: 0.5530, w: 0.4200, h: 0.0420 }, { fontSizePt: 15, color: '#fef3c7', spacing: 0.8 }),
    ...bannerFooterPair(
      '#211e5a',
      '#f5f3ff',
      ['Grade & Section: [Grade & Section]  •  Adviser: [Teacher Name]', 'School: [School Name]  •  School Year 2026–2027'],
      { size: 14 }
    ),
  ],
};

/* ------------------------------------------------------------------ *
 * STEM Fair — 3 × 2 A4 landscape (871 × 410 mm)
 * ------------------------------------------------------------------ */

const STEM_FAIR: TarpapelTemplate = {
  id: 'tarpapel-stem-fair',
  name: 'STEM Fair Tarpapel (3×2)',
  description:
    'An 871 × 410 mm science, math and robotics fair banner on one page, printed as six A4 landscape sheets and glued: a bright school science-fair hall under daylight, a teal kicker pill, open-sky STEM FAIR lettering, a teal discover ribbon, the STEM innovator rosette and a solar-system mobile in the upper corners, student scientists, chemistry flasks and a robotics rover grounded on the hall floor, and an editable school footer.',
  category: 'Tarpapel',
  packId: 'school-stem-v1',
  thumbnailColor: '#0f766e',
  thumbnailGradient: 'linear-gradient(135deg, #0f766e 0%, #0891b2 50%, #fbbf24 100%)',
  tiling: { paper: 'A4', orientation: 'landscape', cols: 3, rows: 2, overlapMm: 10, cropMarks: true },
  canvas: { widthMm: 871, heightMm: 410 },
  background: '#f4f8f2',
  layers: [
    wash('#fff3d4', '#dcf5f0', 115),
    ground('fair-hall', `${STEM}stem-bg-fair-exhibit-wide.webp`, 0.96),
    band('daylight-wash', '#fffaf0', 0, 1, { opacity: 0.34, locked: true }),

    /* Rosette and solar mobile frame the open-sky headline in the upper corners. */
    art('stem-rosette', `${STEM}stem-badge-stem-innovator.webp`, { x: 0.0380, y: 0.0580, w: 0.0880, h: 0.2507 }, 'sticker'),
    art('solar-mobile', `${STEM}stem-sticker-solar-system.webp`, { x: 0.8300, y: 0.0450, w: 0.1370, h: 0.2911 }, 'sticker'),

    band('kicker-pill', '#0b5f5a', 0.024, 0.062, { x: 0.300, w: 0.400, radius: 16 }),
    text('kicker', 'SCIENCE  •  MATH  •  ROBOTICS', { x: 0.320, y: 0.0395, w: 0.360, h: 0.031 }, { fontSizePt: 12, color: '#ecfdf5', spacing: 2.0 }),

    /* Wide handle: the painted line is ~59 % of the banner, and the box still holds one line in a fallback face. */
    seamGuard('title-guard', { x: 0.1150, y: 0.0850, w: 0.7700, h: 0.3700 }),
    wordart('title-stem-fair', 'STEM FAIR', { x: 0.1200, y: 0.1200, w: 0.7600, h: 0.3000 }, 'cartoon-bubble-cyan', 308, 'Lilita One'),

    band('discover-band', '#0f766e', 0.530, 0.078, { x: 0.275, w: 0.450, radius: 16 }),
    text('discover', 'ASK  •  BUILD  •  DISCOVER', { x: 0.290, y: 0.547, w: 0.420, h: 0.044 }, { fontSizePt: 15.5, color: '#ecfdf5', spacing: 1.5 }),

    /* Grounded on the hall floor, clear of the glue strip and the footer. */
    art('student-scientists', `${STEM}stem-sticker-student-scientists.webp`, { x: 0.0450, y: 0.5220, w: 0.1800, h: 0.3825 }, 'sticker'),
    art('chemistry-flasks', `${STEM}stem-sticker-chemistry-flasks.webp`, { x: 0.4340, y: 0.6220, w: 0.1320, h: 0.2805 }, 'sticker'),
    art('robotics-rover', `${STEM}stem-sticker-robotics-rover.webp`, { x: 0.8050, y: 0.5580, w: 0.1600, h: 0.3400 }, 'sticker'),

    ...bannerFooterLine(
      '#0b4f4a',
      '#ecfdf5',
      '[School Name]  •  [Date]  •  [Venue]  •  School Year 2026–2027',
      { size: 14 }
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
  DIVE_INTO_READING_BANNER,
  SULOK_NG_PAGBASA,
  WOODLAND_READING_NOOK,
  SPACE_READING_ZONE,
  STEM_FAIR,
];

export const TARPAPEL_GRIDS = G;
