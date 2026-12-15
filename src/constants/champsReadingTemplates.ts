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

const readingCornerPiece = (s: ImgSpec): ImageElement => ({
  ...piece(s),
  src: `./asset-packs/reading-corner-v2/full/${s.id}.webp`,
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
 * Reading Corner v2 — seven print-ready classroom sheets
 * ------------------------------------------------------------------ */

function readingRulesPage(): Page {
  startPage();
  const el: PublisherElement[] = [];
  el.push(shape({ x: 38, y: 34, w: 718, h: 142, fill: '#0f766e', radius: 18, name: 'Reading rules header' }));
  el.push(text({ x: 66, y: 57, w: 536, h: 55, text: 'READING CORNER RULES', size: 34, weight: '900', font: FONT_DISPLAY, color: WHITE, name: 'Poster title' }));
  el.push(text({ x: 68, y: 119, w: 530, h: 24, text: 'A few kind habits make every story better.', size: 14, weight: '600', color: '#d1fae5', name: 'Poster subtitle' }));
  el.push(readingCornerPiece({ id: 'rc-badge-batang-mambabasa-seal', x: 631, y: 59, w: 94, h: 94, locked: true, name: 'Batang Mambabasa seal' }));

  const rules = [
    { title: 'KEEP HANDS CLEAN', body: 'Wash and dry your hands before you read.', icon: 'rc-icon-clean-hands-book', color: TEAL },
    { title: 'READ QUIETLY', body: 'Use a calm voice so everyone can enjoy a story.', icon: 'rc-icon-quiet-reading', color: BLUE },
    { title: 'BE GENTLE WITH PAGES', body: 'Turn one page at a time; use a bookmark.', icon: 'rc-icon-bookmark-care', color: AMBER },
    { title: 'RETURN BOOKS', body: 'Put each book back on its labelled shelf.', icon: 'rc-icon-return-shelf', color: CORAL },
    { title: 'SHARE THE STORY', body: 'Take turns, listen, and welcome every reader.', icon: 'rc-sticker-filipino-storybook-stack', color: GREEN },
  ];
  rules.forEach((item, index) => {
    const y = 211 + index * 145;
    el.push(shape({ x: 48, y, w: 698, h: 127, fill: index % 2 ? '#f1f7f5' : WHITE, stroke: '#d6e5df', width: 1.4, radius: 13, name: `Rule ${index + 1} card` }));
    el.push(shape({ x: 65, y: y + 35, w: 56, h: 56, kind: 'circle', fill: item.color, name: `Rule ${index + 1} number badge` }));
    el.push(text({ x: 65, y: y + 49, w: 56, h: 25, text: String(index + 1), size: 18, weight: '900', color: WHITE, align: 'center', valign: 'middle', name: `Rule ${index + 1} number` }));
    el.push(readingCornerPiece({
      id: item.icon,
      x: 133,
      y: y + 25,
      w: item.icon === 'rc-sticker-filipino-storybook-stack' ? 91 : 78,
      h: item.icon === 'rc-sticker-filipino-storybook-stack' ? 68 : 78,
      locked: true,
      name: item.title,
    }));
    el.push(text({ x: 240, y: y + 24, w: 478, h: 34, text: item.title, size: 20, weight: '900', font: FONT_DISPLAY, color: item.color, name: `Rule ${index + 1} title` }));
    el.push(text({ x: 240, y: y + 64, w: 475, h: 39, text: item.body, size: 14, weight: '500', color: SOFT, name: `Rule ${index + 1} reminder` }));
  });
  el.push(text({ x: 48, y: 964, w: 698, h: 34, text: 'READ  •  CARE  •  RETURN  •  REPEAT', size: 17, weight: '800', font: FONT_DISPLAY, color: '#0f766e', align: 'center', name: 'Reading routine footer' }));
  el.push(text({ x: 48, y: 1003, w: 698, h: 20, text: 'Champs Reading Corner  •  [School Name]', size: 10, weight: '600', color: MUTED, align: 'center', name: 'School footer' }));

  return page({ id: 'page-champs-reading-rules', name: 'Reading Corner Rules', width: A4_PORT_W, height: A4_PORT_H, orientation: 'portrait', margin: M_PORT, elements: el });
}

function reading100BooksPage(): Page {
  startPage();
  const el: PublisherElement[] = [];
  el.push(shape({ x: 38, y: 34, w: 718, h: 140, fill: '#1e3a8a', radius: 18, name: 'Tracker header' }));
  el.push(text({ x: 63, y: 58, w: 545, h: 53, text: 'MY 100-BOOK READING TRAIL', size: 31, weight: '900', font: FONT_DISPLAY, color: WHITE, name: 'Tracker title' }));
  el.push(text({ x: 66, y: 119, w: 535, h: 22, text: 'Read a book, then colour or tick its circle.', size: 14, weight: '600', color: '#dbeafe', name: 'Tracker instruction' }));
  el.push(readingCornerPiece({ id: 'rc-sticker-reading-trail-milestone', x: 658, y: 63, w: 72, h: 72, locked: true, name: 'Reading trail milestone' }));
  el.push(text({ x: 52, y: 194, w: 288, h: 24, text: 'Name: __________________________________', size: 12, weight: '600', color: SOFT, name: 'Learner name field' }));
  el.push(text({ x: 405, y: 194, w: 330, h: 24, text: 'Grade & Section: __________________________', size: 12, weight: '600', color: SOFT, name: 'Grade and section field' }));
  el.push(shape({ x: 54, y: 233, w: 686, h: 710, fill: '#fffdf7', stroke: '#d9e3ef', width: 1.2, radius: 13, name: '100-book grid backing' }));

  const x0 = 82;
  const y0 = 270;
  const stepX = 64;
  const stepY = 64;
  const diameter = 45;
  for (let row = 0; row < 10; row += 1) {
    for (let col = 0; col < 10; col += 1) {
      const index = row * 10 + col + 1;
      const x = x0 + col * stepX;
      const y = y0 + row * stepY;
      const color = [TEAL, BLUE, AMBER, CORAL, GREEN][row % 5];
      el.push(shape({ x, y, w: diameter, h: diameter, kind: 'circle', fill: WHITE, stroke: color, width: 1.6, name: `Book ${index} circle` }));
      el.push(text({ x: x + 1, y: y + 12, w: diameter - 2, h: 20, text: String(index).padStart(2, '0'), size: 9.5, weight: '600', color: '#334155', align: 'center', valign: 'middle', name: `Book ${index} number` }));
    }
  }
  el.push(text({ x: 58, y: 962, w: 310, h: 31, text: 'BOOKS READ: ______ / 100', size: 17, weight: '900', font: FONT_DISPLAY, color: '#1e3a8a', name: 'Books completed' }));
  el.push(text({ x: 395, y: 962, w: 344, h: 31, text: 'My next reading goal: ______________', size: 12, weight: '600', color: SOFT, name: 'Next goal' }));
  el.push(text({ x: 58, y: 1009, w: 680, h: 22, text: 'Every book opens a new door. Keep going, Batang Mambabasa!', size: 11, weight: '600', color: MUTED, align: 'center', name: 'Tracker footer' }));

  return page({ id: 'page-champs-reading-100-books', name: '100-Book Reading Trail', width: A4_PORT_W, height: A4_PORT_H, orientation: 'portrait', margin: M_PORT, elements: el });
}

function readingStationGuidePage(): Page {
  startPage();
  const el: PublisherElement[] = [];
  el.push(shape({ x: 38, y: 34, w: 718, h: 142, fill: '#2563eb', radius: 18, name: 'Station guide header' }));
  el.push(text({ x: 64, y: 59, w: 545, h: 52, text: 'YOUR READING STATION', size: 34, weight: '900', font: FONT_DISPLAY, color: WHITE, name: 'Station guide title' }));
  el.push(text({ x: 66, y: 119, w: 528, h: 23, text: 'Four simple steps for a calm, happy reading session.', size: 13.5, weight: '600', color: '#dbeafe', name: 'Station guide subtitle' }));
  el.push(readingCornerPiece({ id: 'rc-sticker-clock-open-book', x: 647, y: 56, w: 96, h: 96, locked: true, name: 'Reading time clock' }));

  const steps = [
    { title: 'CHOOSE A BOOK', body: 'Pick a story that interests you. Ask for help if you need a good-fit book.', icon: 'rc-sticker-filipino-storybook-stack', color: TEAL },
    { title: 'FIND YOUR SPOT', body: 'Settle into the reading nook, keep your feet safe, and give others room.', icon: 'rc-icon-quiet-reading', color: BLUE },
    { title: 'READ AND WONDER', body: 'Read the words and pictures. Pause to imagine, ask questions, or share a thought.', icon: 'rc-icon-bookmark-care', color: AMBER },
    { title: 'RECORD AND RETURN', body: 'Log your book, use a bookmark, then return it to the right shelf.', icon: 'rc-icon-return-shelf', color: CORAL },
  ];
  steps.forEach((step, index) => {
    const y = 218 + index * 177;
    el.push(shape({ x: 48, y, w: 698, h: 151, fill: index % 2 ? '#f4f7ff' : WHITE, stroke: '#d8e2f0', width: 1.3, radius: 14, name: `Station step ${index + 1} card` }));
    el.push(shape({ x: 68, y: y + 44, w: 62, h: 62, kind: 'circle', fill: step.color, name: `Step ${index + 1} badge` }));
    el.push(text({ x: 68, y: y + 62, w: 62, h: 25, text: String(index + 1), size: 19, weight: '900', color: WHITE, align: 'center', valign: 'middle', name: `Step ${index + 1} number` }));
    el.push(readingCornerPiece({ id: step.icon, x: 147, y: y + 37, w: step.icon === 'rc-sticker-filipino-storybook-stack' ? 102 : 78, h: step.icon === 'rc-sticker-filipino-storybook-stack' ? 76 : 78, locked: true, name: step.title }));
    el.push(text({ x: 274, y: y + 34, w: 438, h: 32, text: step.title, size: 20, weight: '900', font: FONT_DISPLAY, color: step.color, name: `Step ${index + 1} title` }));
    el.push(text({ x: 274, y: y + 73, w: 430, h: 57, text: step.body, size: 13, weight: '500', color: SOFT, name: `Step ${index + 1} description` }));
  });
  el.push(text({ x: 52, y: 948, w: 690, h: 36, text: 'A LITTLE READING EVERY DAY ADDS UP TO A BIG ADVENTURE.', size: 14, weight: '900', font: FONT_DISPLAY, color: '#1e3a8a', align: 'center', name: 'Station guide encouragement' }));
  el.push(text({ x: 52, y: 995, w: 690, h: 22, text: 'Champs Reading Corner  •  [School Name]', size: 10, weight: '600', color: MUTED, align: 'center', name: 'Station guide footer' }));

  return page({ id: 'page-champs-reading-station-guide', name: 'Reading Station Guide', width: A4_PORT_W, height: A4_PORT_H, orientation: 'portrait', margin: M_PORT, elements: el });
}

function shelfLabelsPage(): Page {
  startPage();
  const el: PublisherElement[] = [];
  el.push(text({ x: 46, y: 40, w: 700, h: 48, text: 'READING CORNER SHELF LABELS', size: 29, weight: '900', font: FONT_DISPLAY, color: '#0f766e', align: 'center', name: 'Shelf label sheet title' }));
  el.push(text({ x: 48, y: 91, w: 698, h: 21, text: 'Six sturdy labels — print, cut on the dashed line, and attach to your shelves.', size: 11, weight: '500', color: SOFT, align: 'center', name: 'Shelf label instructions' }));
  const labels = [
    { title: 'FILIPINO STORIES', note: 'Kuwentong Pilipino', icon: 'rc-sticker-filipino-storybook-stack', color: '#0f766e' },
    { title: 'ENGLISH STORIES', note: 'Picture books & readers', icon: 'rc-sticker-astronaut-kid-reader', color: '#2563eb' },
    { title: 'EASY READERS', note: 'Books to practise with', icon: 'rc-icon-quiet-reading', color: '#d97706' },
    { title: 'BIG BOOKS', note: 'Read together • Share aloud', icon: 'rc-sticker-rocket-bookshelf', color: '#7c3aed' },
    { title: 'FACTS & NONFICTION', note: 'Explore • Ask • Discover', icon: 'rc-sticker-reading-trail-milestone', color: '#0891b2' },
    { title: 'BOOKS TO RETURN', note: 'Please place books here', icon: 'rc-icon-return-shelf', color: '#e11d48' },
  ];
  labels.forEach((label, index) => {
    const col = index % 2;
    const row = Math.floor(index / 2);
    const x = col === 0 ? 50 : 407;
    const y = 132 + row * 305;
    el.push(shape({ x, y, w: 337, h: 278, fill: '#fffef9', stroke: '#64748b', width: 1.2, dash: 'dashed', radius: 12, name: `${label.title} cut line` }));
    el.push(shape({ x: x + 1, y: y + 1, w: 335, h: 48, fill: label.color, name: `${label.title} colour bar` }));
    el.push(text({ x: x + 12, y: y + 11, w: 313, h: 28, text: label.title, size: 17, weight: '900', font: FONT_DISPLAY, color: WHITE, align: 'center', valign: 'middle', name: `${label.title} title` }));
    const wideArt = label.icon === 'rc-sticker-filipino-storybook-stack';
    el.push(readingCornerPiece({ id: label.icon, x: x + (wideArt ? 119 : 127), y: y + 66, w: wideArt ? 100 : 82, h: wideArt ? 75 : 82, locked: true, name: `${label.title} illustration` }));
    el.push(text({ x: x + 18, y: y + 162, w: 301, h: 32, text: label.note, size: 12, weight: '600', color: '#334155', align: 'center', name: `${label.title} shelf note` }));
    el.push(rule(x + 38, y + 211, 261, '#d7dce2', 1));
    el.push(text({ x: x + 22, y: y + 224, w: 293, h: 20, text: 'CHAMPS READING CORNER', size: 8, weight: '600', ls: 1.6, color: MUTED, align: 'center', name: `${label.title} footer` }));
  });
  el.push(text({ x: 50, y: 1051, w: 694, h: 20, text: 'Keep shelves tidy: choose a book, read with care, and return it to its home.', size: 10, weight: '600', color: SOFT, align: 'center', name: 'Shelf labels footer' }));
  return page({ id: 'page-champs-reading-shelf-labels', name: 'Shelf Labels — 6 Up', width: A4_PORT_W, height: A4_PORT_H, orientation: 'portrait', margin: M_PORT, elements: el });
}

function bookOfTheWeekPage(): Page {
  startPage();
  const el: PublisherElement[] = [];
  el.push(shape({ x: 38, y: 34, w: 718, h: 135, fill: '#1e3a8a', radius: 18, name: 'Book of the week header' }));
  el.push(text({ x: 64, y: 56, w: 540, h: 52, text: 'BOOK OF THE WEEK', size: 36, weight: '900', font: FONT_DISPLAY, color: WHITE, name: 'Book of the week title' }));
  el.push(text({ x: 67, y: 116, w: 520, h: 24, text: 'A reader’s recommendation for our classroom shelf.', size: 13, weight: '600', color: '#dbeafe', name: 'Book of the week subtitle' }));
  el.push(readingCornerPiece({ id: 'rc-sticker-filipino-storybook-stack', x: 638, y: 57, w: 96, h: 72, locked: true, name: 'Storybook stack' }));
  el.push(text({ x: 51, y: 185, w: 335, h: 24, text: 'Week of: __________________________', size: 12, weight: '600', color: SOFT, name: 'Week of field' }));
  el.push(text({ x: 410, y: 185, w: 335, h: 24, text: 'Reader: ____________________________', size: 12, weight: '600', color: SOFT, name: 'Reader field' }));

  el.push(shape({ x: 48, y: 222, w: 698, h: 181, fill: WHITE, stroke: '#d9e2ef', width: 1.2, radius: 12, name: 'Book details card' }));
  el.push(shape({ x: 48, y: 222, w: 698, h: 39, fill: '#dbeafe', name: 'Book details heading band' }));
  el.push(text({ x: 65, y: 232, w: 660, h: 22, text: 'THE BOOK', size: 14, weight: '900', color: '#1e3a8a', name: 'Book details label' }));
  el.push(shape({ x: 70, y: 276, w: 126, h: 105, fill: '#fffdf7', stroke: '#94a3b8', width: 1.2, dash: 'dashed', radius: 6, name: 'Draw the cover box' }));
  el.push(text({ x: 82, y: 318, w: 102, h: 26, text: 'DRAW THE\nCOVER', size: 10, weight: '600', color: MUTED, align: 'center', valign: 'middle', name: 'Cover prompt' }));
  el.push(text({ x: 220, y: 277, w: 504, h: 22, text: 'Title: __________________________________________________________', size: 12, weight: '600', color: SOFT, name: 'Book title field' }));
  el.push(text({ x: 220, y: 316, w: 504, h: 22, text: 'Author: ________________________________________________________', size: 12, weight: '600', color: SOFT, name: 'Book author field' }));
  el.push(text({ x: 220, y: 355, w: 504, h: 22, text: 'Genre / reading level: ___________________________________________', size: 12, weight: '600', color: SOFT, name: 'Genre and level field' }));

  el.push(shape({ x: 48, y: 426, w: 698, h: 235, fill: '#fffef9', stroke: '#d9e2ef', width: 1.2, radius: 12, name: 'Story summary card' }));
  el.push(shape({ x: 48, y: 426, w: 698, h: 38, fill: '#ccfbf1', name: 'Summary heading band' }));
  el.push(text({ x: 65, y: 436, w: 660, h: 22, text: 'A STORY IN MY WORDS', size: 14, weight: '900', color: '#115e59', name: 'Summary heading' }));
  [490, 528, 566, 604, 642].forEach((y, index) => el.push(rule(68, y, 656, index === 4 ? '#e5e7eb' : '#d8dedf', 1)));

  el.push(shape({ x: 48, y: 684, w: 698, h: 135, fill: '#fff7ed', stroke: '#fed7aa', width: 1.2, radius: 12, name: 'Favourite part card' }));
  el.push(text({ x: 68, y: 703, w: 650, h: 26, text: 'MY FAVOURITE PART WAS…', size: 14, weight: '900', color: '#9a3412', name: 'Favourite part prompt' }));
  el.push(rule(68, 760, 656, '#ead3bf', 1));
  el.push(rule(68, 798, 656, '#ead3bf', 1));

  el.push(shape({ x: 48, y: 843, w: 698, h: 114, fill: '#f1f5f9', stroke: '#d7dee7', width: 1.2, radius: 12, name: 'Recommendation card' }));
  el.push(text({ x: 68, y: 860, w: 420, h: 25, text: 'I RECOMMEND THIS BOOK BECAUSE…', size: 13, weight: '900', color: '#334155', name: 'Recommendation prompt' }));
  el.push(rule(68, 905, 420, '#cbd5e1', 1));
  el.push(text({ x: 533, y: 864, w: 175, h: 19, text: 'MY RATING', size: 10, weight: '800', color: SOFT, align: 'center', name: 'Rating label' }));
  el.push(text({ x: 525, y: 889, w: 190, h: 32, text: '☆  ☆  ☆  ☆  ☆', size: 23, weight: '600', color: '#d97706', align: 'center', name: 'Five-star rating' }));
  el.push(text({ x: 48, y: 989, w: 698, h: 25, text: 'Champs Reading Corner  •  [School Name]  •  School Year 2026–2027', size: 10, weight: '600', color: MUTED, align: 'center', name: 'Book of the week footer' }));

  return page({ id: 'page-champs-book-of-week', name: 'Book of the Week', width: A4_PORT_W, height: A4_PORT_H, orientation: 'portrait', margin: M_PORT, elements: el });
}

function readingBookmarksPage(): Page {
  startPage();
  const el: PublisherElement[] = [];
  el.push(text({ x: 48, y: 40, w: 698, h: 42, text: 'CHAMPS READING BOOKMARKS', size: 28, weight: '900', font: FONT_DISPLAY, color: '#1e3a8a', align: 'center', name: 'Bookmark sheet title' }));
  el.push(text({ x: 48, y: 87, w: 698, h: 20, text: 'Four keepsakes for a favourite story — cut along the dashed lines.', size: 10.5, weight: '500', color: SOFT, align: 'center', name: 'Bookmark sheet instructions' }));
  const bookmarks = [
    { title: 'READ WITH WONDER', line: 'Read  •  Imagine  •  Grow', icon: 'rc-sticker-reading-trail-milestone', color: '#0f766e' },
    { title: 'BASA AT MANGARAP', line: 'Bawat pahina, bagong mundo', icon: 'rc-sticker-filipino-storybook-stack', color: '#d97706' },
    { title: 'ONE MORE CHAPTER', line: 'Stories take you farther', icon: 'rc-sticker-astronaut-kid-reader', color: '#4338ca' },
    { title: 'BATANG MAMBABASA', line: 'Handle every book with care', icon: 'rc-badge-batang-mambabasa-seal', color: '#e11d48' },
  ];
  bookmarks.forEach((bookmark, index) => {
    const col = index % 2;
    const row = Math.floor(index / 2);
    const x = col === 0 ? 56 : 408;
    const y = 122 + row * 462;
    el.push(shape({ x, y, w: 328, h: 438, fill: '#fffdf7', stroke: '#64748b', width: 1.3, dash: 'dashed', radius: 16, name: `${bookmark.title} cut line` }));
    el.push(shape({ x: x + 14, y: y + 14, w: 300, h: 410, fill: 'transparent', stroke: bookmark.color, width: 2, radius: 12, name: `${bookmark.title} inner border` }));
    el.push(shape({ x: x + 14, y: y + 14, w: 300, h: 14, fill: bookmark.color, name: `${bookmark.title} top stripe` }));
    el.push(readingCornerPiece({ id: bookmark.icon, x: x + 110, y: y + 54, w: bookmark.icon === 'rc-sticker-filipino-storybook-stack' ? 108 : 104, h: bookmark.icon === 'rc-sticker-filipino-storybook-stack' ? 81 : 104, locked: true, name: `${bookmark.title} illustration` }));
    el.push(text({ x: x + 28, y: y + 183, w: 272, h: 53, text: bookmark.title, size: 18, weight: '900', font: FONT_DISPLAY, color: bookmark.color, align: 'center', valign: 'middle', name: `${bookmark.title} motto` }));
    el.push(text({ x: x + 34, y: y + 245, w: 260, h: 44, text: bookmark.line, size: 11, weight: '600', color: SOFT, align: 'center', valign: 'middle', name: `${bookmark.title} message` }));
    el.push(shape({ x: x + 147, y: y + 306, w: 34, h: 34, kind: 'circle', fill: '#fffdf7', stroke: bookmark.color, width: 1.3, name: `${bookmark.title} punch mark` }));
    el.push(rule(x + 63, y + 378, 202, '#d8dee7', 1));
    el.push(text({ x: x + 60, y: y + 386, w: 208, h: 18, text: 'MY NAME', size: 8, weight: '600', ls: 2, color: MUTED, align: 'center', name: `${bookmark.title} name line` }));
  });
  el.push(text({ x: 52, y: 1053, w: 690, h: 18, text: 'Tip: laminate for longer life. Keep the ribbon outside the book, not the spine.', size: 9.5, weight: '600', color: MUTED, align: 'center', name: 'Bookmark footer' }));
  return page({ id: 'page-champs-reading-bookmarks', name: 'Bookmarks — 4 Up', width: A4_PORT_W, height: A4_PORT_H, orientation: 'portrait', margin: M_PORT, elements: el });
}

function readingChampionCertificatePage(): Page {
  startPage();
  const el: PublisherElement[] = [];
  el.push(shape({ x: 28, y: 24, w: A4_LAND_W - 56, h: A4_LAND_H - 48, fill: '#fffdf7', stroke: '#0f766e', width: 3, name: 'Certificate outer frame' }));
  el.push(shape({ x: 39, y: 35, w: A4_LAND_W - 78, h: A4_LAND_H - 70, fill: 'transparent', stroke: '#d5b76a', width: 1.4, name: 'Certificate inner frame' }));
  el.push(readingCornerPiece({ id: 'rc-badge-batang-mambabasa-seal', x: 65, y: 77, w: 160, h: 160, locked: true, name: 'Reading champion seal' }));
  el.push(text({ x: 242, y: 83, w: 640, h: 63, text: 'READING CHAMPION', size: 42, weight: '900', font: FONT_DISPLAY, wordArt: 'trophy-gold', color: '#1e3a8a', align: 'center', valign: 'middle', name: 'Certificate title' }));
  el.push(text({ x: 262, y: 157, w: 600, h: 31, text: 'CHAMPS READING CORNER  •  CERTIFICATE OF ACHIEVEMENT', size: 12, weight: '800', ls: 1.8, color: '#0f766e', align: 'center', name: 'Certificate subtitle' }));
  el.push(readingCornerPiece({ id: 'rc-sticker-filipino-storybook-stack', x: 902, y: 91, w: 150, h: 112, locked: true, name: 'Storybook stack seal accent' }));
  el.push(text({ x: 264, y: 231, w: 594, h: 29, text: 'This certificate is proudly presented to', size: 16, weight: '500', color: SOFT, align: 'center', name: 'Presented to' }));
  el.push(text({ x: 192, y: 283, w: 738, h: 66, text: '[LEARNER NAME]', size: 34, weight: '800', font: FONT_DISPLAY, color: '#1e3a8a', align: 'center', valign: 'middle', name: 'Learner name' }));
  el.push(rule(250, 353, 620, '#b7c9c3', 1.6));
  el.push(text({ x: 218, y: 378, w: 684, h: 53, text: 'for curiosity, perseverance, and a joyful journey\nthrough the world of books.', size: 16, weight: '500', color: '#334155', align: 'center', valign: 'middle', name: 'Achievement citation' }));
  el.push(shape({ x: 335, y: 468, w: 452, h: 59, fill: '#ecfdf5', stroke: '#bbded2', width: 1, radius: 14, name: 'Reading achievement panel' }));
  el.push(text({ x: 350, y: 486, w: 422, h: 25, text: 'BOOKS READ: ________     GRADE & SECTION: __________________', size: 12, weight: '600', color: '#115e59', align: 'center', name: 'Reading achievement details' }));
  el.push(text({ x: 170, y: 580, w: 310, h: 26, text: 'Date: __________________________', size: 12, weight: '600', color: SOFT, align: 'center', name: 'Certificate date' }));
  el.push(text({ x: 645, y: 580, w: 310, h: 26, text: 'School Year: _____________________', size: 12, weight: '600', color: SOFT, align: 'center', name: 'Certificate school year' }));
  el.push(rule(157, 683, 325, '#64748b', 1.3));
  el.push(rule(642, 683, 325, '#64748b', 1.3));
  el.push(text({ x: 157, y: 692, w: 325, h: 22, text: 'TEACHER / ADVISER', size: 9, weight: '800', ls: 1.6, color: '#475569', align: 'center', name: 'Teacher signature' }));
  el.push(text({ x: 642, y: 692, w: 325, h: 22, text: 'READING COORDINATOR', size: 9, weight: '800', ls: 1.6, color: '#475569', align: 'center', name: 'Coordinator signature' }));
  el.push(text({ x: 194, y: 727, w: 735, h: 20, text: '[School Name]  •  Schools Division of [Division]', size: 10, weight: '600', color: MUTED, align: 'center', name: 'Certificate school footer' }));
  return page({ id: 'page-champs-reading-certificate', name: 'Reading Champion Certificate', width: A4_LAND_W, height: A4_LAND_H, orientation: 'landscape', margin: M_LAND, elements: el });
}

/* ------------------------------------------------------------------ *
 * The definitions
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
  {
    id: 'champs-reading-rules-a4',
    name: 'Reading Corner Rules Poster (A4)',
    description: 'A friendly A4 routine poster with five editable reminders, watercolor book-care icons and a Batang Mambabasa seal for a welcoming Champs Reading Corner.',
    category: 'Champs Reading',
    thumbnailColor: '#0f766e',
    thumbnailGradient: 'linear-gradient(135deg, #0f766e 0%, #14b8a6 52%, #fef3c7 100%)',
    project: project('proj-champs-reading-rules', 'Reading Corner Rules.pub', 'a4', [readingRulesPage()]),
  },
  {
    id: 'champs-reading-100-books-tracker',
    name: '100-Book Reading Trail Tracker',
    description: 'An A4 learner tracker with 100 numbered check-off circles, name and section fields, a next-goal prompt and an encouraging milestone finish.',
    category: 'Champs Reading',
    thumbnailColor: '#1e3a8a',
    thumbnailGradient: 'linear-gradient(135deg, #1e3a8a 0%, #2563eb 55%, #fbbf24 100%)',
    project: project('proj-champs-reading-100-books', '100-Book Reading Trail.pub', 'a4', [reading100BooksPage()]),
  },
  {
    id: 'champs-reading-station-guide',
    name: 'Reading Station Guide (A4)',
    description: 'A four-step classroom guide for choosing a just-right book, settling into a reading spot, reading thoughtfully, and logging and returning the book.',
    category: 'Champs Reading',
    thumbnailColor: '#2563eb',
    thumbnailGradient: 'linear-gradient(135deg, #1e3a8a 0%, #2563eb 50%, #bfdbfe 100%)',
    project: project('proj-champs-reading-station', 'Reading Station Guide.pub', 'a4', [readingStationGuidePage()]),
  },
  {
    id: 'champs-reading-shelf-labels-6up',
    name: 'Reading Corner Shelf Labels (6-Up)',
    description: 'Six editable, dashed-cut A4 shelf labels for Filipino stories, English stories, easy readers, big books, nonfiction and returns.',
    category: 'Champs Reading',
    thumbnailColor: '#0d9488',
    thumbnailGradient: 'linear-gradient(135deg, #0d9488 0%, #2563eb 45%, #f59e0b 100%)',
    project: project('proj-champs-reading-shelf-labels', 'Reading Corner Shelf Labels.pub', 'a4', [shelfLabelsPage()]),
  },
  {
    id: 'champs-reading-book-of-the-week',
    name: 'Book of the Week Feature Sheet',
    description: 'An A4 classroom feature sheet with writable book and author details, a story-summary area, favourite-part prompt, recommendation and five-star rating.',
    category: 'Champs Reading',
    thumbnailColor: '#1e3a8a',
    thumbnailGradient: 'linear-gradient(135deg, #1e3a8a 0%, #0f766e 55%, #fbbf24 100%)',
    project: project('proj-champs-book-of-week', 'Book of the Week.pub', 'a4', [bookOfTheWeekPage()]),
  },
  {
    id: 'champs-reading-bookmarks-4up',
    name: 'Champs Reading Bookmarks (4-Up)',
    description: 'Four cut-out A4 bookmarks with editable Filipino and English reading mottos, transparent watercolor illustrations, a name line and a punch mark.',
    category: 'Champs Reading',
    thumbnailColor: '#d97706',
    thumbnailGradient: 'linear-gradient(135deg, #0f766e 0%, #d97706 52%, #e11d48 100%)',
    project: project('proj-champs-reading-bookmarks', 'Champs Reading Bookmarks.pub', 'a4', [readingBookmarksPage()]),
  },
  {
    id: 'champs-reading-champion-certificate',
    name: 'Batang Mambabasa Reading Champion Certificate',
    description: 'An editable A4 landscape certificate recognising a learner’s curiosity, perseverance and reading milestones, with name, books-read, date and signature fields.',
    category: 'Champs Reading',
    thumbnailColor: '#d97706',
    thumbnailGradient: 'linear-gradient(135deg, #1e3a8a 0%, #d97706 60%, #fff7ed 100%)',
    project: project('proj-champs-reading-certificate', 'Batang Mambabasa Certificate.pub', 'a4-landscape', [readingChampionCertificatePage()]),
  },
];
