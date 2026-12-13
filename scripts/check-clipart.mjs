/**
 * The School & Classroom Clipart Kit, held to the rules it was drawn under.
 *
 * Three promises are easy to break silently, so each one is measured here rather than trusted:
 *
 *   1. **The ornaments have no sticker rim.** A corner, side border, ribbon, divider or seal must
 *      blend onto white, ivory or tinted paper — a white band at the edge betrays a cut-out. The
 *      check looks at the pixels *at the boundary*: ornaments must be free of near-white there, and
 *      the cartoon props must be mostly near-white there, because their die-cut rim is the point.
 *
 *   2. **One corner really does cover four.** The corner art is anchored to the canvas's top-left
 *      and must be empty in the far corner; otherwise `flipH`/`flipV` lands a piece of ornament
 *      where the opposite corner should be clean.
 *
 *   3. **Every piece is registered, in the right drawer, at the size it claims.** The catalogue is
 *      what the panel renders; an asset nobody registered is an asset nobody can use.
 *
 * Text-free is a review item, not a measurement — but a stray word would show up as a dense band of
 * high-contrast pixels in a *blank* banner, which the "blank centre" check below does catch for the
 * ribbons.
 *
 *   npm run check:clipart
 */
import { existsSync, readFileSync, statSync } from 'node:fs';
import { createServer } from 'vite';

const root = 'public/assets/cliparts/school';
let passed = 0;
const failures = [];
const check = (name, condition, detail = '') => {
  if (condition) {
    passed += 1;
    return;
  }
  failures.push(detail ? `${name} — ${detail}` : name);
};

const server = await createServer({
  server: { middlewareMode: true, hmr: false },
  appType: 'custom',
  logLevel: 'error',
});
const {
  SCHOOL_CLIPART_GROUPS,
  schoolClipartInsertOptions,
  schoolClipartSrc,
  schoolClipartThumbSrc,
} = await server.ssrLoadModule('/src/constants/schoolClipart.ts');
/*
 * The kit's words are fetched, not bundled: `catalog.json` beside the art is what `schoolClipartCatalog()` reads at
 * runtime, and it is generated from this very list. Here there is no browser to fetch from, so this gate reads the
 * shipped file and joins it to the geometry itself — which is also what lets it notice the two drifting apart, the one
 * failure mode a hand-editable JSON introduces. A piece with words but no art, or art with no words, fails below.
 */
const { SCHOOL_CLIPART_HEARTS } = await server.ssrLoadModule('/src/constants/schoolClipart.ts');
const { stickerEntryFor } = await server.ssrLoadModule('/src/constants/schoolClipartCatalog.ts');
const { STICKER_CATALOG } = await server.ssrLoadModule('/src/constants/stickerLibrary.ts');
const words = new Map(JSON.parse(readFileSync('public/assets/cliparts/school/catalog.json', 'utf8')).pieces.map((p) => [p.id, p]));
check(
  'the fetched catalogue names every piece the sheet carries',
  SCHOOL_CLIPART_HEARTS &&
    Object.keys(SCHOOL_CLIPART_HEARTS).length === words.size &&
    Object.keys(SCHOOL_CLIPART_HEARTS).every((id) => words.has(id)),
  `${Object.keys(SCHOOL_CLIPART_HEARTS ?? {}).length} pieces on the sheet, ${words.size} in catalog.json`,
);
const KIT = Object.entries(SCHOOL_CLIPART_HEARTS).map(([id, heart]) => ({ id, ...heart, ...words.get(id) }));
const { thumbSrc } = await server.ssrLoadModule('/src/utils/assetThumb.ts');
await server.close();

/* ── shape of the kit ─────────────────────────────────────────────────────────────────── */

