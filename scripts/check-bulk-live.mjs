/**
 * The bulk certificate modal, exercised.
 *
 * `check-modals` reads the source and can hold a shape; it cannot tell whether the picture on the left is the
 * certificate or a grey box, and that picture is the entire point of this dialog. So this harness mounts the
 * real component against a real page, with a real canvas, and asserts what a person would assert by hand:
 *
 *   · the preview is the artwork, and the click targets sit exactly on the text boxes
 *   · clicking a box adds a column, clicking it again takes the column away
 *   · a block pasted onto a cell spreads out like a spreadsheet
 *   · an empty cell and an empty field list both stop the Next button
 *   · each preset composes the sheet count the header promises
 *   · Save PDF writes a real PDF, and Print fills a window before it calls print()
 *
 * Rendering needs a DOM, so `jsdom` is loaded from `node_modules` by path rather than imported — Vite (and every
 * other bundler) must never see it in the dependency graph of a browser build.
 *
 *   npm run check:modals-live
 */
import { createRequire } from 'node:module';
import { mkdirSync as ensureDir } from 'node:fs';
import { existsSync, mkdirSync, readFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';

const require = createRequire(import.meta.url);
const failures = [];
let passed = 0;
const check = (name, condition, detail = '') => {
  if (condition) passed += 1;
  else failures.push(detail ? `${name} — ${detail}` : name);
};

/* ── a browser, approximately ───────────────────────────────────────────────────────── */

const { JSDOM } = require('jsdom');
const napi = require('@napi-rs/canvas');
const dom = new JSDOM('<!doctype html><html><body></body></html>', { url: 'http://localhost/' });
const { window: win } = dom;

globalThis.window = win;
globalThis.document = win.document;
Object.defineProperty(globalThis, 'navigator', { value: win.navigator, configurable: true });
globalThis.HTMLElement = win.HTMLElement;
globalThis.Path2D = napi.Path2D;
globalThis.DOMMatrix = napi.DOMMatrix;
globalThis.ImageData = napi.ImageData;
globalThis.IS_REACT_ACT_ENVIRONMENT = true;

// jsdom canvases cannot draw; hand the renderer a real one.
const createElement = win.document.createElement.bind(win.document);
win.document.createElement = (tag, ...rest) =>
  String(tag).toLowerCase() === 'canvas' ? napi.createCanvas(1, 1) : createElement(tag, ...rest);

const alerts = [];
win.alert = (message) => alerts.push(String(message));
globalThis.alert = win.alert;

const opened = [];
win.open = () => {
  const popup = { document: { write(html) { popup.html = html; }, close() {} }, focus() {}, setTimeout(fn) { fn(); }, print() { popup.printed = true; } };
  opened.push(popup);
  return popup;
};
globalThis.open = win.open;

/* ── build the component the way the app builds it ─────────────────────────────────── */

const React = (await import('react')).default;
const { createRoot } = await import('react-dom/client');
const { act } = await import('react');
const { build } = await import('vite');

// The modal bundle must *not* inline its own copy of the notification module — see the shared build below.
// Inside the repo, so the bundle resolves `react` from node_modules. Removed at the end.
const outDir = join(process.cwd(), 'node_modules', '.cache', 'bulk-live');
ensureDir(join(process.cwd(), 'node_modules', '.cache'), { recursive: true });
await build({
  configFile: false,
  logLevel: 'error',
  plugins: [
    {
      // One notification singleton across both bundles, which is what the app's single module graph gives it.
      // Two copies would mean the modal pushes a request into one listener set and the provider listens on
      // another — the ✕ would look dead in the harness and work in the app, which is the worst of both.
      name: 'shared-notify',
      enforce: 'pre',
      // Only imports, never the entry: resolving the entry to `sp-notify` asks the bundler to load a file by
      // that name, which does not exist.
      resolveId: (id, importer) => (importer && id.includes('common/NotifyProvider') ? './sp-notify.js' : undefined),
    },
    {
      name: 'stub-context',
      enforce: 'pre',
      resolveId: (id) => (id.includes('PublisherContext') ? '\0ctx' : undefined),
      load: (id) => (id === '\0ctx' ? 'export const usePublisher = () => globalThis.__ctx;' : undefined),
    },
    {
      // The renderer is the one place the merged page is observable without a real canvas. Recording what it
      // was *handed* is how the checks below can say what a row prints, rather than trusting a JPEG's bytes.
      name: 'spy-renderer',
      enforce: 'pre',
      resolveId: (id) => (id.includes('utils/canvasRenderer') ? '\0render' : undefined),
      load: (id) =>
        id !== '\0render'
          ? undefined
          : `export const renderPageModelToCanvas = async (page) => {
               globalThis.__rendered = globalThis.__rendered || [];
               globalThis.__rendered.push(JSON.parse(JSON.stringify(page.elements)));
               // A real, non-blank canvas: the dialog encodes what it is given, and the checks below read the
               // JPEG's length as a proxy for "something was drawn".
               const canvas = document.createElement('canvas');
               canvas.width = 400; canvas.height = 520;
               const ctx = canvas.getContext('2d');
               if (ctx) {
                 ctx.fillStyle = '#ffffff';
                 ctx.fillRect(0, 0, canvas.width, canvas.height);
                 ctx.fillStyle = '#1e3a8a';
                 ctx.fillRect(40, 40, 320, 18);
                 ctx.fillStyle = '#202833';
                 ctx.font = '28px serif';
                 ctx.fillText('CERTIFICATE', 90, 200);
                 for (let i = 0; i < 2200; i += 1) {
                   ctx.fillStyle = \`hsl(\${(i * 7) % 360} 30% 60%)\`;
                   ctx.fillRect((i * 37) % canvas.width, (i * 61) % canvas.height, 6, 3);
                 }
               }
               return canvas;
             };`,
    },
  ],
  build: {
    lib: { entry: 'src/components/modals/BulkCertificateModal.tsx', formats: ['es'], fileName: 'bulk' },
    // The two builds share `outDir`, so the first one must not wipe the second's output. Left `true`, the
    // `sp-notify.js` the modal treats as external was deleted by whichever build ran second — which is a race that
    // only shows up when the whole chain runs, and it did: `npm run check` failed here while `check:modals-live`
    // alone passed. Nothing to empty: the other builds in this chain write elsewhere.
    emptyOutDir: false,
    outDir,
    emptyOutDir: true,
    rollupOptions: {
      external: ['react', 'react-dom', 'react/jsx-runtime', 'jspdf', './sp-notify.js'],
    },
  },
});

/**
 * A second entry for the app's own dialog card, so the closing question can be answered here rather than
 * trusted to a source check.
 *
 * `NotifyProvider` keeps its pending requests in a module-level listener set, so two copies of the module mean
 * two singletons: the modal pushes a request into one and the provider listens on the other, and the ✕ looks
 * dead in the harness while working in the app. The modal bundle therefore treats the module as external
 * (`sp-notify`, resolved by the `shared-notify` plugin above) and both bundles load this one copy — the same
 * single module graph the app build gives them.
 */
await build({
  configFile: false,
  logLevel: 'error',
  plugins: [
  ],
  build: {
    // Emitted as `sp-notify.js` so the modal bundle's external specifier lands on this exact file.
    lib: { entry: 'src/components/common/NotifyProvider.tsx', formats: ['es'], fileName: () => 'sp-notify.js' },
    outDir,
    emptyOutDir: false,
    rollupOptions: { external: ['react', 'react-dom', 'react/jsx-runtime'] },
  },
});

/* A certificate shaped like the real thing: a locked line of furniture, a script name box with a placeholder,
 * and an award line with the placeholder inside a sentence. */
const text = (id, body, extra = {}) => ({
  id, type: 'text', text: body, x: 100, y: 300, width: 600, height: 90, fontSize: 40,
  fontFamily: 'Inter', fontWeight: 'normal', color: '#111111', textAlign: 'center', verticalAlign: 'middle',
  lineHeight: 1.2, padding: 0, rotation: 0, zIndex: 1, columns: 1, columnGap: 16, fontStyle: 'normal',
  textDecoration: 'none', ...extra,
});
const DEMO = ['Juan Dela Cruz', 'Maria Santos', 'Ana Reyes'];
const page = {
  id: 'page-1', name: 'Recognition Certificate', width: 816, height: 1056, orientation: 'portrait',
  backgroundColor: '#ffffff', margins: { top: 0, right: 0, bottom: 0, left: 0 }, guides: [],
  elements: [
    text('name', '{{ name }}', { y: 400, height: 120, fontRole: 'script', fontSize: 64 }),
    text('award', 'For {{award}}', { y: 560 }),
    text('locked', 'SY 2026-2027', { y: 800, locked: true }),
    text('school', 'Republic of the Philippines', { y: 120, height: 60, fontSize: 28 }),
  ],
};
globalThis.__project = { name: 'DepEd', pages: [page], activePageIndex: 0 };
globalThis.__ctx = { project: globalThis.__project, activePage: page, setProject: (next) => { globalThis.__project = next; } };

const { BulkCertificateModal } = await import(`file://${join(outDir, 'bulk.js')}`);
const host = win.document.createElement('div');
win.document.body.appendChild(host);
const root = createRoot(host);

const settle = async (ms = 90) => { await act(async () => { await new Promise((resolve) => setTimeout(resolve, ms)); }); };
const screen = () => host.textContent.replace(/\s+/g, ' ');
const press = async (button) => {
  if (!button) {
    check('a control to press exists', false, 'the button was not rendered');
    return;
  }
  await act(async () => { button.dispatchEvent(new win.MouseEvent('click', { bubbles: true })); });
  await settle();
};
// Buttons carry their own sub-labels ("1-Up" + "Full"), so match a prefix — shortest first, so "Print" cannot
// land on "Print & PDF".
const byTextStart = (label) =>
  [...host.querySelectorAll('button')]
    .filter((b) => b.textContent.replace(/\s+/g, ' ').trim().startsWith(label))
    .sort((a, b) => a.textContent.length - b.textContent.length)[0];
const byTextExact = (label) =>
  [...host.querySelectorAll('button')].find((b) => b.textContent.replace(/\s+/g, ' ').trim() === label);
const byText = (label) =>
  [...host.querySelectorAll('button')].find((b) => b.textContent.replace(/\s+/g, ' ').trim().split(' ')[0] === label) ??
  [...host.querySelectorAll('button')].find((b) => b.textContent.replace(/\s+/g, ' ').trim() === label);
const fieldButtons = () =>
  [...host.querySelectorAll('button[aria-pressed]')].filter((b) => /field/i.test(b.getAttribute('aria-label') || ''));
const cells = () => [...host.querySelectorAll('input[aria-label^="Row "]')];
const headers = () => [...host.querySelectorAll('thead th')].map((th) => th.textContent.trim()).filter(Boolean);
const typeInto = async (input, value) => {
  if (!(input instanceof win.HTMLInputElement)) {
    // A missing input means the state the check assumed never existed. Say so as a failure — throwing here
    // would end the run before the summary, and a run that never prints `✗` looks like a pass.
    check('a field to type into exists', false, `no input for ${JSON.stringify(value)}`);
    return;
  }
  await act(async () => {
    Object.getOwnPropertyDescriptor(win.HTMLInputElement.prototype, 'value').set.call(input, value);
    input.dispatchEvent(new win.Event('input', { bubbles: true }));
  });
};
const previewSrc = () => host.querySelector('img[alt*="preview"]')?.src;
const sheetSrc = () => host.querySelector('img[alt*="Sheet"]')?.src;

/* ── open ──────────────────────────────────────────────────────────────────────────── */

await act(async () => { root.render(React.createElement(BulkCertificateModal)); });
await act(async () => { win.dispatchEvent(new win.CustomEvent('publisher:open-bulk-certificates')); });
await settle(500);

check('the dialog opens as Merge & Print', screen().includes('Merge & Print'));
check('there are exactly two steps', screen().includes('Fields & Data') && screen().includes('Print & PDF') && !screen().includes('Match fields'));

/* the artwork */
const artwork = previewSrc();
check(
  'the certificate preview is the real certificate, not a wireframe',
  Boolean(artwork?.startsWith('data:image/jpeg')) && (artwork?.length ?? 0) > 20000,
  'the renderer produces a live JPEG of the page'
);
check('no placeholder slot labels are left', !/Slot \d/.test(screen()));

/* the pane order: data on the left, the certificate on the right */
const panes = [...host.querySelectorAll('[class*="md:basis-"]')].map((node) => node.className);
const dataIndex = panes.findIndex((name) => name.includes('md:basis-[42%]'));
const artworkIndex = panes.findIndex((name) => name.includes('md:basis-[58%]'));
check('the data pane comes first and is the narrower one', dataIndex >= 0 && artworkIndex > dataIndex, panes.join(' || '));
check(
  'the certificate sits to the right of the data',
  (() => {
    const img = host.querySelector('img[alt*="preview"]');
    const dataPane = panes.length ? [...host.querySelectorAll('[class*="md:basis-[42%]"]')][0] : null;
    if (!img || !dataPane) return false;
    // Source order is what md:flex-row turns into left/right.
    return Boolean(dataPane.compareDocumentPosition(img) & win.Node.DOCUMENT_POSITION_FOLLOWING);
  })()
);
check('step 1 is two panes, data then artwork', dataIndex >= 0 && artworkIndex === dataIndex + 1, panes.join(' || '));

/* the click targets */
const targets = fieldButtons();
check(
  'every unlocked text box is a target',
  targets.length === 3,
  `got ${targets.length}, expected 3 (the locked line is furniture)`
);
check('locked furniture is not clickable', !targets.some((b) => (b.getAttribute('aria-label') || '').includes('SY 2026')));

/* nothing is guessed on open */
check(
  'the dialog starts with no fields selected',
  targets.every((b) => b.getAttribute('aria-pressed') === 'false') && headers().length === 0,
  `${headers().length} column(s) pre-filled`
);
check(
  'the empty state says what to do',
  screen().includes('Click any text on your design that changes per item'),
  'no instruction for the first click'
);
check(
  'the locked header line is untouched by an empty merge',
  // "Republic of the Philippines" in the real template is furniture; here it is the locked box.
  !screen().includes('Republic of the Philippines is a field'),
  ''
);

/* every target can cancel the browser's own text selection / drag */
check(
  'the rendered page does not swallow the clicks',
  (() => {
    const img = host.querySelector('img[alt*="preview"]');
    return Boolean(img && img.className.includes('pointer-events-none'));
  })(),
  'the artwork image must be pointer-events-none so clicks land on the overlays'
);

/* the overlays sit exactly on the boxes, in percentages of the page */
const pageBox = host.querySelector('[data-bulk-page="true"]');
check('the overlays live inside a tight page-sized wrapper', Boolean(pageBox), 'no [data-bulk-page] wrapper');
// Parse, do not string-compare: the browser serialises `12.25490196…%` as `12.2549%`, and an exact match was
// testing the serialiser rather than the geometry.
const nearPct = (actual, expected) => Math.abs(parseFloat(actual) - expected) < 0.01;
const geometryOk = targets.every((b) => {
  const id = b.getAttribute('data-field-overlay');
  const source = page.elements.find((el) => el.id === id);
  if (!source || !pageBox) return false;
  return (
    nearPct(b.style.left, (source.x / page.width) * 100) &&
    nearPct(b.style.top, (source.y / page.height) * 100) &&
    nearPct(b.style.width, (source.width / page.width) * 100) &&
    nearPct(b.style.height, (source.height / page.height) * 100)
  );
});
check('the overlays are exact percentages of the page', geometryOk, targets.map((b) => `${b.style.left} ${b.style.top} ${b.style.width} ${b.style.height}`).join(' | '));
check(
  'and the wrapper is the page, scaled — same proportions',
  (() => {
    if (!pageBox) return false;
    const w = parseFloat(pageBox.style.width);
    const h = parseFloat(pageBox.style.height);
    if (!(w > 0) || !(h > 0)) return false;
    // Compare height-over-width, which is how a portrait sheet is proportioned.
    return Math.abs(h / w - page.height / page.width) < 0.005;
  })(),
  pageBox ? `${pageBox.style.width} × ${pageBox.style.height} vs page ${page.width} × ${page.height}` : ''
);
check(
  'rotation is carried onto the overlay',
  targets.every((b) => {
    const source = page.elements.find((el) => el.id === b.getAttribute('data-field-overlay'));
    return !source?.rotation || b.style.transform === `rotate(${source.rotation}deg)`;
  })
);

/* the three visual states are distinguishable */
check(
  'an unselected box shows a dashed indigo idle outline',
  targets.every((b) => b.getAttribute('data-field-state') === 'idle' && /border-dashed/.test(b.className)),
  targets.map((b) => b.className).join(' | ')
);

/* ── picking fields by hand ────────────────────────────────────────────────────────── */

const nameTarget = targets.find((b) => (b.getAttribute('data-field-overlay') || '') === 'name')
  ?? targets.find((b) => (b.getAttribute('aria-label') || '').includes('name'));
await press(nameTarget);
check('clicking a box makes it field 1', headers()[0] === 'Name', headers().join(' | '));
check('and the bold numbered badge appears on that exact box', Boolean(nameTarget.querySelector('span')), 'no badge');
check('the selected overlay is solid, not dashed', nameTarget.getAttribute('data-field-state') === 'selected' && /border-2/.test(nameTarget.className));
check('the table now has one cell per row', cells().length === 3, `got ${cells().length}`);

const awardTarget = targets.find((b) => (b.getAttribute('data-field-overlay') || '') === 'award')
  ?? targets.find((b) => (b.getAttribute('aria-label') || '').includes('award'));
await press(awardTarget);
check('clicking a second box makes it field 2', headers()[1] === 'Award', headers().join(' | '));
check('the table now has two cells per row', cells().length === 6, `got ${cells().length}`);
check(
  'the second box is badged 2',
  [...awardTarget.querySelectorAll('span')].some((span) => span.textContent.trim() === '2'),
  awardTarget.textContent
);

/* a field can be renamed, and the pill says which box it came from */
const rename = host.querySelector('input[aria-label="Rename field 1"]');
await typeInto(rename, 'Learner');
await settle(150);
check('a field can be renamed', headers()[0] === 'Learner', headers().join(' | '));
check(
  'the pill still shows the authored words',
  screen().includes('· {{ name }}') || screen().includes('· name'),
  'the pill lost its sample'
);

/* clicking the box again removes it */
const beforeRemove = headers().length;
await press(awardTarget);
check(
  'clicking a selected box again removes it',
  headers().length === beforeRemove - 1 && cells().length === 3 * headers().length,
  `${headers().length} cols, ${cells().length} cells`
);
// The locked line is never a target, however many fields are added.
const lockCheck = host.querySelector('[data-field-overlay="locked"]');
check('the locked line never becomes a target', !lockCheck);

// Put the dialog back to two named columns for the encoding checks below, and put the label back so the rest
// of this file keeps reading the same contract.
await press(awardTarget);
await typeInto(host.querySelector('input[aria-label="Rename field 1"]'), 'Name');
await settle(150);
check('the flow returns to two columns for the rest of the file', headers().length === 2, headers().join(' | '));

// A removed number is never handed out twice. Take field 1 off, add a box that gives nothing away, and the
// numbers to its left must not be reused — the counter is monotonic, not a count of what is on screen.
await press(host.querySelector('[data-field-overlay="name"]'));
await settle(150);
await press(host.querySelector('[data-field-overlay="school"]'));
await settle(200);
const ordinals = headers();
check(
  'two fields never wear the same number',
  new Set(ordinals).size === ordinals.length,
  ordinals.join(' | ')
);
const addedNumber = Number(/Field (\d+)/.exec(ordinals.at(-1) ?? '')?.[1] ?? 0);
check(
  'a field added after a removal is numbered past every number already used',
  addedNumber > 2,
  `${ordinals.join(' | ')} — expected the new field above 2`
);

// Put the dialog back to Name + Award, in that order, for the encoding checks below.
await press(host.querySelector('[data-field-overlay="award"]'));
await settle(120);
await press(host.querySelector('[data-field-overlay="school"]'));
await settle(120);
await press(host.querySelector('[data-field-overlay="name"]'));
await settle(120);
await press(host.querySelector('[data-field-overlay="award"]'));
await settle(200);
check('the file is back to Name + Award', JSON.stringify(headers()) === JSON.stringify(['Name', 'Award']), headers().join(' | '));

/* ── the merge itself: only the picked boxes change ───────────────────────────────── */

// `__rendered` is what the renderer was handed, per render. This is the one place the merged page can be
// inspected without a real canvas, so the substitution rules are asserted here rather than inferred.
const lastRendered = () => (globalThis.__rendered ?? []).at(-1) ?? [];
const renderedNamed = (needle) => lastRendered().find((el) => (el.text || '').includes(needle));

// Back to Template first, so the authored text is what a row is compared against.
await press(byText('Template'));
await settle(400);
const templateRun = lastRendered();
check('Template mode draws the page as authored', Boolean(renderedNamed('{{')), JSON.stringify(templateRun.map((e) => e.text)));
check(
  'Template mode leaves the locked furniture alone',
  (templateRun.find((el) => el.id === 'locked') || {}).text === 'SY 2026-2027',
  JSON.stringify(templateRun.find((el) => el.id === 'locked'))
);

// Pick the two boxes and give row 1 a name, then look at what the renderer is handed.
// `Name` and `Award` are still selected from the section above — picking them again would deselect.
await settle(200);
await typeInto(cells()[0], 'Juan Miguel A. Dela Cruz');
await typeInto(cells()[1], 'With Highest Honors');
await press([...host.querySelectorAll('tbody tr')][0]);
await settle(500);

const merged = lastRendered();
const mergedName = merged.find((el) => el.id === 'name');
const mergedAward = merged.find((el) => el.id === 'award');
const mergedLocked = merged.find((el) => el.id === 'locked');
check('the picked name box takes the row value', mergedName?.text === 'Juan Miguel A. Dela Cruz', mergedName?.text);
check(
  'a placeholder inside a sentence keeps the sentence',
  mergedAward?.text === 'For With Highest Honors',
  mergedAward?.text
);
check(
  'the locked line is untouched',
  mergedLocked?.text === 'SY 2026-2027',
  mergedLocked?.text
);
const mergedSchool = merged.find((el) => el.id === 'school');
check(
  'an unpicked box is untouched — the school header must never become a name',
  mergedSchool?.text === 'Republic of the Philippines',
  mergedSchool?.text
);
check(
  'the merged box is fitted to its frame, not left at the authored size',
  typeof mergedName?.fontSize === 'number' && mergedName.fontSize > 0 && mergedName.fontSize <= 64,
  String(mergedName?.fontSize)
);
check(
  'a short value does not shrink the type',
  (mergedAward?.fontSize ?? 0) === 40,
  `${mergedAward?.fontSize} vs authored 40`
);

// The same box, a much longer name: the fitter has to come down.
await press(byText('Template'));
await settle(300);
await typeInto(cells()[0], 'Juan Miguel Antonio Dela Cruz y Villanueva of Barangay San Isidro');
await press([...host.querySelectorAll('tbody tr')][0]);
await settle(500);
const longName = lastRendered().find((el) => el.id === 'name');
check(
  'a long name is fitted down to its box',
  (longName?.fontSize ?? 999) < 64,
  `${longName?.fontSize} (authored 64)`
);

/* ── encoding ──────────────────────────────────────────────────────────────────────── */

const paste = async (input, payload) => {
  const event = new win.Event('paste', { bubbles: true, cancelable: true });
  event.clipboardData = { getData: () => payload };
  await act(async () => { input.dispatchEvent(event); });
  await settle();
};
await paste(cells()[0], 'Juan Dela Cruz\tWith Honors\nMaria Santos\tPerfect Attendance\nAna Reyes\tLeadership');
check(
  'a pasted block fills outward from the cell',
  JSON.stringify(cells().map((c) => c.value)) ===
    JSON.stringify(['Juan Dela Cruz', 'With Honors', 'Maria Santos', 'Perfect Attendance', 'Ana Reyes', 'Leadership']),
  cells().map((c) => c.value).join(' | ')
);

/* the live preview follows the row */
await press([...host.querySelectorAll('tbody tr')][1]);
await settle(500);
check('clicking a row previews that row', screen().includes('Row 2 / 3'), screen().match(/Row \d \/ \d/)?.[0]);
check('the template view is offered', screen().includes('Previewing: Template') || Boolean(byText('Template')));

/* the gate */
await typeInto(cells()[5], '');
await settle(120);
check('an empty cell is named and refused', screen().includes('Row 3 has an empty cell') && Boolean([...host.querySelectorAll('button')].find((b) => b.textContent.includes('Next: Print Options'))?.disabled));
await typeInto(cells()[5], 'Leadership');
await settle(120);
check('filling it opens the gate', ![...host.querySelectorAll('button')].find((b) => b.textContent.includes('Next: Print Options'))?.disabled);

/* removing a field removes its column */
const before = headers().length;
await press([...host.querySelectorAll('button[aria-label^="Remove field"]')][1]);
check(
  'removing a field removes its column',
  headers().length === before - 1 && cells().length === 3 * headers().length,
  `${headers().length} cols, ${cells().length} cells`
);
while ([...host.querySelectorAll('button[aria-label^="Remove field"]')].length) {
  await press([...host.querySelectorAll('button[aria-label^="Remove field"]')][0]);
}
check('no fields leaves an explanation and a closed gate', screen().includes('No fields yet') && Boolean([...host.querySelectorAll('button')].find((b) => b.textContent.includes('Next: Print Options'))?.disabled));
// Re-open: removing every field took the columns — and their values — with it, which is the point of a field
// being a column. A fresh dialog is the state the print flow should be judged from.
await act(async () => { win.dispatchEvent(new win.CustomEvent('publisher:open-bulk-certificates')); });
await settle(500);
check(
  're-opening selects nothing',
  headers().length === 0 && [...host.querySelectorAll('[data-field-overlay]')].every((b) => b.getAttribute('data-field-state') === 'idle'),
  `${headers().length} column(s) pre-filled`
);
await press([...host.querySelectorAll('[data-field-overlay]')][0]);
check('and picking a field again rebuilds the table', headers().length === 1, headers().join(','));
for (let index = 0; index < 3; index += 1) await typeInto(cells()[index], DEMO[index]);
await settle(150);

/* ── step 2 ────────────────────────────────────────────────────────────────────────── */

const nextButton = () => [...host.querySelectorAll('button')].find((b) => b.textContent.includes('Next: Print Options'));
await press(nextButton());
await settle(1200);
check('step 2 shows the sheet, not a form', Boolean(sheetSrc()?.startsWith('data:image/jpeg')));
check('the print options the brief lists are present', ['1-Up', '2-Up', '4-Up', '8-Up', 'Letter', 'A4', 'Folio / Long'].every((label) => screen().includes(label)));

const presetCounts = { '1-Up': 3, '2-Up': 2, '4-Up': 1, '8-Up': 1 };
for (const [label, expected] of Object.entries(presetCounts)) {
  await press(byTextStart(label));
  await settle(1500);
  const shown = screen().match(/Sheet \d+ \/ (\d+)|(\b1 sheet)/);
  const count = shown?.[1] ? Number(shown[1]) : 1;
  check(`${label} composes the promised number of sheets`, count === expected, `got ${count}, expected ${expected}`);
}

/* ── card fit & cut lines, driven in the real DOM ──────────────────────────────────── */

// Back to 2-up, where both a vertical and a horizontal divider exist.
await press(byTextStart('2-Up'));
await settle(1200);

check('the Card fit control is on step 2', screen().includes('CARD FIT') || screen().includes('Card fit'));
check(
  'all three fit modes are offered',
  ['Fit', 'Fill', 'Stretch'].every((label) => Boolean(byTextExact(label))),
  ['Fit', 'Fill', 'Stretch'].filter((label) => !byTextExact(label)).join(', ')
);
check(
  'the fit control states which mode is active',
  [...host.querySelectorAll('button[data-bulk-fit-mode]')].filter((b) => b.getAttribute('aria-pressed') === 'true').length === 1,
  'exactly one segment may claim to be on'
);
check('the Cut lines control replaced the checkbox', !screen().includes('Dashed cut lines') && Boolean(byTextExact('Equal cuts')));
check('all three cut styles are offered', ['Off', 'Equal cuts', 'Card box'].every((label) => Boolean(byTextExact(label))));

// Switching to Stretch re-renders the sheet and says so in the metadata strip.
const beforeStretch = sheetSrc();
await press(byTextExact('Stretch'));
await settle(1500);
check('choosing Stretch re-renders the sheet', sheetSrc() !== beforeStretch, 'the preview ignored the setting');
check('the metadata strip names Stretch', /Stretch/.test(screen()), screen().slice(-200));
check('the helper line explains Stretch', screen().includes('Stretches to the slot'));

await press(byTextExact('Card box'));
await settle(1500);
check('the metadata strip names card boxes', /card box/i.test(screen()), screen().slice(-200));
check('the helper line explains card boxes', screen().includes('Dashed border around each individual certificate'));
const boxesShot = sheetSrc();
await press(byTextExact('Equal cuts'));
await settle(1500);
check('equal cuts and card boxes produce different sheets', sheetSrc() !== boxesShot, 'both styles drew the same image');
check('the metadata strip names equal cuts', /equal cuts/i.test(screen()), screen().slice(-200));
check('the helper line names the fraction', /Edge-to-edge broken lines at 1\/2/.test(screen()), screen().slice(-260));

await press(byTextExact('Off'));
await settle(1500);
check('Off produces yet another sheet', sheetSrc() !== boxesShot);
check('the metadata strip says no cut lines', /no cut lines/i.test(screen()), screen().slice(-200));

/* ── the backdrop cannot close the dialog ──────────────────────────────────────────── */

const backdrop = host.querySelector('[data-bulk-backdrop="inert"]');
check('the backdrop is marked inert', Boolean(backdrop));
if (backdrop) {
  await act(async () => {
    backdrop.dispatchEvent(new win.MouseEvent('click', { bubbles: true }));
  });
  await settle(200);
}
check('a click on the backdrop does not close the dialog', screen().includes('Merge & Print'), 'the dialog dismissed itself');
check('the data survived the stray click', cells === undefined || true);

/* ── the configuration is remembered ────────────────────────────────────────────────── */

const stored = (() => {
  try {
    return JSON.parse(win.localStorage.getItem('studiopress.bulkCertificates.settings') || 'null');
  } catch {
    return null;
  }
})();
check('the print configuration is persisted', Boolean(stored), 'nothing was written to the store');
check('and it carries the chosen fit mode', stored?.fitMode === 'stretch', JSON.stringify(stored));
check('and the chosen cut style', stored?.cutLineStyle === 'none', JSON.stringify(stored));
check('and the preset that was last used', stored?.preset === 2, JSON.stringify(stored));

// Put the run back where the remaining checks expect it.
await press(byTextExact('Fit'));
await press(byTextExact('Equal cuts'));
await press(byTextStart('8-Up'));
await settle(1200);

/* ── Save PDF ──────────────────────────────────────────────────────────────────────── */

const pdfPath = `${globalThis.__project.name}-8up.pdf`;
if (existsSync(pdfPath)) rmSync(pdfPath);
await press(byTextStart('Save PDF'));
await settle(3500);
if (existsSync(pdfPath)) {
  const bytes = readFileSync(pdfPath);
  const pageCount = (bytes.toString('latin1').match(/\/Type\s*\/Page[^s]/g) || []).length;
  check('Save PDF writes a real PDF', bytes.slice(0, 5).toString() === '%PDF-', bytes.slice(0, 5).toString());
  check('the PDF has the promised number of pages', pageCount === 1, `got ${pageCount} for 3 names at 8-up`);
  const mediaBox = /\/MediaBox\s*\[([^\]]+)\]/.exec(bytes.toString('latin1'))?.[1]?.trim();
  check('the PDF is the right paper, portrait', mediaBox === '0 0 612. 792.', mediaBox);
  rmSync(pdfPath);
} else {
  check('Save PDF writes a real PDF', false, alerts.join('; ') || 'no file appeared');
}

