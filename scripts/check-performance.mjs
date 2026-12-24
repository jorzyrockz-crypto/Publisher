/**
 * The app still opens fast with a big catalogue behind it.
 *
 * The social contract of the gallery is that adding a template is cheap: the Home screen renders
 * the catalogue at startup, so a template costs bytes in the entry bundle, elements in the DOM on
 * every card that scrolls near the viewport, and artwork on the wire the first time a card is
 * drawn. Two of those three are easy to break by accident — a new plate is a megabyte, and a card
 * that paints the plate at 252px is 1-2 MB of network for a postage stamp.
 *
 * So this gate holds the numbers that make the catalogue feel weightless:
 *
 *   · the entry bundle (what Home parses before it can paint at all)
 *   · the catalogue's own data (how much of that bundle is template projects)
 *   · the DOM a card costs (elements per template)
 *   · the art on the wire per card (thumbnails, not plates)
 *
 *   npm run check:perf
 */
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { resolve } from 'node:path';
import { gzipSync } from 'node:zlib';
import { createServer } from 'vite';

let passed = 0;
const failures = [];
const check = (name, condition, detail = '') => {
  if (condition) {
    passed += 1;
    return;
  }
  failures.push(detail ? `${name} — ${detail}` : name);
};
// One decimal cannot show a budget that is missed by 4 bytes: 950.0 kB against a 950 kB ceiling reads as a pass. Two
// decimals makes a miss visible when it is small, which is exactly when somebody needs to know it is a miss.
const kb = (n) => `${(n / 1024).toFixed(2)} kB`;

/* ── budgets ───────────────────────────────────────────────────────────────────────────── */

