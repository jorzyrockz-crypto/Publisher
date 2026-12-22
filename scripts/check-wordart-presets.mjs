/**
 * One preset, one document — whichever door you pick it from.
 *
 * The defect this covers: picking a preset is picking its paint, so the overrides made against the *old*
 * style must go with it. Only the rail panel cleared them. The Text drawer's inline grid did not, so setting
 * `Depth 12` on Gold 3D and then choosing Neon Glow from the drawer produced a neon sign with a 3D block the
 * style never authored — while the rail panel, one click away, produced the correct one.
 *
 * Two doors, two documents, from the same three styles. Nothing caught it because no test compared the doors.
 *
 * So this gate does three things:
 *
 *   1. **Behaviourally** mounts the real `WordArtRailPanel`, picks a preset through it, and reads the element
 *      back out of the real document.
 *   2. **Structurally** proves the other two doors reach the *same* function, and that nobody re-inlined a
 *      second preset write — the class of bug, not just the instance.
 *   3. Pins the catalogue rules: every door offers exactly the gallery list, and `isNew` (a promo badge that
 *      was floating six-release-old styles above current ones) is gone for good.
 *
 *   npm run check:wordart-presets
 */
import { readFileSync } from 'node:fs';
import { JSDOM } from 'jsdom';
import { createServer } from 'vite';

const checks = [];
const check = (name, condition, detail = '') => {
  checks.push({ name, ok: Boolean(condition), detail });
};

const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');

// --- DOM ------------------------------------------------------------------------------------

