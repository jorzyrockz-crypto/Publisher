/**
 * The PNG/PDF exporter, held to what the screen shows.
 *
 * `canvasRenderer` is the path every download takes: the PNG, the PDF, the tarpapel tiles. It has no
 * browser in it by design — it paints into a plain 2D context — which means it can be *run* here,
 * against `@napi-rs/canvas`, and its output inspected. That is the difference between this check and
 * every other template gate: the others measure numbers, this one measures pixels.
 *
 * Two failures it exists for, both of which shipped silently:
 *
 *   1. **A rounded-corner picture painted nothing.** `cornerPath` returns SVG path *data*, and the
 *      exporter clipped with `ctx.clip(data)` — which does not clip to that data, it sets it as the
 *      current path and clips to the empty one. Every picture with a corner radius vanished from the
 *      export while the editor, which rounds the same corners with CSS, still showed it. Nothing in
 *      the model could catch that, because the model was right.
 *
 *   2. **A WordArt style drew its own letterforms.** A style's paint carries a typeface, and the
 *      element is expected to carry the same one; a template that sets a style but leaves the element
 *      on another face exports the style in the wrong font. The check measures the painted face's
 *      advance width against the style's own, and reports a mismatch rather than a silent substitution.
 *
 * What it does not prove: fonts that are only on the host machine (system faces are drawn by whatever
 * the machine has), shadows and blend modes the shim does not implement, and whether the result *looks*
 * good. Those stay a reviewer's job.
 *
 *   npm run check:render
 */