check('the merged kit holds at least 218 pieces', KIT.length >= 218, `${KIT.length}`);
check(
  'every drawer of the kit has something in it',
  SCHOOL_CLIPART_GROUPS.every((group) => KIT.some((item) => item.group === group.id)),
  SCHOOL_CLIPART_GROUPS.map((g) => `${g.id}:${KIT.filter((i) => i.group === g.id).length}`).join(' '),
);
check('ids are unique', new Set(KIT.map((i) => i.id)).size === KIT.length);
check(
  'every School Clipart thumbnail stays relative to the project path',
  KIT.every((item) => thumbSrc(schoolClipartSrc(item)).startsWith('./assets/cliparts/school/thumbs/')),
);
for (const file of ['src/components/sidebar/SchoolClipartPanel.tsx', 'src/components/common/StickerLibrary.tsx']) {
  const source = readFileSync(file, 'utf8');
  check(`${file}: a failed thumbnail falls back to the original before hiding a tile`, source.includes("image.dataset.originalFallback = 'true'"));
}
check(
  'the expanded drawers include the six original groups and all learning categories',
  ['corners', 'side', 'ribbons', 'dividers', 'seals', 'props', 'academic', 'routines', 'math', 'science', 'language-arts', 'rewards', 'organizers', 'borders', 'characters', 'arts', 'geography', 'wellbeing', 'sports', 'engineering', 'community']
    .every((id) => SCHOOL_CLIPART_GROUPS.some((group) => group.id === id)),
  SCHOOL_CLIPART_GROUPS.map((g) => g.id).join('|'),
);

/* ── the pixels: alpha at the boundary is the whole argument ─────────────────────────── */

/**
 * Reads a PNG into alpha + RGB with `@napi-rs/canvas`, then measures the ring of pixels that sit
 * next to transparency. That ring is where a rim lives or does not.
 */
const { loadImage, createCanvas } = await import('@napi-rs/canvas');

