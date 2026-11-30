/**
 * Re-cut the shipped kits' gallery thumbs from their own `full/` renditions.
 *
 * Why this is not `build-asset-pack.mjs`: that script starts from `.pack-src/<id>.png`, which is generated art and is
 * not in the repository — by design, since it is the input to a cutout step nobody can reproduce from a clone. So the
 * 160 px thumbs that ship are the only gallery rendition that exists for a clean checkout, and they are too small for
 * where they are now drawn.
 *
 * The `full/` cuts are the same artwork at 896 px or more, already masked and trimmed by the pack build, so they are
 * the honest source here: re-cutting from them is a downscale of the thing the thumb was always a downscale of. No
 * detail is invented and the framing cannot shift, because both are the same rectangle.
 *
 *     npm run packs:thumbs            # re-cut every kit's thumbs
 *     npm run packs:thumbs -- --check # exit 1 if any thumb is smaller than the current target
 *
 * The target matches `build-asset-pack.mjs`'s `THUMB_LONG_EDGE`, and `check:ai-studio` fails if the two ever disagree
 * — one number, two readers, or the gallery silently regresses to the size it was drawn for the sidebar.
 */
import { execFileSync } from 'node:child_process';
import { existsSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';

/** Must equal `THUMB_LONG_EDGE` in `build-asset-pack.mjs`. */
export const THUMB_LONG_EDGE = 400;

const PACK_ROOT = 'public/asset-packs';
const checkOnly = process.argv.includes('--check');

/** Kit directories that ship an unpacked `full/` + `thumbs/` pair. */
const packs = () => {
  if (!existsSync(PACK_ROOT)) return [];
  return readdirSync(PACK_ROOT, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => join(PACK_ROOT, entry.name))
    .filter((dir) => existsSync(join(dir, 'full')) && existsSync(join(dir, 'thumbs')));
};

/** ImageMagick's `identify`, so the check reads the real pixel size rather than trusting a filename. */
const longEdge = (file) => {
  const out = execFileSync('identify', ['-format', '%w %h', file], { encoding: 'utf8' });
  const [w, h] = out.trim().split(/\s+/).map(Number);
  return Math.max(w, h);
};

let reCut = 0;
let undersized = 0;
let skipped = 0;

for (const dir of packs()) {
  for (const name of readdirSync(join(dir, 'thumbs'))) {
    if (!/\.webp$/i.test(name)) continue;
    const thumbPath = join(dir, 'thumbs', name);
    const fullPath = join(dir, 'full', name);
    if (!existsSync(fullPath)) {
      // A thumb with no full cut is not something this script can improve; leave it and say so.
      skipped += 1;
      continue;
    }
    const edge = longEdge(thumbPath);
    if (checkOnly) {
      if (edge < THUMB_LONG_EDGE) {
        undersized += 1;
        console.log(`  ✗ ${thumbPath} — ${edge}px, want ${THUMB_LONG_EDGE}px`);
      }
      continue;
    }
    if (edge >= THUMB_LONG_EDGE) continue;
    execFileSync('convert', [
      fullPath,
      '-resize',
      `${THUMB_LONG_EDGE}x${THUMB_LONG_EDGE}>`,
      '-filter',
      'Lanczos',
      '-strip',
      '-quality',
      '82',
      thumbPath,
    ]);
    reCut += 1;
  }
}

if (checkOnly) {
  if (undersized) {
    console.log(`\n${undersized} pack thumb(s) below ${THUMB_LONG_EDGE}px — run \`npm run packs:thumbs\`.`);
    process.exit(1);
  }
  console.log(`Every pack thumb is at least ${THUMB_LONG_EDGE}px on its long edge.`);
} else {
  console.log(
    `Re-cut ${reCut} thumb(s) to ${THUMB_LONG_EDGE}px on the long edge${skipped ? `, left ${skipped} without a full cut` : ''}.`
  );
  if (reCut === 0 && undersized === 0) {
    const sizes = packs().flatMap((dir) =>
      readdirSync(join(dir, 'thumbs'))
        .filter((n) => /\.webp$/i.test(n))
        .map((n) => statSync(join(dir, 'thumbs', n)).size)
    );
    if (sizes.length) {
      const total = sizes.reduce((a, b) => a + b, 0);
      console.log(`  ${sizes.length} thumbs, ${(total / 1024).toFixed(0)} kB total.`);
    }
  }
}
