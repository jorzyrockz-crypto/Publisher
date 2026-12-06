/**
 * Champs Reading Corner — the print forms a reading corner actually runs on.
 *
 * These are *forms*, not posters: every measurement comes from the school's own millimetre spec
 * (A4 at 96 dpi, 12 mm margins, folded spreads, 92 × 64 mm bin cards) so a photocopier reproduces
 * them at 100% with no scaling. That is why the geometry below is written in millimetres and
 * converted once, and why the tables are drawn as rules rather than as table elements — a printed
 * log needs column widths the table element cannot hold, and ruled lines survive a printer's
 * rounding better than a bordered cell.
 *
 * All of them share one palette (school blue, coral, teal, gold) and the built-in storybook kit from
 * `public/asset-packs/storybook-reading-v1/`, so the passport cover and the bin cards look like
 * they came from the same shelf.
 */

import type {
  DocumentProject,
  ImageElement,
  Page,
  PublisherElement,
  ShapeElement,
  TextElement,
  WordArtStyle,
} from '../types/publisher';
import type { TemplateDefinition } from './templates';

/* ------------------------------------------------------------------ *
 * Paper
 * ------------------------------------------------------------------ */

const MM = 3.7795275591; // 96 dpi
const mm = (v: number) => Math.round(v * MM);

const A4_LAND_W = mm(297); // 1123
const A4_LAND_H = mm(210); // 794
const A4_PORT_W = mm(210); // 794
const A4_PORT_H = mm(297); // 1123

/** 12 mm print margin on the landscape forms, 10 mm on the cut sheet. */
const M_LAND = mm(12); // 45
const M_PORT = mm(10); // 38

const PAPER = '#fffdf7';
const WHITE = '#ffffff';
const INK = '#0f172a';
const SOFT = '#475569';
const MUTED = '#94a3b8';
const RULE = '#cbd5e1';
const FAINT = '#e6ebf1';

const GREEN = '#16a34a';
const BLUE = '#2563eb';
const AMBER = '#d97706';
const TEAL = '#0d9488';
const CORAL = '#e11d48';

const FONT_BODY = 'Inter';
const FONT_DISPLAY = 'Fredoka';

/* ------------------------------------------------------------------ *
 * Factories — every element states its own box, so the layers panel
 * reads like a form's contents page.
 * ------------------------------------------------------------------ */

let zCounter = 0;
let idCounter = 0;
const nextId = (prefix: string) => `${prefix}-${(idCounter += 1)}`;

/** Each page builder resets the stack, so z-order always follows creation order. */
const startPage = () => {
  zCounter = 0;
};

interface TextSpec {
  x: number;
  y: number;
  w: number;
  h: number;
  text: string;
  size?: number;
  weight?: TextElement['fontWeight'];
  color?: string;
  align?: TextElement['textAlign'];
  valign?: TextElement['verticalAlign'];
  font?: string;
  lh?: number;
  ls?: number;
  name?: string;
  wordArt?: WordArtStyle;
  pad?: number;
  /** A wide measure sets in two columns; one column at 610 px would run past 100 characters. */
  columns?: TextElement['columns'];
  columnGap?: number;
}

const text = (s: TextSpec): TextElement => ({
  id: nextId('cr-t'),
  type: 'text',
  name: s.name,
  x: s.x,
  y: s.y,
  width: s.w,
  height: s.h,
  rotation: 0,
  zIndex: (zCounter += 1),
  text: s.text,
  fontFamily: s.font ?? FONT_BODY,
  fontSize: s.size ?? 12,
  fontWeight: s.weight ?? 'normal',
  fontStyle: 'normal',
  textDecoration: 'none',
  letterSpacing: s.ls,
  color: s.color ?? INK,
  textAlign: s.align ?? 'left',
  verticalAlign: s.valign ?? 'top',
  columns: s.columns ?? 1,
  columnGap: s.columnGap ?? 12,
  lineHeight: s.lh ?? 1.3,
  padding: s.pad ?? 0,
  isWordArt: s.wordArt ? true : undefined,
  wordArtStyle: s.wordArt,
  autoFit: 'none',
  autoSizeText: true,
});

interface ShapeSpec {
  x: number;
  y: number;
  w: number;
  h: number;
  fill?: string;
  stroke?: string;
  width?: number;
  dash?: ShapeElement['strokeDash'];
  radius?: number;
  kind?: ShapeElement['shapeType'];
  name?: string;
}

const shape = (s: ShapeSpec): ShapeElement => ({
  id: nextId('cr-s'),
  type: 'shape',
  name: s.name,
  shapeType: s.kind ?? (s.radius ? 'rounded-rect' : 'rectangle'),
  x: s.x,
  y: s.y,
  width: s.w,
  height: s.h,
  rotation: 0,
  zIndex: (zCounter += 1),
  fillColor: s.fill ?? 'transparent',
  strokeColor: s.stroke ?? 'transparent',
  strokeWidth: s.width ?? 0,
  strokeDash: s.dash ?? 'solid',
  cornerRadius: s.radius,
});

/** A hairline. Rules are filled boxes, never one-pixel lines: they print identically everywhere. */
const rule = (x: number, y: number, w: number, color = RULE, thickness = 1): ShapeElement =>
  shape({ x, y, w, h: thickness, fill: color });

const vRule = (x: number, y: number, h: number, color = RULE, thickness = 1): ShapeElement =>
  shape({ x, y, w: thickness, h, fill: color });