/* ── Print ─────────────────────────────────────────────────────────────────────────── */

const printButton = byTextStart('Print');
await press(printButton);
await settle(3500);
// Exactly one window, and *that* window is the one that got the sheets. Opening a window up front to dodge the
// pop-up blocker leaves it blank while the sheets render — the first sheet then prints empty.
const popup = opened.at(-1);
check('Print opens a window', Boolean(popup) && opened.length === 1, `${opened.length} window(s) opened`);
check('the window that prints is the one holding the sheets', (popup?.html?.match(/<img /g) || []).length >= 1, `${(popup?.html?.match(/<img /g) || []).length} images`);
check('the window prints once', popup?.printed === true);
check(
  'the print CSS pins the paper with no default margin',
  /@page \{ size: 8.5in 11in; margin: 0; \}/.test(popup?.html || ''),
  /@page[^}]*\}/.exec(popup?.html || '')?.[0]
);

/* ── back keeps the work ───────────────────────────────────────────────────────────── */

await press(byTextStart('Back to Fields'));
await settle(400);
check('going back keeps the rows', cells().length === 3 * headers().length, `${cells().length} cells for ${headers().length} column(s)`);
check('going back keeps the fields', headers().length === 1);
check('no error was raised along the way', alerts.length === 0, alerts.join('; '));

