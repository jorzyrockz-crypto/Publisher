#!/usr/bin/env node
/**
 * Bulk Certificates: card fit, equal cut lines, and the configuration that survives a close.
 *
 * The imposition module is pure, so most of this is arithmetic held to the geometry a print shop actually cuts
 * to. The rest is the dialog: that both new controls exist and are segmented, that the metadata strip reports
 * them, and that a stray click outside the card cannot throw away pasted data.
 *
 *   npm run check:bulkfit
 */
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
const { createServer } = await import('vite');
const server = await createServer({ server: { middlewareMode: true }, appType: 'custom', logLevel: 'error' });
const engine = await server.ssrLoadModule('/src/utils/bulkCertificateEngine.ts');
await server.close();

const {
  sheetCells,
  drawRect,
  imposeSheet,
  imposeSheetForPage,
  cutLines,
  defaultCutLineStyle,
  presetGrid,
  presetPortrait,
  copiesToSheets,
  clampCopies,
  sequenceLabels,
  MIN_COPIES,
  MAX_COPIES,
  CUT_LINE_DASH,
  CUT_LINE_COLOUR,
} = engine;

let failures = 0;
let total = 0;
const check = (name, condition, detail = '') => {
  total += 1;
  if (condition) return;
  failures += 1;
  console.log(`  ✗ ${name}${detail ? ` — ${detail}` : ''}`);
};
const near = (a, b, tolerance = 1e-6) => Math.abs(a - b) <= tolerance;

/* ── 1. equal sheet fractions ───────────────────────────────────────────────────────────── */

const SHEET = { w: 816, h: 1056 }; // Letter at 96 dpi
for (const [preset, portrait] of [
  [1, true],
  [2, true],
  [2, false],
  [4, true],
  [8, true],
  [8, false],
]) {
  const { cols, rows } = presetGrid(preset, portrait);
  const { cellW, cellH } = sheetCells(SHEET.w, SHEET.h, cols, rows);
  const label = `${preset}-up ${portrait ? 'portrait' : 'landscape'} (${cols}×${rows})`;

  check(`${label}: cells divide the sheet exactly`, near(cellW * cols, SHEET.w) && near(cellH * rows, SHEET.h));
  check(`${label}: a cell is the sheet's fraction`, near(cellW, SHEET.w / cols) && near(cellH, SHEET.h / rows));

  // The fraction matters because a guillotine is set to 1/2, 1/4, 1/8 — assert those words numerically.
  const fraction = 1 / (preset === 1 ? 1 : preset === 2 ? 2 : preset === 4 ? 4 : 8);
  const cellsAlong = preset === 1 ? 1 : preset === 2 ? 1 : preset === 4 ? 2 : portrait ? 2 : 4;
  void cellsAlong;
  check(
    `${label}: the cut lands on a 1/${Math.round(1 / fraction)} of the sheet`,
    near(cellW / SHEET.w, 1 / cols) && near(cellH / SHEET.h, 1 / rows)
  );
}

/* padding is inset equally on all four sides */
{
  const padding = 18;
  const { cols, rows } = presetGrid(4, true);
  const slots = imposeSheet({
    sheetWidth: SHEET.w,
    sheetHeight: SHEET.h,
    cols,
    rows,
    padding,
    fitMode: 'fit',
    cutLineStyle: 'sheet-dividers',
  });
  check('a 4-up sheet has four slots', slots.length === 4, String(slots.length));
  check(
    'every cell is inset by the same padding on all four sides',
    slots.every(
      (slot) =>
        near(slot.inner.x - slot.cell.x, padding) &&
        near(slot.inner.y - slot.cell.y, padding) &&
        near(slot.cell.x + slot.cell.width - (slot.inner.x + slot.inner.width), padding) &&
        near(slot.cell.y + slot.cell.height - (slot.inner.y + slot.inner.height), padding)
    ),
    'asymmetric insets are how one piece gets a wider margin than its neighbour'
  );
  check(
    'neighbouring cells leave a symmetric gap',
    (() => {
      const a = slots[0];
      const b = slots[1];
      const gapBetween = b.inner.x - (a.inner.x + a.inner.width);
      return near(gapBetween, padding * 2);
    })(),
    'cutting the divider leaves padding on each side of the cut'
  );
  // A padding larger than half the cell must not invert the slot.
  const crushed = imposeSheet({
    sheetWidth: 100,
    sheetHeight: 100,
    cols: 2,
    rows: 2,
    padding: 80,
    fitMode: 'fit',
    cutLineStyle: 'none',
  });
  check('an oversized padding cannot invert a cell', crushed.every((s) => s.inner.width >= 0 && s.inner.height >= 0));
}