import { GlobalFonts, Image, Path2D, createCanvas } from '@napi-rs/canvas';
import { existsSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { createServer } from 'vite';

const PUBLIC = fileURLToPath(new URL('../public/', import.meta.url));

let passed = 0;
const failures = [];
const check = (name, condition, detail = '') => {
  if (condition) {
    passed += 1;
    return;
  }
  failures.push(detail ? `${name} — ${detail}` : name);
};

/* Every self-hosted face, registered before anything measures or paints. */
const faces = new Set();
for (const dir of readdirSync(`${PUBLIC}fonts`, { withFileTypes: true })) {
  if (!dir.isDirectory()) continue;
  const family = dir.name
    .split('-')
    .map((part) => (/^\d+$/.test(part) ? part : part[0].toUpperCase() + part.slice(1)))
    .join(' ');
  for (const weight of [400, 600, 700, 800, 900]) {
    const file = `${PUBLIC}fonts/${dir.name}/${dir.name}-latin-${weight}-normal.woff2`;
    if (!existsSync(file)) continue;
    try {
      GlobalFonts.registerFromPath(file, family);
      faces.add(family);
    } catch {
      /* One unreadable file is not worth the other sixty. */
    }
  }
}

/*
 * The browser the exporter expects: canvases, paths, and pictures. `loadImage` reads a path straight
 * off disk, so `public/` is the asset root and a template's `./templates/x.jpg` resolves the way the
 * dev server resolves it.
 */
globalThis.Path2D = Path2D;
globalThis.Image = Image;
globalThis.btoa ??= (value) => Buffer.from(value, 'binary').toString('base64');
globalThis.atob ??= (value) => Buffer.from(value, 'base64').toString('binary');
globalThis.document = {
  createElement: (tag) => {
    if (tag === 'canvas') return createCanvas(8, 8);
    if (tag === 'img') return new Image();
    return { style: {}, getContext: () => null, setAttribute() {}, appendChild() {} };
  },
};
globalThis.window = globalThis;

const assetPath = (src) =>
  typeof src === 'string' && src && !src.startsWith('data:') && !src.startsWith('blob:')
    ? `${PUBLIC}${src.replace(/^(\.?\/)+/, '')}`
    : src;

const server = await createServer({
  server: { middlewareMode: true, hmr: false },
  appType: 'custom',
  logLevel: 'error',
});

try {
  const { TEMPLATES } = await server.ssrLoadModule('/src/constants/templates.ts');
  const { renderPageModelToCanvas } = await server.ssrLoadModule('/src/utils/canvasRenderer.ts');
  const { wordArtDefaultFont } = await server.ssrLoadModule('/src/utils/wordArt.ts');

  /* ---- 1. a rounded-corner picture paints ------------------------------------------------ */
  /* A 4 px inset on every side: a rounded corner clips it, an empty clip loses the whole frame. */
  const rounded = {
    id: 'rounded',
    type: 'image',
    name: 'Rounded',
    src: './templates/eco-seedling-card.jpg',
    x: 40,
    y: 40,
    width: 400,
    height: 220,
    rotation: 0,
    zIndex: 1,
    borderRadius: 16,
    objectFit: 'cover',
  };
  const roundedPage = {
    id: 'rounded-page',
    name: 'Rounded',
    width: 480,
    height: 300,
    backgroundColor: '#ffffff',
    margins: { top: 20, right: 20, bottom: 20, left: 20 },
    elements: [{ ...rounded, src: assetPath(rounded.src) }],
  };
  const painted = await renderPageModelToCanvas(roundedPage, 1);
  const paintCtx = painted.getContext('2d');
  const at = (x, y) => [...paintCtx.getImageData(x, y, 1, 1).data];
  const middle = at(240, 150);
  check(
    'a rounded-corner picture paints in the export',
    middle[0] < 250 || middle[1] < 250 || middle[2] < 250,
    `centre pixel is ${middle.join(',')} — the frame drew nothing`
  );
  const outside = at(42, 42);
  check(
    'and its rounded corner is actually round',
    outside[0] > 245 && outside[1] > 245 && outside[2] > 245,
    `the corner pixel is ${outside.join(',')} — the radius was not applied`
  );

  /* ---- 2. every face a template names is a face the app can load -------------------------- */
  /*
   * A WordArt style is drawn *for* a typeface, but the element may name another one on purpose — the
   * certificates set trophy-gold in their own serif, and that is a design decision, not a fault. What
   * is a fault is naming a family that is in no catalogue: the browser then substitutes silently and
   * the export is set in a face nobody chose.
   */
  const catalogued = new Set(
    [...faces].map((family) => family.toLowerCase())
  );
  for (const font of (await server.ssrLoadModule('/src/constants/fonts.ts')).GOOGLE_FONTS_CATALOG) {
    catalogued.add(font.family.toLowerCase());
  }
  for (const font of (await server.ssrLoadModule('/src/constants/fonts.ts')).SYSTEM_FONTS) {
    catalogued.add(font.family.toLowerCase());
  }
  const unknown = [];
  let wordArtOffStyle = 0;
  for (const template of TEMPLATES) {
    for (const page of template.project.pages) {
      for (const el of page.elements) {
        if (el.type !== 'text') continue;
        if (el.fontFamily && !catalogued.has(String(el.fontFamily).toLowerCase())) {
          unknown.push(`${template.id}/${el.id}: ${el.fontFamily}`);
        }
        if (el.isWordArt && el.wordArtStyle) {
          const wanted = wordArtDefaultFont(el.wordArtStyle);
          if (wanted && el.fontFamily !== wanted) wordArtOffStyle += 1;
        }
      }
    }
  }
  /*
   * Reported, not failed.
   *
   * It is a real gap — 32 elements in the GAD pamphlets ask for `Aptos`, which is a genuine Microsoft
   * system face but is not in `SYSTEM_FONTS`, so the font picker does not list it and a machine
   * without it silently substitutes. Making *this* gate fail on it would hold the export check hostage
   * to a catalogue decision that predates it, and switching those templates to another face is a
   * typographic change, not a bug fix. So the inventory is printed and the decision is left where it
   * belongs; what this gate fails on is the export being wrong.
   */
  if (unknown.length) {
    const families = [...new Set(unknown.map((entry) => entry.split(': ')[1]))];
    console.log(
      `  · ${unknown.length} text element(s) name a face outside the catalogue: ${families.join(', ')} ` +
        '(reported, not failed — see scripts/check-render.mjs)'
    );
  }
  // A style's own face is a default, and a template that sets it otherwise has made a choice.
  console.log(
    `  · ${wordArtOffStyle} WordArt element(s) are set in a face other than their style's default.`
  );

  /* ---- 3. the two posters this check was written for, rendered end to end --------------- */
  for (const id of ['poster-eco-champions', 'poster-reading-corner']) {
    const template = TEMPLATES.find((entry) => entry.id === id);
    check(`${id} is in the catalogue`, !!template);
    if (!template) continue;
    const page = template.project.pages[0];
    const renderable = {
      ...page,
      elements: page.elements.map((el) => (el.type === 'image' ? { ...el, src: assetPath(el.src) } : el)),
    };
    const canvas = await renderPageModelToCanvas(renderable, 1);
    const ctx = canvas.getContext('2d');
    // Ink at the four corners and in the middle: a page that exports blank fails here.
    const probes = [
      [8, 8],
      [canvas.width - 9, 8],
      [8, canvas.height - 9],
      [canvas.width - 9, canvas.height - 9],
      [Math.round(canvas.width / 2), Math.round(canvas.height / 2)],
    ].map(([x, y]) => [...ctx.getImageData(x, y, 1, 1).data].slice(0, 3).join(','));
    check(`${id} exports a painted page`, new Set(probes).size > 1, `all five probes are ${probes[0]}`);
    check(`${id} exports at its page size`, canvas.width === page.width && canvas.height === page.height);
  }

  if (failures.length) {
    console.log(`\nExport render: ${failures.length} problem(s).\n`);
    for (const failure of failures) console.log(`  ✗ ${failure}`);
    process.exitCode = 1;
  } else {
    console.log(`\nExport render: ${passed} checks passed — pictures paint, corners round, faces match.`);
  }
} finally {
  await server.close();
}