const BUDGET = {
  /* The reading-corner-v2 integration adds seven printables and three banners: 134 templates, up from 124.
   * Keep the same two-template headroom as before the addition. */
  /*
   * Raised 136 → 154 for the school-tarpapel, program-suite and champs packs that arrived with the merge base
   * (PR #144): 152 templates, up from 134. The same two-template headroom as every raise above — the packs are
   * content, measured by this gate's own count, and they landed without this ceiling knowing because the chain
   * stopped at an earlier failure long before `check:perf` ran.
   */
  templates: 154,
  /**
   * Four professional five-slide decks add 124.7 kB raw / 11.1 kB gzip of native editable content
   * over the 87-template baseline. The 640 / 68 kB ceilings retain a small margin for that real
   * content; generic template redesign passes stay disabled for these precision layouts.
   */
  // Raised 660 → 686 kB raw / 72 → 74 kB gzip for the Read-Aloud Story Spread. The merged master
  // measured 664.2 kB raw, which left 4 kB of headroom, and a poster-shaped page is 5.2 kB of
  // project data — so the ceiling moves before the next template has to argue for it.
  /*
   * Raised 686 → 712 kB raw / 74 → 79 kB gzip for the six theme-linked starter templates. This is
   * the largest single-template move in the catalogue and it buys something the other 93 do not
   * have: six complete layouts whose every decorative fill is linked to the colour scheme, which is
   * ~4.9 kB raw / 1.6 kB gzip each. The number was measured, not estimated — the merged master is
   * 664.2 kB and this is 693.8 kB — and the ceilings keep ~18 kB raw of room for the next page.
   */
  /*
   * Seven A4 printables and three banner designs raise project data from 989.63 KiB raw / 124.04 KiB gzip
   * to 1,141.50 / 136.29 KiB (+151.87 / +12.25). The 1,180 / 144 KiB ceilings leave 38.50 / 7.71 KiB.
   */
  /* Raised 1,180 → 1,420 kB raw and 144 → 170 kB gzip for the same merge-base packs: 1,373.49 / 160.97 kB as
   * measured here, leaving ~46 kB raw / ~9 kB gzip. The conference programme's cover art also moved from three
   * dead `./assets/templates/…` paths to the shelf and sample graphic that exist, which is a wash on this number. */
  projectDataRaw: 1420 * 1024,
  projectDataGzip: 170 * 1024,
  /* The ten Reading Corner designs bring the catalogue to 2,984 elements across 134 templates.
   * A 3,050-element ceiling leaves 66 elements of headroom. */
  /* Raised 3,050 → 3,700 with the same packs: 3,635 elements across 152 templates, +65 of headroom. */
  elements: 3700,
  elementsPerTemplate: 260,
  /** Eight cards are roughly what a phone shows while scrolling a group. */
  /* `TemplateCard` paints only `project.pages[0]` at 252 px; the eight most expensive card previews
   * total 1,207.75 KiB of thumbs against the 1.4 MiB ceiling, leaving 225.85 KiB. Interior pages are
   * covered by the whole-shelf check below, not charged as if eight full-preview dialogs were open. */
  viewportThumbs: 1.4 * 1024 * 1024,
  /**
   * Raised 1.6 → 1.8 MB for the Read-Aloud Story Spread, the first template to dress a gallery card
   * from the built-in kits — six pack renditions, 242 kB, now counted because they are really
   * downloaded. The raised School Clipart shelf (3 MB, 48 MB of art) carries that increase with room
   * to spare; the pack pieces a template points at are priced, while the 4.9 MB of pack thumbs the kit
   * picker reads are not, because the gallery is not what downloads them.
   */
  /*
   * The ten Reading Corner designs add 341.30 KiB of referenced gallery thumbs, raising the shelf from
   * 4,161.07 to 4,502.37 KiB. The 4.6 MiB ceiling leaves 208.03 KiB; pack art counts only when a template uses it.
   */
  /* Raised 4.6 → 5.5 MiB with the same packs: the shelf measures 5,418.78 kB, leaving ~213 KiB — the same
   * headroom the 4.6 MiB ceiling had after the Reading Corner designs. */
  thumbsTotal: 5.5 * 1024 * 1024,
  artTotal: 48 * 1024 * 1024,
  /**
   * Every chunk summed, including the ones a React.lazy split only fetches on demand.
   *
   * Raised 760 → 780 kB (2.6 %) for the "Your Own AI" tab: the docked-companion launcher, the paste/drop import
   * pipeline and the shared prompt composer are 3.3 kB gzip of real code plus JSX, and the old ceiling had under
   * a kilobyte of headroom. This stays a ceiling that catches a runaway (a megabyte plate, a full-size image in a
   * thumbnail) rather than a freeze on the app — but a change that lands here should say what bought the bytes,
   * which is why this comment exists.
   *
   * Raised 780 → 800 kB for the AI prompt library: 28 prompts of copy plus their category table, 4.8 kB gzip.
   * It is the only chunk that grew by more than noise. **Nothing was added to the startup path** — startup is
   * 405.8 kB against its own 520 kB ceiling, and the library lives inside `AIImageModal`, which is a `React.lazy`
   * chunk nobody downloads until they open that tool. The ceiling had 2.5 kB of headroom after the AI-tab raise,
   * so a later change, not this one, is what would have hit it first.
   *
   * Raised 800 → 808 kB **and** 170 → 176 kB for the picture-placeholder catalogue, and this is the honest half
   * of the same story:
   * unlike the prompt library, the slots *are* in `PublisherContext`, because a placeholder is document state
   * and every entry point has to agree about it. Nine presets, eight openings, two new renderer branches and the
   * shared outline path cost 1.7 kB gzip — measured, not guessed: HEAD builds this chunk at 168.3 kB and the
   * catalogue at 170.1 kB, and the ceiling had 120 bytes of headroom. A ceiling with 120 bytes of headroom is
   * not a ceiling, it is a tripwire on whatever ships next. The budget that answers "does the app still open
   * fast" is `startupGzip`, and that one did not move.
   */
  // Raised 808 → 812 kB for the 20-page school presentation suite: its four decks add 1.9 kB
  // over the former whole-app ceiling after the catalogue and registration code are bundled.
  /*
   * Raised 812 → 814 kB for the deferred Visuals panel boundary, 814 → 815 kB for the unified
   * image-frame controls, 815 → 816 kB for the crop-ratio controls, and 816 → 818 kB for the GAD
   * trifold catalogue data — each with its own measurement above.
   *
   * Raised 818 → 820 kB for the illustrated GAD trifold scenery, and then again for the merged
   * 72-piece School Clipart catalogue and its registration metadata.
   */
  // Raised 832 → 838 kB for the Read-Aloud Story Spread: 5.2 kB of authored project data and 15
  // elements, the smaller half of a change that also taught this gate to price pack art. That fix is
  // what makes the number honest — before it, a card dressing its page from `./asset-packs/` spent
  // nothing here and pulled 1,396 kB of full-size cut-outs to paint a thumbnail.
  /*
   * Raised 838 → 841 kB for curated Solid & Gradient Collections: six fixed sets of eight swatches and sixteen
   * gradient presets, plus the strip that paints them. 3.6 kB gzip of the 8.3 kB raw is the catalogue — 48 hexes and
   * 16 presets with their names and hints — and the rest is the strip and the per-role wiring. Measured, not guessed:
   * HEAD built at 831.9 kB and this built at 835.4 kB. The old ceiling was already down to 6 kB of headroom, which is
   * not enough for a feature whose entire content is colour, so the headroom is restored rather than eaten.
   */
  /*
   * Raised 841 → 900 kB for the SVG & PDF importer. This one is worth arguing rather than asserting.
   *
   * `pdfjs-dist` is 93.5 kB gzip of parser and renderer in its own lazy chunk (`pdf-*.js`), reached only from the
   * importer's `await import('pdfjs-dist')` — nothing on this list is on the startup path, and `check` above proves
   * that separately. The rest of the rise (841.0 → 845.7 kB outside pdfjs) is the importer itself plus the two menu
   * entries that reach it. Without pdfjs the app would be 845.7 kB, i.e. 4.7 kB over the old number; with it, 936 kB.
   *
   * The alternative was re-implementing a PDF parser, which is not a trade worth making to save 90 kB on a chunk that
   * one import touches. So the ceiling moves to 900 kB and the fact that a PDF import costs 93.5 kB is written down
   * here rather than discovered later as "why is the bundle 100 kB bigger".
   */
  /*
   * Raised 950 → 953 kB for the Clean Line Art / Hand-Drawn Doodle pixel filters — measured, not
   * estimated. Merged master builds every chunk at 949.97 kB, i.e. thirty bytes of headroom, so this
   * branch (951.60 kB) would have tripped the ceiling with or without anything else shipping. The
   * 1.63 kB is the engine (`lineArtFilter.ts`, 4.0 kB raw) plus the two presets and their parameter
   * guard. Splitting the engine into a lazy chunk would not buy anything here: this budget sums every
   * chunk, lazy ones included. 953 kB leaves ~1.4 kB of room for the next change to argue from.
   */
  /*
   * Raised 953 → 954 kB for the selection-chrome layer fix, at the repository owner's explicit instruction after the
   * trade-off was put to them with numbers: the fix costs 192 B gzipped and only 134 B were left. The fix is not a
   * feature — it is a bug that made objects at the back of a page un-resizable, because the transform chrome lived
   * inside the element's own stacking context. Paying for it by deleting something else was looked for first and did
   * not exist: chunk splitting was measured at +1.45 kB (a lazy chunk's *name* lands in the entry, and this gate sums
   * every chunk), comment stripping at −0 B (rolldown prints none), and there are no duplicated blocks between files
   * to remove. The remaining ~830 B of room is the next change's to argue from.
   */
  /*
   * The ten additional cover templates raise whole-app gzip from 992.96 to 1,001.79 KiB (+8.83 KiB).
   * The 1,010 KiB ceiling leaves 8.21 KiB of measured headroom; this is not an open-ended reserve.
   */
  /* Raised 1,010 → 1,090 kB for the merge-base template packs (PR #144) plus this branch's inspector
   * migration: the whole app measures 1,077.75 kB gzip, of which the catalogue chunk below is the largest
   * single piece. ~12 kB of headroom, in the same spirit as every raise above. */
  jsGzip: 1090 * 1024,
  /* Raised 520 → 565 kB because the catalogue lives in `PublisherContext`, which is on the startup path: the
   * merge-base packs put 275.35 kB of gzip in that chunk, and opening the app now costs 553.02 kB. This is the
   * budget that answers "does the app still open fast", so it moves with the content it carries — ~12 kB of room. */
  startupGzip: 565 * 1024,
  /* The Home entry is 145.73 kB gzip against a 170 kB ceiling (about 24.27 kB of headroom). The
   * live tarpapel project payload is measured separately in the catalogue chunk and project-data
   * budgets above; this remains the startup-entry budget. */
  entryGzip: 170 * 1024,
  /*
   * Raised 184 → 187 kB for the same six templates. The catalogue chunk is `PublisherContext` — every
   * template project is in it because the gallery and the editor both need the whole list — so this
   * gate is the one that notices a page's *theme links* as well as its copy: a link is an extra ~15
   * bytes of JSON per painted field, and the six pages carry 44 of them.
   */
  /*
   * Raised 187 → 189 kB for the Clean Line Art / Hand-Drawn Doodle pixel filters. The bytes are
   * measured, and there are two buyers. The engine (`lineArtFilter.ts`, 4.0 kB raw) rides into this
   * chunk through `printUtils → canvasRenderer` — the export path already lives here, and the
   * catalogue does not import the engine directly (that edge is forbidden by `check:line-art`,
   * precisely so the presets stay cheaper than this). The rest is the two presets and the parameter
   * guard in `pictureEffects`. Measured against the merged master: it builds this chunk at 185.6 kB
   * and this branch at 188.0 kB; the ceiling keeps a full kilobyte of headroom, because a ceiling
   * with 120 bytes of headroom is a tripwire on whatever ships next.
   */
  /* The ten new school covers increase the catalogue chunk from 224.81 to 233.64 KiB gzip.
   * The 242 KiB ceiling leaves 8.36 KiB of measured room for further catalogue additions. */
  /* Raised 242 → 285 kB for the same reason as `projectData` above: the chunk is `PublisherContext`, the
   * merge-base packs put every new project in it, and it measures 275.35 kB gzip — ~9.6 kB of headroom. */
  catalogueChunkGzip: 285 * 1024,
};