const circle = (x: number, y: number, d: number, stroke = MUTED): ShapeElement =>
  shape({ x, y, w: d, h: d, kind: 'circle', stroke, width: 1.1 });

interface ImgSpec {
  id: string;
  x: number;
  y: number;
  w: number;
  h: number;
  fit?: ImageElement['objectFit'];
  name?: string;
  opacity?: number;
  /** Authored furniture a reader should look at, not nudge. Text stays editable; art does not. */
  locked?: boolean;
  /** `circle` turns a rectangular plate into a vignette — the picture fades out instead of stopping. */
  mask?: ImageElement['maskShape'];
  /** Above 1, the picture is zoomed inside its box and cropped from the top — the app's own control. */
  zoom?: number;
}

const packUri = (id: string) => `./asset-packs/storybook-reading-v1/full/${id}.webp`;

const piece = (s: ImgSpec): ImageElement => ({
  id: nextId('cr-i'),
  type: 'image',
  name: s.name,
  src: packUri(s.id),
  alt: s.name ?? s.id,
  x: s.x,
  y: s.y,
  width: s.w,
  height: s.h,
  rotation: 0,
  zIndex: (zCounter += 1),
  objectFit: s.fit ?? 'contain',
  opacity: s.opacity,
  imageScale: s.zoom ?? 1,
  aspectRatioLocked: false,
  locked: s.locked,
  maskShape: s.mask,
});

const page = (p: {
  id: string;
  name: string;
  width: number;
  height: number;
  orientation: Page['orientation'];
  margin: number;
  elements: PublisherElement[];
}): Page => ({
  id: p.id,
  name: p.name,
  width: p.width,
  height: p.height,
  orientation: p.orientation,
  backgroundColor: PAPER,
  margins: { top: p.margin, right: p.margin, bottom: p.margin, left: p.margin },
  guides: [],
  elements: p.elements,
});

/* ------------------------------------------------------------------ *
 * Shared furniture
 * ------------------------------------------------------------------ */

/** Two symmetric hairline frames either side of the fold — the storybook edge, without a PNG. */
const halfFrames = (): PublisherElement[] => [
  shape({
    x: 28,
    y: 22,
    w: 515,
    h: A4_LAND_H - 44,
    stroke: FAINT,
    width: 1,
    name: 'Trim — left half',
  }),
  shape({
    x: A4_LAND_W - 543,
    y: 22,
    w: 515,
    h: A4_LAND_H - 44,
    stroke: FAINT,
    width: 1,
    name: 'Trim — right half',
  }),
  vRule(561, 30, A4_LAND_H - 60, '#eaeff5', 1),
];

/* ------------------------------------------------------------------ *
 * (a) Learner Reading Passport — two A4 landscape sheets, folded
 * ------------------------------------------------------------------ */

const FOLD = 561;
/** Usable box either side of the 20 mm centre gutter (10 mm each side of the fold). */
const L = { x: M_LAND, w: FOLD - mm(10) - M_LAND }; // 45 / 478
const R = { x: FOLD + mm(10), w: A4_LAND_W - M_LAND - (FOLD + mm(10)) }; // 599 / 479

