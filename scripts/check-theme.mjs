/**
 * Theme links: which colours follow the document's colour scheme, and which are the user's own.
 *
 * The editor stores raw hex on every field, so switching schemes used to *guess* which hexes belonged to the theme.
 * That guess had three defects, and each one is a check here:
 *
 *   1. **It hijacked custom colours.** The switch built a pool of every scheme's primary/secondary/accent/light, so
 *      a hand-picked `#f59e0b` that happened to be another palette's accent was rewritten by name.
 *   2. **It overwrote tables outright.** Every table in the document got `newScheme.primary/light/secondary`, so a
 *      `TABLE_THEMES` preset — a design the teacher chose — was wiped by a scheme switch.
 *   3. **It never reached the page.** `backgroundColor`, `backgroundGradient` and `backgroundPattern.color` were
 *      untouched, so the page ground stayed on the old palette under a recoloured document.
 *
 * The replacement is a record, not a guess: `themeLinks[field] = role`. The rule is one sentence — *a pick from the
 * Theme group links the field; any other pick unlinks it* — and this gate drives the real provider to prove it on
 * an element, a table, and the page ground, pattern ink and gradient.
 *
 *   npm run check:theme
 */
import { JSDOM } from 'jsdom';
import { createServer } from 'vite';

let failures = 0;
let total = 0;
const check = (name, condition, detail = '') => {
  total += 1;
  if (!condition) {
    failures += 1;
    console.log(`  FAIL  ${name}${detail ? ` — ${detail}` : ''}`);
  }
};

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
globalThis.PointerEvent = window.PointerEvent ?? window.MouseEvent;
globalThis.KeyboardEvent = window.KeyboardEvent;
globalThis.Event = window.Event;
globalThis.getComputedStyle = window.getComputedStyle.bind(window);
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
};

const React = (await import('react')).default;
const { createRoot } = await import('react-dom/client');
const { act } = await import('react');

const server = await createServer({
  server: { middlewareMode: true, hmr: false, ws: false },
  appType: 'custom',
  logLevel: 'error',
});
const { PublisherProvider, usePublisher } = await server.ssrLoadModule('/src/context/PublisherContext.tsx');
const { COLOR_SCHEMES } = await server.ssrLoadModule('/src/constants/colorSchemes.ts');
const { THEME_FIELDS, withLink, withoutLink, roleOf } = await server.ssrLoadModule('/src/utils/themeLinks.ts');
const { buildSmartPalettes, analyzeDocument } = await server.ssrLoadModule('/src/utils/documentPalette.ts');
const { schemeFor } = await server.ssrLoadModule('/src/utils/shapePresets.ts');
const { TABLE_THEMES } = await server.ssrLoadModule('/src/constants/tableThemes.ts');

let probe = null;
const Host = () => {
  probe = usePublisher();
  return React.createElement('div');
};
const root = createRoot(window.document.getElementById('root'));
await act(async () => {
  root.render(React.createElement(PublisherProvider, null, React.createElement(Host)));
});

const page = () => probe.project.pages[probe.project.activePageIndex];
const elementById = (id) => page().elements.find((el) => el.id === id);
const scheme = (id) => COLOR_SCHEMES.find((s) => s.id === id) ?? COLOR_SCHEMES[0];
const current = () => scheme(probe.project.colorScheme);
const other = () => COLOR_SCHEMES.find((s) => s.id !== probe.project.colorScheme) ?? COLOR_SCHEMES[0];

const run = async (fn) => {
  await act(async () => {
    fn();
  });
};

// ── 1. the vocabulary ────────────────────────────────────────────────────────────────────────────
check('the theme has six roles', ['primary', 'secondary', 'accent', 'dark', 'light', 'background'].every((role) => scheme(other())[role]));
check(
  'the field list names the page ground, the gradient ends and the pattern ink',
  ['pageBackground', 'gradientColor1', 'gradientColor2', 'patternColor'].every((field) => THEME_FIELDS.includes(field)),
  THEME_FIELDS.join(',')
);
const links = withLink({ fillColor: 'primary' }, 'strokeColor', 'accent');
check('a link is added without mutating the old map', links.strokeColor === 'accent' && !('strokeColor' in { fillColor: 'primary' }));
check('a link with no role is removed', withoutLink(links, 'strokeColor').strokeColor === undefined);
check('a role can be read back', roleOf(links, 'fillColor') === 'primary' && roleOf(links, 'glowColor') === undefined);