/* ── the catalogue ─────────────────────────────────────────────────────────────────────── */

const createQuietServer = () =>
  createServer({
    // This gate only needs the module graph. A dev server on this machine may already own the HMR
    // port, in which case vite logs a websocket note it cannot use — harmless, and silent in CI.
    server: { middlewareMode: true, hmr: false },
    appType: 'custom',
    logLevel: 'error',
  });
const server = await createQuietServer();
const { TEMPLATES } = await server.ssrLoadModule('/src/constants/templates.ts');

check(
  'the catalogue is still inside its size budget',
  TEMPLATES.length <= BUDGET.templates,
  `${TEMPLATES.length} templates`,
);

let elements = 0;
let heaviest = { id: '—', n: 0 };
const referenced = new Set();
for (const template of TEMPLATES) {
  let n = 0;
  for (const page of template.project.pages) {
    for (const el of page.elements) {
      n += 1;
      elements += 1;
      if (el.type === 'image' && typeof el.src === 'string' && el.src.startsWith('./assets/')) {
        referenced.add(el.src);
      }
    }
  }
  check(
    `${template.id}: stays inside the per-card element budget`,
    n <= BUDGET.elementsPerTemplate,
    `${n} elements`,
  );
  if (n > heaviest.n) heaviest = { id: template.id, n };
}
check(
  'the whole catalogue stays inside its element budget',
  elements <= BUDGET.elements,
  `${elements} elements`,
);