/** Sheet 1 — the folded cover: front on the right half, home reflection on the left. */
function passportCoverPage(): Page {
  startPage();
  const el: PublisherElement[] = [];

  /* ---- right half: front cover ---- */
  el.push(
    piece({
      id: 'frame-storybook-border',
      x: R.x + 3,
      y: 34,
      w: R.w - 6,
      h: A4_LAND_H - 68,
      fit: 'fill',
      // A light accent, not a poster: the vines are a whisper behind the type.
      opacity: 0.62,
      locked: true,
      name: 'Storybook Page Border',
    })
  );

  // The border art keeps a ~14% ornamental band; everything below sits inside it.
  const coverX = 672;
  const coverW = 380;

  el.push(
    text({
      x: coverX,
      y: 128,
      w: coverW,
      h: 96,
      text: 'MY READING\nPASSPORT',
      size: 37,
      weight: '900', // 28 pt, as the school's spec asks
      align: 'center',
      lh: 1.05,
      ls: 0.5,
      wordArt: 'champs-basa-blue',
      name: 'Cover title',
    })
  );

  el.push(
    piece({
      id: 'sticker-reading-passport',
      x: coverX + (coverW - 242) / 2,
      y: 236,
      w: 242,
      h: 242,
      locked: true,
      name: 'Passport stamp',
    })
  );

  el.push(
    shape({
      x: coverX + 6,
      y: 488,
      w: coverW - 12,
      h: 190,
      radius: 10,
      stroke: '#a8a29e',
      width: 2,
      dash: 'dashed',
      name: 'Pupil details box',
    })
  );

  const fields = ['Name', 'Grade & Section', 'School', 'Adviser'];
  fields.forEach((label, i) => {
    const y = 496 + i * 34;
    el.push(
      text({ x: coverX + 18, y, w: 96, h: 20, text: `${label}:`, size: 10, weight: '600', color: SOFT })
    );
    el.push(rule(coverX + 120, y + 16, coverW - 138, RULE));
  });
  el.push(
    text({ x: coverX + 18, y: 632, w: 96, h: 20, text: 'School Year:', size: 10, weight: '600', color: SOFT })
  );
  el.push(
    text({ x: coverX + 120, y: 628, w: 238, h: 22, text: 'S.Y. 2026 – 2027', size: 11, weight: '600' })
  );

  /* ---- left half: back cover, the reflection the passport goes home with ---- */
  el.push(...halfFrames());

  el.push(
    text({
      x: L.x,
      y: 58,
      w: L.w,
      h: 46,
      text: 'Basa Kasadya Pamilya',
      size: 27,
      weight: '900',
      align: 'center',
      wordArt: 'champs-kasadya-coral',
      name: 'Back cover title',
    })
  );
  el.push(
    text({
      x: L.x,
      y: 108,
      w: L.w,
      h: 18,
      text: 'HOME READING REFLECTION',
      size: 10,
      weight: '600',
      ls: 2.2,
      color: '#78716c',
      align: 'center',
    })
  );
  el.push(rule(L.x + 118, 132, L.w - 236, '#d6d3d1'));

  const blockH = 145;
  const blockStep = 157;
  for (let i = 0; i < 4; i += 1) {
    const y = 148 + i * blockStep;
    el.push(
      shape({
        x: L.x,
        y,
        w: L.w,
        h: blockH,
        radius: 8,
        fill: WHITE,
        stroke: '#e7e5e4',
        width: 1,
        name: `Reflection ${i + 1}`,
      })
    );
    el.push(text({ x: L.x + 12, y: y + 8, w: 40, h: 13, text: 'Date:', size: 8.5, weight: '600', color: SOFT }));
    el.push(rule(L.x + 50, y + 17, 116, RULE));
    el.push(
      text({ x: L.x + 12, y: y + 30, w: 170, h: 13, text: 'Story Read at Home:', size: 8.5, weight: '600', color: SOFT })
    );
    el.push(rule(L.x + 12, y + 45, L.w - 24, RULE));
    el.push(
      text({ x: L.x + 12, y: y + 58, w: 170, h: 13, text: 'What I Liked Best:', size: 8.5, weight: '600', color: SOFT })
    );
    el.push(rule(L.x + 12, y + 75, L.w - 24, RULE));
    el.push(rule(L.x + 12, y + 96, L.w - 24, RULE));
    el.push(
      text({
        x: L.x + 12,
        y: y + 110,
        w: 150,
        h: 13,
        text: 'Parent / Guardian Signature:',
        size: 8.5,
        weight: '600',
        color: SOFT,
      })
    );
    el.push(rule(L.x + 170, y + 124, L.w - 182, RULE));
  }

  return page({
    id: 'page-champs-passport-cover',
    name: 'Sheet 1 — Cover & Reflection',
    width: A4_LAND_W,
    height: A4_LAND_H,
    orientation: 'landscape',
    margin: M_LAND,
    elements: el,
  });
}

/** One 10-row reading log, drawn as rules so the column widths are the spec's percentages. */
function readingLogHalf(x: number, w: number, top: number, rowsHeight: number): PublisherElement[] {
  const el: PublisherElement[] = [];
  const headerH = 30;
  const rowH = rowsHeight / 10;
  const bodyTop = top + headerH;

  const cols = [0.15, 0.4, 0.12, 0.18, 0.15];
  const cuts: number[] = [];
  let acc = x;
  cols.forEach((c) => {
    const width = Math.round(w * c);
    cuts.push(acc);
    acc += width;
  });
  cuts.push(x + w);

  el.push(
    shape({ x, y: top, w, h: headerH + rowsHeight, fill: WHITE, stroke: INK, width: 1.2, name: 'Log table' })
  );
  el.push(shape({ x, y: top, w, h: headerH, fill: '#f1f5f9', name: 'Log header band' }));

  const dots = 3;
  const dotD = 10;
  const dotGap = 5;
  const levelW = cuts[3] - cuts[2];
  const dotsStartX = cuts[2] + Math.round((levelW - (dots * dotD + (dots - 1) * dotGap)) / 2);

  const headers = ['DATE', 'BOOK TITLE & AUTHOR', 'LEVEL', 'RATING', 'INITIALS'];
  headers.forEach((label, i) => {
    el.push(
      text({
        x: cuts[i] + 2,
        y: label === 'LEVEL' ? top + 2 : top,
        w: cuts[i + 1] - cuts[i] - 4,
        h: label === 'LEVEL' ? 11 : headerH,
        text: label,
        size: 7.5,
        weight: '600',
        ls: 0.4,
        align: 'center',
        valign: label === 'LEVEL' ? 'top' : 'middle',
      })
    );
  });

  // G / B / O sit exactly over the three dots beneath them, so the column needs no legend.
  ['G', 'B', 'O'].forEach((letter, i) => {
    el.push(
      text({
        x: dotsStartX + i * (dotD + dotGap) - 4,
        y: top + headerH - 13,
        w: dotD + 8,
        h: 10,
        text: letter,
        size: 8,
        weight: '600',
        color: MUTED,
        align: 'center',
      })
    );
  });

  // Header rules and body rules, then the column rules across both.
  for (let r = 1; r <= 9; r += 1) {
    el.push(rule(x, Math.round(bodyTop + r * rowH), w, RULE));
  }
  for (let c = 1; c < cuts.length - 1; c += 1) {
    el.push(vRule(cuts[c], top, headerH + rowsHeight, RULE));
  }

  const ratingLeft = cuts[3];
  const ratingW = cuts[4] - cuts[3];

  for (let r = 0; r < 10; r += 1) {
    const rowY = Math.round(bodyTop + r * rowH);
    // A single faint midline keeps the title column writable for a long title.
    el.push(rule(cuts[1] + 4, rowY + Math.round(rowH * 0.62), cuts[2] - cuts[1] - 8, '#eef2f7'));

    // Three hollow level dots — G / B / O — to colour in, one per book.
    const dotY = rowY + Math.round(rowH / 2) - dotD / 2;
    for (let k = 0; k < dots; k += 1) {
      el.push(circle(dotsStartX + k * (dotD + dotGap), dotY, dotD));
    }

    el.push(
      text({
        x: ratingLeft,
        y: rowY + 2,
        w: ratingW,
        h: Math.round(rowH - 4),
        text: '☆☆☆☆☆',
        size: 13,
        color: '#b3c0cf',
        align: 'center',
        valign: 'middle',
        ls: 0.5,
      })
    );
  }

  return el;
}