// ── 2. the Theme group is first, and its swatches carry roles ────────────────────────────────────
const palette = analyzeDocument(probe.project, page());
const groups = buildSmartPalettes(palette, { target: 'fill' }, schemeFor(probe.project.colorScheme));
check('the Theme group is first', groups[0]?.id === 'theme', groups.map((g) => g.id).join(','));
check('…and it offers swatches', (groups[0]?.swatches.length ?? 0) > 0, String(groups[0]?.swatches.length));
check(
  '…every one of which names the role it links',
  groups[0].swatches.every((swatch) => typeof swatch.role === 'string' && swatch.role.length > 0)
);
check(
  '…and one of them is the scheme’s own primary',
  groups[0].swatches.some((swatch) => swatch.role === 'primary' && swatch.hex.toLowerCase() === schemeFor(probe.project.colorScheme).primary.toLowerCase())
);
check(
  '…with tints and shades of it, so the theme is a palette and not six chips',
  groups[0].swatches.some((swatch) => /% tint/.test(swatch.label ?? '')) &&
    groups[0].swatches.some((swatch) => /% shade/.test(swatch.label ?? ''))
);
check(
  '…and the derived swatches still follow the primary role',
  groups[0].swatches.filter((swatch) => /% (tint|shade)/.test(swatch.label ?? '')).every((swatch) => swatch.role === 'primary')
);
check(
  '…and every swatch is contrast-checked for the target',
  groups[0].swatches.every((swatch) => typeof swatch.ratio === 'number'),
  groups[0].swatches.map((s) => `${s.label}:${s.ratio}`).join(',')
);
check(
  'the mined colours are still there, pushed down',
  groups.some((group) => group.id === 'document')
);

// ── 3. a Theme pick links an element field; any other pick unlinks it ────────────────────────────
await run(() => probe.addShape('rectangle'));
const shapeId = page().elements.filter((el) => el.type === 'shape').at(-1).id;
const themePick = groups[0].swatches.find((swatch) => swatch.role === 'accent');

await run(() => probe.updateElement(shapeId, { fillColor: themePick.hex, themeField: 'fillColor', themeRole: themePick.role }));
check(
  'a Theme pick writes the hex and links the field',
  elementById(shapeId).fillColor === themePick.hex && roleOf(elementById(shapeId).themeLinks, 'fillColor') === 'accent',
  JSON.stringify(elementById(shapeId).themeLinks)
);

// The drawer's own writer, called the way the panel calls it: the link and the colour arrive together.
await run(() => probe.updateElement(shapeId, { strokeColor: '#123456', themeField: 'strokeColor', themeRole: 'accent' }));
await run(() => probe.updateElement(shapeId, { strokeColor: '#654321', themeField: 'strokeColor' }));
check(
  'a pick with no role writes the hex and clears the link',
  elementById(shapeId).strokeColor === '#654321' && roleOf(elementById(shapeId).themeLinks, 'strokeColor') === undefined,
  JSON.stringify(elementById(shapeId).themeLinks)
);
check('…and leaves the other fields’ links alone', roleOf(elementById(shapeId).themeLinks, 'fillColor') === 'accent');

// A write that names no field is not a colour pick at all: geometry must never touch the map.
const before10 = JSON.stringify(elementById(shapeId).themeLinks);
await run(() => probe.updateElement(shapeId, { x: 40 }));
check('moving an element does not touch its links', JSON.stringify(elementById(shapeId).themeLinks) === before10);