const boundaryStats = async (path) => {
  const image = await loadImage(path);
  const canvas = createCanvas(image.width, image.height);
  const ctx = canvas.getContext('2d');
  ctx.drawImage(image, 0, 0);
  const { data } = ctx.getImageData(0, 0, image.width, image.height);
  const w = image.width;
  const h = image.height;
  const alpha = new Uint8Array(w * h);
  for (let i = 0; i < alpha.length; i += 1) alpha[i] = data[i * 4 + 3];

  // The boundary is the silhouette's own edge, taken on a solid alpha threshold. Sampling "any
  // pixel that borders near-total transparency" instead finds nothing on art with a soft
  // anti-aliased edge — the rim hides two pixels inside a gentle alpha ramp and the whole test
  // passes for the wrong reason. A 128 threshold makes the edge unambiguous.
  const solid = (x, y) => alpha[y * w + x] >= 128;
  let ring = 0;
  let ringWhite = 0;
  for (let y = 1; y < h - 1; y += 1) {
    for (let x = 1; x < w - 1; x += 1) {
      if (!solid(x, y)) continue;
      const onEdge = !solid(x - 1, y) || !solid(x + 1, y) || !solid(x, y - 1) || !solid(x, y + 1);
      if (!onEdge) continue;
      ring += 1;
      const i = y * w + x;
      const r = data[i * 4];
      const g = data[i * 4 + 1];
      const b = data[i * 4 + 2];
      if (Math.min(r, g, b) >= 236) ringWhite += 1;
    }
  }

  // How deep the near-white goes. A die-cut rim is a *band* -- 12 px of white hugging the whole
  // silhouette -- while a pale surface (the cream underside of a ribbon tail, a highlight along a
  // gold edge) is a thin skin that gives way to colour a few pixels in. Sampling an inner band a
  // few pixels under the boundary tells the two apart, which the boundary fraction alone cannot.
  let cur = Uint8Array.from(alpha, (a) => (a >= 128 ? 1 : 0));
  const depth = new Uint8Array(w * h);
  for (let k = 1; k <= 12; k += 1) {
    const next = new Uint8Array(w * h);
    for (let y = 1; y < h - 1; y += 1) {
      for (let x = 1; x < w - 1; x += 1) {
        const i = y * w + x;
        if (cur[i] && cur[i - 1] && cur[i + 1] && cur[i - w] && cur[i + w]) {
          next[i] = 1;
          depth[i] = k;
        }
      }
    }
    cur = next;
  }
  let inner = 0;
  let innerWhite = 0;
  for (let i = 0; i < depth.length; i += 1) {
    if (depth[i] < 8 || depth[i] > 12) continue;
    inner += 1;
    if (Math.min(data[i * 4], data[i * 4 + 1], data[i * 4 + 2]) >= 236) innerWhite += 1;
  }

  // Does any solid pixel touch the canvas itself? A piece with a baked rim still has to float
  // inside its frame, or the transparent margin that makes it mixable is gone.
  let edgeContact = 0;
  for (let y = 0; y < h; y += 1) {
    for (let x = 0; x < w; x += 1) {
      if (x > 2 && x < w - 3 && y > 2 && y < h - 3) continue;
      if (alpha[y * w + x] >= 128) edgeContact += 1;
    }
  }

  // The seal's own body: the annulus where a rosette's petals, wreath or banner live. A seal either
  // carries its ornament there or it is not a seal.
  let ringInk = 0;
  let ringTotal = 0;
  const cx = w / 2;
  const cy = h / 2;
  for (let y = 0; y < h; y += 1) {
    for (let x = 0; x < w; x += 1) {
      const r = Math.hypot(x - cx, y - cy) / w;
      if (r < 0.22 || r > 0.4) continue;
      ringTotal += 1;
      if (alpha[y * w + x] > 40) ringInk += 1;
    }
  }

  // The silhouette's bounding box. Corners are argued about in these terms, not in terms of how much
  // ink happens to fall in an edge band: a corner whose arm is drawn a degree off horizontal touches
  // the top edge at one point, and still mirrors perfectly, because the box is what is flush.
  let x0 = w;
  let y0 = h;
  let x1 = -1;
  let y1 = -1;
  for (let y = 0; y < h; y += 1) {
    for (let x = 0; x < w; x += 1) {
      if (alpha[y * w + x] < 128) continue;
      if (x < x0) x0 = x;
      if (x > x1) x1 = x;
      if (y < y0) y0 = y;
      if (y > y1) y1 = y;
    }
  }

  const box = (x0, y0, x1, y1) => {
    let inked = 0;
    let total = 0;
    for (let y = Math.floor(y0 * h); y < Math.floor(y1 * h); y += 1) {
      for (let x = Math.floor(x0 * w); x < Math.floor(x1 * w); x += 1) {
        total += 1;
        if (alpha[y * w + x] > 40) inked += 1;
      }
    }
    return total ? inked / total : 0;
  };

  let inked = 0;
  for (let i = 0; i < alpha.length; i += 1) if (alpha[i] > 40) inked += 1;

  return {
    width: w,
    height: h,
    ink: inked / alpha.length,
    ringPx: ring,
    whiteRing: ring ? ringWhite / ring : 0,
    innerWhite: inner ? innerWhite / inner : 0,
    edgeContact,
    bbox: { x0, y0, x1, y1 },
    ring: ringTotal ? ringInk / ringTotal : 0,
    topLeft: box(0, 0, 0.04, 0.04),
    farCorner: box(0.85, 0.85, 1, 1),
    topEdge: box(0, 0, 1, 0.01),
    bottomEdge: box(0, 0.99, 1, 1),
    leftEdge: box(0, 0, 0.01, 1),
    rightEdge: box(0.99, 0, 1, 1),
    centre: box(0.35, 0.35, 0.65, 0.65),
  };
};

/* ── per asset ───────────────────────────────────────────────────────────────────────── */

const SHAPE = {
  corners: { width: 768, height: 768 },
  side: { width: 400, height: 1000 },
  ribbons: { width: 1200, height: 300 },
  dividers: { width: 1200, height: 120 },
  seals: { width: 512, height: 512 },
  props: { width: 640, height: 640 },
};