/** Sheet 2 — the inside spread: twenty books, ten per column. */
function passportLogPage(): Page {
  startPage();
  const el: PublisherElement[] = [];

  el.push(...halfFrames());

  el.push(
    text({
      x: L.x,
      y: 52,
      w: L.w,
      h: 28,
      text: 'MY READING CHALLENGE LOG',
      size: 19,
      weight: '800',
      ls: 1.2,
      align: 'center',
      name: 'Sheet 2 title',
    })
  );
  el.push(
    text({
      x: L.x,
      y: 82,
      w: L.w,
      h: 15,
      text: 'TWENTY BOOKS · TEN IN EACH COLUMN',
      size: 7.5,
      ls: 1.0,
      color: MUTED,
      align: 'center',
    })
  );
  el.push(
    text({
      x: R.x,
      y: 52,
      w: R.w,
      h: 28,
      text: 'MY READING CHALLENGE LOG',
      size: 19,
      weight: '800',
      ls: 1.2,
      align: 'center',
      name: 'Sheet 2 title — right',
    })
  );
  el.push(
    text({
      x: R.x,
      y: 82,
      w: R.w,
      h: 15,
      text: 'COLOUR ONE LEVEL DOT AND THE STARS YOU EARN',
      size: 7.5,
      ls: 0.8,
      color: MUTED,
      align: 'center',
    })
  );

  const top = 108;
  const rowsHeight = 520;
  el.push(...readingLogHalf(L.x, L.w, top, rowsHeight));
  el.push(...readingLogHalf(R.x, R.w, top, rowsHeight));

  for (const side of [L, R]) {
    el.push(
      text({
        x: side.x,
        y: 672,
        w: side.w,
        h: 15,
        text: 'BOOKS READ:  ________ of 20',
        size: 9,
        weight: '600',
        color: SOFT,
        ls: 0.6,
      })
    );
    el.push(
      text({
        x: side.x,
        y: 692,
        w: side.w,
        h: 15,
        text: 'TEACHER SIGNATURE: ______________________',
        size: 9,
        weight: '600',
        color: SOFT,
        ls: 0.6,
      })
    );
    el.push(
      text({
        x: side.x,
        y: 718,
        w: side.w,
        h: 30,
        text:
          'LEVEL   G · green (emergent)   B · blue (beginning)   O · orange (transitional)\nRATING   colour one star for every part you loved',
        size: 7.5,
        lh: 1.55,
        color: MUTED,
      })
    );
  }

  return page({
    id: 'page-champs-passport-log',
    name: 'Sheet 2 — 20-Book Log',
    width: A4_LAND_W,
    height: A4_LAND_H,
    orientation: 'landscape',
    margin: M_LAND,
    elements: el,
  });
}

/* ------------------------------------------------------------------ *
 * (b) Book Circulation & Daily Usage Log — one A4 landscape sheet
 * ------------------------------------------------------------------ */

