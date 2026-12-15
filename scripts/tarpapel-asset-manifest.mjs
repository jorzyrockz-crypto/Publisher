#!/usr/bin/env node
/**
 * The asset hazard manifest for tarpapel templates — generated, not typed.
 *
 * A poster template is a list of public paths, and a path says nothing about what the picture
 * actually is. Some pieces in `public/asset-packs` cannot be placed like a sticker, and neither
 * problem is visible in a thumbnail:
 *
 *   checkerboard  a fake-transparency grid baked into the pixels — opaque white and opaque dark-grey
 *                 squares, alpha 255 throughout. Painted anywhere, it prints as a chequerboard. The
 *                 Nutrition Month food plates are the ones that bite: a plate of rice and eggs is
 *                 exactly what a canteen poster wants, and it cannot be used.
 *   white-box     an opaque flat-white interior covering most of the centre. A border, a corner
 *                 frame, a stamp drawn on a white card. Full-bleed it is fine — its white middle is
 *                 the paper the type sits on. As a floating stamp it prints as a white rectangle.
 *
 * Two things read this file: `scripts/check-tarpapel-templates.mjs`, which refuses to let a hazard be
 * used as a floating stamp, and whoever designs the next poster.
 *
 *   npm run assets:tarpapel-hazards          # regenerate
 *
 * The checker detector is a fingerprint, because a false positive costs a designer a good asset and a
 * false negative ships a chequerboard to a school. Six candidate rules were measured against the 383
 * shipped bitmaps before this one; the five that failed all fired on pale artwork (paper, snow, a
 * sprite's white die-cut edge) and none of them caught the plates. What actually distinguishes a
 * baked checker is **repetition with a stable period**: a flat white and a flat dark colour alternating
 * in runs of the same length, at least seven times across a row, the same way on row after row.
 * Nothing drawn or photographed does that — a die-cut edge alternates once.
 */