/* ── 2. the three draw rectangles ───────────────────────────────────────────────────────── */

const inner = { x: 100, y: 200, width: 300, height: 200 };

// A page that is taller than it is wide, so each mode does something visibly different.
const PAGE = { w: 400, h: 800 };

{
  const { rect, clipped } = drawRect(inner, PAGE.w, PAGE.h, 'fit');
  const aspect = rect.width / rect.height;
  check('fit preserves the page aspect', near(aspect, PAGE.w / PAGE.h, 1e-9), String(aspect));
  check('fit is contained by the inner box', rect.width <= inner.width + 1e-9 && rect.height <= inner.height + 1e-9);
  check('fit touches the limiting edge', near(rect.width, inner.width) || near(rect.height, inner.height));
  check('fit is centred on both axes', near(rect.x + rect.width / 2, inner.x + inner.width / 2) && near(rect.y + rect.height / 2, inner.y + inner.height / 2));
  check('fit needs no clipping', clipped === false);
}

{
  const { rect, clipped } = drawRect(inner, PAGE.w, PAGE.h, 'fill');
  const aspect = rect.width / rect.height;
  check('fill preserves the page aspect', near(aspect, PAGE.w / PAGE.h, 1e-9), String(aspect));
  check('fill covers the inner box', rect.width >= inner.width - 1e-9 && rect.height >= inner.height - 1e-9);
  check('fill overhangs at least one axis', rect.width > inner.width + 1e-6 || rect.height > inner.height + 1e-6);
  check('fill is centred, so the overhang is even', near(rect.x + rect.width / 2, inner.x + inner.width / 2));
  check('fill is marked as needing a clip', clipped === true);
}

{
  const { rect, clipped } = drawRect(inner, PAGE.w, PAGE.h, 'stretch');
  check('stretch fills the slot exactly', near(rect.width, inner.width) && near(rect.height, inner.height));
  check('stretch lands on the inner origin', near(rect.x, inner.x) && near(rect.y, inner.y));
  check('stretch ignores the aspect', !near(rect.width / rect.height, PAGE.w / PAGE.h, 1e-3));
  check('stretch needs no clipping', clipped === false);
}

// The aspect actually comes from the page, not from the slot.
{
  const square = drawRect({ x: 0, y: 0, width: 100, height: 100 }, 200, 400, 'fit');
  check('fit of a 1:2 page in a square leaves slack left and right', near(square.rect.width, 50) && near(square.rect.height, 100), JSON.stringify(square.rect));
}

/* ── 3. cut lines ───────────────────────────────────────────────────────────────────────── */

{
  const config = { sheetWidth: 800, sheetHeight: 600, cols: 2, rows: 2, cutLineStyle: 'sheet-dividers' };
  const segments = cutLines(config);
  check('2 × 2 yields one vertical and one horizontal divider', segments.length === 2, String(segments.length));

  const vertical = segments.find((s) => near(s.x1, s.x2));
  const horizontal = segments.find((s) => near(s.y1, s.y2));
  check('the vertical divider is at half the width', vertical && near(vertical.x1, 400), vertical ? String(vertical.x1) : 'missing');
  check('the vertical divider runs edge to edge', vertical && near(vertical.y1, 0) && near(vertical.y2, 600));
  check('the horizontal divider is at half the height', horizontal && near(horizontal.y1, 300));
  check('the horizontal divider runs edge to edge', horizontal && near(horizontal.x1, 0) && near(horizontal.x2, 800));
}

