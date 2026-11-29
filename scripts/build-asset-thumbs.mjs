/**
 * Gallery renditions of every bitmap in `public/assets`.
 *
 * The rule this script exists to keep: **art a preview draws gets a thumb beside it**. A template
 * card paints its whole page at ~252 CSS px, so pointing it at a full 1056×816 plate costs 1–2.4 MB
 * per card on the wire — eight cards in view was ~8 MB before this. Every bitmap therefore has a
 * ≤400px WebP in a `thumbs/` folder next to it, and the preview renderers ask for that instead
 * (`src/utils/assetThumb.ts`, `ElementRenderer`'s `assetVariant`).
 *
 * The manifest it writes (`public/assets/thumbs.json`) records the byte size each thumb was made
 * from, which is what lets `npm run check:perf` tell a *stale* thumb from a fresh one without
 * guessing at timestamps — mtimes mean nothing after a clone.
 *
 *   npm run assets:thumbs          # make whatever is missing or stale
 *   npm run assets:thumbs -- --force   # re-encode everything
 *   npm run assets:thumbs -- --check   # exit 1 if anything is missing or stale (CI)
 *
 * Adding art is therefore two commands: drop the PNG in `public/assets/...`, then run the first
 * one. Forgetting the second is what the gate catches, by name and by file.
 */
import { createCanvas, loadImage } from '@napi-rs/canvas';
import { existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';

const ASSET_ROOT = 'public/assets';
const MANIFEST = join(ASSET_ROOT, 'thumbs.json');
/** The ceiling for a gallery thumb. Template cards paint their page at ~252 CSS px and the sidebar's
 *  stock tiles at ~96 px, so 400 px covers a 2x screen without shipping pixels nobody sees; a
 *  decoded 400 px RGBA thumb is 0.6 MB against a plate's ~3.4 MB. */
const MAX_WIDTH = 400;
/** Thumbs are sized for the slot they fill, not for the art behind them. The clipart kit renders
 *  as ~130 px tiles in a three-column grid (260 px on a 2x screen), so a 512 px thumb there is four
 *  times the pixels anyone ever sees — and the kit has twenty-four of them. */
const MAX_WIDTH_BY_DIR = [[join(ASSET_ROOT, 'cliparts'), 256]];
const maxWidthFor = (file) =>
  MAX_WIDTH_BY_DIR.find(([dir]) => file.startsWith(dir))?.[1] ?? MAX_WIDTH;
const QUALITY = 78;
/** A thumb that misses this is re-encoded down the quality ladder, so the gate's budget is a
 *  property of the tool rather than a thing someone has to notice. */
const TARGET_BYTES = 56 * 1024;
const QUALITY_LADDER = [78, 72, 66, 60];
const BITMAP = /\.(png|jpe?g|webp)$/i;

const args = new Set(process.argv.slice(2));
const checkOnly = args.has('--check');
const force = args.has('--force');

const walk = (dir) => {
  const files = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === 'thumbs') continue;
    const full = join(dir, entry.name);
    if (entry.isDirectory()) files.push(...walk(full));
    else if (BITMAP.test(entry.name)) files.push(full);
  }
  return files;
};

/** `public/assets/certificates/x.png` → `assets/certificates/thumbs/x.webp` (manifest key form). */
const keyOf = (file) => relative('public', file).split('\\').join('/');
const thumbOf = (file) => {
  const key = keyOf(file);
  const slash = key.lastIndexOf('/');
  const stem = key.slice(slash + 1).replace(BITMAP, '');
  return `${key.slice(0, slash)}/thumbs/${stem}.webp`;
};

const previous = existsSync(MANIFEST)
  ? JSON.parse(readFileSync(MANIFEST, 'utf8'))
  : { assets: {} };

const files = existsSync(ASSET_ROOT) ? walk(ASSET_ROOT).sort() : [];
const assets = {};
const stale = [];
const missing = [];
let encoded = 0;
let bytesIn = 0;
let bytesOut = 0;

for (const file of files) {
  const key = keyOf(file);
  const thumbKey = thumbOf(file);
  const thumbPath = join('public', thumbKey);
  const sourceBytes = statSync(file).size;
  const before = previous.assets[key];
  const upToDate =
    !force &&
    existsSync(thumbPath) &&
    before &&
    before.bytes === sourceBytes &&
    before.thumb === thumbKey;

  let meta;
  if (upToDate) {
    meta = before;
  } else {
    if (existsSync(thumbPath)) stale.push(thumbKey);
    else missing.push(thumbKey);
    if (checkOnly) {
      assets[key] = { bytes: sourceBytes, thumb: thumbKey, width: 0, height: 0, thumbBytes: 0 };
      continue;
    }
    const image = await loadImage(file);
    const width = Math.min(maxWidthFor(file), image.width);
    const height = Math.max(1, Math.round((image.height * width) / image.width));
    const canvas = createCanvas(width, height);
    canvas.getContext('2d').drawImage(image, 0, 0, width, height);
    mkdirSync(dirname(thumbPath), { recursive: true });
    let usage = 0;
    for (const quality of QUALITY_LADDER) {
      usage = quality;
      writeFileSync(thumbPath, canvas.toBuffer('image/webp', quality));
      if (statSync(thumbPath).size <= TARGET_BYTES) break;
    }
    encoded += 1;
    meta = {
      bytes: sourceBytes,
      width: image.width,
      height: image.height,
      thumb: thumbKey,
      quality: usage,
      thumbBytes: statSync(thumbPath).size,
    };
  }
  assets[key] = meta;
  bytesIn += meta.bytes;
  bytesOut += existsSync(thumbPath) ? statSync(thumbPath).size : 0;
}

const manifest = {
  note: 'Gallery renditions for public/assets. Regenerate with `npm run assets:thumbs`; `npm run check:perf` fails if this list and the files disagree.',
  maxWidth: MAX_WIDTH,
  quality: QUALITY,
  assets,
};

if (!checkOnly) writeFileSync(MANIFEST, `${JSON.stringify(manifest, null, 2)}\n`);

const kb = (n) => `${(n / 1024).toFixed(1)} kB`;
const missingArt = files.length === 0 ? ['no bitmaps found under public/assets'] : [];

if (checkOnly) {
  if (!existsSync(MANIFEST)) {
    console.error('\n  no public/assets/thumbs.json — run `npm run assets:thumbs` once\n');
    process.exit(1);
  }
  const problems = [...missingArt, ...missing.map((t) => `missing ${t}`), ...stale.map((t) => `stale ${t}`)];
  if (problems.length > 0) {
    console.error(`\n${problems.length} thumbnail problem(s):\n`);
    for (const problem of problems) console.error(`  ✗ ${problem}`);
    console.error('\n  run `npm run assets:thumbs` to fix\n');
    process.exit(1);
  }
  console.log(`\nEvery bitmap has a fresh thumb (${files.length} of them).\n`);
  process.exit(0);
}

if (missingArt.length > 0) {
  console.error(missingArt[0]);
  process.exit(1);
}

console.log(
  `\n${files.length} bitmaps · ${encoded} encoded this run · ` +
    `${kb(bytesIn)} of art → ${kb(bytesOut)} of thumbs (${(bytesOut / bytesIn * 100).toFixed(0)}%)`,
);
if (missing.length) console.log(`  made ${missing.length} missing thumb(s)`);
if (stale.length) console.log(`  refreshed ${stale.length} stale thumb(s)`);
console.log(`  manifest ${MANIFEST}\n`);
