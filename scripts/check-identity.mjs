/**
 * The identity: one delivered artwork, and derivatives of it that are *only* smaller copies.
 *
 * The user's brief for the logo is unusually strict, and every clause of it is a thing that quietly stops
 * being true: someone redraws the emblem as an SVG "to make it crisp", someone passes width="40" height="22",
 * someone drops the master into `public/` so it can be fetched, someone rounds a corner off by eye. So this
 * gate checks the clauses, not the vibes:
 *
 *   · the master is byte-identical to the delivered file (pinned hash) — a redraw is a different file;
 *   · every derivative is square and exactly the size its name claims;
 *   · every derivative is a *scaled copy* of the master — pixel-compared against a fresh resample of the
 *     master, so a stretched, cropped or recoloured derivative fails here even though it is the right size;
 *   · the master never ships: nothing under `public/` is the 1254 px original;
 *   · the app loads the PNGs, not an SVG emblem, and no surface can stretch the mark (`StudioPressLogo`
 *     passes one number for both axes);
 *   · the palette the UI is built around is the palette sampled from the artwork.
 *
 *   npm run check:identity
 */
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { BRAND, BRAND_GROUND, BRAND_ICONS, BRAND_PALETTE } from '../src/constants/brand.ts';

const MASTER = 'brand/studiopress-icon-master.png';
/** sha256 of the artwork exactly as delivered. If this fails, the file was edited — and editing it is the one
 *  thing the brief forbids. Regenerate the derivatives from a fresh delivery instead of "fixing" the hash. */
const MASTER_SHA256 = '90c94e2c063ba4f52203b18cf75cf27907b2ed91640663363931d35165ae688d';

let failures = 0;
let total = 0;
const check = (name, condition, detail = '') => {
  total += 1;
  if (!condition) {
    failures += 1;
    console.log(`  FAIL  ${name}${detail ? ` — ${detail}` : ''}`);
  }
};
const read = (p) => (existsSync(p) ? readFileSync(p, 'utf8') : '');

// ── The master ─────────────────────────────────────────────────────────────────────────────────────
const masterExists = existsSync(MASTER);
check('the delivered artwork is in the repository, untouched, outside public/', masterExists, MASTER);
const masterBuf = masterExists ? readFileSync(MASTER) : Buffer.alloc(0);
const masterSha = createHash('sha256').update(masterBuf).digest('hex');
check(
  'the master is byte-identical to the delivered PNG (nothing has redrawn or recompressed it)',
  masterSha === MASTER_SHA256,
  `sha256 ${masterSha}`
);

/** PNG IHDR: width/height are big-endian uint32 at byte 16 and 20. */
const pngSize = (buf) =>
  buf.length > 24 && buf.toString('ascii', 1, 4) === 'PNG'
    ? { width: buf.readUInt32BE(16), height: buf.readUInt32BE(20), colorType: buf[25] }
    : null;

const masterSize = pngSize(masterBuf);
check('the master is a PNG', Boolean(masterSize));
check(
  'the master is square — the identity is a square mark, so no derivative can be a crop',
  masterSize?.width === masterSize?.height,
  masterSize ? `${masterSize.width}×${masterSize.height}` : 'unreadable'
);

// ── The derivatives ───────────────────────────────────────────────────────────────────────────────
const sizes = {};
for (const icon of BRAND_ICONS) {
  const buf = existsSync(icon.file) ? readFileSync(icon.file) : Buffer.alloc(0);
  const size = pngSize(buf);
  sizes[icon.file] = size;
  check(`${icon.file} exists`, buf.length > 0);
  check(`${icon.file} is a PNG`, Boolean(size));
  check(
    `${icon.file} is exactly ${icon.size}×${icon.size}`,
    size?.width === icon.size && size?.height === icon.size,
    size ? `${size.width}×${size.height}` : 'unreadable'
  );
  check(
    `${icon.file} keeps the master's proportions`,
    size && masterSize ? Math.abs(size.width / size.height - masterSize.width / masterSize.height) < 1e-6 : false
  );
  // The rounded variants need alpha (the matte is clipped away); full-bleed ones must still be RGBA so the
  // apple/maskable fills are not silently flattened to black.
  check(`${icon.file} carries an alpha channel`, size?.colorType === 6, `colorType ${size?.colorType}`);
}

// Nothing under public/ may be the original artwork.
const publicFiles = existsSync('public/brand') ? readdirSync('public/brand') : [];
for (const file of publicFiles) {
  const buf = readFileSync(`public/brand/${file}`);
  const size = pngSize(buf);
  check(
    `public/brand/${file} is a derivative, not the delivered master`,
    createHash('sha256').update(buf).digest('hex') !== MASTER_SHA256 && (size?.width ?? 0) <= 512,
    size ? `${size.width}×${size.height}` : 'not a PNG'
  );
}
check('the master is not copied into public/', !existsSync('public/brand/studiopress-icon-master.png'));
check('the old SVG favicon is gone', !existsSync('public/favicon.svg'));