function circulationLogPage(): Page {
  startPage();
  const el: PublisherElement[] = [];
  const top = M_LAND;
  const right = A4_LAND_W - M_LAND;
  const contentW = right - top;

  el.push(
    shape({
      x: 28,
      y: 22,
      w: A4_LAND_W - 56,
      h: A4_LAND_H - 44,
      stroke: FAINT,
      width: 1,
      name: 'Trim',
    })
  );

  el.push(
    text({
      x: top,
      y: 44,
      w: contentW,
      h: 58,
      text: 'CHAMPS READING CORNER LOGBOOK',
      size: 29,
      weight: '900',
      align: 'center',
      wordArt: 'champs-gold-ribbon',
      name: 'Logbook title',
    })
  );

  const strip = [
    { x: top, w: 280, label: 'School' },
    { x: top + 300, w: 240, label: 'Grade & Section' },
    { x: top + 560, w: 190, label: 'Month' },
    { x: top + 770, w: contentW - 770, label: 'Teacher' },
  ];
  strip.forEach((f) => {
    el.push(text({ x: f.x, y: 122, w: f.w, h: 14, text: `${f.label}:`, size: 9, weight: '600', color: SOFT }));
    el.push(rule(f.x, 140, f.w, RULE));
  });

  /* ---- the daily log ---- */
  const tableTop = 170;
  const headerH = 32;
  // 33, not 34: the two footer rows are drawn 20 px apart under the table, and at 34 the second of them
  // (NOTED BY) landed 14 px below the bottom margin — off the sheet on a real print. The rows are derived from
  // this, so one pixel a row keeps the whole log and both signature lines on the paper.
  const rowH = 33;
  const rows = 15;
  const tableBottom = tableTop + headerH + rowH * rows; // 697

  const cols = [0.09, 0.21, 0.24, 0.11, 0.15, 0.1, 0.1];
  const cuts: number[] = [];
  let acc = top;
  cols.forEach((c) => {
    cuts.push(acc);
    acc += Math.round(contentW * c);
  });
  cuts.push(right);

  el.push(
    shape({ x: top, y: tableTop, w: contentW, h: tableBottom - tableTop, fill: WHITE, stroke: INK, width: 1.2, name: 'Circulation table' })
  );
  el.push(shape({ x: top, y: tableTop, w: contentW, h: headerH, fill: '#f1f5f9', name: 'Header band' }));

  const headers = [
    { title: 'DATE', note: '' },
    { title: "LEARNER'S NAME", note: '' },
    { title: 'BOOK TITLE', note: '' },
    { title: 'LEVEL / LANG', note: 'E B T  ·  EN FIL' },
    { title: 'SESSION TYPE', note: '' },
    { title: 'RETURNED', note: 'DATE' },
    { title: 'CONDITION', note: 'G / D · INITIALS' },
  ];
  headers.forEach((h, i) => {
    const checkboxes = h.title === 'SESSION TYPE';
    el.push(
      text({
        x: cuts[i] + 3,
        y: checkboxes ? tableTop + 1 : tableTop,
        w: cuts[i + 1] - cuts[i] - 6,
        h: checkboxes ? 14 : headerH,
        text: h.note ? `${h.title}\n${h.note}` : h.title,
        size: h.note ? 7 : 7.5,
        weight: '600',
        ls: 0.3,
        lh: 1.45,
        align: 'center',
        valign: checkboxes ? 'top' : 'middle',
      })
    );
  });

  // Four tappable boxes per row — Free, Buddy, ARAL, Home — with F / B / A / H right above them.
  const boxStride = 14;
  const sessionLeft = cuts[4] + Math.round((cuts[5] - cuts[4] - (4 * 9 + 3 * (boxStride - 9))) / 2);
  ['F', 'B', 'A', 'H'].forEach((letter, i) => {
    el.push(
      text({
        x: sessionLeft + i * boxStride - 2,
        y: tableTop + 17,
        w: 13,
        h: 10,
        text: letter,
        size: 8,
        weight: '600',
        color: MUTED,
        align: 'center',
      })
    );
  });

  const bodyTop = tableTop + headerH;
  for (let r = 0; r < rows; r += 1) {
    const boxY = bodyTop + r * rowH + Math.round((rowH - 9) / 2);
    for (let k = 0; k < 4; k += 1) {
      el.push(shape({ x: sessionLeft + k * boxStride, y: boxY, w: 9, h: 9, stroke: '#a8b6c6', width: 1 }));
    }
  }

  for (let r = 1; r < rows; r += 1) {
    el.push(rule(top, bodyTop + r * rowH, contentW, RULE));
  }
  for (let c = 1; c < cuts.length - 1; c += 1) {
    el.push(vRule(cuts[c], tableTop, tableBottom - tableTop, RULE));
  }

  /* ---- footer: the two totals a coordinator asks for, and the two signatures ---- */
  el.push(rule(top, tableBottom + 8, contentW, '#dfe6ee'));

  const footY = tableBottom + 16;
  el.push(
    text({
      x: top,
      y: footY,
      w: 500,
      h: 15,
      text: 'TOTAL BOOKS CIRCULATED:  __________',
      size: 9,
      weight: '600',
      color: SOFT,
      ls: 0.6,
    })
  );
  el.push(
    text({
      x: top,
      y: footY + 20,
      w: 500,
      h: 15,
      text: 'TOTAL ARAL / REMEDIATION SESSIONS:  __________',
      size: 9,
      weight: '600',
      color: SOFT,
      ls: 0.6,
    })
  );
  el.push(
    text({
      x: top + 600,
      y: footY,
      w: contentW - 600,
      h: 15,
      text: 'PREPARED BY: ______________________    (Teacher)',
      size: 9,
      weight: '600',
      color: SOFT,
      ls: 0.6,
    })
  );
  el.push(
    text({
      x: top + 600,
      y: footY + 20,
      w: contentW - 600,
      h: 15,
      text: 'NOTED BY: ______________________    (Coordinator)',
      size: 9,
      weight: '600',
      color: SOFT,
      ls: 0.6,
    })
  );

  return page({
    id: 'page-champs-circulation',
    name: 'Daily Circulation Log',
    width: A4_LAND_W,
    height: A4_LAND_H,
    orientation: 'landscape',
    margin: M_LAND,
    elements: el,
  });
}

/* ------------------------------------------------------------------ *
 * (c) Colour-coded level labels & picture-labelled bin cards
 *     A4 portrait, 2 × 4 grid of 92 × 64 mm cards, dabbed cut lines
 * ------------------------------------------------------------------ */

const CARD_W = 347;
const CARD_H = 244;
const CARD_COLS = [M_PORT, M_PORT + CARD_W + 23];
const CARD_ROWS = [M_PORT, M_PORT + 267, M_PORT + 534, M_PORT + 801];

const cardAt = (index: number) => ({
  x: CARD_COLS[index % 2],
  y: CARD_ROWS[Math.floor(index / 2)],
});

const cutLine = (x: number, y: number): ShapeElement =>
  shape({
    x,
    y,
    w: CARD_W,
    h: CARD_H,
    fill: WHITE,
    stroke: MUTED,
    width: 1,
    dash: 'dashed',
    name: 'Cut line',
  });

