/**
 * The application identity, derived from the delivered artwork.
 *
 * `public/brand/studiopress-icon-master.png` is the official asset, kept exactly as delivered — not redrawn,
 * not recoloured, not re-composed. Everything else here is that same square, scaled down. Scaling is the only
 * operation this script is allowed to perform on the artwork, and every derivative keeps the 1:1 aspect: an icon
 * that is 512 × 512 came from a 1254 × 1254 master, so nothing is stretched.
 *
 * Two things are *derived* rather than copied, and both are matte work rather than decoration:
 *
 *   · **rounded** — the delivered art is a squircle on a black matte. The matte is not artwork, so it is clipped
 *     away at the artwork's own corner radius, which is what lets the mark sit on a light surface without a
 *     black square behind it.
 *   · **full-bleed** — Apple and Android apply their own masks and want no transparency, so the matte is filled
 *     with the artwork's own indigo and the mark sits inside the safe zone.
 *
 *   npm run assets:identity
 */
import { createCanvas, loadImage } from '@napi-rs/canvas';
import { existsSync, mkdirSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const OUT = 'public/brand';
/** The delivered artwork, kept outside `public/` so the master is a source of record rather than a download. */
const MASTER = 'brand/studiopress-icon-master.png';
/** The artwork's own silhouette. Measured from the deliverable, not guessed: the matte ends ~23.5 % in. */
const CORNER_RADIUS = 0.235;
/** The mark's own indigo, sampled from the delivered art — used to fill the matte, never to tint the mark. */
const INDIGO = '#180C80';

const ROUNDED = [
  ['studiopress-icon-512.png', 512],
  ['studiopress-icon-192.png', 192],
  ['studiopress-favicon-64.png', 64],
  ['studiopress-favicon-32.png', 32],
];
const FULL_BLEED = [
  ['studiopress-icon-180.png', 180, 0.94],
  ['studiopress-icon-maskable-512.png', 512, 0.8],
];

/** Rounded-rect path, the shape the artwork already has. */
function roundedPath(ctx, size, radius) {
  const r = Math.min(radius, size / 2);
  ctx.beginPath();
  ctx.moveTo(r, 0);
  ctx.arcTo(size, 0, size, size, r);
  ctx.arcTo(size, size, 0, size, r);
  ctx.arcTo(0, size, 0, 0, r);
  ctx.arcTo(0, 0, size, 0, r);
  ctx.closePath();
}

async function main() {
  if (!existsSync(MASTER)) {
    console.error(`Missing ${MASTER}. The delivered artwork is the source of record.`);
    process.exit(1);
  }
  if (!existsSync(OUT)) mkdirSync(OUT, { recursive: true });

  const art = await loadImage(MASTER);
  if (art.width !== art.height) {
    console.error(`The master is ${art.width} × ${art.height}; the identity is square by definition.`);
    process.exit(1);
  }

  const written = [];
  const emit = (file, size, draw) => {
    const canvas = createCanvas(size, size);
    const ctx = canvas.getContext('2d');
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    draw(ctx, size);
    const bytes = canvas.toBuffer('image/png');
    writeFileSync(join(OUT, file), bytes);
    written.push({ file, size, bytes: bytes.length });
  };

  for (const [file, size] of ROUNDED) {
    emit(file, size, (ctx) => {
      ctx.save();
      roundedPath(ctx, size, size * CORNER_RADIUS);
      ctx.clip();
      // Square in, square out: no scale on one axis, ever.
      ctx.drawImage(art, 0, 0, size, size);
      ctx.restore();
    });
  }

  for (const [file, size, inset] of FULL_BLEED) {
    emit(file, size, (ctx) => {
      ctx.fillStyle = INDIGO;
      ctx.fillRect(0, 0, size, size);
      const inner = size * inset;
      const offset = (size - inner) / 2;
      ctx.save();
      ctx.translate(offset, offset);
      roundedPath(ctx, inner, inner * CORNER_RADIUS);
      ctx.clip();
      ctx.drawImage(art, 0, 0, inner, inner);
      ctx.restore();
    });
  }

  for (const item of written) {
    console.log(`${item.file.padEnd(36)} ${item.size}×${item.size}  ${(item.bytes / 1024).toFixed(0)} kB`);
  }
  console.log(`master ${statSync(MASTER).size / 1024 | 0} kB`);
}

main();