// ── Scale-only: compare each derivative against a fresh resample of the master ────────────────────
// Structural checks catch the wrong size; they cannot catch a stretched or recoloured copy that happens to
// have the right dimensions. This compares pixels. `@napi-rs/canvas` is the same dev-dependency that builds
// the icons, so a machine that can build them can check them; where the native binary is missing (a stripped
// CI runner) the pixel comparison is skipped with a note rather than failing a gate it cannot run.
let canvas = null;
try {
  canvas = await import('@napi-rs/canvas');
} catch {
  console.log('  note  @napi-rs/canvas unavailable — pixel comparison skipped, structural checks ran');
}
if (canvas && masterExists) {
  const { createCanvas, loadImage } = canvas;
  const master = await loadImage(masterBuf);
  for (const icon of BRAND_ICONS) {
    const file = icon.file;
    const img = await loadImage(readFileSync(file));
    // Draw master → icon-sized canvas with one uniform scale, then compare to the shipped file.
    const c = createCanvas(icon.size, icon.size);
    const ctx = c.getContext('2d');
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    const inset = file.includes('maskable') ? 0.8 : file.includes('-180') ? 0.94 : 1;
    const draw = icon.size * inset;
    const off = (icon.size - draw) / 2;
    if (inset === 1) {
      ctx.drawImage(master, 0, 0, icon.size, icon.size);
    } else {
      // Full-bleed variants: the matte is filled with the artwork's indigo, mark inset uniformly.
      ctx.fillStyle = BRAND_PALETTE.indigo;
      ctx.fillRect(0, 0, icon.size, icon.size);
      ctx.drawImage(master, off, off, draw, draw);
    }
    const expected = ctx.getImageData(0, 0, icon.size, icon.size).data;
    const shippedCanvas = createCanvas(icon.size, icon.size);
    const sctx = shippedCanvas.getContext('2d');
    sctx.drawImage(img, 0, 0, icon.size, icon.size);
    const actual = sctx.getImageData(0, 0, icon.size, icon.size).data;

    let diff = 0;
    let compared = 0;
    for (let i = 0; i < expected.length; i += 4) {
      // Rounded variants clip the corners; skip fully transparent pixels on either side.
      if (actual[i + 3] === 0 && expected[i + 3] === 0) continue;
      if (inset !== 1 && actual[i + 3] < 24) continue;
      diff += Math.abs(actual[i] - expected[i]);
      diff += Math.abs(actual[i + 1] - expected[i + 1]);
      diff += Math.abs(actual[i + 2] - expected[i + 2]);
      compared += 3;
    }
    const mean = compared ? diff / compared : 0;
    if (process.env.IDENTITY_VERBOSE === '1') console.log(`  · ${file}: ${compared / 3} px compared, mean Δ ${mean.toFixed(2)}`);
    check(
      `${file} is the master scaled, not redrawn or stretched (mean channel Δ ${mean.toFixed(2)})`,
      mean <= 6,
      `mean channel difference ${mean.toFixed(2)} — over 6 means a different picture, not a resample`
    );
  }
}

// ── The mark's contract ──────────────────────────────────────────────────────────────────────────
// `BRAND.mark` is what every component paints, so it must point at a derivative that ships, and its radius
// must be the artwork's own — the clip is what removes the black matte, and a made-up radius leaves a rim.
// The mark's src is a *page* URL, so it is relative to the project path (`./brand/…`); on disk that is
// `public/brand/…`. Strip the leading `./` rather than prepending it to `public`.
const onDisk = (url) => `public${String(url).replace(/^\./, '')}`;
check('the mark points at a shipped derivative', existsSync(onDisk(BRAND.mark.src)), BRAND.mark.src);
check(
  'the mark declares the artwork radius, not a rounder-looking guess',
  Math.abs(BRAND.mark.radius - 0.235) < 1e-9,
  String(BRAND.mark.radius)
);
check('the mark is square by definition', BRAND.mark.aspect === 1);
for (const candidate of BRAND.mark.srcSet.split(',').map((c) => c.trim().split(' ')[0])) {
  check(`the mark's srcSet entry ${candidate} ships`, existsSync(onDisk(candidate)));
}