const cardFooters = (x: number, y: number, label: string): PublisherElement[] => [
  text({ x: x + 16, y: y + 222, w: 150, h: 12, text: label, size: 7, ls: 1.3, color: MUTED }),
  text({
    x: x + 180,
    y: y + 222,
    w: 151,
    h: 12,
    text: 'CHAMPS READING CORNER',
    size: 7,
    ls: 1.3,
    color: MUTED,
    align: 'right',
  }),
];

const LEVEL_CARDS = [
  {
    color: GREEN,
    title: 'EMERGENT READERS',
    size: 25,
    wordArt: 'champs-level-emergent' as WordArtStyle,
    guide: 'Picture-heavy books, 1–2 simple lines per page.',
  },
  {
    color: GREEN,
    title: 'EMERGENT READERS',
    size: 25,
    wordArt: 'champs-level-emergent' as WordArtStyle,
    guide: 'Picture-heavy books, 1–2 simple lines per page.',
  },
  {
    color: BLUE,
    title: 'BEGINNING READERS',
    size: 25,
    wordArt: 'champs-level-beginning' as WordArtStyle,
    guide: 'Short sentences, high-frequency & decodable words.',
  },
  {
    color: BLUE,
    title: 'BEGINNING READERS',
    size: 25,
    wordArt: 'champs-level-beginning' as WordArtStyle,
    guide: 'Short sentences, high-frequency & decodable words.',
  },
  {
    color: AMBER,
    title: 'TRANSITIONAL READERS',
    size: 21,
    wordArt: 'champs-level-transitional' as WordArtStyle,
    guide: 'Longer stories, rich vocabulary, independent reading.',
  },
  {
    color: AMBER,
    title: 'TRANSITIONAL READERS',
    size: 21,
    wordArt: 'champs-level-transitional' as WordArtStyle,
    guide: 'Longer stories, rich vocabulary, independent reading.',
  },
  {
    color: TEAL,
    title: 'FILIPINO & LOCAL TALES',
    size: 21,
    guide: 'Mga kuwentong bayan at Akeanon tales, big type and local names.',
  },
  {
    color: CORAL,
    title: 'ENGLISH STORYBOOKS',
    size: 25,
    guide: 'English picture books for readers ready for more.',
  },
];

function levelCardsPage(): Page {
  startPage();
  const el: PublisherElement[] = [];

  LEVEL_CARDS.forEach((card, i) => {
    const { x, y } = cardAt(i);
    el.push(cutLine(x, y));
    el.push(shape({ x, y, w: CARD_W, h: 53, fill: card.color, name: `${card.title} colour bar` }));
    el.push(
      text({
        x: x + 12,
        y: y + 5,
        w: CARD_W - 24,
        h: 43,
        text: card.title,
        size: card.size,
        weight: '900',
        font: FONT_DISPLAY,
        color: WHITE,
        align: 'center',
        valign: 'middle',
        wordArt: card.wordArt,
        pad: 2,
        name: `${card.title} label`,
      })
    );
    el.push(
      // One line of copy leaves the card half empty: centre it in the colour field below the bar
      // so the label reads as a label rather than as orphaned text.
      text({
        x: x + 16,
        y: y + 60,
        w: CARD_W - 32,
        h: 146,
        text: card.guide,
        size: 12.5,
        lh: 1.45,
        color: INK,
        align: 'center',
        valign: 'middle',
      })
    );
    el.push(...cardFooters(x, y, `BIN ${i + 1} OF 8 · SHEET A`));
  });

  return page({
    id: 'page-champs-level-cards',
    name: 'Sheet A — Level Labels',
    width: A4_PORT_W,
    height: A4_PORT_H,
    orientation: 'portrait',
    margin: M_PORT,
    elements: el,
  });
}

const GENRE_CARDS = [
  { label: 'Storybooks', art: 'sticker-magic-book' },
  { label: 'Big Books', art: 'sticker-big-book-easel' },
  { label: 'Decodable Readers', art: 'sticker-abc-blocks' },
  { label: 'Pop-Up & Tactile', art: 'sticker-popup-book' },
  { label: 'Local / Akeanon Tales', art: 'sticker-nipa-hut' },
  { label: 'Audio Stories', art: 'sticker-audio-station' },
  { label: 'Puppets & Props', art: 'sticker-story-puppet' },
  { label: 'Book Return Bin', art: 'sticker-return-bin' },
];

function genreCardsPage(): Page {
  startPage();
  const el: PublisherElement[] = [];

  GENRE_CARDS.forEach((card, i) => {
    const { x, y } = cardAt(i);
    const boxX = x + 16;
    const boxY = y + 50;
    el.push(cutLine(x, y));
    el.push(
      shape({
        x: boxX,
        y: boxY,
        w: 144,
        h: 144,
        radius: 10,
        fill: '#f8fafc',
        stroke: FAINT,
        width: 1,
        name: `${card.label} icon box`,
      })
    );
    el.push(piece({ id: card.art, x: boxX, y: boxY, w: 144, h: 144, locked: true, name: card.label }));
    el.push(
      text({
        x: x + 172,
        y: boxY,
        w: CARD_W - 188,
        h: 144,
        text: card.label,
        size: 24,
        weight: '800',
        font: FONT_DISPLAY,
        color: INK,
        valign: 'middle',
        lh: 1.2,
        name: `${card.label} label`,
      })
    );
    el.push(...cardFooters(x, y, `BIN ${i + 1} OF 8 · SHEET B`));
  });

  return page({
    id: 'page-champs-genre-cards',
    name: 'Sheet B — Genre Bins',
    width: A4_PORT_W,
    height: A4_PORT_H,
    orientation: 'portrait',
    margin: M_PORT,
    elements: el,
  });
}