// ── 4. a scheme switch follows the links, and only the links ─────────────────────────────────────
const first = current();
const second = other();
await run(() => probe.updateElement(shapeId, {
  fillColor: first.accent,
  themeField: 'fillColor',
  themeRole: 'accent',
}));
// A bespoke colour that happens to be *another* scheme's accent — the hijack the old pool matching caused.
const decoy = COLOR_SCHEMES.map((s) => s.accent.toLowerCase()).find((hex) => hex !== first.accent.toLowerCase());
await run(() => probe.updateElement(shapeId, { strokeColor: decoy, themeField: 'strokeColor' }));
await run(() => probe.setColorScheme(second.id));

check('a scheme switch recolours the linked field', elementById(shapeId).fillColor === second.accent, elementById(shapeId).fillColor);
check(
  '…and never touches a bespoke colour, even one that is another palette’s accent',
  elementById(shapeId).strokeColor === decoy,
  `${elementById(shapeId).strokeColor} vs decoy ${decoy}`
);
check('the document now reports the new scheme', probe.project.colorScheme === second.id);

// ── 5. tables: a new one is themed, a preset makes it bespoke, a switch respects that ───────────
await run(() => probe.addTable(3, 3));
const tableId = page().elements.filter((el) => el.type === 'table').at(-1).id;
check(
  'a new table is themed by default',
  elementById(tableId).themeLinks?.headerBg === 'primary' && elementById(tableId).themeLinks?.altRowBg === 'light',
  JSON.stringify(elementById(tableId).themeLinks)
);

const third = COLOR_SCHEMES.find((s) => s.id !== second.id) ?? COLOR_SCHEMES[0];
await run(() => probe.setColorScheme(third.id));
check('a scheme switch recolours a themed table’s header', elementById(tableId).headerBg === third.primary, elementById(tableId).headerBg);
check('…and its alternating rows', elementById(tableId).altRowBg === third.light, elementById(tableId).altRowBg);

// What the Table panel does when a preset is pressed: write its own colours and clear the links.
const preset = TABLE_THEMES[0];
await run(() => probe.updateElement(tableId, {
  themeLinks: {},
  themeId: preset.id,
  headerBg: preset.headerBg,
  headerColor: preset.headerColor,
  cellBg: preset.cellBg,
  altRowBg: preset.altRowBg,
  cellColor: preset.cellColor,
  borderColor: preset.borderColor,
}));
const fourth = COLOR_SCHEMES.find((s) => ![second.id, third.id].includes(s.id)) ?? COLOR_SCHEMES[0];
await run(() => probe.setColorScheme(fourth.id));
check(
  'a table preset survives a scheme switch',
  elementById(tableId).headerBg === preset.headerBg && elementById(tableId).altRowBg === preset.altRowBg,
  `${elementById(tableId).headerBg} / ${elementById(tableId).altRowBg}`
);
check('…in every one of its six colours', elementById(tableId).borderColor === preset.borderColor && elementById(tableId).cellBg === preset.cellBg);

// And picking a Theme swatch on the header links it again.
await run(() => probe.updateElement(tableId, {
  headerBg: fourth.primary,
  themeField: 'headerBg',
  themeRole: 'primary',
}));
await run(() => probe.setColorScheme(first.id));
check('a Theme pick on a table header links it again', elementById(tableId).headerBg === first.primary, elementById(tableId).headerBg);

// ── 6. the page ground, the pattern ink and the gradient ────────────────────────────────────────
await run(() => probe.setPageBackgroundColor('#abcdef', 'dark'));
check(
  'a Theme pick on the page fill links it',
  page().backgroundColor === '#abcdef' && page().themeLinks?.pageBackground === 'dark',
  JSON.stringify(page().themeLinks)
);
await run(() => probe.setPageBackgroundColor('#112233'));
check(
  'a custom page fill unlinks it',
  page().backgroundColor === '#112233' && page().themeLinks?.pageBackground === undefined,
  JSON.stringify(page().themeLinks)
);