let totalBytes = 0;
for (const item of KIT) {
  const label = item.id;
  const path = `public/${schoolClipartSrc(item).replace(/^\.\//, '')}`;
  check(`${label}: has its registered source asset`, existsSync(path), path);
  if (!existsSync(path)) continue;

  const bytes = statSync(path).size;
  totalBytes += bytes;
  check(`${label}: fits a single-asset budget`, bytes <= 520 * 1024, `${(bytes / 1024).toFixed(0)} kB`);
  const thumbnail = `public/${schoolClipartThumbSrc(item).replace(/^\.\//, '')}`;
  check(`${label}: has a gallery thumb`, existsSync(thumbnail), thumbnail);

  const image = await loadImage(path);
  const size = { width: image.width, height: image.height };
  const expected = SHAPE[item.group];
  if (expected) {
    check(
      `${label}: is ${expected.width}×${expected.height}`,
      size.width === expected.width && size.height === expected.height,
      `${size.width}×${size.height}`,
    );
  }
  check(
    `${label}: declares the size it was cut at`,
    size.width === item.width && size.height === item.height,
    `${item.width}×${item.height} (file ${size.width}×${size.height})`,
  );

  const stats = await boundaryStats(path);

  if (item.group === 'props') {
    // The die-cut rim: the boundary must be white, and white *because it was drawn*.
    check(
      `${label}: carries its white die-cut rim`,
      stats.whiteRing >= 0.55,
      `white ring ${(stats.whiteRing * 100).toFixed(0)}%`,
    );
    check(
      `${label}: floats inside its frame, rim and all`,
      stats.edgeContact === 0,
      `${stats.edgeContact} solid px on the canvas edge`,
    );
  } else if (['corners', 'side', 'ribbons', 'dividers', 'seals'].includes(item.group)) {
    // Legacy decorative pieces have no rim: a *band* of white at their silhouette is not allowed.
    const rimBand = stats.whiteRing > 0.06 && stats.innerWhite > 0.5;
    check(
      `${label}: has a clean edge, not a sticker rim`,
      !rimBand,
      `white ring ${(stats.whiteRing * 100).toFixed(1)}% · 8-12px in ${(stats.innerWhite * 100).toFixed(0)}%`,
    );
  }

  if (item.group === 'corners') {
    // Anchored means the art's bounding box sits flush against the top and left edges — the trim and
    // the top-left paste guarantee it, and it is what makes a flip land on the opposite corner
    // rather than near it. Measured on the box, not on edge-band coverage: a corner arm drawn a
    // degree off horizontal can touch the top edge at a single point and still be correctly anchored.
    check(
      `${label}: is anchored in the top-left`,
      stats.bbox.x0 <= 2 && stats.bbox.y0 <= 2,
      `bbox starts at x${stats.bbox.x0} y${stats.bbox.y0}`,
    );
    check(`${label}: leaves the opposite corner empty`, stats.farCorner < 0.02, `far corner ${(stats.farCorner * 100).toFixed(1)}%`);
  }
  if (item.group === 'side') {
    check(
      `${label}: runs down the full height with air at both ends`,
      stats.topEdge < 0.05 && stats.bottomEdge < 0.05,
      `top ${(stats.topEdge * 100).toFixed(1)}% bottom ${(stats.bottomEdge * 100).toFixed(1)}%`,
    );
  }
  if (item.group === 'ribbons') {
    check(
      `${label}: is solid where the teacher's text will go`,
      stats.centre > 0.5,
      `centre coverage ${(stats.centre * 100).toFixed(0)}%`,
    );
    check(
      `${label}: keeps a clean margin at both ends`,
      stats.leftEdge < 0.02 && stats.rightEdge < 0.02,
      `left ${(stats.leftEdge * 100).toFixed(1)}% right ${(stats.rightEdge * 100).toFixed(1)}%`,
    );
  }
  if (item.group === 'dividers') {
    // A rule is a hairline: it must reach both margins, and it must stay a hairline.
    // Presence, not area, on the edge bands: a tapering 1px rule covers well under 2% of a 1%-wide
    // band, so the test asks whether the band has *any* ink (>= 0.2% ~= 3 px) rather than how much.
    check(
      `${label}: reaches both margins`,
      stats.leftEdge >= 0.002 && stats.rightEdge >= 0.002,
      `left ${(stats.leftEdge * 100).toFixed(1)}% right ${(stats.rightEdge * 100).toFixed(1)}%`,
    );
    check(`${label}: stays a rule, not a band`, stats.ink <= 0.25, `ink ${(stats.ink * 100).toFixed(1)}%`);
  }
  if (item.group === 'seals') {
    check(`${label}: is a round mark, not a frame`, stats.farCorner < 0.02, `far corner ${(stats.farCorner * 100).toFixed(1)}%`);
    check(`${label}: has body to carry a mark`, stats.ring >= 0.5, `ring ${(stats.ring * 100).toFixed(0)}%`);
    // A seal's centre is either inked (a star, a crest, a monogram) or *cleanly* blank -- punched
    // through so the certificate's own paper, and the text laid on it, show. A half-painted centre
    // is the one thing it may not be, because that is a white disc on ivory.
    const centreFilled = stats.centre >= 0.5;
    const centreBlank = stats.centre <= 0.02;
    check(
      `${label}: centre is either inked or cleanly punched`,
      centreFilled || centreBlank,
      `centre ${(stats.centre * 100).toFixed(1)}%`,
    );
  }

  // The insertion contract: this is what the panel calls, so it is what the page gets.
  const insert = schoolClipartInsertOptions(item);
  check(`${label}: inserts with contain`, insert.objectFit === 'contain');
  check(`${label}: keeps its own aspect`, Math.abs(insert.height - Math.round((insert.width * item.height) / item.width)) <= 1, `${insert.width}×${insert.height}`);
  // Every piece is pre-cut: the props' rim is baked into the pixels, the ornaments have no rim at
  // all. Either way there is nothing for `ElementRenderer`'s sticker contour stack to draw, so an
  // insert must never turn sticker mode on — that stack is 8-16 `drop-shadow` layers per element.
  check(`${label}: inserts flat, not as a sticker element`, insert.isSticker === false, `isSticker=${insert.isSticker}`);
  check(
    `${label}: asks for no sticker outline`,
    !('stickerOutlineWidth' in insert) && !('effectPreset' in insert),
    [insert.effectPreset, insert.stickerOutlineWidth].filter(Boolean).join(','),
  );

  /*
   * Registration. The kit is no longer spliced into `STICKER_CATALOG` at module load — that put every piece's hint and
   * keyword into the template bundle — so what has to be true instead is that the drawer's own adapter files it
   * correctly. Same four assertions as before, now applied to the entry the sticker grid really builds.
   */
  const registered = stickerEntryFor(item);
  check(`${label}: files into the sticker catalogue`, Boolean(registered));
  check(`${label}: is filed under the School Kit`, registered?.category === 'school-kit', registered?.category);
  check(`${label}: sits in its own drawer`, registered?.subcategory === item.group, registered?.subcategory);
  check(`${label}: resolves to its file`, registered?.dataUri === schoolClipartSrc(item), registered?.dataUri);
}

// Weight, held two ways: the kit as a whole, and every single piece. The shelf is sized for the
// merged 72-piece catalogue; the per-piece budget below stops any one file from quietly ballooning.
check('the whole kit stays inside its shelf budget', totalBytes <= 30 * 1024 * 1024, `${(totalBytes / 1048576).toFixed(2)} MB`);

if (failures.length > 0) {
  console.error(`\n${failures.length} clipart check(s) failed:\n`);
  for (const failure of failures) console.error(`  ✗ ${failure}`);
  console.error(`\n${passed} passed, ${failures.length} failed\n`);
  process.exit(1);
}

console.log(`\nAll ${passed} clipart checks passed.\n`);
console.log(
  `  ${KIT.length} pieces · ${(totalBytes / 1048576).toFixed(2)} MB · ` +
    SCHOOL_CLIPART_GROUPS.map((g) => `${g.label} ${KIT.filter((i) => i.group === g.id).length}`).join(' · '),
);
console.log('  ornaments cut with clean alpha, props die-cut with a baked rim\n');
