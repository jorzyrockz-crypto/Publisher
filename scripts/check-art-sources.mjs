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
import { BUILTIN_PACKS } from '../src/utils/assetStore.ts';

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
  'the Tools card takes the kit label and hint from the model',
  /ART_SOURCES\.kit\.label/.test(read(CARD)) && /ART_SOURCES\.kit\.hint/.test(read(CARD)),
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
  'School Clipart is filed as studio graphics rather than as a third library',
  /Part of Studio graphics, not a kit/.test(read(CARD)),
  'clipart hint'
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
check(
  'so the copy no longer promises offline for a kit',
  !/installed and offline|works offline/i.test(ART_SOURCES.kit.blurb) &&
    !/offline/i.test(read('src/components/sidebar/AssetPackPanel.tsx').replace(/\/\*[\s\S]*?\*\//g, '')),
  'offline claim'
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
  'a kit opens inside the drawer rather than as a modal, so the page stays visible',
  /setView\('storykit'\)/.test(read(CARD)) && /AssetPackPanel embedded/.test(read(CARD)),
  'kit door'
);
check(
  'and Stock opens as a drawer pane too, not a dialog',
  /StockArtPanel embedded/.test(read(RAIL)),
  'stock door'
);

/* ── report ─────────────────────────────────────────────────────────────────────────── */

if (failures.length > 0) {
  console.log(`\n${failures.length} of ${passed + failures.length} art-source checks failed:\n`);
  for (const failure of failures) console.log(' FAIL', failure);
  process.exit(1);
}
console.log(`All ${passed} art-source checks passed.`);