const projectData = JSON.stringify(TEMPLATES.map((t) => t.project));
check(
  'template projects fit in the entry bundle',
  projectData.length <= BUDGET.projectDataRaw,
  `${kb(projectData.length)} raw`,
);
check(
  'template projects stay cheap to parse',
  gzipSync(Buffer.from(projectData), { level: 9 }).length <= BUDGET.projectDataGzip,
  `${kb(gzipSync(Buffer.from(projectData), { level: 9 }).length)} gzipped`,
);

/* ── the thumbnail resolver ───────────────────────────────────────────────────────────── */

const resolverServer = await createQuietServer();
const { assetFor, thumbSrc } = await resolverServer.ssrLoadModule('/src/utils/assetThumb.ts');
await resolverServer.close();

check(
  'a template plate resolves to a project-relative thumb',
  thumbSrc('./assets/certificates/cert-frame-swoosh-maroon.png') ===
    './assets/certificates/thumbs/cert-frame-swoosh-maroon.webp',
  thumbSrc('./assets/certificates/cert-frame-swoosh-maroon.png'),
);
check(
  'a photo the user dropped in is left alone',
  thumbSrc('data:image/png;base64,AAAA') === 'data:image/png;base64,AAAA' &&
    thumbSrc('blob:http://localhost/123') === 'blob:http://localhost/123',
);
check(
  'the canvas keeps the original, the preview takes the thumb',
  assetFor('./assets/certificates/x.png', 'full') === './assets/certificates/x.png' &&
    assetFor('./assets/certificates/x.png', 'thumb') === './assets/certificates/thumbs/x.webp',
);
/*
 * A pack piece is the other shape of the same idea, and it was invisible here until a poster-shaped
 * template started dressing its page from the built-in kits. The pack thumb is already a WebP, so the
 * resolver swaps the folder and leaves the filename alone.
 */
check(
  'a pack piece resolves to its own thumb, not the full cut-out',
  thumbSrc('./asset-packs/storybook-reading-v1/full/sticker-fox-lantern.webp') ===
    './asset-packs/storybook-reading-v1/thumbs/sticker-fox-lantern.webp',
  thumbSrc('./asset-packs/storybook-reading-v1/full/sticker-fox-lantern.webp'),
);
check(
  'and a pack piece with no rendition folder is left alone',
  thumbSrc('./asset-packs/storybook-reading-v1/manifest.json') ===
    './asset-packs/storybook-reading-v1/manifest.json',
);

