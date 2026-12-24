/**
 * Stock vs Kits — the vocabulary, and that every surface uses it.
 *
 * Three drawers hand you art to put on a page, and the app used to describe them in four registers: the tool card said
 * "Backdrops, frames, stickers", Home's shelf said "Asset packs for backdrops, frames and stickers", the drawer said
 * "Stock Art & Clipart" and counted sources, and the rail tab said "Stock". A reader comparing them had to work out
 * whether "art packs" and "asset packs" were the same product, and which of the four was the one with photos in it.
 *
 * The distinction is not taste, price or provenance. It is whether the art was **drawn to go with something else**
 * (a kit), **found by asking for it** (stock), or **shipped as a small hand-checked catalogue** (studio graphics). This
 * gate holds two things: that the model still says exactly that, and that each surface reads its copy from the model
 * instead of phrasing it again.
 *
 *   npm run check:art-sources
 */
import { existsSync, readFileSync } from 'node:fs';
import { ART_SOURCE_DOORS, ART_SOURCES } from '../src/constants/artSources.ts';
import { BUILTIN_PACKS, matchesPieceQuery, listKitPieces } from '../src/utils/assetStore.ts';
import { piecePlacement, PRISTINE_PIECE, LAYER_NOUN } from '../src/utils/kitPlacement.ts';

let passed = 0;
const failures = [];
const check = (name, condition, detail = '') => {
  if (condition) passed += 1;
  else failures.push(detail ? `${name} — ${detail}` : name);
};

const read = (path) => (existsSync(path) ? readFileSync(path, 'utf8') : '');
const stripComments = (source) => source.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');

const MODEL = 'src/constants/artSources.ts';
const CARD = 'src/components/sidebar/SidebarTools.tsx';
const STOCK = 'src/components/sidebar/StockArtPanel.tsx';
const KIT = 'src/components/sidebar/AssetPackPanel.tsx';
const SHELF = 'src/components/home/StoryKitsSection.tsx';
const RAIL = 'src/components/workspace/DesignerToolRail.tsx';

/* ── 1. the model says the distinction, in one place ───────────────────────────────── */