const dom = new JSDOM('<!doctype html><html><body><div id="root"></div></body></html>', {
  pretendToBeVisual: true,
});
const { window } = dom;
globalThis.window = window;
globalThis.document = window.document;
Object.defineProperty(globalThis, 'navigator', { value: window.navigator, configurable: true });
globalThis.HTMLElement = window.HTMLElement;
globalThis.Element = window.Element;
globalThis.Node = window.Node;
globalThis.MouseEvent = window.MouseEvent;
globalThis.Event = window.Event;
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
globalThis.Image = class {
  constructor() {
    this.naturalWidth = 1;
    this.naturalHeight = 1;
  }
  set src(value) {
    this._src = value;
    if (this.onload) setTimeout(() => this.onload(), 0);
  }
  get src() {
    return this._src;
  }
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
const configWrite = await server.ssrLoadModule('/src/utils/wordArtConfigWrite.ts');
const { WordArtRailPanel } = await server.ssrLoadModule(
  '/src/components/canvas/WordArtRailPanel.tsx'
);

const { PublisherProvider, usePublisher } = publisher;
const { WORD_ART_STYLES, WORD_ART_GALLERY_STYLES } = wordArt;
const { wordArtPresetPatch } = configWrite;

const consoleErrors = [];
const originalError = console.error;
console.error = (...args) => {
  consoleErrors.push(args.map(String).join(' '));
  originalError(...args);
};

let probe = null;
const Probe = () => {
  probe = usePublisher();
  return React.createElement(WordArtRailPanel, { variant: 'pane' });
};

const root = createRoot(window.document.getElementById('root'));
await act(async () => {
  root.render(React.createElement(PublisherProvider, null, React.createElement(Probe)));
});

// --- 1. the catalogue -------------------------------------------------------------------------

check(
  'every style still renders (legacy colourways are kept, not deleted)',
  WORD_ART_STYLES.length === 67,
  `${WORD_ART_STYLES.length} registered`
);
check(
  'the gallery offers every usable style, curated first and the rest under More',
  WORD_ART_GALLERY_STYLES.length === WORD_ART_STYLES.length &&
    WORD_ART_GALLERY_STYLES.filter((s) => s.category !== 'school').length === 15 &&
    WORD_ART_GALLERY_STYLES.filter((s) => s.category === 'school').length ===
      WORD_ART_STYLES.length - 15,
  `${WORD_ART_GALLERY_STYLES.length} offered of ${WORD_ART_STYLES.length}`
);
check(
  'every usable preset is in the gallery and still has a paint spec',
  WORD_ART_STYLES.every((s) => WORD_ART_GALLERY_STYLES.some((g) => g.id === s.id) && Boolean(wordArt.wordArtPaint(s.id))),
  `${WORD_ART_GALLERY_STYLES.filter((s) => s.category === 'school').length} styles in the More group`
);
check(
  'curated gallery categories match Editorial (3), Bold (4), Playful (5), Painted (3)',
  WORD_ART_GALLERY_STYLES.filter((s) => s.category === 'editorial').length === 3 &&
    WORD_ART_GALLERY_STYLES.filter((s) => s.category === 'bold').length === 4 &&
    WORD_ART_GALLERY_STYLES.filter((s) => s.category === 'playful').length === 5 &&
    WORD_ART_GALLERY_STYLES.filter((s) => s.category === 'painted').length === 3,
  `editorial=${WORD_ART_GALLERY_STYLES.filter((s) => s.category === 'editorial').length}, bold=${WORD_ART_GALLERY_STYLES.filter((s) => s.category === 'bold').length}, playful=${WORD_ART_GALLERY_STYLES.filter((s) => s.category === 'playful').length}, painted=${WORD_ART_GALLERY_STYLES.filter((s) => s.category === 'painted').length}`
);
check(
  'every gallery style is a real registered style',
  WORD_ART_GALLERY_STYLES.every((style) => WORD_ART_STYLES.some((all) => all.id === style.id)),
  'no gallery entry points at a missing paint spec'
);
check(
  'the curated isNew promo badge is gone from the catalogue',
  WORD_ART_STYLES.every((style) => !('isNew' in style)),
  'a bare boolean with no release attached cannot expire, so it had to go'
);

// --- 1b. the 8 new premium WordArt styles & font pairings -------------------------------------
const PREMIUM_IDS = [
  'retro-3d-extrude',
  'editorial-metallic-foil',
  'die-cut-sticker',
  'knockout-offset',
  'brutalist-block',
  'dual-neon-glow',
  'classic-letterpress',
  'warm-editorial-script',
];
check(
  'all 8 new premium presets are registered and offered in the gallery',
  PREMIUM_IDS.every(
    (id) =>
      WORD_ART_STYLES.some((s) => s.id === id) &&
      WORD_ART_GALLERY_STYLES.some((s) => s.id === id)
  ),
  PREMIUM_IDS.join(', ')
);
check(
  'all 8 new premium presets define a 2-line typographic lockup pairing',
  PREMIUM_IDS.every((id) => {
    const paint = wordArt.wordArtPaint(id);
    return (
      Boolean(paint?.lockup?.kickerFamily) &&
      paint.lockup.scaleRatio >= 3.5 &&
      paint.lockup.scaleRatio <= 4.5 &&
      paint.lockup.kickerTrackingEm >= 0.14 &&
      paint.lockup.kickerTrackingEm <= 0.22
    );
  }),
  'lockup scaleRatio 3.5–4.5, tracking +0.14em–+0.22em'
);
check(
  'dual-neon-glow is flagged for dark preview backing',
  WORD_ART_STYLES.find((s) => s.id === 'dual-neon-glow')?.dark === true,
  'dark: true'
);
check(
  'knockout-offset carries a hollow ghost offset layer at +0.06em and 55% opacity',
  (() => {
    const g = wordArt.wordArtPaint('knockout-offset')?.ghostOffset;
    return g?.dxEm === 0.06 && g?.dyEm === 0.06 && g?.opacity === 0.55;
  })(),
  'ghostOffset verified'
);
check(
  'no existing WordArt preset uses raw rgba(0, 0, 0, ...) shadows',
  WORD_ART_STYLES.every((s) => {
    const p = wordArt.wordArtPaint(s.id);
    const all = [...(p?.shadows ?? []), ...(p?.castShadow ? [p.castShadow] : [])];
    return all.every((sh) => !/rgba\(\s*0\s*,\s*0\s*,\s*0\s*,/.test(sh.color));
  }),
  'tinted or offset shadows only'
);

// --- 2. the write clears the old preset's overrides -------------------------------------------

{
  const patch = wordArtPresetPatch('neon-glow');
  check(
    'picking a preset clears the previous preset\'s overrides',
    patch.wordArtConfig === undefined,
    'this is the line the Text drawer was missing'
  );
  check(
    'and sets the style it was asked for',
    patch.isWordArt === true && patch.wordArtStyle === 'neon-glow',
    `isWordArt=${patch.isWordArt} wordArtStyle=${patch.wordArtStyle}`
  );
  check(
    'and applies that style\'s face',
    Object.keys(patch).some((key) => key !== 'isWordArt' && key !== 'wordArtStyle' && key !== 'wordArtConfig'),
    Object.keys(patch).join(', ')
  );

  // Same style, twice: a preset must be idempotent or "the same preset" means nothing.
  const a = wordArtPresetPatch('gold3d');
  const b = wordArtPresetPatch('gold3d');
  check(
    'the same preset produces the same patch',
    JSON.stringify(a) === JSON.stringify(b),
    'idempotent'
  );
}

// --- 3. every door reaches the same function --------------------------------------------------

const DOORS = [
  ['the rail panel', 'src/components/canvas/WordArtRailPanel.tsx'],
  ['the Text drawer', 'src/components/workspace/DesignerToolRail.tsx'],
  ['the ideas modal', 'src/components/modals/WordArtPickerModal.tsx'],
];

for (const [label, path] of DOORS) {
  const source = read(path);
  check(
    `${label} uses the shared preset write`,
    /wordArtPresetPatch\s*\(/.test(source),
    /wordArtPresetPatch\s*\(/.test(source) ? 'calls it' : 'has its own write — the bug that caused this gate'
  );
  // Deliberately scoped to the *write*: `Reset` also clears `wordArtConfig`, and that is a different
  // gesture (`updateElement(selected.id, { wordArtConfig: undefined })`, no style change). Matching the
  // bare key would fail on a legitimate control, so the pattern carries the style change too.
  const inlinesPresetWrite = /wordArtStyle:\s*\w+[\s\S]{0,200}?wordArtConfig:\s*undefined/.test(source);
  check(
    `${label} no longer builds a preset write in place`,
    !inlinesPresetWrite,
    inlinesPresetWrite ? 'inlines the clear instead of calling the shared function' : 'no inline copy'
  );
  check(
    `${label} draws tiles through the shared grid`,
    /WordArtPresetGrid/.test(source),
    /WordArtPresetGrid/.test(source) ? 'shared' : 'its own tile markup'
  );
  check(
    `${label} offers the curated gallery list, not the legacy ones`,
    /WORD_ART_GALLERY_STYLES/.test(source) && !/\[\.\.\.WORD_ART_STYLES\]/.test(source),
    /\[\.\.\.WORD_ART_STYLES\]/.test(source) ? 'still maps the full 56' : 'gallery only'
  );
}

{
  const grid = read('src/components/common/WordArtPresetGrid.tsx');
  check(
    'rail WordArt previews have room for the sample and painted effects',
    grid.includes('h-[76px]') && grid.includes('overflow-visible') && grid.includes("'text-[18px] whitespace-nowrap'"),
    '76 px tile, larger 18 px sample, and no tile-level clipping'
  );
}

check(
  'the preset write is defined exactly once',
  ['src/utils/wordArt.ts', 'src/utils/wordArtConfigWrite.ts', 'src/components/workspace/DesignerToolRail.tsx',
   'src/components/canvas/WordArtRailPanel.tsx', 'src/components/modals/WordArtPickerModal.tsx']
    .filter((path) => /export function wordArtPresetPatch/.test(read(path))).length === 1,
  'a second definition is a second behaviour'
);

// --- 4. through the real panel, into the real document ---------------------------------------

{
  const id = 'wordart-under-test';
  await act(async () => {
    probe.addElement({
      id,
      type: 'text',
      text: 'HEADLINE',
      x: 100,
      y: 100,
      width: 400,
      height: 100,
      rotation: 0,
      zIndex: 1,
      fontSize: 40,
      fontWeight: 'bold',
      isWordArt: true,
      wordArtStyle: 'gold3d',
      // The override that used to survive a preset change.
      wordArtConfig: { extrusionDepth: 12, strokeWidth: 9 },
      visible: true,
    });
  });
  await act(async () => {
    probe.selectElement(id, false);
  });
  // The panel renders ONE section at a time (`textControlSection`), so the presets grid only exists once
  // that section is the open one — the same thing pressing "Presets" in the bar does.
  await act(async () => {
    probe.openTextControl('wordart-presets');
  });

  const before = probe.project.pages.flatMap((page) => page.elements).find((el) => el.id === id);
  check(
    'the element carries the override to be lost',
    before?.wordArtConfig?.extrusionDepth === 12,
    `extrusionDepth=${before?.wordArtConfig?.extrusionDepth}`
  );

  const tiles = Array.from(window.document.querySelectorAll('[data-wordart-panel="wordart-presets"] button'))
    .filter((node) => node.querySelector('[data-text="WordArt"]'));
  check(
    'the rail panel rendered preset tiles',
    tiles.length > 0,
    `${tiles.length} tiles`
  );

  // Pick a style that is NOT the current one, through the real button.
  const target = WORD_ART_GALLERY_STYLES.find((style) => style.id !== 'gold3d');
  const targetTile = tiles.find((node) => node.getAttribute('title') === target.label);
  check(
    `the panel shows every gallery style (found "${target.label}")`,
    Boolean(targetTile) && tiles.length === WORD_ART_GALLERY_STYLES.length,
    targetTile ? `${tiles.length} tiles, target present` : 'target tile missing'
  );
  const filterTabs = Array.from(
    window.document.querySelectorAll('[data-wordart-panel="wordart-presets"] [role="tab"]')
  ).map((node) => node.textContent?.trim());
  check(
    'the picker renders the All / Editorial / Bold / Playful / Painted / More filter pill bar',
    filterTabs.join(',') === 'All,Editorial,Bold,Playful,Painted,More',
    filterTabs.join(', ')
  );

  if (targetTile) {
    await act(async () => {
      targetTile.dispatchEvent(new window.MouseEvent('click', { bubbles: true, cancelable: true }));
    });
    const after = probe.project.pages.flatMap((page) => page.elements).find((el) => el.id === id);
    check(
      'picking a preset through the panel switches the style',
      after?.wordArtStyle === target.id,
      `gold3d → ${after?.wordArtStyle}`
    );
    check(
      'and the old override does NOT follow it',
      after?.wordArtConfig === undefined,
      after?.wordArtConfig === undefined
        ? 'overrides cleared'
        : `still carrying ${JSON.stringify(after?.wordArtConfig)}`
    );
    check(
      'and nothing was reported to the console',
      consoleErrors.length === 0,
      consoleErrors.slice(0, 1).join(' | ')
    );
  }
}

console.error = originalError;
await server.close();

for (const entry of checks) {
  console.log(`${entry.ok ? '  ok ' : 'FAIL '} ${entry.name}${entry.detail ? `  — ${entry.detail}` : ''}`);
}
const failures = checks.filter((entry) => !entry.ok);
if (failures.length > 0) {
  console.error(`\n${failures.length} of ${checks.length} WordArt preset checks failed.`);
  process.exit(1);
}
console.log(`\nAll ${checks.length} WordArt preset checks passed.`);