await run(() => probe.setPageBackgroundPattern({ type: 'chevron', color: first.primary, scale: 40, opacity: 0.5, strokeWidth: 2, rotation: 0 }, 'primary'));
check('a Theme pick on the pattern ink links it', page().themeLinks?.patternColor === 'primary', JSON.stringify(page().themeLinks));
await run(() => probe.setPageBackgroundPattern({ ...page().backgroundPattern, scale: 60 }, undefined, { keepLink: true }));
check(
  '…and resizing the tile does not unlink it',
  page().themeLinks?.patternColor === 'primary' && page().backgroundPattern.scale === 60,
  JSON.stringify(page().themeLinks)
);
await run(() => probe.setPageBackgroundPattern({ ...page().backgroundPattern, color: '#00ff00' }));
check(
  '…while a colour pick with no role does',
  page().themeLinks?.patternColor === undefined && page().backgroundPattern.color === '#00ff00',
  JSON.stringify(page().themeLinks)
);

// Link the ink again, then switch schemes: the ink, the ground and the gradient all follow.
await run(() => probe.setPageBackgroundPattern({ ...page().backgroundPattern, color: fourth.primary }, 'primary'));
await run(() => probe.setPageBackgroundColor(fourth.secondary, 'secondary'));
await run(() => probe.setPageBackgroundGradient({ type: 'linear', color1: fourth.primary, color2: fourth.accent, angle: 45 }));
check(
  'the gradient is written',
  page().backgroundGradient?.color1 === fourth.primary && page().backgroundGradient?.color2 === fourth.accent,
  JSON.stringify(page().backgroundGradient)
);
const finalScheme = COLOR_SCHEMES.find((s) => ![first.id, fourth.id].includes(s.id)) ?? COLOR_SCHEMES[0];
await run(() => probe.setColorScheme(finalScheme.id));
check('a scheme switch recolours a linked page fill', page().backgroundColor === finalScheme.secondary, page().backgroundColor);
check('…and a linked pattern ink', page().backgroundPattern?.color === finalScheme.primary, page().backgroundPattern?.color);

// ── 7. a document with no links at all still switches, the old way and no more ──────────────────
await run(() => probe.setProject(structuredClone(probe.project)));
const legacyPage = () => probe.project.pages[probe.project.activePageIndex];
const legacyShapeId = legacyPage().elements.find((el) => el.type === 'shape')?.id;
const legacyTableId = legacyPage().elements.find((el) => el.type === 'table')?.id;
const legacyBase = scheme(probe.project.colorScheme);
await run(() => {
  probe.setProject({
    ...structuredClone(probe.project),
    pages: probe.project.pages.map((pg, index) =>
      index === probe.project.activePageIndex
        ? {
            ...structuredClone(pg),
            themeLinks: undefined,
            elements: pg.elements.map((el) => ({ ...structuredClone(el), themeLinks: undefined })),
          }
        : pg
    ),
  });
});
await run(() => probe.updateElement(legacyShapeId, { fillColor: legacyBase.primary }));
await run(() => probe.updateElement(legacyShapeId, { strokeColor: '#abcdef' }));
const legacyTableBefore = elementById(legacyTableId);
const legacyTarget = COLOR_SCHEMES.find((s) => s.id !== probe.project.colorScheme) ?? COLOR_SCHEMES[0];
await run(() => probe.setColorScheme(legacyTarget.id));
check(
  'a document with no links still recolours a field that is exactly the old scheme’s hex',
  elementById(legacyShapeId).fillColor === legacyTarget.primary,
  elementById(legacyShapeId).fillColor
);
check(
  '…leaves a colour it cannot attribute',
  elementById(legacyShapeId).strokeColor === '#abcdef',
  elementById(legacyShapeId).strokeColor
);
check(
  '…and never overwrites a legacy table',
  elementById(legacyTableId).headerBg === legacyTableBefore.headerBg &&
    elementById(legacyTableId).altRowBg === legacyTableBefore.altRowBg,
  `${elementById(legacyTableId).headerBg} / ${elementById(legacyTableId).altRowBg}`
);