/* ── the art on the wire ──────────────────────────────────────────────────────────────── */

const thumbFor = (src) => src.replace(/^\.\//, '').replace(/\/([^/]+)\.[a-z0-9]+$/i, '/thumbs/$1.webp');
/*
 * Pack art counts too.
 *
 * `./assets/` was the only shelf this script walked, so a template dressed from
 * `./asset-packs/…/full/…` spent its card budget nowhere: a poster-shaped page pulled 1,335 kB to
 * paint a 252 px card and both thumbnail budgets read it as zero. A card only ever draws the
 * rendition, so every source — asset or pack piece — is priced at its thumb.
 */
const cardThumbFor = (src) =>
  src.startsWith('./asset-packs/') ? src.replace(/\/full\//, '/thumbs/') : thumbFor(src);
const walk = (dir) => {
  let bytes = 0;
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = `${dir}/${entry.name}`;
    bytes += entry.isDirectory() ? walk(full) : statSync(full).size;
  }
  return bytes;
};

// Every bitmap on the shelf, not only the referenced ones: a card can draw stock art a template
// does not use yet, and a missing thumb there is a broken picture in the gallery.
const onDisk = [];
const collectBitmaps = (dir) => {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = `${dir}/${entry.name}`;
    if (entry.isDirectory()) {
      if (entry.name !== 'thumbs') collectBitmaps(full);
    } else if (/\.(png|jpe?g|webp)$/i.test(entry.name)) {
      onDisk.push(`./${full.replace(/^public\//, '')}`);
    }
  }
};
if (existsSync('public/assets')) collectBitmaps('public/assets');
for (const src of onDisk) referenced.add(src);

/*
 * The pack shelves are *not* walked, and that is deliberate: 4.9 MB of pack renditions ship for the
 * kit picker, and none of it belongs to the gallery's 1.6 MB thumbnail budget. What belongs here is
 * the pack pieces a template actually points at — those are painted on cards, so they are priced.
 */
for (const t of TEMPLATES) {
  for (const page of t.project.pages) {
    for (const el of page.elements) {
      if (el.type === 'image' && typeof el.src === 'string' && el.src.startsWith('./asset-packs/')) {
        referenced.add(el.src);
      }
    }
  }
}

// Freshness, not just presence: `--check` compares every plate's byte size against the manifest the
// generator wrote, so art re-cut without re-running `npm run assets:thumbs` fails here by name.
let thumbsFresh = true;
try {
  execFileSync('node', ['scripts/build-asset-thumbs.mjs', '--check'], { stdio: 'pipe' });
} catch (error) {
  thumbsFresh = false;
  failures.push(
    `the gallery thumbs are out of date — run \`npm run assets:thumbs\`\n     ${
      String(error.stdout ?? '').split('\n').filter((line) => line.includes('✗')).slice(0, 4).join('\n     ') ||
      String(error.message).slice(0, 200)
    }`,
  );
}
check('the thumbnail manifest matches the art on disk', thumbsFresh);

let thumbsTotal = 0;
let missingThumbs = 0;
for (const src of referenced) {
  const thumb = `public/${cardThumbFor(src)}`;
  if (!existsSync(thumb)) {
    missingThumbs += 1;
    continue;
  }
  thumbsTotal += statSync(thumb).size;
}
check(
  'every bitmap the catalogue draws has a gallery thumb',
  missingThumbs === 0,
  `${missingThumbs} missing`,
);
check('the thumbnail shelf stays small', thumbsTotal <= BUDGET.thumbsTotal, kb(thumbsTotal));

const perCard = TEMPLATES.map((t) => {
  const srcs = new Set();
  // The Home card paints only its live first page; full preview is a separate, user-opened surface.
  for (const page of t.project.pages.slice(0, 1)) {
    for (const el of page.elements) {
      if (
        el.type === 'image' &&
        typeof el.src === 'string' &&
        (el.src.startsWith('./assets/') || el.src.startsWith('./asset-packs/'))
      ) {
        srcs.add(el.src);
      }
    }
  }
  let bytes = 0;
  for (const src of srcs) {
    const thumb = `public/${cardThumbFor(src)}`;
    if (existsSync(thumb)) bytes += statSync(thumb).size;
  }
  return { id: t.id, bytes };
});
perCard.sort((a, b) => b.bytes - a.bytes);
const viewport = perCard.slice(0, 8).reduce((n, c) => n + c.bytes, 0);
check(
  'eight cards in view cost less than a photo',
  viewport <= BUDGET.viewportThumbs,
  `${kb(viewport)} (heaviest card ${perCard[0].id} ${kb(perCard[0].bytes)})`,
);

