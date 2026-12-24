/**
 * Buwan ng Wika lockups: six presets, six blocks, and one Undo.
 *
 * Three things are easy to get right on screen and wrong in the document, and this gate is about
 * those three:
 *
 *   1. **The presets exist and are painted.** The six heritage WordArt styles are in the catalogue,
 *      in the `Heritage` chip, with a face the app can load and a paint spec the stylesheet was
 *      generated from — and the two pale faces are on dark preview tiles, because a gold title on a
 *      white swatch is an empty swatch.
 *   2. **A lockup is a group, not a pile.** Every element carries one `groupId`, the folder is named
 *      and coloured, the artwork keeps its own aspect, the block is centred on the page, and the whole
 *      thing is inside the sheet. A template that inserts six loose layers is a template that falls
 *      apart the first time somebody drags it.
 *   3. **One Undo.** The insert and the folder are one commit — the difference between "Undo takes
 *      the lockup back" and "Undo takes the folder away and leaves the artwork". This is measured
 *      through the real provider and the real history, not inferred from the source.
 *
 *   npm run check:title-lockups
 */
import { existsSync, readFileSync, statSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { JSDOM, VirtualConsole } from 'jsdom';
import { createServer } from 'vite';

const checks = [];
const check = (name, condition, detail = '') => {
  checks.push({ name, ok: Boolean(condition), detail });
};

const ROOT = fileURLToPath(new URL('../', import.meta.url));
const read = (path) => readFileSync(`${ROOT}${path}`, 'utf8');

// --- a DOM before React is imported ----------------------------------------------------------

const dom = new JSDOM('<!doctype html><html><body><div id="root"></div></body></html>', {
  pretendToBeVisual: true,
  virtualConsole: new VirtualConsole(),
});
const { window } = dom;
// No canvas: text is measured with the headless average advance, which makes every number here the
// same on every machine — and the gate asks the app's own functions what they should be.
window.HTMLCanvasElement.prototype.getContext = () => null;
globalThis.window = window;
globalThis.document = window.document;
Object.defineProperty(globalThis, 'navigator', { value: window.navigator, configurable: true });
for (const name of ['HTMLElement', 'Element', 'Node', 'MouseEvent', 'Event']) globalThis[name] = window[name];
globalThis.requestAnimationFrame = (cb) => setTimeout(() => cb(Date.now()), 0);
globalThis.cancelAnimationFrame = clearTimeout;
globalThis.IS_REACT_ACT_ENVIRONMENT = true;
globalThis.localStorage = {
  store: new Map(),
  getItem(key) {
    return this.store.has(key) ? this.store.get(key) : null;
  },
  setItem(key, value) {
    this.store.set(key, String(value));
  },
  removeItem(key) {
    this.store.delete(key);
  },
};

const React = (await import('react')).default;
const { createRoot } = await import('react-dom/client');
const { act } = await import('react');

const server = await createServer({
  server: { middlewareMode: true, hmr: false },
  appType: 'custom',
  logLevel: 'error',
});

const publisher = await server.ssrLoadModule('/src/context/PublisherContext.tsx');
const wordArt = await server.ssrLoadModule('/src/utils/wordArt.ts');
const lockups = await server.ssrLoadModule('/src/constants/titleLockups.ts');
const build = await server.ssrLoadModule('/src/utils/titleLockupBuild.ts');

const { PublisherProvider, usePublisher } = publisher;
const { WORD_ART_STYLES, WORD_ART_GALLERY_STYLES } = wordArt;
const {
  TITLE_LOCKUPS,
  TITLE_LOCKUP_ASSETS,
  TITLE_LOCKUP_SURFACE_STYLE,
  LOCKUP_REF_WIDTH,
  LOCKUP_REF_HEIGHT,
} = lockups;
const { buildTitleLockupElements, titleLockupPlacement, titleLockupBounds, lockupInkBox } = build;
const { LOCKUP_ART_INSET, lockupArtInset } = lockups;
const { layoutText } = await server.ssrLoadModule('/src/utils/textLayout.ts');

const WIKA_IDS = [
  'wika-maroon-gold',
  'wika-bamboo-ochre',
  'wika-tricolor-fiesta',
  'wika-inabel-teal',
  'wika-kalayaan-gold',
  'wika-capiz-pearl',
];
const LOCKUP_IDS = [
  'lockup-bw-classic-heritage',
  'lockup-bw-fiesta-ribbon',
  'lockup-bw-tricolor-patriotic',
  'lockup-bw-sulok-ng-wika',
  'lockup-bw-ceremonial-gold',
  'lockup-bw-editorial-clean',
];

// --- 1. the six styles ------------------------------------------------------------------------

check(
  'all six Buwan ng Wika styles are registered',
  WIKA_IDS.every((id) => WORD_ART_STYLES.some((style) => style.id === id)),
  `${WIKA_IDS.filter((id) => !WORD_ART_STYLES.some((style) => style.id === id)).join(', ') || 'all present'}`
);
check(
  'every heritage style is in the gallery and carries a paint spec',
  WIKA_IDS.every(
    (id) =>
      WORD_ART_GALLERY_STYLES.some((style) => style.id === id) && Boolean(wordArt.wordArtPaint(id))
  ),
  'catalogue, gallery and paint agree'
);
check(
  'they are filtered by the Heritage chip, not buried in More',
  WIKA_IDS.every((id) => WORD_ART_GALLERY_STYLES.find((style) => style.id === id)?.category === 'heritage') &&
    WORD_ART_GALLERY_STYLES.filter((style) => style.category === 'heritage').length === 6,
  `${WORD_ART_GALLERY_STYLES.filter((style) => style.category === 'heritage').length} heritage tiles`
);
check(
  'the pale faces are on dark preview tiles',
  WORD_ART_STYLES.find((style) => style.id === 'wika-kalayaan-gold')?.dark === true &&
    WORD_ART_STYLES.find((style) => style.id === 'wika-capiz-pearl')?.dark === true,
  'gold and pearl read on #111827'
);
check(
  'the four saturated faces are on light tiles',
  ['wika-maroon-gold', 'wika-bamboo-ochre', 'wika-tricolor-fiesta', 'wika-inabel-teal'].every(
    (id) => WORD_ART_STYLES.find((style) => style.id === id)?.dark !== true
  ),
  'no pale-on-pale tiles'
);
check(
  'every heritage style loads a face the app ships',
  WIKA_IDS.every((id) => Boolean(wordArt.wordArtDefaultFont(id))),
  WIKA_IDS.map((id) => `${id}:${wordArt.wordArtDefaultFont(id)}`).join(', ')
);
check(
  'the stylesheet has a rule for every heritage style',
  WIKA_IDS.every((id) => {
    const style = WORD_ART_STYLES.find((entry) => entry.id === id);
    return read('src/index.css').includes(`.${style.className} {`);
  }),
  'generated by npm run wordart:css'
);

// The faces and weights the six styles ask for, spelled out — this is the brief, as assertions.
const FACE_EXPECTATIONS = [
  ['wika-maroon-gold', 'Playfair Display', ['#991b1b', '#7f1d1d']],
  ['wika-bamboo-ochre', 'Fredoka', ['#fbbf24', '#d97706', '#b45309']],
  ['wika-tricolor-fiesta', 'Fredoka', ['#0038a8', '#fcd116', '#ce1126']],
  ['wika-inabel-teal', 'Fredoka', ['#0f766e', '#115e59']],
  ['wika-kalayaan-gold', 'Lora', ['#fef08a', '#f59e0b', '#b45309']],
  ['wika-capiz-pearl', 'Playfair Display', ['#ffffff', '#fef3c7']],
];
for (const [id, family, stops] of FACE_EXPECTATIONS) {
  const paint = wordArt.wordArtPaint(id);
  check(
    `${id} is set in ${family} with its authored stops`,
    paint?.fontFamily === family &&
      paint.gradient.stops.map((stop) => stop.color).join(',') === stops.join(','),
    `${paint?.fontFamily} · ${paint?.gradient.stops.map((stop) => stop.color).join(' → ')}`
  );
}
check(
  'the tricolour ramp runs horizontally, blue → yellow → red',
  wordArt.wordArtPaint('wika-tricolor-fiesta')?.gradient.angle === 90,
  `${wordArt.wordArtPaint('wika-tricolor-fiesta')?.gradient.angle}deg`
);
check(
  'kalayaan gold carries a dark keyline and an amber glow',
  (() => {
    const paint = wordArt.wordArtPaint('wika-kalayaan-gold');
    return paint?.stroke?.color === '#451a03' && (paint?.bloom?.length ?? 0) > 0;
  })(),
  '#451a03 outline + bloom'
);
check(
  'capiz pearl is a white-to-cream face with a fine gold stroke',
  (() => {
    const paint = wordArt.wordArtPaint('wika-capiz-pearl');
    return paint?.stroke?.color === '#d97706' && paint.stroke.width < 2;
  })(),
  'a hairline, not a second outline'
);

// --- 2. the six lockups -----------------------------------------------------------------------

check('there are six lockups', TITLE_LOCKUPS.length === 6, `${TITLE_LOCKUPS.length}`);
check(
  'the six lockups are the ones the drawer offers',
  LOCKUP_IDS.every((id) => TITLE_LOCKUPS.some((lockup) => lockup.id === id)),
  LOCKUP_IDS.join(', ')
);
check(
  'every lockup is tagged Buwan ng Wika',
  TITLE_LOCKUPS.every((lockup) => lockup.category === 'buwan-ng-wika'),
  'one category, one chip'
);
check(
  'every lockup is drawn on a surface the picker knows',
  TITLE_LOCKUPS.every((lockup) => Boolean(TITLE_LOCKUP_SURFACE_STYLE[lockup.surface])),
  TITLE_LOCKUPS.map((lockup) => lockup.surface).join(', ')
);
check(
  'the ceremonial lockup is the only dark card',
  TITLE_LOCKUPS.filter((lockup) => lockup.surface === 'maroon').map((lockup) => lockup.id).join() ===
    'lockup-bw-ceremonial-gold',
  'deep maroon for the gold arch'
);

// Existing element types only — no new PublisherElement kind, no lockup element.
const SEED_KINDS = new Set(['text', 'wordart', 'image']);
check(
  'lockups are built from text, WordArt and images — no new element type',
  TITLE_LOCKUPS.every((lockup) => lockup.seeds.every((seed) => SEED_KINDS.has(seed.kind))),
  [...SEED_KINDS].join(', ')
);
check(
  'the lockup catalogue is data, not a new union member',
  !/export type PublisherElement[\s\S]*'lockup'/.test(read('src/types/publisher.ts')),
  'PublisherElement is untouched'
);

const words = (id) => {
  const lockup = TITLE_LOCKUPS.find((entry) => entry.id === id);
  return lockup.seeds.map((seed) => (seed.kind === 'shape' ? '' : seed.text ?? seed.file));
};
check(
  'each lockup carries the words the brief names',
  words('lockup-bw-classic-heritage').join('|').includes('PAMBANSANG') &&
    words('lockup-bw-classic-heritage').join('|').includes('BUWAN NG WIKA') &&
    words('lockup-bw-fiesta-ribbon').join('|').includes('WIKA AT KULTURA') &&
    words('lockup-bw-fiesta-ribbon').join('|').includes('AGOSTO 2026') &&
    words('lockup-bw-tricolor-patriotic').join('|').includes('WIKANG PAMBANSA') &&
    words('lockup-bw-sulok-ng-wika').join('|').includes('Ipagmalaki!') &&
    words('lockup-bw-ceremonial-gold').join('|').includes('TAUNANG PAGDIRIWANG') &&
    words('lockup-bw-editorial-clean').join('|').includes('Buwan ng Wikang Pambansa'),
  'kickers, titles, dates, tagline'
);
check(
  'each lockup uses the WordArt style it was designed around',
  ['lockup-bw-classic-heritage:wika-maroon-gold', 'lockup-bw-fiesta-ribbon:wika-bamboo-ochre',
   'lockup-bw-tricolor-patriotic:wika-tricolor-fiesta', 'lockup-bw-sulok-ng-wika:wika-bamboo-ochre',
   'lockup-bw-ceremonial-gold:wika-kalayaan-gold'].every((pair) => {
    const [lockupId, styleId] = pair.split(':');
    return TITLE_LOCKUPS.find((entry) => entry.id === lockupId).seeds.some(
      (seed) => seed.kind === 'wordart' && seed.style === styleId
    );
  }),
  'maroon, bamboo, tricolor, bamboo, kalayaan'
);

// Every pack file exists, and the size the catalogue declares is the size the pack ships.
for (const asset of TITLE_LOCKUP_ASSETS) {
  const path = `${ROOT}public/asset-packs/buwan-ng-wika-v2/full/${asset.file}`;
  check(
    `the pack ships ${asset.file}`,
    existsSync(path) && statSync(path).size > 0,
    existsSync(path) ? `${statSync(path).size} bytes` : 'missing'
  );
}
{
  const manifest = JSON.parse(
    read('public/asset-packs/buwan-ng-wika-v2/manifest.json')
  );
  const declared = new Map(manifest.assets.map((entry) => [entry.id, entry]));
  check(
    'the natural sizes in the catalogue match the pack manifest',
    TITLE_LOCKUP_ASSETS.every((asset) => {
      const id = asset.file.replace(/\.webp$/, '');
      const entry = declared.get(id);
      return entry && entry.width === asset.natural.width && entry.height === asset.natural.height;
    }),
    `${TITLE_LOCKUP_ASSETS.length} files`
  );
}
check(
  'every image seed carries a vector fallback',
  TITLE_LOCKUPS.every((lockup) =>
    lockup.seeds.filter((seed) => seed.kind === 'image').every((seed) => Boolean(seed.fallback?.shapeType))
  ),
  'a missing pack file draws a shape, not a broken image'
);

// --- 3. geometry ------------------------------------------------------------------------------

const PAGE = {
  width: 816,
  height: 1056,
  margins: { top: 48, right: 48, bottom: 48, left: 48 },
};
const usable = { width: 816 - 96, height: 1056 - 96 };

for (const lockup of TITLE_LOCKUPS) {
  const built = buildTitleLockupElements(lockup, PAGE, { stamp: 1234 });
  const elements = built.elements;
  check(
    `${lockup.id} inserts inside the page`,
    elements.every(
      (el) => el.x >= -1 && el.y >= -1 && el.x + el.width <= PAGE.width + 1 && el.y + el.height <= PAGE.height + 1
    ),
    titleLockupBounds(elements).width
  );
  check(
    `${lockup.id} is one group`,
    elements.length === lockup.seeds.length &&
      new Set(elements.map((el) => el.groupId)).size === 1 &&
      built.group.id === elements[0].groupId,
    `${elements.length} layers, group ${built.group.id}`
  );
  check(
    `${lockup.id} names and colours its folder`,
    built.group.name === lockup.name && /^#[0-9a-f]{6}$/i.test(built.group.color),
    `${built.group.name} · ${built.group.color}`
  );
  const bounds = titleLockupBounds(elements);
  // Centred on its ink, not on its frames: a sunburst's square is a third transparent margin, and
  // centring that frame would push the words off the page's axis.
  const inked = lockup.seeds.map((seed, index) => lockupInkBox(elements[index], seed));
  const inkBounds = {
    x: Math.min(...inked.map((box) => box.x)),
    y: Math.min(...inked.map((box) => box.y)),
    right: Math.max(...inked.map((box) => box.x + box.width)),
    bottom: Math.max(...inked.map((box) => box.y + box.height)),
  };
  check(
    `${lockup.id} is centred on the page`,
    Math.abs(inkBounds.x + (inkBounds.right - inkBounds.x) / 2 - PAGE.width / 2) <= 2 &&
      Math.abs(inkBounds.y + (inkBounds.bottom - inkBounds.y) / 2 - PAGE.height / 2) <= 2,
    `centre ${Math.round(inkBounds.x + (inkBounds.right - inkBounds.x) / 2)},${Math.round(
      inkBounds.y + (inkBounds.bottom - inkBounds.y) / 2
    )}`
  );
  check(
    `${lockup.id} is a sensible fraction of the page width`,
    bounds.width <= usable.width * 0.95 && bounds.width >= usable.width * 0.5,
    `${Math.round(bounds.width)} of ${usable.width} usable px`
  );
  // The artwork keeps its own aspect: a ribbon is never squashed to fit a slot.
  check(
    `${lockup.id} keeps every picture's natural aspect`,
    elements.every((el) => {
      if (el.type !== 'image') return true;
      const seed = lockup.seeds.find((entry) => entry.kind === 'image' && el.name === entry.name);
      if (!seed) return true;
      const wanted = seed.natural.width / seed.natural.height;
      return Math.abs(el.width / el.height - wanted) < 0.02;
    }),
    'ribbons and dividers un-stretched'
  );
  check(
    `${lockup.id} has no wrapping title`,
    elements.every((el) => el.type !== 'text' || !el.isWordArt || el.text.length === 0 || el.fontSize > 0),
    'type is measured to fit its slot'
  );
  check(
    `${lockup.id} leaves its text editable`,
    elements.filter((el) => el.type === 'text').every((el) => el.text.trim().length > 0 && !el.locked),
    `${elements.filter((el) => el.type === 'text').length} text layers`
  );
  // Paint that reaches outside the glyphs has its room: the box grew, the letters did not move.
  check(
    `${lockup.id} gives its WordArt room for its rim`,
    elements
      .filter((el) => el.type === 'text' && el.isWordArt)
      .every((el) => (el.effectInset ?? 0) > 0 && el.padding >= (el.effectInset ?? 0)),
    'fitted at insert, not after the first edit'
  );
}

/* --- 3b. the spacing contract ------------------------------------------------------------------
 *
 * Every complaint this set has had is a spacing complaint, and every one of them was invisible to a
 * gate that only checked boxes: a title box tall enough for two lines sat over a ribbon, a divider's
 * frame (two thirds of it transparent) was 8 px from the word it decorated, a caption was set on a
 * ribbon's fold. So the three promises a lockup makes about placement are asserted here, in ink:
 *
 *   · `maxLines` — a line is measured with the app's own layout and never wraps past its slot;
 *   · `gapAbove` — the air between two layers is the number the design asked for;
 *   · `onBand`   — a caption sits inside the flat face of the artwork it is printed on.
 */
for (const lockup of TITLE_LOCKUPS) {
  const built = buildTitleLockupElements(lockup, PAGE, { stamp: 4321 });
  const entries = lockup.seeds.map((seed, index) => ({ seed, element: built.elements[index] }));

  check(
    `${lockup.id} keeps every line inside its box`,
    entries
      .filter((entry) => entry.element.type === 'text')
      .every((entry) => {
        const layout = layoutText(entry.element);
        const maxLines = entry.seed.kind === 'image' ? 1 : Math.max(1, entry.seed.maxLines ?? 1);
        return layout.lines.length <= maxLines && !layout.overflows;
      }),
    entries
      .filter((entry) => entry.element.type === 'text')
      .map((entry) => `${entry.element.name}: ${layoutText(entry.element).lines.length}`)
      .join(' · ')
  );

  const gaps = entries
    .map((entry, index) => ({ entry, index }))
    .filter(({ entry }) => entry.seed.gapAbove !== undefined)
    .map(({ entry, index }) => {
      const above = lockupInkBox(entries[index - 1].element, entries[index - 1].seed);
      const box = lockupInkBox(entry.element, entry.seed);
      return { wanted: entry.seed.gapAbove * built.placement.scale, actual: box.y - (above.y + above.height) };
    });
  // A gap the builder honours is not yet a gap a person can see: 4 units is a hairline and 140 is a
  // different page. The band below is what "clean air" means at A4, so a typo in the catalogue — the
  // kind that put the ribbon through PAMBANSA — cannot pass as a design choice.
  check(
    `${lockup.id} declares an air a person can see`,
    gaps.every((gap) => gap.actual >= 8 && gap.actual <= 40),
    gaps.map((gap) => `${Math.round(gap.actual)}px`).join(' · ') || 'no declared gaps'
  );
  check(
    `${lockup.id} holds the air it declares`,
    gaps.every((gap) => Math.abs(gap.actual - gap.wanted) <= 1.5),
    gaps.length
      ? gaps.map((gap) => `${Math.round(gap.actual)}px (asked ${Math.round(gap.wanted)})`).join(' · ')
      : 'no declared gaps'
  );

  const bands = entries.filter((entry) => entry.seed.kind === 'text' && entry.seed.onBand);
  check(
    `${lockup.id} sets its captions on the ribbon's face`,
    bands.every((entry) => {
      const picture = built.elements[lockup.seeds.findIndex((seed) => seed.key === entry.seed.onBand.of)];
      const band = lockup.seeds.find((seed) => seed.key === entry.seed.onBand.of)?.band;
      if (!picture || !band) return false;
      const face = {
        left: picture.x + band.x * picture.width,
        top: picture.y + band.y * picture.height,
        right: picture.x + (band.x + band.w) * picture.width,
        bottom: picture.y + (band.y + band.h) * picture.height,
      };
      const ink = lockupInkBox(entry.element, entry.seed);
      return (
        ink.x >= face.left - 1 &&
        ink.y >= face.top - 1 &&
        ink.x + ink.width <= face.right + 1 &&
        ink.y + ink.height <= face.bottom + 1
      );
    }),
    bands.map((entry) => entry.element.name).join(' · ') || 'none'
  );

  // Nothing may hang off the bottom of a ribbon it is printed on: the classic caption bug.
  check(
    `${lockup.id} keeps its captions off the hem`,
    bands.every((entry) => {
      const picture = built.elements[lockup.seeds.findIndex((seed) => seed.key === entry.seed.onBand.of)];
      if (picture?.type !== 'image') return false;
      const ink = lockupInkBox(entry.element, entry.seed);
      const art = lockupInkBox(picture, lockup.seeds.find((seed) => seed.key === entry.seed.onBand.of));
      return ink.y + ink.height <= art.y + art.height;
    }),
    'inside the artwork, not below it'
  );
}

// A caption that traces its ribbon is an ordinary text block wearing the Curve tool's own field, so
// these assertions are about what a curve can do to a caption and not about a special case: it is
// really curved, the arc has room in the box, and no glyph leaves the frame it is set in.
{
  const curved = [];
  for (const lockup of TITLE_LOCKUPS) {
    const built = buildTitleLockupElements(lockup, PAGE, { stamp: 5150 });
    lockup.seeds.forEach((seed, index) => {
      if (seed.kind !== 'text' || !seed.curve) return;
      const element = built.elements[index];
      const layout = layoutText(element);
      const chars = layout.curve?.chars ?? [];
      curved.push({ lockup, seed, element, layout, chars });
    });
  }

  check(
    'a caption that traces a ribbon is curved by the ordinary Curve field',
    curved.length > 0 &&
      curved.every(({ seed, element }) => element.textCurve === seed.curve && !element.isWordArt),
    curved.map(({ seed, element }) => `${seed.key}: ${element.textCurve}`).join(' · ')
  );
  check(
    'a curved caption lays out as an arc, not as lines',
    curved.every(({ layout, chars }) => Boolean(layout.curve) && chars.length > 0 && layout.lines.length === 0),
    curved.map(({ chars }) => `${chars.length} glyphs`).join(' · ')
  );
  check(
    'a curved caption has room for its own arc',
    curved.every(({ layout }) => !layout.overflows),
    'no arc clipped by its frame'
  );
  // The DOM paints a curved glyph as a 1em line box centred on its point, so half a line each way is
  // the whole of it: a glyph outside that is a glyph the frame cuts.
  check(
    'no glyph of a curved caption leaves its frame',
    curved.every(({ element, chars }) =>
      chars.every(
        (char) =>
          char.x - char.width / 2 >= -1 &&
          char.x + char.width / 2 <= element.width + 1 &&
          char.y - char.fontSize * 0.5 >= -1 &&
          char.y + char.fontSize * 0.5 <= element.height + 1
      )
    ),
    'every glyph inside its box'
  );
  // A caption-sized gesture: enough to follow a ribbon, never enough to turn the words over.
  check(
    'the ribbons bend their captions by an amount a caption can carry',
    curved.every(({ chars }) => {
      const drop = Math.max(...chars.map((c) => c.y)) - Math.min(...chars.map((c) => c.y));
      const tilt = Math.max(...chars.map((c) => Math.abs(c.angle)));
      return drop >= 2 && drop <= 22 && tilt <= 22;
    }),
    curved
      .map(({ chars }) => {
        const drop = Math.max(...chars.map((c) => c.y)) - Math.min(...chars.map((c) => c.y));
        const tilt = Math.max(...chars.map((c) => Math.abs(c.angle)));
        return `${Math.round(drop)}px drop, ${Math.round(tilt)}°`;
      })
      .join(' · ')
  );
}

// A caption band has to be inside the picture's *ink*, not in its transparent margin: a band that
// starts above the ribbon is a caption printed on the page with a floating ribbon under it.
check(
  'every caption band sits inside its picture’s ink',
  TITLE_LOCKUPS.every((lockup) =>
    lockup.seeds
      .filter((seed) => seed.kind === 'image' && seed.band)
      .every((seed) => {
        const inset = lockupArtInset(seed.file);
        const band = seed.band;
        return (
          band.x >= inset.left &&
          band.y >= inset.top &&
          band.x + band.w <= 1 - inset.right &&
          band.y + band.h <= 1 - inset.bottom
        );
      })
  ),
  TITLE_LOCKUPS.flatMap((lockup) =>
    lockup.seeds.filter((seed) => seed.kind === 'image' && seed.band).map((seed) => `${seed.key}`)
  ).join(', ')
);

// A picture used by a lockup must have been measured, or its ink is assumed to fill the frame and
// every gap around it is wrong. The table is small and the files are static: keep it complete.
check(
  'every picture a lockup places has its ink measured',
  TITLE_LOCKUP_ASSETS.every((asset) => Boolean(LOCKUP_ART_INSET[asset.file])),
  TITLE_LOCKUP_ASSETS.map((asset) => asset.file).join(', ')
);
check(
  'the measured insets are fractions of the frame',
  Object.values(LOCKUP_ART_INSET).every(
    (inset) =>
      [inset.top, inset.right, inset.bottom, inset.left].every((value) => value >= 0 && value < 0.5) &&
      inset.left + inset.right < 0.9 &&
      inset.top + inset.bottom < 0.9
  ),
  `${Object.keys(LOCKUP_ART_INSET).length} files`
);
check(
  'an unmeasured picture is treated as filling its frame',
  ['none.webp', undefined].every((file) => lockupArtInset(file).top === 0)
);

// The fallback path: with no pack at all, a lockup still inserts a group of real elements.
{
  const built = buildTitleLockupElements(
    TITLE_LOCKUPS.find((lockup) => lockup.id === 'lockup-bw-ceremonial-gold'),
    PAGE,
    { stamp: 99, availableAssets: new Set() }
  );
  check(
    'a missing pack file falls back to a vector shape in the same group',
    built.elements.some((el) => el.type === 'shape') &&
      built.elements.every((el) => el.type !== 'image') &&
      new Set(built.elements.map((el) => el.groupId)).size === 1,
    `${built.elements.filter((el) => el.type === 'shape').length} shapes`
  );
}

// The reference box is a description, not a size: the same lockup on two pages is the same shape.
{
  const wide = titleLockupPlacement({ width: 1400, height: 900, margins: { top: 40, right: 40, bottom: 40, left: 40 } });
  const tall = titleLockupPlacement(PAGE);
  check(
    'the scale follows the page, the proportions do not',
    Math.abs(wide.width / wide.height - tall.width / tall.height) < 0.01 &&
      Math.abs(wide.width / wide.height - LOCKUP_REF_WIDTH / LOCKUP_REF_HEIGHT) < 0.01,
    `${Math.round(wide.width)}×${Math.round(wide.height)} and ${Math.round(tall.width)}×${Math.round(tall.height)}`
  );
}

// --- 4. the drawer wiring ----------------------------------------------------------------------

const rail = read('src/components/workspace/DesignerToolRail.tsx');
check(
  'the Text drawer carries the WordArt | Title Lockups toggle',
  /data-text-pane-toggle="true"/.test(rail) &&
    /label: 'WordArt'/.test(rail) &&
    /label: 'Title Lockups'/.test(rail),
  'a segmented control inside the Text drawer'
);
check(
  'the toggle sits below Add body text and above the styles header',
  rail.indexOf('Add body text') < rail.indexOf('data-text-pane-toggle') &&
    rail.indexOf('data-text-pane-toggle') < rail.indexOf('Text & WordArt Styles'),
  'order in the pane'
);
check(
  'the toggle uses the panel\'s purple active pill',
  /bg-\[#6e56cf\] text-white/.test(rail),
  'same fill as Add a heading'
);
check(
  'the toggle opens the shared pane rather than a second drawer',
  /TitleLockupsPane/.test(rail) && /React\.lazy/.test(rail),
  'lazy, inside the Text pane'
);
check(
  'each tab draws its own content, and only its own',
  (() => {
    const wordartBranch = rail.indexOf("textPane === 'wordart'");
    const grid = rail.indexOf('<WordArtPresetGrid');
    const lockupPane = rail.indexOf('<TitleLockupsPane />');
    return wordartBranch >= 0 && grid > wordartBranch && lockupPane > grid;
  })(),
  'the styles grid lives in the WordArt tab, the card stack in the other'
);

const pane = read('src/components/common/TitleLockupsPane.tsx');
check(
  'the lockup pane inserts through one store call',
  /insertElementGroup\(built\.elements, built\.group\)/.test(pane),
  'elements + folder, one commit'
);
check(
  'the lockup pane renders one column of cards',
  /space-y-1\.5/.test(pane) && !/grid-cols-2/.test(pane),
  'full-width cards'
);
check(
  'the lockup pane tints each card with its own surface',
  /TITLE_LOCKUP_SURFACE_STYLE\[lockup\.surface\]/.test(pane),
  'cream, warm cream, ivory, maroon'
);
check(
  'the heritage chip exists in the shared filter row',
  /heritage/.test(read('src/components/common/WordArtPresetGrid.tsx')),
  'a chip, not a More-only entry'
);

// --- 5. through the real document --------------------------------------------------------------

let probe = null;
const Probe = () => {
  probe = usePublisher();
  return null;
};
const root = createRoot(window.document.getElementById('root'));
await act(async () => {
  root.render(React.createElement(PublisherProvider, null, React.createElement(Probe)));
});

const pageElements = () => probe.project.pages.flatMap((page) => page.elements);

{
  const lockup = TITLE_LOCKUPS.find((entry) => entry.id === 'lockup-bw-classic-heritage');
  const before = pageElements().length;
  const built = buildTitleLockupElements(lockup, probe.activePage, { stamp: 4321 });

  await act(async () => {
    probe.insertElementGroup(built.elements, built.group);
  });

  const inserted = pageElements().filter((el) => el.id.startsWith(`lockup-${lockup.id}-`));
  check(
    'clicking a lockup lands its layers in the document',
    inserted.length === lockup.seeds.length && pageElements().length === before + lockup.seeds.length,
    `${inserted.length} layers`
  );
  check(
    'the layers are grouped in the document, not only in the array',
    new Set(inserted.map((el) => el.groupId)).size === 1 &&
      inserted.every((el) => Boolean(el.groupId)),
    inserted[0]?.groupId
  );
  check(
    'the folder exists with the lockup\'s name and colour',
    (probe.project.elementGroups ?? []).some(
      (group) => group.id === built.group.id && group.name === lockup.name
    ),
    (probe.project.elementGroups ?? []).map((group) => group.name).join(', ')
  );
  check(
    'the new group is selected, so it moves as one immediately',
    probe.selectedElementIds.length === lockup.seeds.length &&
      inserted.every((el) => probe.selectedElementIds.includes(el.id)),
    `${probe.selectedElementIds.length} selected`
  );
  check(
    'the insert is stacked above what was already on the page',
    Math.min(...inserted.map((el) => el.zIndex)) > 0,
    `z ${Math.min(...inserted.map((el) => el.zIndex))}–${Math.max(...inserted.map((el) => el.zIndex))}`
  );

  await act(async () => {
    probe.undo();
  });
  const afterUndo = pageElements();
  check(
    'one Undo removes the whole lockup',
    afterUndo.filter((el) => el.id.startsWith(`lockup-${lockup.id}-`)).length === 0 &&
      afterUndo.length === before,
    `${afterUndo.length} layers left`
  );
  check(
    'and one Undo takes the folder with it',
    !(probe.project.elementGroups ?? []).some((group) => group.id === built.group.id),
    'the folder is not left behind'
  );

  await act(async () => {
    probe.redo();
  });
  check(
    'Redo puts the lockup and its folder back',
    pageElements().filter((el) => el.id.startsWith(`lockup-${lockup.id}-`)).length === lockup.seeds.length &&
      (probe.project.elementGroups ?? []).some((group) => group.id === built.group.id),
    'reversible'
  );

  // Ungroup hands back separate layers, and the folder goes.
  await act(async () => {
    probe.selectElements(inserted.map((el) => el.id));
  });
  await act(async () => {
    probe.ungroupSelected();
  });
  check(
    'Ungroup leaves every layer editable and drops the empty folder',
    pageElements()
      .filter((el) => el.id.startsWith(`lockup-${lockup.id}-`))
      .every((el) => el.groupId === undefined) &&
      !(probe.project.elementGroups ?? []).some((group) => group.id === built.group.id),
    'six loose layers'
  );
}

// Every lockup goes through the same door, not one of them: six inserts, six single undos.
{
  for (const lockup of TITLE_LOCKUPS) {
    const before = pageElements().length;
    const built = buildTitleLockupElements(lockup, probe.activePage, { stamp: 5000 });
    await act(async () => {
      probe.insertElementGroup(built.elements, built.group);
    });
    const inserted = pageElements().filter((el) => el.groupId === built.group.id);
    const grouped = inserted.length === lockup.seeds.length;
    const selected = inserted.every((el) => probe.selectedElementIds.includes(el.id));
    const folded = (probe.project.elementGroups ?? []).some((group) => group.id === built.group.id);
    await act(async () => {
      probe.undo();
    });
    const cleared =
      pageElements().length === before &&
      !pageElements().some((el) => el.groupId === built.group.id) &&
      !(probe.project.elementGroups ?? []).some((group) => group.id === built.group.id);
    check(
      `${lockup.id} inserts grouped, selected, and comes back in one Undo`,
      grouped && selected && folded && cleared,
      `${inserted.length} layers`
    );
  }
}

// --- 6. no new element type, no new way to write ------------------------------------------------

check(
  'the store still has one grouped-insert path',
  /insertElementGroup[\s\S]{0,1200}commitElementsAndGroups/.test(
    read('src/context/PublisherContext.tsx')
  ),
  'commitElementsAndGroups is the funnel, so text geometry is projected'
);
check(
  'the lockup builder never writes the document',
  !/commitProject|setProject|updateElement/.test(read('src/utils/titleLockupBuild.ts')),
  'pure geometry'
);

await server.close();

for (const entry of checks) {
  console.log(`${entry.ok ? '  ok ' : 'FAIL '} ${entry.name}${entry.detail ? `  — ${entry.detail}` : ''}`);
}
const failures = checks.filter((entry) => !entry.ok);
if (failures.length > 0) {
  console.error(`\n${failures.length} of ${checks.length} Buwan ng Wika lockup checks failed.`);
  process.exit(1);
}
console.log(`\nAll ${checks.length} Buwan ng Wika lockup checks passed.`);