/* ------------------------------------------------------------------ *
 * (d) Read-Aloud Story Spread — one A4 portrait sheet, two leaves
 * ------------------------------------------------------------------ */

/*
 * A picture-book spread, not a poster.
 *
 * The sheet is A4 portrait because that is what a school photocopier holds, and it reads as two
 * leaves either side of the fold — the same half-fold logic as the passport cover. Landscape would
 * be the honest spread shape, and it is one line away (`a4-landscape` + 1123 × 794); portrait keeps
 * the print path identical to the three forms already in this file.
 *
 * All the art is the built-in storybook pack, so nothing here is a new asset. The story copy is a
 * finished sample rather than lorem: a template that shows a rhythm teaches more than an empty frame,
 * and every word of it is a text box the teacher can select and overwrite.
 */

const STORY_X = 428;
// 428 + 322 = 750, inside the 10 mm safe right edge at 756 — the text boxes are checked against it.
const STORY_W = 322;
const BAY_X = 38;
const BAY_W = 348;
const BAY_Y = 196;
const BAY_H = 596;

function storySpreadPage(): Page {
  startPage();
  const el: PublisherElement[] = [];

  /*
   * A book plate, not a poster with a photograph behind it.
   *
   * The first draft laid the story over the painted forest and the forest won — every sentence fought
   * a tree trunk. A printed children's book does the opposite: generous cream margins, the picture
   * *printed* inside a border, and the type on calm paper. So the sheet is now paper first
   * (`#fdfaf2`), then a double rule drawn as two boxes, then the leaves.
   *
   * Every element is a plain shape, a plain text box or a pack image. Nothing here needs a new asset,
   * a gradient or a filter: card stock is two greys and the vignette is an ellipse.
   */

  // 525 × 700 is the painting's own 3:4, so `cover` crops nothing and the plate keeps every drawn leaf.
  const PLATE_X = (A4_PORT_W - 525) / 2; // 134
  const PLATE_Y = 48;
  const PLATE_W = 525;
  const PLATE_H = 700;

  /* ---- the paper, and the double rule that says "printed" ---- */
  el.push(
    shape({
      x: 30,
      y: 30,
      w: A4_PORT_W - 60,
      h: A4_PORT_H - 60,
      stroke: '#b9a888',
      width: 1.6,
      name: 'Plate rule — outer',
    })
  );
  el.push(
    shape({
      x: 38,
      y: 38,
      w: A4_PORT_W - 76,
      h: A4_PORT_H - 76,
      stroke: '#cbbb9c',
      width: 0.8,
      name: 'Plate rule — inner',
    })
  );

  /* ---- the picture: vignetted, so its edges fade instead of stopping ---- */
  el.push(
    shape({
      x: PLATE_X,
      y: PLATE_Y,
      w: PLATE_W,
      h: PLATE_H,
      kind: 'circle',
      stroke: '#ffffff',
      width: 10,
      name: 'Vignette ring',
    })
  );
  el.push(
    shape({
      x: PLATE_X - 3,
      y: PLATE_Y - 3,
      w: PLATE_W + 6,
      h: PLATE_H + 6,
      kind: 'circle',
      stroke: '#b9a888',
      width: 1.2,
      name: 'Vignette hairline',
    })
  );

  el.push(
    piece({
      id: 'bg-enchanted-forest',
      x: PLATE_X,
      y: PLATE_Y,
      w: PLATE_W,
      h: PLATE_H,
      fit: 'cover',
      locked: true,
      // Held back a touch so the picture reads as ink on cream rather than a photograph pasted in.
      opacity: 0.94,
      mask: 'circle',
      name: 'Enchanted Forest Plate',
    })
  );

  /*
   * The one piece the painting leaves room for.
   *
   * This plate is an empty clearing, so the first draft pasted the fox, bunny and hedgehog into it —
   * and they read as clip art standing on a painting: different brushwork, different light, no
   * contact shadow. A picture book does not collage. What the clearing *does* want is a building on
   * its left floor, behind the near foliage, where a drawn object can plausibly sit in drawn scenery;
   * the story's own characters stay words, as they should.
   */
  el.push(
    piece({
      id: 'sticker-mushroom-bookshop',
      x: 158,
      y: 486,
      w: 168,
      h: 168,
      // Set back into the trees rather than pasted on top of them.
      opacity: 0.92,
      locked: true,
      name: 'The Toadstool Bookshop',
    })
  );

  /* ---- the plate's caption: names the place, never repeats the prose ---- */
  el.push(
    text({
      x: 92,
      y: PLATE_Y + PLATE_H + 12,
      w: A4_PORT_W - 184,
      h: 16,
      text: 'The toadstool bookshop at the edge of the clearing',
      size: 9,
      color: '#8a7a5e',
      align: 'center',
      ls: 0.9,
      name: 'Plate caption',
    })
  );

  /* ---- the story leaf: one column, a drop cap, and air around it ---- */
  const TX = 92;
  const TW = A4_PORT_W - TX * 2; // 610

  el.push(
    text({
      x: TX,
      y: 822,
      w: TW,
      h: 32,
      text: 'The Fox Who Read to the Rain',
      size: 23,
      weight: '800',
      font: FONT_DISPLAY,
      color: '#3a3126',
      align: 'center',
      name: 'Story title',
    })
  );

  el.push(rule(TX + TW / 2 - 34, 860, 68, '#c8a96a', 1.6));

  /*
   * Two columns, because a book sets its story in two when the measure is 610 px wide: one column at
   * this width would be 130 characters and unreadable. `columns: 2` is the editor's own control, so a
   * teacher who wants a single column still has the handle.
   */
  el.push(
    text({
      x: TX,
      y: 874,
      w: TW,
      h: 158,
      text:
        'The rain had been falling on the forest for three days, and every creature had found ' +
        'somewhere dry to wait it out — every creature except the small brown fox, who had a book ' +
        'and no intention of wasting it.\n\n' +
        '“Read to us,” said the bunny, from under the toadstool. “The rain is loud and the story is ' +
        'not.” So the fox opened the book, and the words went out into the wet green air like ' +
        'lanterns, one small light at a time.\n\n' +
        'By the third page the hedgehog had climbed into a teacup to listen better, and the rain had ' +
        'stopped being something to wait out and had become the sound the story was read against.',
      size: 11.5,
      lh: 1.5,
      color: '#3d372e',
      columns: 2,
      columnGap: 26,
      name: 'Story text',
    })
  );

  /* ---- the foot: who read it, and the shelf mark a library would put there ---- */
  el.push(rule(TX, 1042, TW, '#d8cbb0', 0.8));

  el.push(
    text({
      x: TX,
      y: 1052,
      w: TW * 0.62,
      h: 18,
      text: 'Retold by ______________________   ·   Grade & Section ____________',
      size: 9.5,
      color: '#6f6350',
      name: 'Retold by',
    })
  );

  el.push(
    text({
      x: TX + TW * 0.62,
      y: 1052,
      w: TW * 0.38,
      h: 18,
      text: 'Reading Corner  ·  Story Sheet 1',
      size: 9,
      color: '#9a8b70',
      align: 'right',
      name: 'Shelf mark',
    })
  );

  return page({
    id: 'champs-story-page-1',
    name: 'Story Spread',
    width: A4_PORT_W,
    height: A4_PORT_H,
    orientation: 'portrait',
    margin: M_PORT,
    elements: el,
  });
}