const artTotal = existsSync('public/assets') ? walk('public/assets') : 0;
check('the shipped art stays inside its shelf', artTotal <= BUDGET.artTotal, `${kb(artTotal)}`);

/* ── the listing surfaces ────────────────────────────────────────────────────────────── */
//
// A tile that is only being *listed* never decodes the full-size art, and never decodes anything that
// is offscreen. Both are one attribute away from being wrong, so they are checked in the source: this
// is what lets the clipart kit grow from 24 pieces to 500 without the panel warming up.

const LISTING_SURFACES = [
  'src/components/sidebar/SchoolClipartPanel.tsx',
  'src/components/sidebar/StockArtPanel.tsx',
  'src/components/common/StickerLibrary.tsx',
  'src/components/workspace/DesignerVisualsPanel.tsx',
  'src/components/home/TemplateCard.tsx',
  'src/components/templates/TemplatePagePreview.tsx',
];

for (const file of LISTING_SURFACES) {
  const source = readFileSync(file, 'utf8');
  const tags = source.match(/<img[\s\S]*?\/>/g) ?? [];
  const asyncMissing = tags.filter((tag) => !/decoding="async"/.test(tag));
  const lazyMissing = tags.filter((tag) => !/loading=/.test(tag) && !/src=\{[^}]*dataUrl/.test(tag));
  check(`${file}: every image decodes async`, asyncMissing.length === 0, `${asyncMissing.length} of ${tags.length}`);
  check(`${file}: every file-backed image is lazy`, lazyMissing.length === 0, `${lazyMissing.length} of ${tags.length}`);
}

const listingServer = await createQuietServer();
const { SAMPLE_GRAPHICS } = await listingServer.ssrLoadModule('/src/constants/sampleGraphics.ts');
const { STICKER_CATALOG } = await listingServer.ssrLoadModule('/src/constants/stickerLibrary.ts');
await listingServer.close();

const fileGraphics = SAMPLE_GRAPHICS.filter((g) => g.src.startsWith('./assets/') || g.src.startsWith('/assets/'));
const graphicsMissingThumb = fileGraphics.filter((g) => !g.thumbSrc || !existsSync(`public/${g.thumbSrc.replace(/^\//, '')}`));
check(
  'every built-in graphic lists with its thumb',
  graphicsMissingThumb.length === 0,
  graphicsMissingThumb.map((g) => g.id).join(', '),
);

const rasterStickers = STICKER_CATALOG.filter((s) => s.dataUri.startsWith('/assets/') || s.dataUri.startsWith('./assets/'));
const stickersMissingThumb = rasterStickers.filter((s) => !s.thumbSrc || !existsSync(`public/${s.thumbSrc.replace(/^\//, '')}`));
check(
  'every raster sticker lists with its thumb',
  stickersMissingThumb.length === 0,
  stickersMissingThumb.map((s) => s.id).slice(0, 4).join(', '),
);

const cvSources = [
  'src/components/home/TemplateCard.tsx',
  'src/components/sidebar/SchoolClipartPanel.tsx',
  'src/components/common/StickerLibrary.tsx',
];
const cvMissing = cvSources.filter((file) => !/cv-(card|tile)/.test(readFileSync(file, 'utf8')));
check('grids skip painting what is offscreen', cvMissing.length === 0, cvMissing.join(', '));

// And the class that does it must exist, or the tiles above are decoration.
const indexCss = readFileSync('src/index.css', 'utf8');
check(
  'content-visibility is defined once, with an intrinsic size',
  /\.cv-card\s*\{[^}]*content-visibility:\s*auto[^}]*contain-intrinsic-size/.test(indexCss) &&
    /\.cv-tile\s*\{[^}]*content-visibility:\s*auto[^}]*contain-intrinsic-size/.test(indexCss),
);

/* ── opening one ──────────────────────────────────────────────────────────────────────── */
//
// Picking a template clones its project and runs it through the design pipeline before the sheet
// appears. Both are in the click path, so both get a budget. The numbers are generous on purpose:
// a gate that fails on a busy CI box teaches people to ignore it.

const { enhanceProject } = await server.ssrLoadModule('/src/utils/templateEnhance.ts');
const { polishProject } = await server.ssrLoadModule('/src/utils/templatePolish.ts');

