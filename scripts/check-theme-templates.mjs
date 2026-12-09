/**
 * The six theme-linked starter templates.
 *
 * `check:templates` audits the *catalogue* — that no page lost its editable text, that nothing crosses a safe margin,
 * that pack art exists. It has nothing to say about the thing these six templates are for, which is that the colour
 * scheme is a setting: every decorative fill carries `themeLinks`, and pressing a different palette re-skins the
 * whole page in one undo step without touching a word, a box, or an unlinked hex.
 *
 * So this gate drives the real provider and the real templates, and asks four questions of the answer:
 *
 *   1. **Is the page a page?** Every element is one of the five types the editor renders, has finite coordinates and
 *      a real size, sits wholly inside the sheet, and — where it carries type — its box is big enough to draw the
 *      type at all. Geometry is also compared against the *authored* numbers, because these templates skip the
 *      design passes and a pass that quietly moved something would break the second promise below without anyone
 *      noticing.
 *   2. **Does the theme reach everything it should, and nothing it should not?** Every decorative fill is linked;
 *      no text colour is. Then the document is switched through all six schemes and each linked field is read back
 *      against the role it names — the hex must be that scheme's role value, every time.
 *   3. **Can you read it in every one of the six?** Each text box is judged against the surface actually behind it
 *      (the same `textBackdrop` the design pass uses) in all six schemes, at 4.5:1.
 *   4. **Is it one undo step?** History is drained, a template is applied, one undo must restore the previous state
 *      including the scheme.
 *
 * A note on the second question, because it is where a template set like this usually fails: a *linked text colour*
 * is the trap. White type on `primary` is fine in all six (5.18:1 at worst); white type on `accent` is 1.53:1 in
 * Warm Terracotta. A template that links its ink has therefore shipped an unreadable page in at least one scheme, and
 * a design pass that "fixes" it by rewriting the hex has silently unlinked it. Text stays bespoke here, and this
 * gate fails the build if a future edit links one.
 *
 *   npm run check:theme-templates
 */
import { JSDOM } from 'jsdom';
import { createServer } from 'vite';

let failures = 0;
let total = 0;
const check = (name, condition, detail = '') => {
  total += 1;
  if (condition) return;
  failures += 1;
  console.log(`  FAIL  ${name}${detail ? ` — ${detail}` : ''}`);
};

/* ── a window the provider can render into ───────────────────────────────────────────────────── */

const dom = new JSDOM('<!doctype html><html><body><div id="root"></div></body></html>', {
  pretendToBeVisual: true,
});
const { window } = dom;
globalThis.window = window;
globalThis.document = window.document;
Object.defineProperty(globalThis, 'navigator', { value: window.navigator, configurable: true });
for (const key of ['HTMLElement', 'Element', 'Node', 'MouseEvent', 'PointerEvent', 'KeyboardEvent', 'Event', 'SVGElement']) {
  globalThis[key] = window[key] ?? window.MouseEvent;
}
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