/* ------------------------------------------------------------------ *
 * The three definitions
 * ------------------------------------------------------------------ */

const project = (id: string, name: string, pageSizeName: string, pages: Page[]): DocumentProject => ({
  id,
  name,
  pageSizeName,
  colorScheme: 'ocean-navy',
  activePageIndex: 0,
  masterPage: { elements: [], showOnAllPages: false },
  pages,
});

export const CHAMPS_READING_TEMPLATES: TemplateDefinition[] = [
  {
    id: 'champs-passport-a4',
    name: 'Learner Reading Passport (Half-Fold)',
    description:
      'Half-fold A4 passport: cover with pupil details, home reading reflection on the back, and a 20-book log inside with G/B/O level dots and five-star ratings. Category 5B.',
    category: 'Champs Reading',
    thumbnailColor: '#1e3a8a',
    thumbnailGradient: 'linear-gradient(135deg, #1e3a8a 0%, #e11d48 55%, #0d9488 100%)',
    project: project('proj-champs-passport', 'Champs Reading Passport.pub', 'a4-landscape', [
      passportCoverPage(),
      passportLogPage(),
    ]),
  },
  {
    id: 'champs-circulation-log',
    name: 'Book Circulation & ARAL Usage Log',
    description:
      'One A4 sheet the reading corner can live on: gold ribbon with School / Grade / Month / Teacher, fifteen 9 mm rows with session checkboxes, and the circulated and ARAL totals at the foot. Category 5A & 5B.',
    category: 'Champs Reading',
    thumbnailColor: '#b45309',
    thumbnailGradient: 'linear-gradient(135deg, #0f766e 0%, #fbbf24 60%, #b45309 100%)',
    project: project('proj-champs-circulation', 'Book Circulation Log.pub', 'a4-landscape', [
      circulationLogPage(),
    ]),
  },
  {
    id: 'champs-level-labels',
    name: 'Color-Coded Leveling & Bin Labels (8-Up)',
    description:
      'Eight 92 × 64 mm cards per sheet on dashed cut lines: emergent green, beginning blue and transitional gold bands on sheet A, then picture-labelled genre bins for non-readers on sheet B. Category 2B & 3B.',
    category: 'Champs Reading',
    thumbnailColor: '#0d9488',
    thumbnailGradient: 'linear-gradient(135deg, #16a34a 0%, #2563eb 40%, #d97706 70%, #e11d48 100%)',
    project: project('proj-champs-labels', 'Reading Bin Cards.pub', 'a4', [
      levelCardsPage(),
      genreCardsPage(),
    ]),
  },
  {
    id: 'champs-story-spread',
    name: 'Read-Aloud Story Spread',
    description:
      'One A4 portrait sheet, read as two leaves either side of the fold: a forest scene dressed from the storybook pack on the left with the fox, bunny and hedgehog, and an editable story — title, three paragraphs, byline — on the right.',
    category: 'Champs Reading',
    thumbnailColor: '#2f5d3a',
    thumbnailGradient: 'linear-gradient(135deg, #2f5d3a 0%, #c8a96a 55%, #fdf8ec 100%)',
    project: project('proj-champs-story', 'Read-Aloud Story Spread.pub', 'a4', [storySpreadPage()]),
  },
];