const heaviestTemplate = TEMPLATES.find((t) => t.id === heaviest.id);
const heaviestCert = [...TEMPLATES]
  .filter((t) => t.category === 'Certificate')
  .sort((a, b) => b.project.pages[0].elements.length - a.project.pages[0].elements.length)[0];

const median = (runs, fn) => {
  const samples = [];
  for (let i = 0; i < runs; i += 1) {
    const t0 = performance.now();
    fn();
    samples.push(performance.now() - t0);
  }
  samples.sort((a, b) => a - b);
  return samples[Math.floor(samples.length / 2)];
};

const cloneMs = median(9, () => structuredClone(heaviestTemplate.project));
check('opening the heaviest template is not a stall', cloneMs < 12, `${cloneMs.toFixed(1)} ms to clone`);

const certMs = median(9, () =>
  polishProject(enhanceProject(heaviestCert.project, heaviestCert.category).project, heaviestCert.category),
);
check(
  `building ${heaviestCert.id} is a single frame of work`,
  certMs < 20,
  `${certMs.toFixed(1)} ms`,
);

const allCertsMs = median(3, () => {
  for (const t of TEMPLATES) {
    if (t.category !== 'Certificate') continue;
    polishProject(enhanceProject(t.project, t.category).project, t.category);
  }
});
check(
  'the whole certificate catalogue builds in well under a second',
  allCertsMs < 400,
  `${(allCertsMs / 1000).toFixed(2)} s for ${TEMPLATES.filter((t) => t.category === 'Certificate').length} sheets`,
);

await server.close();

/* ── the bundle ───────────────────────────────────────────────────────────────────────── */

// `npm run build` is the build that ships; pin the child to the same mode so this gate measures
// production chunks and not a dev-mode React copy that a nested npx would otherwise hand it.
execFileSync(process.execPath, [resolve('node_modules/vite/bin/vite.js'), 'build', '--mode', 'production'], {
  stdio: 'pipe',
  env: { ...process.env, NODE_ENV: 'production' },
});
const assets = 'dist/assets';
const js = readdirSync(assets).filter((f) => f.endsWith('.js'));
const sizes = js.map((file) => {
  const raw = readFileSync(`${assets}/${file}`);
  return { file, raw: raw.length, gzip: gzipSync(raw, { level: 9 }).length };
});
const totalGzip = sizes.reduce((n, s) => n + s.gzip, 0);

// Keep the budget actionable: identify the largest production chunks when totals change.
console.log(
  `  largest JS chunks: ${[...sizes].sort((a, b) => b.gzip - a.gzip).slice(0, 8).map((s) => `${s.file} ${kb(s.gzip)}`).join(' · ')}`,
);

/**
 * What opening the app actually costs: the entry script plus every chunk the document preloads. A `React.lazy`
 * chunk that nobody has opened yet is *not* on this list — that is the point of splitting it — and counting it
 * here would penalise exactly the change that makes startup cheaper. jsPDF, html2canvas and JSZip are included
 * only if the document really does preload them (it should not).
 */
const preloaded = new Set(
  [...readFileSync('dist/index.html', 'utf8').matchAll(/modulepreload[^>]*href="\.?\/?(assets\/[^"]+)"/g)].map(
    (match) => match[1].split('/').pop()
  )
);
const isEntry = (file) => /^index-[^/]*\.js$/.test(file);
const startup = sizes
  .filter((s) => isEntry(s.file) || preloaded.has(s.file))
  .reduce((n, s) => n + s.gzip, 0);
const deferred = sizes.filter((s) => !isEntry(s.file) && !preloaded.has(s.file));
const deferredGzip = deferred.reduce((n, s) => n + s.gzip, 0);
const entry = sizes.find((s) => isEntry(s.file)) ?? { gzip: 0, file: 'index-*' };
// The catalogue travels with the editor context; the two chunks are one download in practice.
const catalogue = sizes.find((s) => s.file.startsWith('PublisherContext-')) ?? { gzip: 0, file: '—' };

/*
 * The detail line names the gap and the chunks to look at, because the budget is now tight enough that a failure will
 * be a handful of bytes and "950.02 kB" on its own does not tell anyone where they went.
 */