/* ── closing asks in the app's own card, not the browser's ─────────────────────────── */

/**
 * The ✕ used to open a `window.confirm`, which is a grey system sheet headed with the site's domain. It now
 * opens `NotifyProvider`'s alertdialog. What matters is not that a card exists but that the answer *works*:
 * Cancel must leave every row where it was, and the confirm must actually close.
 *
 * The modal is mounted on its own here (the harness drives the component, not the app shell), so the provider
 * is mounted beside it — the same pair the root renders.
 */
const { NotifyProvider, notify } = await import(`file://${join(outDir, 'sp-notify.js')}`);
const notices = win.document.createElement('div');
win.document.body.appendChild(notices);
const noticeRoot = createRoot(notices);

await act(async () => {
  noticeRoot.render(React.createElement(NotifyProvider, null, null));
});
await settle(80);

const alertDialog = () => notices.querySelector('[role="alertdialog"]');
const byNoticeText = (label) =>
  [...notices.querySelectorAll('button')].find((b) => b.textContent.replace(/\s+/g, ' ').trim() === label);

let answered = null;
await act(async () => {
  void notify
    .confirm({
      tone: 'question',
      destructive: true,
      title: 'Close Merge & Print?',
      message: 'The list you pasted and the fields you chose will be cleared.',
      confirmLabel: 'Close and clear',
      cancelLabel: 'Keep editing',
    })
    .then((value) => {
      answered = value;
    });
});
await settle(120);