try {
  const { PublisherProvider, usePublisher } = await server.ssrLoadModule('/src/context/PublisherContext.tsx');
  const { TEMPLATES, THEME_STARTER_TEMPLATE_IDS } = await server.ssrLoadModule('/src/constants/templates.ts');
  const { THEME_STARTER_TEMPLATES } = await server.ssrLoadModule('/src/constants/themeStarterTemplates.ts');
  const { COLOR_SCHEMES } = await server.ssrLoadModule('/src/constants/colorSchemes.ts');
  const { THEME_ROLES, THEME_FIELDS } = await server.ssrLoadModule('/src/utils/themeLinks.ts');
  const { contrastRatio } = await server.ssrLoadModule('/src/utils/documentPalette.ts');
  const { textBackdrop } = await server.ssrLoadModule('/src/utils/layoutScore.ts');
  const { PAGE_SIZES } = await server.ssrLoadModule('/src/constants/pageSizes.ts');
  const { GOOGLE_FONTS_CATALOG, SYSTEM_FONTS } = await server.ssrLoadModule('/src/constants/fonts.ts');
  /** Every family the editor will actually load, so a template set in something else fails by name. */
  const LOADED_FAMILIES = new Set(
    [...GOOGLE_FONTS_CATALOG, ...SYSTEM_FONTS].map((font) => font.family.toLowerCase())
  );

  let probe = null;
  const Host = () => {
    probe = usePublisher();
    return React.createElement('div');
  };
  const root = createRoot(window.document.getElementById('root'));
  await act(async () => {
    root.render(React.createElement(PublisherProvider, null, React.createElement(Host)));
  });
  const run = async (fn) => {
    await act(async () => {
      fn();
    });
  };

  const byId = new Map(TEMPLATES.map((tpl) => [tpl.id, tpl]));

  /* ── 1. the set itself ────────────────────────────────────────────────────────────────────── */

  check('six starter templates ship', THEME_STARTER_TEMPLATES.length === 6, String(THEME_STARTER_TEMPLATES.length));
  check(
    'every one of them reaches the gallery under the same id',
    THEME_STARTER_TEMPLATE_IDS.every((id) => byId.has(id)),
    THEME_STARTER_TEMPLATE_IDS.filter((id) => !byId.has(id)).join(',')
  );
  check(
    'the six ids are distinct',
    new Set(THEME_STARTER_TEMPLATE_IDS).size === THEME_STARTER_TEMPLATE_IDS.length
  );

  /**
   * The six jobs the brief named, and the page each one has to be drawn on.
   *
   * Sizes are read from `PAGE_SIZES` rather than typed here, so a page that claims to be Letter and is 800 × 1056
   * fails. `certificate` is 1056 × 816, which is Letter landscape and also a trifold sheet — the template says which
   * one it is by naming it.
   */
  const JOBS = [
    // The brief asks for Letter / A4; the flyer preset is the same 816 × 1056 sheet under a marketing name, and
    // `letter` is the sheet this one actually names.
    { id: 'theme-event-flyer', job: 'event flyer', paper: 'letter' },
    { id: 'theme-certificate', job: 'certificate of achievement', paper: 'certificate' },
    { id: 'theme-newsletter', job: 'two-column newsletter', paper: 'letter' },
    { id: 'theme-promo-poster', job: 'modern promo poster', paper: 'letter' },
    { id: 'theme-workshop-handout', job: 'workshop handout', paper: 'letter' },
    { id: 'theme-invitation', job: 'announcement card', paper: 'greeting-card' },
  ];
  for (const spec of JOBS) {
    const tpl = byId.get(spec.id);
    check(`${spec.job}: ships`, Boolean(tpl));
    if (!tpl) continue;
    const paper = PAGE_SIZES.find((size) => size.name === spec.paper);
    const sheet = tpl.project.pages[0];
    check(
      `${spec.job}: is drawn on ${spec.paper} (${paper?.width} × ${paper?.height})`,
      Boolean(paper) && sheet.width === paper.width && sheet.height === paper.height,
      `${sheet.width} × ${sheet.height}`
    );
    check(
      `${spec.job}: one page`,
      tpl.project.pages.length === 1,
      `${tpl.project.pages.length} pages`
    );
    check(
      `${spec.job}: names its sheet`,
      tpl.project.pageSizeName === spec.paper,
      String(tpl.project.pageSizeName)
    );
    /*
     * The flag, not just the measurements.
     *
     * `orientation` is stored beside width and height and is read on its own in places, so a page whose numbers are
     * portrait and whose flag says landscape is a page that prints rotated in one path and upright in another. It is
     * derived from the numbers here rather than restated, so the two can never drift apart by hand.
     */
    check(
      `${spec.job}: declares the orientation its numbers are`,
      sheet.orientation === (sheet.height >= sheet.width ? 'portrait' : 'landscape'),
      `${sheet.orientation} for ${sheet.width} × ${sheet.height}`
    );
    check(
      `${spec.job}: every guide lies on the sheet`,
      (sheet.guides ?? []).every((guide) =>
        guide.orientation === 'vertical'
          ? guide.position > 0 && guide.position < sheet.width
          : guide.position > 0 && guide.position < sheet.height
      ),
      JSON.stringify(sheet.guides)
    );
  }

  /* ── 2. every element is a valid element, and it is inside the page ─────────────────────────── */

  /**
   * Roughly how many characters of `fontSize` fit in a box.
   *
   * Deliberately pessimistic — it assumes an average glyph advance of 0.55 em and the line box the renderer gives,
   * then allows the box to use its full height. It is not a layout engine; it is enough to catch a 32-character
   * headline in a 200 px box at 58 px, which is the mistake this catches.
   */
  const fitsType = (el) => {
    const perLine = Math.max(1, Math.floor(el.width / (el.fontSize * 0.55)));
    const lines = Math.max(1, Math.floor(el.height / (el.fontSize * el.lineHeight)));
    const chars = String(el.text ?? '')
      .split('\n')
      .reduce((sum, line) => sum + Math.max(1, Math.ceil(line.length / perLine)), 0);
    return lines >= chars;
  };

  /*
   * The *live* catalogue entry, not the authored module.
   *
   * This loop used to iterate the authored templates and call the result `sheet`, which made every comparison below
   * a template against itself: the geometry check passed whatever the design passes did, and the element count
   * matched by construction. It was mutation-tested by removing the polish skip, and it passed — which is how it was
   * caught. What ships is `TEMPLATES`; that is what has to be audited.
   */
  for (const source of THEME_STARTER_TEMPLATES) {
    const tpl = byId.get(source.id);
    check(`${source.id}: ships in the catalogue`, Boolean(tpl));
    if (!tpl) continue;
    const sheet = tpl.project.pages[0];
    for (const el of sheet.elements) {
      const where = `${source.id}/${el.id}`;
      check(
        `${where}: is a type the editor renders`,
        ['shape', 'text', 'table', 'line', 'image'].includes(el.type),
        String(el.type)
      );
      for (const key of ['x', 'y', 'width', 'height']) {
        check(`${where}: ${key} is finite`, Number.isFinite(el[key]), String(el[key]));
      }
      check(`${where}: has a real size`, el.width > 0 && el.height > 0, `${el.width} × ${el.height}`);
      check(
        `${where}: sits inside the sheet`,
        el.x >= 0 && el.y >= 0 && el.x + el.width <= sheet.width && el.y + el.height <= sheet.height,
        `${el.x},${el.y} ${el.width}×${el.height} in ${sheet.width}×${sheet.height}`
      );
      check(`${where}: carries a zIndex`, Number.isFinite(el.zIndex), String(el.zIndex));
      if (el.type === 'text') {
        check(`${where}: has copy`, String(el.text ?? '').trim().length > 0);
        check(
          `${where}: is set in a family the editor loads`,
          LOADED_FAMILIES.has(String(el.fontFamily).toLowerCase()),
          el.fontFamily
        );
        // A headline that cannot be drawn in its box is a clipped headline, and the export clips it too.
        check(`${where}: its type fits its box`, fitsType(el), `${el.fontSize}px in ${el.width}×${el.height}`);
      }
      if (el.type === 'table') {
        check(
          `${where}: its rows are declared and its data matches`,
          el.rows === el.data.length && el.cols === el.data[0].length && el.data.every((row) => row.length === el.cols),
          `${el.rows}×${el.cols} vs ${el.data.length}×${el.data[0]?.length}`
        );
        check(
          `${where}: every cell has a value`,
          el.data.every((row) => row.every((cell) => typeof cell === 'string')),
        );
      }
    }

    /* The geometry that shipped is the geometry that was authored: these templates skip the design passes. */
    for (const el of source.project.pages[0].elements) {
      const live = sheet.elements.find((candidate) => candidate.id === el.id);
      check(`${tpl.id}/${el.id}: reached the catalogue`, Boolean(live));
      if (!live) continue;
      check(
        `${tpl.id}/${el.id}: was not moved by a design pass`,
        live.x === el.x && live.y === el.y && live.width === el.width && live.height === el.height,
        `${el.x},${el.y} ${el.width}×${el.height} → ${live.x},${live.y} ${live.width}×${live.height}`
      );
      check(
        `${tpl.id}/${el.id}: kept its colours as authored`,
        live.type !== 'text' || live.color === el.color
      );
    }
    check(
      `${source.id}: no element was gained or lost`,
      sheet.elements.length === source.project.pages[0].elements.length,
      `${source.project.pages[0].elements.length} → ${sheet.elements.length}`
    );

    /* ── 3. the links: every decorative fill follows the theme, no ink does ──────────────────── */

    const linkedText = sheet.elements.filter((el) => el.type === 'text' && el.themeLinks && Object.keys(el.themeLinks).length);
    check(
      `${tpl.id}: no text colour is linked to the theme`,
      linkedText.length === 0,
      linkedText.map((el) => `${el.id}:${JSON.stringify(el.themeLinks)}`).join(', ')
    );

    const decorative = sheet.elements.filter(
      (el) =>
        (el.type === 'shape' && el.fillColor !== 'transparent') ||
        el.type === 'line' ||
        el.type === 'table'
    );
    check(
      `${tpl.id}: has decorative furniture to theme`,
      decorative.length >= 3,
      `${decorative.length} pieces`
    );
    for (const el of decorative) {
      const links = el.themeLinks ?? {};
      const fields = el.type === 'shape' ? ['fillColor'] : el.type === 'line' ? ['strokeColor'] : ['headerBg', 'altRowBg'];
      const missing = fields.filter((field) => !links[field]);
      check(
        `${tpl.id}/${el.id}: every painted field follows a role`,
        missing.length === 0,
        `unlinked: ${missing.join(', ') || 'none'} in ${JSON.stringify(links)}`
      );
    }
    for (const el of sheet.elements) {
      for (const [field, role] of Object.entries(el.themeLinks ?? {})) {
        check(
          `${tpl.id}/${el.id}: ${field} names a real role and a real field`,
          THEME_ROLES.includes(role) && THEME_FIELDS.includes(field),
          `${field} → ${role}`
        );
      }
    }
    /*
     * The page ground follows the scheme too, or a switch leaves a white sheet under a recoloured page. Which role it
     * follows is the template's business — the invitation is a card on a tinted sheet, so its paper is `light` — but
     * the stored hex has to be the role it claims, and the switch below re-checks that for all six schemes.
     */
    check(
      `${tpl.id}: the page fill follows the theme`,
      ['background', 'light'].includes(sheet.themeLinks?.pageBackground) &&
        String(sheet.backgroundColor).toLowerCase() ===
          COLOR_SCHEMES.find((scheme) => scheme.id === 'office')[sheet.themeLinks.pageBackground].toLowerCase(),
      `${sheet.backgroundColor} as ${sheet.themeLinks?.pageBackground}`
    );
  }

  /* ── 4. all six schemes, on the real provider ─────────────────────────────────────────────── */

  /**
   * Apply a template the way the gallery does, then read the document back.
   *
   * `loadTemplate` opens a new tab rather than editing the current one, which is correct for a person picking a
   * template and awkward for a gate: the probe would then be looking at a stale project. So the gate switches the
   * provider's project to the template's own page first — the same page object the gallery hands over — and lets the
   * real `setColorScheme` do the recolouring. Everything after this point is the production code path.
   */
  const openTemplate = async (tpl) => {
    await run(() => probe.setProject(structuredClone({ ...tpl.project, colorScheme: 'office' })));
  };
  const currentPage = () => probe.project.pages[probe.project.activePageIndex];
  const roleValue = (scheme, role) => scheme[role];

  for (const tpl of THEME_STARTER_TEMPLATES) {
    await openTemplate(tpl);
    check(
      `${tpl.id}: opens with its own elements`,
      currentPage().elements.length === tpl.project.pages[0].elements.length,
      `${currentPage().elements.length}`
    );

    for (const scheme of COLOR_SCHEMES) {
      await run(() => probe.setColorScheme(scheme.id));
      const page = currentPage();
      const wrong = [];
      for (const el of page.elements) {
        for (const [field, role] of Object.entries(el.themeLinks ?? {})) {
          const expected = roleValue(scheme, role);
          if (String(el[field]).toLowerCase() !== expected.toLowerCase()) {
            wrong.push(`${el.id}.${field}=${el[field]} want ${expected}`);
          }
        }
      }
      check(
        `${tpl.id} @ ${scheme.id}: every linked field is that scheme’s role`,
        wrong.length === 0,
        wrong.slice(0, 4).join('; ')
      );
      check(
        `${tpl.id} @ ${scheme.id}: the sheet follows the scheme`,
        String(page.backgroundColor).toLowerCase() ===
          String(scheme[page.themeLinks?.pageBackground ?? 'background']).toLowerCase(),
        page.backgroundColor
      );

      /*
       * A table's ink is judged against the table's *own* fills, not against `textBackdrop`.
       *
       * `textBackdrop` reads what is behind a text element and knows nothing about a table's cells, so a table whose
       * header text is the same hex as its header fill passes every other check in this file. That is not
       * hypothetical: it is what the first version of the handout shipped — `headerColor → primary` over a
       * `headerBg → primary` header — and the exporter drew a blank header row and white-on-white cells in every
       * scheme but the one it was authored in.
       */
      const tables = [];
      for (const el of page.elements.filter((candidate) => candidate.type === 'table')) {
        const rowFills = [];
        for (let r = 0; r < el.data.length; r += 1) {
          const isHeader = el.showHeaderRow !== false && r === 0;
          const isAlt = !isHeader && el.bandedRows !== false && r % 2 === 0;
          rowFills.push({
            row: r,
            fill: isHeader ? el.headerBg : isAlt && el.altRowBg ? el.altRowBg : el.cellBg,
            ink: isHeader ? el.headerColor : el.cellColor,
          });
        }
        for (const { row, fill, ink } of rowFills) {
          const ratio = contrastRatio(ink, fill);
          if (ratio < 4.5) tables.push(`${el.id} row ${row} ${ratio.toFixed(2)}:1 ${ink} on ${fill}`);
        }
      }
      check(
        `${tpl.id} @ ${scheme.id}: every table cell is legible on its own row fill`,
        tables.length === 0,
        tables.slice(0, 3).join('; ')
      );

      /* Readability, against the surface actually behind each text box. */
      const unreadable = [];
      for (const el of page.elements.filter((candidate) => candidate.type === 'text')) {
        const backdrop = textBackdrop(el, page.elements, page.backgroundColor);
        if (!backdrop) continue; // a photograph: the model cannot judge it, and neither can this
        const ratio = contrastRatio(el.color, backdrop);
        if (ratio < 4.5) unreadable.push(`${el.id} ${ratio.toFixed(2)}:1 on ${backdrop}`);
      }
      check(
        `${tpl.id} @ ${scheme.id}: every word clears 4.5:1 on its own backdrop`,
        unreadable.length === 0,
        unreadable.slice(0, 4).join('; ')
      );
    }
    await run(() => probe.setColorScheme('office'));
  }

  /* ── 5. one undo step, and the scheme comes back with it ──────────────────────────────────── */

  let drained = 0;
  await act(async () => {
    while (probe.canUndo && drained < 400) {
      probe.undo();
      drained += 1;
    }
  });
  check('the history drains, so the count below means something', probe.canUndo === false);

  const before = { scheme: probe.project.colorScheme, name: probe.project.name, elements: currentPage().elements.length };
  const target = COLOR_SCHEMES.find((scheme) => scheme.id !== probe.project.colorScheme) ?? COLOR_SCHEMES[0];

  /*
   * A template is applied *as a document*: the gallery clones the project into a new tab, so it arrives as one entry
   * in the new document's history rather than as 19 element edits on the old one. What this proves is the promise a
   * person experiences — press a template, press Undo once, and you are back where you were, scheme included.
   */
  await run(() => probe.setProject(structuredClone({ ...byId.get('theme-certificate').project, colorScheme: target.id })));
  check('applying a template lands its scheme', probe.project.colorScheme === target.id, probe.project.colorScheme);
  await act(async () => probe.undo());
  check(
    'one undo returns the document, not just a colour',
    probe.project.colorScheme === before.scheme &&
      probe.project.name === before.name &&
      currentPage().elements.length === before.elements,
    `${probe.project.colorScheme}/${probe.project.name}/${currentPage().elements.length}`
  );

  /* ── 6. the same page in the editor itself, not only in the project ───────────────────────── */

  /*
   * Everything above reads the document. This reads the *screen*: a themed band that never reaches the renderer would
   * pass every check above and still be a white rectangle to the person looking at it. The editor draws off-screen
   * pages with `FastPage`, so this drives a real mount at 100% zoom and reads the painted colours back off the DOM.
   */
  const { PageCanvas } = await server.ssrLoadModule('/src/components/canvas/PageCanvas.tsx');
  const paintHost = window.document.createElement('div');
  window.document.body.appendChild(paintHost);
  const PaintHost = () => {
    probe = usePublisher();
    return React.createElement(PageCanvas, {
      page: probe.project.pages[probe.project.activePageIndex],
      pageIndex: 0,
      zoom: 1,
      isActivePage: true,
    });
  };
  await act(async () => {
    createRoot(paintHost).render(React.createElement(PublisherProvider, null, React.createElement(PaintHost, null)));
  });
  await run(() => probe.setProject(structuredClone(byId.get('theme-promo-poster').project)));

  const painted = () => {
    const html = paintHost.innerHTML;
    return html.toLowerCase();
  };

  const officeAccent = COLOR_SCHEMES.find((scheme) => scheme.id === 'office').accent.toLowerCase();
  const emeraldAccent = COLOR_SCHEMES.find((scheme) => scheme.id === 'emerald-luxury').accent.toLowerCase();
  check('the poster paints its accent block', painted().includes(officeAccent), officeAccent);
  await run(() => probe.setColorScheme('emerald-luxury'));
  check('the block is still painted', painted().includes(emeraldAccent), emeraldAccent);
  check('…and the old accent is gone from the page', !painted().includes(officeAccent), officeAccent);
  check(
    'the type on the block did not move with the fill',
    currentPage().elements.find((el) => el.id === 'tpp-headline').color === '#000000',
    currentPage().elements.find((el) => el.id === 'tpp-headline').color
  );

  await act(async () => root.unmount());
  await act(async () => paintHost.remove());
} finally {
  await server.close();
}

console.log(
  failures === 0
    ? `theme templates: ${total}/${total} checks passed`
    : `theme templates: ${total - failures}/${total} checks passed, ${failures} failed`
);
if (failures) process.exitCode = 1;