check(
  'the whole app stays under a budget on the wire',
  totalGzip <= BUDGET.jsGzip,
  totalGzip <= BUDGET.jsGzip
    ? kb(totalGzip)
    : `${kb(totalGzip)} — ${totalGzip - BUDGET.jsGzip} B over. Largest: ` +
      [...sizes]
        .sort((a, b) => b.gzip - a.gzip)
        .slice(0, 3)
        .map((s) => `${s.file.replace(/-[\w-]{8}\.js$/, '')} ${kb(s.gzip)}`)
        .join(', ')
);
check(
  'opening the app does not download the export machinery',
  startup <= BUDGET.startupGzip,
  `${kb(startup)} of ${kb(totalGzip)}${deferred.length ? ` (+${kb(deferredGzip)} in ${deferred.length} chunks held back)` : ''}`,
);
// A split that does not defer anything is just a second download: every non-entry chunk must be off the
// startup path, not merely in its own file.
check(
  'chunks held back are not preloaded by the document',
  deferred.every((s) => readFileSync('dist/index.html', 'utf8').includes(s.file) === false),
  deferred.filter((s) => readFileSync('dist/index.html', 'utf8').includes(s.file)).map((s) => s.file).join(', '),
);
check('the entry module is small enough to paint Home', entry.gzip <= BUDGET.entryGzip, `${entry.file} ${kb(entry.gzip)}`);
check(
  'the catalogue chunk (every template project) fits in one budget',
  catalogue.gzip <= BUDGET.catalogueChunkGzip,
  `${catalogue.file} ${kb(catalogue.gzip)}`,
);

/*
 * The kit's words do not open the app.
 *
 * The School & Classroom Kit's hints, keywords and paths are 218 pieces' worth of prose — about 12 kB of gzip — and
 * every one of them is reachable only from the Tools drawer. They first rode in the eager chunk, because
 * `stickerLibrary.ts` spliced the kit into its catalogue at module load; then in a lazy chunk, which fixed startup but
 * not the whole-app total, since that budget sums lazy chunks too. They are now an asset: `catalog.json`, fetched when
 * the drawer opens and cached by the service worker like the artwork beside it.
 *
 * Checked in three places, because "it is not in the bundle" is only half the claim:
 *
 *   1. No JS chunk contains the kit's words.
 *   2. The file they are in exists, and carries every piece the sheet knows about — a fetch that 404s is a drawer that
 *      opens empty, and an emptied file would otherwise pass every check that only counted bytes.
 *   3. Nothing in the source pulls the JSON back in as a module, which would quietly undo all of it.
 */
const kitHint = 'A clear, high-contrast apple icon';
const withKitWords = sizes.filter((s) => readFileSync(`dist/assets/${s.file}`, 'utf8').includes(kitHint));
check(
  'the clipart kit carries no words in any JS chunk',
  withKitWords.length === 0,
  withKitWords.map((s) => `${s.file}${isEntry(s.file) || preloaded.has(s.file) ? ' (EAGER)' : ''}`).join(', '),
);

const kitFile = 'dist/assets/cliparts/school/catalog.json';
const kitPieces = existsSync(kitFile) ? JSON.parse(readFileSync(kitFile, 'utf8')).pieces : [];
check('the clipart catalogue is shipped as an asset', existsSync(kitFile), 'the drawer would open empty');
check(
  'the fetched catalogue describes every piece on the sheet',
  kitPieces.length >= 218 && kitPieces.every((p) => p.id && p.hint),
  `${kitPieces.length} pieces`,
);
const kitSources = ['src/constants/schoolClipartCatalog.ts', 'src/constants/schoolClipart.ts', 'src/constants/stickerLibrary.ts'];
const importedAsModule = kitSources.filter((file) =>
  /from\s+['"][^'"]*catalog\.json['"]/.test(readFileSync(file, 'utf8')),
);
check(
  'no source imports the catalogue JSON as a module',
  importedAsModule.length === 0,
  importedAsModule.join(', '),
);

if (failures.length > 0) {
  console.error(`\n${failures.length} performance check(s) failed:\n`);
  for (const failure of failures) console.error(`  ✗ ${failure}`);
  console.error(`\n${passed} passed, ${failures.length} failed\n`);
  process.exit(1);
}

console.log(`\nAll ${passed} performance checks passed.\n`);
console.log(
  `  ${TEMPLATES.length} templates · ${elements} elements (heaviest ${heaviest.id} ${heaviest.n}) · ` +
    `projects ${kb(projectData.length)} raw / ${kb(gzipSync(Buffer.from(projectData), { level: 9 }).length)} gz`,
);
console.log(
  `  8 cards of art ${kb(viewport)} · ${referenced.size} bitmaps + thumbs ${kb(thumbsTotal)} · shipped art ${kb(artTotal)}`,
);
console.log(
  `  js ${kb(startup)} gz to open (+${kb(totalGzip - startup)} on first export) · entry ${kb(entry.gzip)} · catalogue ${kb(catalogue.gzip)}\n`,
);