{
  // 8-up: the 1/8 ladder, and the "full grid even when the sheet is half empty" rule.
  const config = { sheetWidth: 816, sheetHeight: 1056, cols: 2, rows: 4, cutLineStyle: 'sheet-dividers' };
  const segments = cutLines(config);
  check('2 × 4 yields 1 + 3 dividers', segments.length === 4, String(segments.length));
  const xs = segments.filter((s) => near(s.x1, s.x2)).map((s) => s.x1);
  const ys = segments.filter((s) => near(s.y1, s.y2)).map((s) => s.y1);
  check('the quarter-width divider is at 1/2 of the width', near(xs[0], 408), String(xs[0]));
  check('the horizontal dividers are at 1/4, 2/4, 3/4 of the height', [264, 528, 792].every((y, i) => near(ys[i], y)), ys.join(', '));
  check(
    'the dividers do not depend on how many cards are filled',
    cutLines(config, []).length === 4,
    'the cut is a property of the paper, not of the last sheet being full'
  );
}

{
  const slots = imposeSheetForPage({
    sheetWidth: 800,
    sheetHeight: 600,
    cols: 2,
    rows: 2,
    padding: 10,
    fitMode: 'fit',
    cutLineStyle: 'card-boxes',
    pageWidth: 400,
    pageHeight: 600,
  });
  const segments = cutLines({ sheetWidth: 800, sheetHeight: 600, cols: 2, rows: 2, cutLineStyle: 'card-boxes' }, slots);
  check('card boxes give four segments per filled slot', segments.length === slots.length * 4, String(segments.length));
  check(
    'card boxes outline the padded slot, not the equal cell',
    near(segments[0].x1, slots[0].inner.x) && near(segments[0].x2, slots[0].inner.x + slots[0].inner.width)
  );
  const empty = cutLines({ sheetWidth: 800, sheetHeight: 600, cols: 2, rows: 2, cutLineStyle: 'card-boxes' }, []);
  check('card boxes draw nothing for a sheet with no cards', empty.length === 0);
}

check('cut lines off yields no segments', cutLines({ sheetWidth: 800, sheetHeight: 600, cols: 2, rows: 2, cutLineStyle: 'none' }).length === 0);

/* the defaults follow the preset */
check('1-up defaults to no cut lines', defaultCutLineStyle(1) === 'none');
check('2-up defaults to equal cuts', defaultCutLineStyle(2) === 'sheet-dividers');
check('4-up defaults to equal cuts', defaultCutLineStyle(4) === 'sheet-dividers');
check('8-up defaults to equal cuts', defaultCutLineStyle(8) === 'sheet-dividers');

/* one dash pattern and colour for every consumer */
check('the dash pattern is 6,4', CUT_LINE_DASH[0] === 6 && CUT_LINE_DASH[1] === 4);
check('the cut colour is the slate grey', CUT_LINE_COLOUR === '#94a3b8');

/* ── 4. the dialog ──────────────────────────────────────────────────────────────────────── */

const modalSource = readFileSync(join(here, '..', 'src', 'components', 'modals', 'BulkCertificateModal.tsx'), 'utf8');
const modal = modalSource.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');