import { createCanvas, loadImage } from '@napi-rs/canvas';
import { readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const ROOT = 'public/asset-packs';
const OUT = 'src/constants/tarpapelAssetHazards.ts';

/** Below this alpha an asset has real transparency, and a real sticker cannot be a checker. */
const OPAQUE_ALPHA = 200;
/** The two halves of the baked grid: a flat near-white, and a flat darker neutral at least 24 levels
 * below it. The shipped plates use 255 against 84; the charm bracelet uses 255 against 190. */
const WHITE_MIN = 250;
const GREY_MAX = 236;
const MIN_SEPARATION = 24;
/** A tile is 4–64 px in the shipped renditions; anything longer is artwork, not a grid. */
const MIN_TILE = 4;
const MAX_TILE = 64;
/** Seven alternations is three full squares each way, and no real drawing repeats that. */
const MIN_ALTERNATIONS = 7;
/** Run lengths must be *the same length*: median absolute deviation within 30 % of the median. */
const MAX_DEVIATION = 0.3;
/** Fields that need three squares in both directions to count as a grid. */
const MIN_ROWS_WITH_GRID = 8;
/** A flat-white centre this large is a card, not a picture. */
const WHITE_BOX_CENTRE = 0.55;

const pixelsOf = async (file) => {
  const img = await loadImage(file);
  const canvas = createCanvas(img.width, img.height);
  const ctx = canvas.getContext('2d');
  ctx.drawImage(img, 0, 0);
  const { data } = ctx.getImageData(0, 0, img.width, img.height);
  return { data, width: img.width, height: img.height };
};

/** 0 = neither half, 1 = the white square, 2 = the grey square. */
const makeKlass = (d) => (i) => {
  if (d[i + 3] < OPAQUE_ALPHA) return 0;
  const r = d[i];
  const g = d[i + 1];
  const b = d[i + 2];
  if (Math.max(r, g, b) - Math.min(r, g, b) > 12) return 0;
  const level = (r + g + b) / 3;
  if (level >= WHITE_MIN) return 1;
  if (level <= GREY_MAX && WHITE_MIN - level >= MIN_SEPARATION) return 2;
  return 0;
};

/**
 * One row: the longest alternating stretch whose runs are tile-sized and alike.
 *
 * A tile boundary is a single anti-aliased pixel, so up to two unclassified pixels are allowed
 * *between* squares and count towards nothing — without that the grid reads as a wall and the
 * detector misses the one asset that matters most. The partial runs at each end of a stretch are
 * dropped: they belong to the artwork around the field, not to the grid.
 */
const MAX_EDGE = 2;
const alternatingRunOf = (klass, W, y) => {
  let best = { alternations: 0, period: 0 };
  let x = 0;
  while (x < W) {
    if (!klass((y * W + x) * 4)) {
      x += 1;
      continue;
    }
    const runs = [];
    let prev = klass((y * W + x) * 4);
    let run = 1;
    let edge = 0;
    x += 1;
    while (x < W) {
      const k = klass((y * W + x) * 4);
      if (!k) {
        edge += 1;
        if (edge > MAX_EDGE) break;
        x += 1;
        continue;
      }
      if (edge > 0) edge = 0; // the anti-aliased pixel belongs to neither square
      if (k === prev) run += 1;
      else {
        runs.push(run);
        run = 1;
        prev = k;
        if (runs.length > 80) break;
      }
      x += 1;
    }
    runs.push(run);
    const core = runs.slice(1, -1);
    if (core.length >= MIN_ALTERNATIONS && core.every((r) => r >= MIN_TILE && r <= MAX_TILE)) {
      const sorted = [...core].sort((a, b) => a - b);
      const median = sorted[Math.floor(sorted.length / 2)];
      const deviation = core.reduce((n, r) => n + Math.abs(r - median), 0) / core.length;
      if (deviation <= median * MAX_DEVIATION && core.length > best.alternations) {
        best = { alternations: core.length, period: median };
      }
    }
    if (x === W) break;
  }
  return best;
};

const checkerboard = ({ data, width: W, height: H }) => {
  const klass = makeKlass(data);
  let rows = 0;
  let alternations = 0;
  let period = 0;
  for (let y = 0; y < H; y += 2) {
    const run = alternatingRunOf(klass, W, y);
    if (run.alternations >= MIN_ALTERNATIONS) {
      rows += 1;
      alternations = Math.max(alternations, run.alternations);
      period = period || run.period;
    }
  }
  if (rows < MIN_ROWS_WITH_GRID) return null;
  return { period, alternations, rows };
};

const whiteBox = ({ data: d, width: W, height: H }) => {
  const x0 = Math.round(W * 0.28);
  const x1 = Math.round(W * 0.72);
  const y0 = Math.round(H * 0.28);
  const y1 = Math.round(H * 0.72);
  let white = 0;
  let total = 0;
  for (let y = y0; y < y1; y += 2) {
    for (let x = x0; x < x1; x += 2) {
      const i = (y * W + x) * 4;
      total += 1;
      if (d[i + 3] > 240 && d[i] > 246 && d[i + 1] > 246 && d[i + 2] > 246) white += 1;
    }
  }
  return white / Math.max(1, total);
};

const packs = readdirSync(ROOT, { withFileTypes: true }).filter((entry) => entry.isDirectory());
const rows = [];
/** Every shipped bitmap's own shape, for boxes that must match their art (see `artFit`). */
const TARPAPEL_PACKS = new Set(['school-programs-v1', 'storybook-reading-v1', 'champs-christmas-v1', 'champs-cultural-v1', 'champs-underwater-v1', 'reading-corner-v2']);
const aspects = {};
for (const pack of packs) {
  const dir = join(ROOT, pack.name, 'full');
  for (const file of readdirSync(dir).filter((name) => name.endsWith('.webp')).sort()) {
    const pixels = await pixelsOf(join(dir, file));
    const asset = file.replace(/\.webp$/, '');
    /*
     * Only the packs a tarpapel spec can draw from: the shape map ships in the app bundle, and the
     * other packs' bitmaps are not worth a kilobyte of every page load.
     */
    if (TARPAPEL_PACKS.has(pack.name)) {
      aspects[`asset-packs/${pack.name}/full/${asset}.webp`] = pixels.width / pixels.height;
    }
    const checker = checkerboard(pixels);
    if (checker) {
      rows.push({
        pack: pack.name,
        asset,
        kind: 'checkerboard',
        note: `fake-transparency grid: ${checker.alternations} alternating ${checker.period}px squares on ${checker.rows} rows`,
      });
      continue;
    }
    const box = whiteBox(pixels);
    if (box > WHITE_BOX_CENTRE) {
      rows.push({ pack: pack.name, asset, kind: 'white-box', note: `flat-white interior covers ${(box * 100).toFixed(0)}% of the centre` });
    }
  }
}

const by = (kind) => rows.filter((row) => row.kind === kind);
const line = (row) => `  { pack: '${row.pack}', asset: '${row.asset}', note: '${row.note}' },`;

const source = `/**
 * Tarpapel asset hazards — generated by \`scripts/tarpapel-asset-manifest.mjs\`.
 *
 * Do not edit by hand. \`npm run assets:tarpapel-hazards\` re-measures every bitmap in
 * \`public/asset-packs\` and rewrites this file; \`npm run check:tarpapel-templates\` reads it and
 * refuses to let a hazard be used as a floating stamp. The numbers that decide each entry are in the
 * \`note\`, so a reviewer can check the detector's work rather than trust it.
 *
 * CHECKERBOARD — the picture has a fake-transparency grid baked into its pixels (opaque white and
 * opaque dark-grey squares). Placed anywhere, it prints as a chequerboard. The Nutrition Month food
 * plates are the ones that hurt: a plate of rice and eggs is exactly what a canteen poster wants.
 * Options, in order: re-cut the asset with real alpha; place its subject inside a drawn card; omit it.
 *
 * WHITE-BOX — a frame, border or stamp drawn on opaque white (>= 55 % of the centre is flat white).
 * Full-bleed as a container it is fine — its white middle is the paper the type sits on. As a small
 * floating stamp it prints as a white rectangle with a bit of art round the edge.
 */
export type TarpapelAssetHazard = 'checkerboard' | 'white-box';

export interface TarpapelHazardEntry {
  pack: string;
  asset: string;
  note: string;
}

/** Never place these anywhere on a poster: the grid is in the pixels. */
export const CHECKERBOARD_ASSETS: TarpapelHazardEntry[] = [
${by('checkerboard').map(line).join('\n')}
];

/** Containers only: full-bleed frame scale with type inside, never a floating stamp. */
export const WHITE_BOX_ASSETS: TarpapelHazardEntry[] = [
${by('white-box').map(line).join('\n')}
];

/**
 * Width ÷ height for every shipped bitmap, keyed by the path a template layer carries.
 *
 * A \`contain\` picture sits in its box at its own shape, so the box has to be cut to the art or the
 * sticker floats in a gap. Measured here rather than in the template so the numbers cannot drift from
 * the files. Rounded to a twentieth, which is finer than any box a designer can draw and half the
 * bytes of four decimal places.
 */
export const TARPAPEL_ASSET_ASPECT: Record<string, number> = {
${Object.entries(aspects).map(([path, aspect]) => `  '${path}': ${Math.round(aspect * 20) / 20},`).join('\n')}
};

/** \`asset-packs/<pack>/full/<asset>.webp\` — the path a template layer carries as \`assetId\`. */
export const hazardOf = (relPath: string): TarpapelAssetHazard | null => {
  const match = /asset-packs\\/([^/]+)\\/full\\/([^/]+?)\\.webp$/.exec(relPath);
  if (!match) return null;
  const [, pack, asset] = match;
  if (CHECKERBOARD_ASSETS.some((entry) => entry.pack === pack && entry.asset === asset)) return 'checkerboard';
  if (WHITE_BOX_ASSETS.some((entry) => entry.pack === pack && entry.asset === asset)) return 'white-box';
  return null;
};

/** The paragraph a gate prints when it finds one, written for whoever has to fix it. */
export const describeHazard = (relPath: string): string => {
  const hazard = hazardOf(relPath);
  if (hazard === 'checkerboard') {
    return \`\${relPath} has a fake-transparency checkerboard baked into its pixels and will print as a chequerboard. Re-cut it with real alpha, draw its subject into a card, or omit it.\`;
  }
  if (hazard === 'white-box') {
    return \`\${relPath} is a white-box frame (opaque white middle): full-bleed with type inside it, or not at all.\`;
  }
  return '';
};
`;

writeFileSync(OUT, source);
console.log(`${OUT}: ${by('checkerboard').length} checkerboard, ${by('white-box').length} white-box, from ${packs.length} packs`);