// ── The wiring ────────────────────────────────────────────────────────────────────────────────────
const html = read('index.html');
check('index.html loads the PNG favicon, not an SVG', html.includes('brand/studiopress-favicon-32.png'));
check('index.html declares the 192 px icon', html.includes('brand/studiopress-icon-192.png'));
check('index.html declares the apple-touch icon', html.includes('rel="apple-touch-icon"'));
check('index.html paints browser chrome in the artwork indigo', /theme-color"\s+content="#180C80"/i.test(html));
check('index.html no longer references favicon.svg', !html.includes('favicon.svg'));

const manifest = JSON.parse(read('public/manifest.webmanifest') || '{}');
const iconSources = (manifest.icons || []).map((i) => i.src);
check('the manifest lists the 192 px icon', iconSources.some((s) => s.includes('studiopress-icon-192.png')));
check(
  'the manifest lists a maskable icon',
  (manifest.icons || []).some((i) => (i.purpose || '').includes('maskable'))
);
for (const icon of manifest.icons || []) {
  // Manifest srcs are relative to the manifest itself (`./brand/…`); the file on disk is `public/brand/…`.
  const disk = `public/${icon.src.replace(/^\.\//, '')}`;
  const size = sizes[disk] || pngSize(existsSync(disk) ? readFileSync(disk) : Buffer.alloc(0));
  sizes[disk] = size;
  check(`the manifest's ${icon.src} exists`, existsSync(disk), disk);
  check(
    `the manifest's ${icon.src} declares the right size`,
    icon.sizes === `${size?.width}x${size?.height}`,
    `manifest says ${icon.sizes}, file is ${size ? `${size.width}x${size.height}` : 'missing'}`
  );
}
check('the manifest ground is the identity indigo', manifest.background_color?.toLowerCase() === '#0e0730');
check('the manifest theme is the artwork indigo', manifest.theme_color?.toLowerCase() === '#180c80');

const sw = read('public/sw.js');
check('the service worker precaches a PNG icon', sw.includes('studiopress-icon-192.png'));
check('the service worker no longer precaches favicon.svg', !sw.includes('favicon.svg'));
check(
  'the service-worker cache is versioned',
  /const CACHE_NAME = 'studiopress-pwa-v\d+';/.test(sw),
  'an unchanged cache name keeps serving the old build'
);
// Bumping the name only helps if the code paths agree with it: a hashed chunk served stale is harmless, but a
// stale index.html asks for chunk names that no longer exist, which is how an asset bug survives a deploy.
check(
  'the service worker never serves a document or a chunk stale-first',
  /navigate/.test(sw) && /\.\(html\|js\|css\|json\|webmanifest\)/.test(sw),
  'documents and code must be network-first; only images may be stale-while-revalidate'
);

const logo = read('src/components/common/StudioPressLogo.tsx');
check('the mark component renders the shipped artwork', logo.includes('BRAND.mark.src'));
check('the mark component no longer hand-draws an emblem', !/<path\b/.test(logo) && !/linearGradient/.test(logo));
check('the mark component sizes both axes from one number', /width=\{size\}/.test(logo) && /height=\{size\}/.test(logo));
check('the mark component never stretches the art', /object-contain/.test(logo));

// Call sites: one size, no per-axis overrides, no CSS that could squash it.
const callSites = [];
const walk = (dir) => {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const p = `${dir}/${entry.name}`;
    if (entry.isDirectory()) walk(p);
    else if (p.endsWith('.tsx')) callSites.push(p);
  }
};
walk('src');
const usages = callSites
  .filter((p) => !p.endsWith('StudioPressLogo.tsx'))
  .map((p) => ({ p, lines: read(p).split('\n').filter((l) => l.includes('<StudioPressLogo')) }))
  .filter((u) => u.lines.length > 0);
check('the mark is used by the shell, the home rail, backstage and the splash', usages.length >= 4);
for (const usage of usages) {
  for (const line of usage.lines) {
    check(
      `${usage.p} does not override one axis of the mark`,
      !/\bwidth=|\bheight=/.test(line),
      'pass `size` only — width/height on the logo is how it gets stretched'
    );
    check(
      `${usage.p} does not squash the mark with CSS`,
      !/className="[^"]*\b(w-|h-|aspect-)/.test(line),
      line.trim().slice(0, 90)
    );
  }
}

// ── The palette ──────────────────────────────────────────────────────────────────────────────────
// The UI is built around the artwork's colours; the tokens are those colours, lower-cased in CSS.
const css = read('src/index.css');
for (const [role, hex] of Object.entries(BRAND_PALETTE)) {
  check(
    `--sp-brand-${role} is the sampled ${hex}`,
    css.includes(`--sp-brand-${role}: ${hex.toLowerCase()};`)
  );
}
check('--sp-brand-ground is the splash ground', css.includes(`--sp-brand-ground: ${BRAND_GROUND.toLowerCase()};`));
check('the splash ground belongs to the indigo family of the icon', BRAND_GROUND === '#0E0730');
check('the mark itself is referenced by the shell', read('src/components/workspace/TopBar.tsx').includes('<StudioPressLogo'));
check(
  'the splash shows the real artwork, not a redrawn emblem',
  read('src/components/common/CinematicSplashScreen.tsx').includes('<StudioPressLogo size={104} />')
);
check(
  'the splash derives its colour fields from the palette',
  read('src/components/common/CinematicSplashScreen.tsx').includes('BRAND_PALETTE.violet') &&
    read('src/components/common/CinematicSplashScreen.tsx').includes('BRAND_PALETTE.mint')
);
// The home blooms are the palette too, not four unrelated pastels.
const blooms = css.slice(css.indexOf('.home-blooms'), css.indexOf('.home-blooms') + 1800);
check('the home ground blooms use the identity palette', blooms.includes('var(--sp-brand-violet)'));
check('no pastel bloom hex survives in the home ground', !/#a78bfa|#e0a33a|#34a68c|#e2618f/i.test(blooms));

console.log(`identity: ${total - failures}/${total} checks passed`);
if (failures > 0) {
  console.log(`${failures} identity checks failed`);
  process.exit(1);
}