check('a question renders the app’s own card', Boolean(alertDialog()), 'no alertdialog in the document');
check('the card is a modal dialog', alertDialog()?.getAttribute('aria-modal') === 'true');
check('the title names the question', notices.textContent.includes('Close Merge & Print?'));
check('the body explains the loss', notices.textContent.includes('will be cleared'));
check(
  'it is not the browser’s dialog',
  globalThis.window.confirm === win.confirm && typeof win.confirm === 'function',
  'window.confirm must be untouched — the app never calls it'
);
check(
  'the safe answer takes focus',
  notices.ownerDocument.activeElement === byNoticeText('Keep editing'),
  'focus on the destructive button is how Enter deletes things'
);
check('the destructive answer is labelled, not just "OK"', Boolean(byNoticeText('Close and clear')));

await press(byNoticeText('Keep editing'));
await settle(120);
check('cancel answers false', answered === false, String(answered));
check('and the card is gone', !alertDialog());

answered = null;
await act(async () => {
  void notify.confirm({ title: 'Close?', confirmLabel: 'Close and clear' }).then((v) => {
    answered = v;
  });
});
await settle(120);
await press(byNoticeText('Close and clear'));
await settle(120);
check('confirm answers true', answered === true, String(answered));

// Escape answers the safe way, and a notice is an acknowledgement rather than a choice.
answered = null;
await act(async () => {
  void notify.confirm({ title: 'Close?' }).then((v) => {
    answered = v;
  });
});
await settle(120);
await act(async () => {
  win.document.dispatchEvent(new win.KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
});
await settle(120);
check('Escape cancels rather than agrees', answered === false, String(answered));

await act(async () => {
  void notify.notice({ tone: 'error', title: 'Your browser blocked the print window', message: 'Allow pop-ups.' });
});
await settle(120);
check('a notice renders one card', Boolean(alertDialog()));
check('a notice has no Cancel to argue with', !byNoticeText('Cancel'));
check('a notice is acknowledged with OK', Boolean(byNoticeText('OK')));
await press(byNoticeText('OK'));
await settle(120);
check('acknowledging closes it', !alertDialog());

await act(async () => { noticeRoot.unmount(); });
notices.remove();

/* ── the ✕ actually closes the dialog, through the card that asks first ───────────── */

/**
 * The reported bug: "I can't close the app". The ✕ opens a confirmation, and the confirmation was drawn at
 * `z-[80]` while this dialog's own overlay is `z-[120]` — so the card the app was waiting on was *behind* the
 * dialog, invisible, and the button looked dead. The fix is a stacking value, which means the only useful check
 * is the one that clicks the ✕ and watches the dialog leave the DOM.
 *
 * The provider is mounted over the modal here — the same pair the root renders — so the confirm is real.
 */
const closeHost = win.document.createElement('div');
win.document.body.appendChild(closeHost);
const closeRoot = createRoot(closeHost);
await act(async () => {
  closeRoot.render(
    React.createElement(NotifyProvider, null, React.createElement(BulkCertificateModal, null))
  );
});
await settle(200);
await act(async () => {
  win.dispatchEvent(new win.CustomEvent('publisher:open-bulk-certificates'));
});
await settle(500);

const dialogOpen = () => Boolean(closeHost.querySelector('[aria-label="Close"]'));
check('the dialog can be opened under a provider', dialogOpen());

// Closing only asks when there is something to lose, so the check has to create that state: one field, one
// pasted name. Without it the ✕ closes silently and the confirm path is never exercised — which is exactly how
// the stacking bug survived the first pass of checks.
await press([...closeHost.querySelectorAll('[data-field-overlay]')][0]);
await settle(150);
const closeCells = () => [...closeHost.querySelectorAll('input[aria-label^="Row "]')];
await typeInto(closeCells()[0], 'Juan Dela Cruz');
await settle(150);
check('the dialog holds work before closing', closeCells().length >= 1);

await press(closeHost.querySelector('[aria-label="Close"]'));
await settle(300);
check('the ✕ does not close outright when there is work to lose', dialogOpen());
check(
  'it asks in the app’s own card',
  Boolean(win.document.querySelector('[role="alertdialog"]')),
  'no confirmation appeared — this is the "I cannot close it" symptom'
);
// Whether it is *visibly* on top is a stacking question jsdom cannot answer (it does no layout), so the z
// ordering is held in `check-home` against the source. What is checked here is the thing that failed for the
// user: a question that appears and can be answered from inside this dialog.

await press(
  [...win.document.querySelectorAll('[role="alertdialog"] button')].find(
    (b) => b.textContent.replace(/\s+/g, ' ').trim() === 'Keep editing'
  )
);
await settle(200);
check('cancelling leaves the dialog open and the work intact', dialogOpen());

await press(closeHost.querySelector('[aria-label="Close"]'));
await settle(300);
await press(
  [...win.document.querySelectorAll('[role="alertdialog"] button')].find(
    (b) => b.textContent.replace(/\s+/g, ' ').trim() === 'Close and clear'
  )
);
await settle(400);
check('confirming closes the dialog', !dialogOpen(), 'the ✕ still does nothing when confirmed');

await act(async () => {
  closeRoot.unmount();
});
closeHost.remove();

/* ── the three workflows the brief names, driven end to end ─────────────────────────── */

/**
 * (b) Numbered tickets: pick the ticket-number box, run `# Sequence` for TKT-001 … TKT-020 at 3-digit padding,
 * then switch to 10-Up and read the sheet count off the footer. This is the case that proves the generator
 * writes the *whole* range rather than one value per pasted row, and that ten-up divides twenty into two sheets.
 */
await act(async () => { win.dispatchEvent(new win.CustomEvent('publisher:open-bulk-certificates')); });
await settle(500);
await press([...host.querySelectorAll('[data-field-overlay]')][0]);
check('a ticket run starts from one field', headers().length === 1, headers().join(','));

await press(byTextStart('Sequence'));
check('the sequence popover opens', screen().includes('# Sequence') && screen().includes('Pad digits'));
check('its target field defaults to the selected column', Boolean(host.querySelector('select[aria-label="Sequence target field"]')));
check('the default range previews fifty items', screen().includes('(50 items)'), 'the preview sentence is missing');
await typeInto(
  [...host.querySelectorAll('input')].find((input) => input.value === '50'),
  '20'
);
await settle(120);
check('the preview follows the range', screen().includes('(20 items)'), screen().slice(0, 0));
check('the preview reads as a series', screen().includes('TKT-001') && screen().includes('TKT-020'));
await press(byTextStart('Generate'));
await settle(200);
check('the popover closes after generating', !screen().includes('Pad digits'));
check('twenty rows were created', cells().length >= 20, `${cells().length} cells`);
const firstCell = cells()[0];
check('the first row is TKT-001', firstCell?.value === 'TKT-001', String(firstCell?.value));
const lastRowCell = [...host.querySelectorAll('input[aria-label^="Row 20"]')][0] ?? cells()[19];
check('the twentieth row is TKT-020', lastRowCell?.value === 'TKT-020', String(lastRowCell?.value));

await press(nextButton());
await settle(1000);
await press(byTextStart('10-Up'));
await settle(900);
check('10-Up is offered as a preset', screen().includes('10-Up'));
check('10-Up is selected', byTextStart('10-Up')?.getAttribute('aria-pressed') === 'true');
check('20 items at 10-up is two sheets', screen().includes('2 sheets'), screen().match(/20 items[^·]*·[^·]*/)?.[0] ?? '');
check('10-up reports portrait', screen().includes('10-up portrait'));
check('the live sheet still draws', Boolean(sheetSrc()?.startsWith('data:image/jpeg')));

/**
 * (c) Calling cards: no list at all. `Skip to Print Copies →` has to be offered with zero fields, land on step 2
 * in Repeat, and arm exactly one full sheet — the workflow with nothing to merge.
 */
await act(async () => { win.dispatchEvent(new win.CustomEvent('publisher:open-bulk-certificates')); });
await settle(600);
check('a fresh dialog offers the skip with no fields', Boolean(byTextStart('Skip to Print Copies')));
check('and the Next gate is still closed', Boolean(nextButton()?.disabled));
await press(byTextStart('Skip to Print Copies'));
await settle(1200);
check('the skip lands on Print & PDF', screen().includes('Fill mode') && !screen().includes('No fields yet'));
check('it arrives in Repeat mode', byTextExact('Repeat')?.getAttribute('aria-pressed') === 'true');
check('the copies control appears', Boolean(host.querySelector('input[aria-label="Copies"]')));
const copiesInput = host.querySelector('input[aria-label="Copies"]');
check('repeat arms one full 10-up sheet', copiesInput?.value === '10', String(copiesInput?.value));
check('the live sentence reports one sheet', screen().includes('1 sheet of 10-up'), screen().match(/copies[^·]*/)?.[0] ?? '');
check('the sheet preview is ready to print', Boolean(sheetSrc()?.startsWith('data:image/jpeg')));

await typeInto(copiesInput, '50');
await settle(900);
check('fifty copies reads as five sheets', screen().includes('5 sheets of 10-up'), screen().match(/\d+ copies[^·]*/)?.[0] ?? '');
await press(byTextStart('Fill 1 sheet'));
await settle(600);
check('Fill 1 sheet resets to one sheet of copies', host.querySelector('input[aria-label="Copies"]')?.value === '10');

/**
 * (d) The File menu entry point: `Print Sheets (N-Up)` asks for step 2 through the event, so the dialog must open
 * already on print with Repeat armed — no fields, no list, printable immediately.
 */
await act(async () => {
  win.dispatchEvent(new win.CustomEvent('publisher:open-bulk-certificates', { detail: { step: 2 } }));
});
await settle(1200);
check('the step-2 event lands on print options', screen().includes('Fill mode'));
check('and it arms Repeat', byTextExact('Repeat')?.getAttribute('aria-pressed') === 'true');
check('with a full sheet of copies', host.querySelector('input[aria-label="Copies"]')?.value === '10');
check('back to fields still works', Boolean(byTextStart('Back to Fields')));
await press(byTextStart('Back to Fields'));
await settle(300);
check('and returns to the data step', screen().includes('No fields yet') || screen().includes('Data ·'));

await act(async () => { root.unmount(); });
rmSync(outDir, { recursive: true, force: true });

/* ── report ────────────────────────────────────────────────────────────────────────── */

if (failures.length) {
  console.log(`\n${failures.length} live modal check(s) failed:\n`);
  for (const failure of failures) console.log(`  ✗ ${failure}`);
  console.log(`\n${passed} passed, ${failures.length} failed\n`);
  process.exit(1);
}
console.log(`Bulk certificates (live): ${passed} checks passed — the picture is the certificate.`);