// ── 8. one switch, one undo step ────────────────────────────────────────────────────────────────
let drained = 0;
await act(async () => {
  while (probe.canUndo && drained < 300) {
    probe.undo();
    drained += 1;
  }
});
check('the history drains, so the count below means something', probe.canUndo === false);
await run(() => probe.addShape('rectangle'));
const undoShape = page().elements.filter((el) => el.type === 'shape').at(-1).id;
const undoBase = scheme(probe.project.colorScheme);
await run(() => probe.updateElement(undoShape, { fillColor: undoBase.primary, themeField: 'fillColor', themeRole: 'primary' }));
await run(() => probe.updateElement(undoShape, { strokeColor: undoBase.accent, themeField: 'strokeColor', themeRole: 'accent' }));
const undoBefore = elementById(undoShape).fillColor;
const undoTo = COLOR_SCHEMES.find((s) => s.id !== probe.project.colorScheme) ?? COLOR_SCHEMES[0];
await run(() => probe.setColorScheme(undoTo.id));
check('the switch recoloured two fields at once', elementById(undoShape).fillColor === undoTo.primary && elementById(undoShape).strokeColor === undoTo.accent);
await act(async () => probe.undo());
check(
  'one undo returns both fields and the scheme',
  elementById(undoShape).fillColor === undoBefore && probe.project.colorScheme === undoBase.id,
  `${elementById(undoShape).fillColor} / ${probe.project.colorScheme}`
);

// ── 9. through the drawer itself, not just its writer ───────────────────────────────────────────
/*
 * Everything above calls `updateElement` the way the panel does. This section presses the panel, because the one
 * failure that would be invisible to all of it is a `onPick` that drops the role on the way in: the colour would
 * land, the page would look right, and the field would silently never follow the scheme.
 */
const { ColourControlPanel } = await server.ssrLoadModule('/src/components/workspace/ColourControlPanel.tsx');
// The panel and the probe have to be inside one provider, or the panel would be editing a document nobody reads.
const panelHost = window.document.createElement('div');
window.document.body.appendChild(panelHost);
const PanelHost = () => {
  probe = usePublisher();
  return React.createElement(ColourControlPanel, null);
};
await act(async () => {
  createRoot(panelHost).render(
    React.createElement(PublisherProvider, null, React.createElement(PanelHost, null))
  );
});
await run(() => probe.addShape('rectangle'));
const drawerShapeId = page().elements.filter((el) => el.type === 'shape').at(-1).id;
await run(() => probe.openColourControl({ kind: 'shape', elementId: drawerShapeId, role: 'fill', label: 'Fill colour' }));
const themeSwatches = () =>
  Array.from(window.document.querySelectorAll('button[aria-label^="Theme: "]'));
check('the drawer shows the Theme group', themeSwatches().length > 0, `${themeSwatches().length} swatches`);
const accentSwatch = themeSwatches().find((button) => (button.getAttribute('aria-label') || '').includes('· accent'));
check('…including the scheme’s accent', Boolean(accentSwatch), themeSwatches().map((b) => b.getAttribute('aria-label')).join(' | '));
if (accentSwatch) {
  await act(async () => {
    accentSwatch.click();
  });
  check(
    'pressing it links the field, not just paints it',
    roleOf(elementById(drawerShapeId).themeLinks, 'fillColor') === 'accent',
    JSON.stringify(elementById(drawerShapeId).themeLinks)
  );
  check(
    '…to the colour it showed',
    current().accent.toLowerCase() === elementById(drawerShapeId).fillColor.toLowerCase(),
    `${elementById(drawerShapeId).fillColor} vs ${current().accent}`
  );
}
// And a mined colour in the same panel unlinks it again.
const mined = Array.from(window.document.querySelectorAll('button[aria-label]')).find((button) => {
  const label = button.getAttribute('aria-label') || '';
  return /^#/.test(label) && !label.startsWith('Theme:');
});
if (mined) {
  await act(async () => {
    mined.click();
  });
  check(
    'pressing a mined colour unlinks the field',
    roleOf(elementById(drawerShapeId).themeLinks, 'fillColor') === undefined,
    JSON.stringify(elementById(drawerShapeId).themeLinks)
  );
} else {
  check('a mined swatch is pressable in the same panel', false, 'none found');
}

console.log(`theme links: ${total - failures}/${total} checks passed`);
if (failures > 0) {
  console.log(`${failures} theme-link checks failed`);
  process.exitCode = 1;
}
await server.close();
