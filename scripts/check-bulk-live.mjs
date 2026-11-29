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

// Inside the repo, so the bundle resolves `react` from node_modules. Removed at the end.
const outDir = join(process.cwd(), 'node_modules', '.cache', 'bulk-live');
ensureDir(join(process.cwd(), 'node_modules', '.cache'), { recursive: true });
await build({
  configFile: false,
  logLevel: 'error',
  plugins: [
    {
      name: 'stub-context',
      enforce: 'pre',
      resolveId: (id) => (id.includes('PublisherContext') ? '\0ctx' : undefined),
      load: (id) => (id === '\0ctx' ? 'export const usePublisher = () => globalThis.__ctx;' : undefined),
    },
  ],
  build: {
    lib: { entry: 'src/components/modals/BulkCertificateModal.tsx', formats: ['es'], fileName: 'bulk' },
    outDir,
    emptyOutDir: true,
    rollupOptions: { external: ['react', 'react-dom', 'react/jsx-runtime', 'jspdf'] },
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

check('the dialog opens', screen().includes('Bulk Certificates'));
check('there are exactly two steps', screen().includes('Fields & Data') && screen().includes('Print & PDF') && !screen().includes('Match fields'));

/* the artwork */
const artwork = previewSrc();
check(
  'the left pane is the real certificate, not a wireframe',
  Boolean(artwork?.startsWith('data:image/jpeg')) && (artwork?.length ?? 0) > 20000,
  'the renderer produces a live JPEG of the page'
);
check('no placeholder slot labels are left', !/Slot \d/.test(screen()));

/* the click targets */
const targets = fieldButtons();
check('every unlocked text box is a target', targets.length === 2, `got ${targets.length}, expected 2 (the locked line is furniture)`);
check('locked furniture is not clickable', !targets.some((b) => (b.getAttribute('aria-label') || '').includes('SY 2026')));

const box = previewSrc() && host.querySelector('img[alt*="preview"]').parentElement;
const scale = parseFloat(box?.style.width || '0') / page.width;
const geometryOk = targets.every((b) => {
  const source = page.elements.find((el) => (b.getAttribute('aria-label') || '').includes(el.text.replace(/[{}]/g, '').trim().split(/\s+/)[0]));
  if (!source) return true;
  return (
    Math.abs(parseFloat(b.style.left) - source.x * scale) < 1.5 &&
    Math.abs(parseFloat(b.style.top) - source.y * scale) < 1.5 &&
    Math.abs(parseFloat(b.style.width) - source.width * scale) < 1.5
  );
});
check('the targets sit exactly on the boxes', geometryOk, `scale ${scale.toFixed(3)}`);

/* the smart default */
check(
  'the script name box is pre-selected as Field 1',
  targets.some((b) => b.getAttribute('aria-label') === 'Remove field: name'),
  'a one-field merge has to work on open'
);
check('the column it generates is called Name', headers()[0] === 'Name', `got ${headers()[0]}`);

/* ── a second field ────────────────────────────────────────────────────────────────── */

const awardButton = targets.find((b) => (b.getAttribute('aria-label') || '').includes('{{award}}')) ?? targets[1];
await press(awardButton);
check('clicking a second box adds a column', headers().length === 2, headers().join(' | '));
check('the column is named for what the box does', headers()[1] === 'Award', `got ${headers()[1]}`);
check('the table now has two cells per row', cells().length === 6, `got ${cells().length}`);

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
check('re-opening restores the smart default', headers().join(',') === 'Name', headers().join(','));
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