check('the dialog uses the engine', /imposeSheetForPage\(config\)/.test(modal) && /cutLines\(/.test(modal));
check('the dialog draws cut lines with the shared dash', /setLineDash\(\[\.\.\.CUT_LINE_DASH\]\)/.test(modal));
check('the dialog clips a filled card to its slot', /ctx\.clip\(\)/.test(modal) && /geometry\.clipped/.test(modal));

// The two segmented controls, with their state on aria-pressed so the true mode is readable.
check('there is a Card fit control', /label="Card fit"/.test(modal));
check(
  'card fit is a three-way segmented control',
  // The attribute is bound in a loop, so the three modes are asserted where the loop lists them.
  /data-bulk-fit-mode=\{mode\}/.test(modal) &&
    /\['fit', 'fill', 'stretch'\]/.test(modal) &&
    /aria-pressed=\{fitMode === mode\}/.test(modal)
);
check('there is a Cut lines control', /label="Cut lines"/.test(modal));
check(
  'cut lines is a three-way segmented control',
  /data-bulk-cut-style=\{style\}/.test(modal) &&
    // Off / Equal cuts / Card box, as the brief names them.
    /\['none', 'Off'\]/.test(modal) &&
    /\['sheet-dividers', 'Equal cuts'\]/.test(modal) &&
    /\['card-boxes', 'Card box'\]/.test(modal) &&
    /aria-pressed=\{cutLineStyle === style\}/.test(modal)
);
check(
  'the equal-cuts helper names the fraction',
  /Edge-to-edge broken lines at \$\{/.test(modal),
  'the helper has to say 1/2, 1/4 or 1/8, not "cut lines"'
);
check('the card-box helper says what it does', /Dashed border around each individual certificate/.test(modal));
check('the fit helper explains the active mode', /Whole certificate inside its slot/.test(modal) && /Fills the slot and crops/.test(modal) && /Stretches to the slot/.test(modal));

// The metadata strip reports both, in the order the brief names them.
check(
  'the metadata strip names the fit mode',
  /\{FIT_MODE_LABEL\[fitMode\]\}/.test(modal)
);
check(
  'the metadata strip names the cut style',
  /cutLineStyle === 'sheet-dividers' \? 'equal cuts'/.test(modal)
);
check(
  'the metadata strip keeps the paper, orientation and grid',
  /\{paper\}/.test(modal) && /portrait \? 'Portrait' : 'Landscape'/.test(modal) && /\{preset\}-up · \{cols\} × \{rowsPerSheet\}/.test(modal)
);

// Preview, Print and PDF all render through the same composed sheet.
check('preview and both exports compose from one function', (modal.match(/composeSheet\(/g) || []).length >= 3);
check('both exports print at 200 dpi', (modal.match(/composeSheet\(index, 200\)/g) || []).length === 2);
check(
  'the preview re-renders when fit or cut style changes',
  /renderKey = `[^`]*\$\{fitMode\}\|\$\{cutLineStyle\}/.test(modal),
  'a preview that ignores a new setting is a preview that lies'
);

/* ── 5. accidental dismissal ────────────────────────────────────────────────────────────── */

check(
  'the backdrop does not close the dialog',
  !/fixed inset-0[^>]*onClick=\{\(\) => setOpen\(false\)\}/.test(modal),
  'the dialog covers the screen; an overshooting click is not a decision to discard the data'
);
check('the backdrop is marked inert', /data-bulk-backdrop="inert"/.test(modal));
check(
  'closing goes through one guarded path',
  /const requestClose = async \(\) =>/.test(modal) && /void requestClose\(\)/.test(modal),
  'the ✕ must call the one guarded path, explicitly, because it returns a promise now'
);
check('closing is not bound to Escape', !/key === 'Escape'/.test(modal) && !/code === 'Escape'/.test(modal));
check(
  'closing with pasted data asks first, in the app’s own card',
  /await notify\.confirm\(/.test(modal) && /will be cleared/.test(modal),
  'a browser confirm over the dialog is the one thing this app must not show'
);
check('the question names the consequence on both buttons', /cancelLabel: 'Keep editing'/.test(modal));
check(
  'closing mid-job is refused rather than prompted',
  /Cancel the job first/.test(modal)
);

/* ── 6. the configuration survives a close ──────────────────────────────────────────────── */

check('settings are persisted under one key', /BULK_SETTINGS_KEY = 'studiopress\.bulkCertificates\.settings'/.test(modalSource));
check('settings are read on open', /readBulkSettings\(\)/.test(modal));
check('settings are written on change', /writeBulkSettings\(\{ preset, paper, orientation, margin, fitMode, cutLineStyle, autoFit, unique \}\)/.test(modal));
check(
  'the stored shape is validated on read, not trusted',
  /PRESET_VALUES\.includes\(parsed\.preset/.test(modalSource) && /FIT_MODE_VALUES\.includes\(parsed\.fitMode/.test(modalSource),
  'localStorage is user-editable and survives releases'
);
check(
  'the store is resolved from globalThis *and* window',
  /function bulkStore\(\): Storage \| null/.test(modalSource) &&
    /window\?\.localStorage/.test(modalSource) &&
    !/if \(typeof localStorage === 'undefined'\) return/.test(modalSource),
  'jsdom (and a sandboxed iframe) keeps localStorage on window, not on globalThis'
);
check(
  'a throw-on-write store does not break the dialog',
  /catch \{\s*\/\* no preferences this session/.test(modalSource)
);

/* the pure readers, driven directly — node has no localStorage, so stub one before loading the modal */
{
  const store = new Map();
  globalThis.localStorage = {
    getItem: (key) => (store.has(key) ? store.get(key) : null),
    setItem: (key, value) => store.set(key, String(value)),
    removeItem: (key) => store.delete(key),
  };
  const vite = await import('vite');
  const stubServer = await vite.createServer({ server: { middlewareMode: true }, appType: 'custom', logLevel: 'error' });
  const modalModule = await stubServer.ssrLoadModule('/src/components/modals/BulkCertificateModal.tsx');
  await stubServer.close();
  const { readBulkSettings, writeBulkSettings } = modalModule;

  const fresh = readBulkSettings();
  check('a machine with no saved settings gets the defaults', fresh.preset === 2 && fresh.fitMode === 'fit', JSON.stringify(fresh));
  check('and the default cut style is equal cuts', fresh.cutLineStyle === 'sheet-dividers');

  writeBulkSettings({ preset: 8, paper: 'A4', fitMode: 'fill', cutLineStyle: 'card-boxes' });
  const saved = readBulkSettings();
  check('what is written comes back', saved.preset === 8 && saved.paper === 'A4' && saved.fitMode === 'fill', JSON.stringify(saved));
  check('a partial write keeps the other settings', saved.orientation === 'auto' && saved.autoFit === true);

  // A store poisoned by hand must degrade field by field, not wholesale.
  store.set(
    'studiopress.bulkCertificates.settings',
    JSON.stringify({ preset: 3, paper: 'A9', fitMode: 'stretchy', cutLineStyle: 'zigzag', margin: -5, autoFit: 'yes' })
  );
  const poisoned = readBulkSettings();
  check('an invalid preset falls back', poisoned.preset === 2, String(poisoned.preset));
  check('an invalid paper falls back', poisoned.paper === 'Letter', poisoned.paper);
  check('an invalid fit mode falls back', poisoned.fitMode === 'fit', poisoned.fitMode);
  check('an invalid cut style falls back', poisoned.cutLineStyle === 'sheet-dividers', poisoned.cutLineStyle);
  check('a negative margin falls back', poisoned.margin === 18, String(poisoned.margin));
  check('a non-boolean flag falls back', poisoned.autoFit === true);

  store.set('studiopress.bulkCertificates.settings', '{ not json');
  check('broken JSON reads as the defaults', readBulkSettings().preset === 2);

  // A store that throws on write must not throw into the dialog.
  globalThis.localStorage = {
    getItem: () => null,
    setItem: () => {
      throw new Error('quota');
    },
    removeItem: () => {},
  };
  let threw = false;
  try {
    writeBulkSettings({ preset: 4 });
  } catch {
    threw = true;
  }
  check('a full store does not throw out of the writer', threw === false);
  check('and reading a throwing store still answers', readBulkSettings().preset === 2);
}

/* ── 10-Up: the card grid, and the two × five imposition behind it ─────────────────── */

{
  const grid = presetGrid(10, true);
  check('10-up is a 2 × 5 grid', grid.cols === 2 && grid.rows === 5, `${grid.cols} × ${grid.rows}`);
  const { cellW, cellH } = sheetCells(850, 1100, 2, 5);
  check('10-up cells are half the sheet wide', Math.round(cellW) === 425, String(cellW));
  check('and a fifth of it tall', Math.round(cellH) === 220, String(cellH));
  check('ten cells fill the sheet exactly', Math.round(cellW * 2) === 850 && Math.round(cellH * 5) === 1100);

  // The brief names the cuts explicitly: one vertical midline, four horizontal dividers.
  const slots = imposeSheetForPage({
    sheetWidth: 850,
    sheetHeight: 1100,
    cols: 2,
    rows: 5,
    padding: 18,
    fitMode: 'fit',
    cutLineStyle: 'sheet-dividers',
    pageWidth: 425,
    pageHeight: 220,
  });
  const segments = cutLines(
    {
      sheetWidth: 850,
      sheetHeight: 1100,
      cols: 2,
      rows: 5,
      padding: 18,
      fitMode: 'fit',
      cutLineStyle: 'sheet-dividers',
      pageWidth: 425,
      pageHeight: 220,
    },
    slots
  );
  const vertical = segments.filter((seg) => seg.x1 === seg.x2).length;
  const horizontal = segments.filter((seg) => seg.y1 === seg.y2).length;
  check('10-up equal cuts draw one vertical midline', vertical === 1, String(vertical));
  check('10-up equal cuts draw four horizontal dividers', horizontal === 4, String(horizontal));
  check('10-Up forces portrait', presetPortrait(10) === true);
  check('10-up still defaults to sheet dividers', defaultCutLineStyle(10) === 'sheet-dividers');
}

/* ── copies: the arithmetic behind Repeat mode ─────────────────────────────────────── */

{
  check('one full sheet of 10-up is 10 copies', copiesToSheets(10, 10) === 1);
  check('20 copies at 10-up is two sheets', copiesToSheets(20, 10) === 2, String(copiesToSheets(20, 10)));
  check('50 copies at 10-up is five sheets', copiesToSheets(50, 10) === 5, String(copiesToSheets(50, 10)));
  check('11 copies at 10-up rounds up to two sheets', copiesToSheets(11, 10) === 2);
  check('one copy still prints one sheet', copiesToSheets(1, 8) === 1);
  check('zero copies never prints zero sheets', copiesToSheets(0, 4) === 1);
  check('the copies floor is 1', clampCopies(0) === MIN_COPIES);
  check('the copies ceiling is 500', clampCopies(9999) === MAX_COPIES);
  check('copies round down to whole items', clampCopies(7.8) === 7);
  check('a non-number reads as the floor', clampCopies(Number.NaN) === MIN_COPIES);
}

/* ── # Sequence: the number series ─────────────────────────────────────────────────── */

{
  const tickets = sequenceLabels({ start: 1, end: 20, prefix: 'TKT-', pad: 3 });
  check('a 1→20 series has twenty items', tickets.length === 20, String(tickets.length));
  check('it starts TKT-001', tickets[0] === 'TKT-001', tickets[0]);
  check('it ends TKT-020', tickets[19] === 'TKT-020', tickets[19]);

  const defaults = sequenceLabels({ start: 1, end: 50, prefix: 'TKT-', pad: 3 });
  check('the default 1→50 range is fifty items', defaults.length === 50);
  check('the preview tail is TKT-050', defaults[49] === 'TKT-050', defaults[49]);

  check('no padding prints a bare number', sequenceLabels({ start: 7, end: 7 })[0] === '7');
  check('2-digit padding is 01', sequenceLabels({ start: 1, end: 1, pad: 2 })[0] === '01');
  check('4-digit padding is 0001', sequenceLabels({ start: 1, end: 1, pad: 4 })[0] === '0001');
  check(
    'a prefix and suffix wrap the number',
    sequenceLabels({ start: 3, end: 3, prefix: 'No. ', suffix: ' /A', pad: 3 })[0] === 'No. 003 /A',
    sequenceLabels({ start: 3, end: 3, prefix: 'No. ', suffix: ' /A', pad: 3 })[0]
  );
  check('a number wider than the pad is not truncated', sequenceLabels({ start: 1000, end: 1000, pad: 2 })[0] === '1000');
  check('a descending range counts down', sequenceLabels({ start: 3, end: 1 }).join(',') === '3,2,1');
  check('padding applies to the absolute value', sequenceLabels({ start: -2, end: -2, pad: 3 })[0] === '-002');
}

/* ── the dialog's own wiring ──────────────────────────────────────────────────────── */

{
  const src = modalSource;
  check(
    'the dialog is titled Merge & Print',
    src.includes('Merge &amp; Print</h2>')
  );
  check('step 1 carries the exact subtitle', src.includes('Click any text on your design that changes per item, or skip straight to print copies.'));
  check('step 2 carries the exact subtitle', src.includes('Choose your sheet layout, paper size, fit, and cut lines, then print or save PDF.'));
  check('the sheet field reads Items per sheet', src.includes('<Field label="Items per sheet">'));
  check('no certificate-specific field label survives', !src.includes('Certificates per sheet'));
  check('the step-1 footer offers a skip', src.includes('Skip to Print Copies'));
  check('the skip is offered only when a merge is impossible', /fields\.length === 0 \|\| filledRows\.length === 0/.test(src));
  check('the sequence button is in the data header', src.includes('Sequence</button>') || /Sequence\s*<\/button>/.test(src));
  check('the sequence popover previews its output', src.includes('seqPreview'));
  check('ten-up sets portrait', /option\.value === 10\) setOrientation\('portrait'\)/.test(src));
  check('the copies control is hidden in merge mode', src.includes('{!unique && ('));
  check('copies clamp to the engine bounds', src.includes('max={MAX_COPIES}'));
  check('the copies control offers a full-sheet pill', src.includes('Fill 1 sheet'));
  check('10-up is one of the presets', /value: 10,/.test(src));
  check('the dialog accepts an initial step', src.includes('initialStep?: 1 | 2'));
  check('and honours a step-2 open request', src.includes("requested === 2"));

  const backstage = readFileSync(join(here, '..', 'src', 'components', 'modals', 'BackstageModal.tsx'), 'utf8');
  check('the File menu offers Print Sheets (N-Up)', backstage.includes('Print Sheets (N-Up)'));
  check('and asks the dialog for step 2', backstage.includes("detail: { step: 2 }"));

  const tools = readFileSync(join(here, '..', 'src', 'components', 'sidebar', 'SidebarTools.tsx'), 'utf8');
  check('the tools card is renamed', tools.includes('title="Merge & Print"'));
  check('and its subtitle names the new range', tools.includes('Lists, ticket numbers, 1–10 per sheet'));
  check('the card keeps its artwork', tools.includes('art="bulk-certificates"'));
}

/* ── the dialog fits a 125 % shell ────────────────────────────────────────────────── */

/**
 * At 125 % the shell sets `html { zoom: 1.25 }` and sizes `#root` to `100vw / 1.25`. Inside that, `vh` and `vw`
 * still measure the *window*, not the zoomed viewport — so `h-[90vh]` asked for 90 % of a box 1.25× larger than
 * the one the card was laid out in, and the footer went off the bottom edge with the Print and PDF buttons on it.
 *
 * The card is now sized by the inset instead: `inset-0` plus padding, `h-full`. Nothing here may go back to a
 * viewport unit, because the failure is silent at 100 % and only shows on the reviewer's monitor.
 */
{
  const card = /className="([^"]*max-w-\[1180px\][^"]*)"/.exec(modalSource)?.[1] ?? '';
  check('the dialog is sized from the window', card.includes('h-full'), card);
  check('and not from a viewport unit', !/\d+(vh|vw)/.test(card), card);
  check('the dialog keeps a sane ceiling on a tall monitor', card.includes('max-h-[860px]'));

  const overlay = /className="(fixed inset-0 z-\[120\][^"]*)"/.exec(modalSource)?.[1] ?? '';
  check('the overlay pads rather than centres into the edges', /\bp-3\b/.test(overlay) && /sm:p-6/.test(overlay), overlay);
}

if (failures) {
  console.log(`\nBulk fit & cuts: ${failures} of ${total} checks failed.`);
  process.exit(1);
}
console.log(`\nBulk fit & cuts: ${total} checks passed — equal fractions, three fit modes, edge-to-edge cuts.`);