check('the vocabulary lives in one module', existsSync(MODEL), MODEL);
check(
  'it names the three families and nothing else',
  ['kit', 'stock', 'studio'].every((id) => new RegExp(`^\\s{2}${id}: \\{`, 'm').test(read(MODEL))) &&
    !/^\s{2}brand: \{/m.test(read(MODEL)),
  'families'
);
check(
  'a kit is defined by matching, not by what it contains',
  /drawn to go together/i.test(ART_SOURCES.kit.blurb) && /match/i.test(ART_SOURCES.kit.hint),
  ART_SOURCES.kit.blurb
);
check(
  'stock is defined by being one piece, searched',
  /searched together/i.test(ART_SOURCES.stock.blurb) && /one piece/i.test(ART_SOURCES.stock.hint),
  ART_SOURCES.stock.blurb
);
check(
  'studio graphics are the shipped catalogue, described as small',
  /ships with/i.test(ART_SOURCES.studio.blurb) && /small catalogue/i.test(ART_SOURCES.studio.blurb),
  ART_SOURCES.studio.blurb
);
check(
  'each family answers the question a reader would actually ask',
  ART_SOURCES.kit.question.endsWith('?') &&
    ART_SOURCES.stock.question.endsWith('?') &&
    /match/i.test(ART_SOURCES.kit.question) &&
    /looking for/i.test(ART_SOURCES.stock.question),
  JSON.stringify([ART_SOURCES.kit.question, ART_SOURCES.stock.question])
);
check(
  'the door list covers every family, so a later move has one place to correct',
  ART_SOURCE_DOORS.length === 3 && new Set(ART_SOURCE_DOORS.map((d) => d.family)).size === 3,
  ART_SOURCE_DOORS.map((d) => d.family).join(', ')
);
check(
  'and each door names the drawer a reader has to open',
  ART_SOURCE_DOORS.every((door) => /Rail ▸|Tools ▸|Home ▸/.test(door.door)),
  ART_SOURCE_DOORS.map((door) => door.door).join(' | ')
);
check(
  'brand kits are explicitly outside the family, because they ship no art',
  /Brand Kits are not in this family/.test(read(MODEL)) && !/brand:/.test(stripComments(read(MODEL))),
  'brand folded in'
);

/* ── 2. every surface reads the model instead of phrasing it again ─────────────────── */

check(
  'the Tools intro names Kits and Stock from the model',
  /ART_SOURCES\.kit\.label/.test(read(CARD)) && /ART_SOURCES\.stock\.label/.test(read(CARD)),
  'card copy re-typed'
);
check(
  'and no longer lists the kit’s contents as if that were the distinction',
  /* Comments may quote the old copy; the JSX must not contain it. */
  !/Backdrops, frames, stickers/.test(stripComments(read(CARD)).replace(/\{[\s\S]*?\}/g, '')),
  'inventory-as-hint'
);
check(
  'the drawer says what it is inside, so the card list is not the only explanation',
  /ART_SOURCES\.kit\.label[\s\S]{0,400}ART_SOURCES\.stock\.label/.test(stripComments(read(CARD))),
  'no drawer intro'
);
check(
  'Story Kit and School Clipart share one unified library panel inside Stock',
  /KitsAndClipartPanel/.test(read(STOCK)) &&
    !/KitsAndClipartPanel/.test(read(CARD)),
  'unified library entry'
);
check(
  'Home’s shelf and the card cannot disagree about what a kit is',
  /ART_SOURCES\.kit\.blurb/.test(read(SHELF)) && !/Asset packs for backdrops/.test(read(SHELF)),
  'shelf copy'
);
check(
  'the Stock drawer is named from the model, not "Stock Art & Clipart"',
  /ART_SOURCES\.stock\.label/.test(read(STOCK)) && !/Stock Art & Claripart|Stock Art & Clipart/.test(stripComments(read(STOCK))),
  'stock title'
);
check(
  'and its subtitle states the distinction instead of counting sources',
  /ART_SOURCES\.stock\.hint/.test(read(STOCK)) && !/Unified search across/.test(stripComments(read(STOCK))),
  'source count as subtitle'
);
check(
  'the shipped tab is called Studio, not Built-in — the name is a distinction, not a bundling detail',
  /label: 'Studio'/.test(stripComments(read(STOCK))) && !/label: 'Built-in'/.test(stripComments(read(STOCK))),
  'tab name'
);
check(
  'and shipped results carry that same label wherever their source is shown',
  (read(STOCK).match(/sourceLabel: ART_SOURCES\.studio\.label/g) || []).length === 2,
  'source label'
);
check(
  'the kit panel’s empty state explains what a kit is rather than only that none is installed',
  /ART_SOURCES\.kit\.hint/.test(read(KIT)),
  'empty state'
);
check(
  'the rail still calls the drawer Stock, because that is the model’s label',
  /label: 'Stock'/.test(read(RAIL)),
  'rail label'
);

/* ── 3. the claims the copy makes are true ─────────────────────────────────────────── */

/*
 * Copy that promises something the code does not do is worse than vague copy, and every sentence above makes a
 * checkable claim: nine libraries, one drawer, offline kits, one row per kit layer.
 */
const sources = ['clipartfree', 'iconify', 'wikimedia', 'openverse', 'pixabay', 'unsplash', 'openart', 'pexels', 'oclipart'];
check(
  'Stock really does search nine libraries',
  sources.every((id) => read(STOCK).includes(`'${id}'`)) && sources.length === 9,
  `${sources.length} sources`
);
/*
 * The claim used to be "installed and offline", and it was false in both halves: three kits ship in the build and are
 * never installed, and a shipped kit's artwork is only in the service worker's cache once a piece has been fetched
 * (its manifest is explicitly `no-cache`). What is true is the store's actual promise — one code path for both
 * origins, so an imported kit behaves like a shipped one.
 */
check(
  'a kit’s two origins really do share one code path',
  /function resolvePackBase|pack\.source === 'builtin'/.test(read('src/utils/assetStore.ts')),
  'two readers'
);
check(
  'and the built-in kits are listed in the build rather than installed',
  /export const BUILTIN_PACKS: \{ packId: string; baseUrl: string \}\[\]/.test(read('src/utils/assetStore.ts')) &&
    BUILTIN_PACKS.every((pack) => existsSync(`public/${pack.baseUrl.replace('./', '')}manifest.json`)),
  'built-in manifest missing'
);
/*
 * The word is allowed exactly once, and only where it is true.
 *
 * This check began as "the word *offline* appears nowhere", because the old sentence — "installed and offline" — was
 * false in both halves. But an imported pack really does live in IndexedDB, so it really does survive a lost
 * connection; what it does not survive is the browser clearing site data. So the panel now says both of those in one
 * line, and the blanket ban failed a sentence that had been corrected rather than repeated. The claim being policed
 * is the promise, not the vocabulary: no "installed and offline", no "works offline", and — if the word is used at all
 * — the one that qualifies it ("clearing site data") has to be in the same breath.
 */
const panelCopy = read('src/components/sidebar/AssetPackPanel.tsx').replace(/\/\*[\s\S]*?\*\//g, '');
check(
  'so the copy no longer promises offline for a kit',
  !/installed and offline|works offline/i.test(ART_SOURCES.kit.blurb) &&
    !/installed and offline|works offline/i.test(panelCopy),
  'offline claim'
);
check(
  'and where it does say offline, it says what undoes it',
  !/offline/i.test(panelCopy) || /offline[\s\S]{0,120}(?:site data|clearing)/i.test(panelCopy),
  'an unqualified "offline" is the claim that was false'
);
check(
  'the two origins are named, and neither is called "built-in" in copy',
  /included: 'included'/.test(read(MODEL)) && /imported: 'imported'/.test(read(MODEL)),
  'origin labels'
);
check(
  'the drawer and Home’s shelf read the same labels instead of spelling them again',
  /kitOriginLabel\(activePack\.source\)/.test(read(KIT)) &&
    /kitOriginLabel\(isInstalled \? 'installed' : 'builtin'\)/.test(read(SHELF)),
  'origin badge re-typed'
);
check(
  'and is really browsed by layer, in stacking order',
  /LAYER_ORDER: AssetLayer\[\] = \['backdrop', 'frame', 'sticker', 'badge'\]/.test(read(KIT)),
  'layer order'
);
check(
  'the studio catalogue really is the small one — dozens of pieces, not thousands',
  (() => {
    const catalogue = read('src/constants/sampleGraphics.ts');
    const ids = (catalogue.match(/^\s{4}id: '/gm) || []).length;
    return ids > 20 && ids < 200;
  })(),
  'catalogue size'
);
check(
  'a kit opens inside the Stock drawer rather than as a modal, so the page stays visible',
  /KitsAndClipartPanel/.test(read(STOCK)) &&
    /listAssetPacks/.test(read('src/components/sidebar/KitsAndClipartPanel.tsx')) &&
    /piecePlacement/.test(read('src/components/sidebar/KitsAndClipartPanel.tsx')),
  'kit door'
);
check(
  'and Stock opens as a drawer pane too, not a dialog',
  /StockArtPanel embedded/.test(read(RAIL)),
  'stock door'
);

/* ── 4. a kit piece is findable, and lands by its layer ─────────────────────────────── */

/*
 * "Zipped" is an origin, not a hiding place.
 *
 * A kit installed from a `.zip` lives in IndexedDB, an included one lives in the build, and both are read through
 * `listAssetPacks` — so both are searchable from Stock, and a piece found by typing has to arrive exactly where the
 * same piece picked by layer arrives. These checks are behavioural: they run the real index and the real placement.
 */
/*
 * Node has no origin, so the reader's relative `./asset-packs/...` URLs have to be resolved by hand. Stubbing `fetch`
 * rather than reading the manifests directly keeps the *real* path under test: `listAssetPacks` → `fetchBuiltinPacks`
 * → the same parser the app uses, so a manifest that stops parsing fails here rather than only in a browser.
 */
const manifestCache = new Map();
globalThis.fetch = async (url) => {
  const path = String(url).replace(/^\.\//, '');
  if (!manifestCache.has(path)) {
    const file = `public/${path}`;
    if (!existsSync(file)) throw new Error(`not found: ${path}`);
    manifestCache.set(path, readFileSync(file, 'utf8'));
  }
  const body = manifestCache.get(path);
  return { ok: true, json: async () => JSON.parse(body) };
};

const pieces = await listKitPieces();
check('every kit on this device is indexed as pieces', pieces.length > 40, `${pieces.length} pieces`);
check(
  'and the index covers the included kits, which are never installed',
  BUILTIN_PACKS.every((pack) => pieces.some((piece) => piece.pack.packId === pack.packId)),
  'included kit missing from the index'
);
check(
  'a piece carries its pack, so the full-size artwork can still be read',
  pieces.every((piece) => Boolean(piece.pack.baseUrl) || piece.pack.source === 'installed'),
  'pack not carried'
);

/* Query matching, run against the real manifests. */
const sea = pieces.filter((piece) => matchesPieceQuery(piece.asset, 'sea'));
const parol = pieces.filter((piece) => matchesPieceQuery(piece.asset, 'parol'));
const corner = pieces.filter((piece) => matchesPieceQuery(piece.asset, 'corner'));
const borders = pieces.filter((piece) => matchesPieceQuery(piece.asset, 'border'));
check('a word from the art finds pieces', sea.length >= 2, `${sea.length} for "sea"`);
check('Christmas Motifs pieces are indexed and searchable', parol.length >= 3, `${parol.length} for "parol"`);
check('and a word from the manifest tags finds them too', corner.length >= 1, `${corner.length} for "corner"`);
// "border" is a layer word: every frame answers it whether or not its label or tags say so, because no manifest
// tags a piece with what it is. The query may also reach stickers that honestly carry a "border" tag (the Buwan
// ng Wika side rails and corner pieces do) — what must hold is that the layer word alone gets a reader every
// frame, which is the clause `matchesPieceQuery` exists for.
const frames = pieces.filter((piece) => piece.asset.layer === 'frame');
check(
  'a layer word finds that layer, because no manifest tags a piece with what it is',
  frames.length > 0 && frames.every((piece) => matchesPieceQuery(piece.asset, 'border')) && borders.length >= frames.length,
  `${borders.length} matches for "border", ${frames.length} frames, ${frames.filter((piece) => matchesPieceQuery(piece.asset, 'border')).length} of them reached by the layer word`
);
check('an empty query matches everything, as an index must', matchesPieceQuery(pieces[0].asset, '   '));

/* Placement, run as a pure function against each layer. */
const page = { width: 794, height: 1123 };
const backdrop = pieces.find((piece) => piece.asset.layer === 'backdrop');
const pageFrame = pieces.find((piece) => piece.asset.layer === 'frame' && piece.asset.fit === 'page');
const sticker = pieces.find((piece) => piece.asset.layer === 'sticker');
check('there is one of each kind to place', Boolean(backdrop && pageFrame && sticker), 'manifest shape');

const ground = piecePlacement(backdrop.asset, page);
check(
  'a ground becomes the page: origin, page size, filled, behind everything, locked',
  ground.x === 0 &&
    ground.y === 0 &&
    ground.width === page.width &&
    ground.height === page.height &&
    ground.objectFit === 'cover' &&
    ground.zIndex === 0 &&
    ground.locked === true,
  JSON.stringify(ground)
);
if (pageFrame) {
  const frame = piecePlacement(pageFrame.asset, page);
  check(
    'a page-drawn frame stretches to the paper rather than being fitted to its width',
    frame.width === page.width && frame.height === page.height && frame.objectFit === 'fill',
    JSON.stringify(frame)
  );
}
const sideBorder = pieces.find((piece) => piece.asset.layer === 'frame' && piece.asset.slot === 'left');
const topBorder = pieces.find((piece) => piece.asset.layer === 'frame' && piece.asset.slot === 'top');
if (sideBorder) {
  const edge = piecePlacement(sideBorder.asset, page);
  check(
    'a tall side border spans the height and hugs its own edge',
    edge.height === page.height && edge.x === 0 && edge.width < page.width,
    JSON.stringify(edge)
  );
  const flipped = piecePlacement({ ...sideBorder.asset, slot: 'right' }, page);
  check(
    'and hugs the other edge when its slot says so, without leaving the page',
    flipped.x + flipped.width === page.width && flipped.x > 0,
    JSON.stringify(flipped)
  );
}
if (topBorder) {
  const strip = piecePlacement(topBorder.asset, page);
  check(
    'a wide strip spans the width, whatever its slot claims',
    strip.width === page.width && strip.x === 0 && strip.height <= page.height,
    JSON.stringify(strip)
  );
  /*
   * The disagreement that was a real bug: a 1024 × 408 garland declaring a vertical slot used to be computed as
   * `pageH × ratio` — wider than the page — with its edge clamped to zero.
   */
  const forced = piecePlacement({ ...topBorder.asset, slot: 'right' }, page);
  check(
    'and a horizontal strip forced into a vertical slot still lands inside the page',
    forced.width <= page.width && forced.height <= page.height && forced.x >= 0 && forced.y >= 0,
    JSON.stringify(forced)
  );
}
const chip = piecePlacement(sticker.asset, page);
check(
  'a sticker lands centred at a readable size, not at the origin',
  chip.x > 0 && chip.y > 0 && chip.width <= 260 && chip.height <= 260,
  JSON.stringify(chip)
);
check(
  'and every piece arrives pristine — no placeholder plate, crop or zoom',
  Object.entries(PRISTINE_PIECE).every(([key, value]) => chip[key] === value),
  JSON.stringify(PRISTINE_PIECE)
);
check(
  'a badge is smaller than a sticker, because it is furniture',
  (() => {
    const badge = pieces.find((piece) => piece.asset.layer === 'badge');
    if (!badge) return true;
    const placed = piecePlacement(badge.asset, page);
    return Math.max(placed.width, placed.height) <= 180;
  })(),
  'badge size'
);
check('the layer nouns a result is labelled with are all defined', Object.keys(LAYER_NOUN).length === 4);

/* One placement path, not two. */
const kitPanel = stripComments(read(KIT));
check(
  'the kit drawer places through the shared function',
  /addImage\(src, piecePlacement\(asset, activePage\)\)/.test(kitPanel) &&
    !/asset\.layer === 'backdrop'/.test(kitPanel),
  'placement still written twice'
);

/* The search surface. */
const stockCode = stripComments(read(STOCK));
check(
  'Stock indexes the kits through the same list the picker renders',
  /listAssetPacks\(\)/.test(stockCode) && /matchesPieceQuery\(asset, q\)/.test(stockCode),
  'kits not indexed'
);
check(
  'so an imported kit and an included one are equally searchable',
  /listAssetPacks/.test(read('src/utils/assetStore.ts')) &&
    /return \[\.\.\.builtin, \.\.\.installed\]/.test(read('src/utils/assetStore.ts')),
  'two lists'
);
check(
  'kit results are their own source, with the kit as the label',
  /source: 'kits'/.test(stockCode) && /sourceLabel: pack\.name/.test(stockCode),
  'source'
);
check(
  'a kit piece found by search is placed by layer, not by a guessed size',
  /piecePlacement\(asset, activePage\)/.test(stockCode) && /getAssetDataUrl\(pack, asset, 'full'\)/.test(stockCode),
  'insert path'
);
check(
  'and that branch is reachable, not dead code kept for the source reader',
  /* `if (false && item.source === 'kits')` satisfies every grep above. The branch has to be the branch. */
  /if \(item\.source === 'kits' && item\.rawKitPiece\)/.test(stockCode) &&
    !/if \(false/.test(stockCode) &&
    !/&& false/.test(stockCode),
  'unreachable branch'
);
check(
  'and it is resolved before the network sources, because it needs no network',
  stockCode.indexOf("item.source === 'kits'") < stockCode.indexOf("item.source === 'clipartfree'"),
  'kit branch order'
);
check(
  'kits join the mixed view only for a search, so browsing all is still Studio’s',
  /\.\.\.\(query\.trim\(\) \? \[kitItems\] : \[\]\)/.test(stockCode),
  'kits in the empty grid'
);
check(
  'and a kit piece gets no die-cut-sticker shortcut, whose layer would be overridden',
  /item\.source !== 'kits'/.test(stockCode),
  'sticker shortcut'
);

/* ── report ─────────────────────────────────────────────────────────────────────────── */

if (failures.length > 0) {
  console.log(`\n${failures.length} of ${passed + failures.length} art-source checks failed:\n`);
  for (const failure of failures) console.log(' FAIL', failure);
  process.exit(1);
}
console.log(`All ${passed} art-source checks passed.`);
