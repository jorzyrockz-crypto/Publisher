/**
 * Render a catalogue page to a PNG through the *shipping exporter*, offline.
 *
 *   npm run preview:page -- poster-eco-champions /tmp/eco.png 820
 *   npm run preview:page -- champs-tarpapel-3x2 /tmp/champs-banner.png 1100
 */
import { GlobalFonts, Image, Path2D, createCanvas } from '@napi-rs/canvas';
import { existsSync, mkdirSync, readdirSync, writeFileSync } from 'node:fs';
import { createServer } from 'vite';

const ASSET_ROOT = new URL('../public/', import.meta.url).pathname;
const FONT_ROOT = `${ASSET_ROOT}fonts`;

/*
 * Every face the catalogue self-hosts, registered under its proper family name. Both the layout
 * engine and the exporter measure through canvas, so a family missing here is measured and painted
 * in a fallback — silently, and with different widths than the poster actually has.
 */
const faces = new Set();
if (existsSync(FONT_ROOT)) {
  for (const dir of readdirSync(FONT_ROOT, { withFileTypes: true })) {
    if (!dir.isDirectory()) continue;
    const family = dir.name
      .split('-')
      .map((part) => (/^\d+$/.test(part) ? part : part[0].toUpperCase() + part.slice(1)))
      .join(' ');
    for (const weight of [400, 600, 700, 800, 900]) {
      const file = `${FONT_ROOT}/${dir.name}/${dir.name}-latin-${weight}-normal.woff2`;
      if (!existsSync(file)) continue;
      try {
        GlobalFonts.registerFromPath(file, family);
        faces.add(family);
      } catch {
        /* One unreadable file must not cost the other sixty faces. */
      }
    }
  }
}

/*
 * The browser this exporter expects, in the smallest form that runs.
 *
 * `renderPageModelToCanvas` is written for a browser: it creates canvases, builds `Path2D`s, reads
 * data-URI images and sets `img.src` to a *URL*. @napi-rs/canvas gives us the first three; for the
 * fourth, `Image.src` accepts raw bytes, so the shim turns a URL into the bytes the app server would
 * have served — which is why `public/` is the asset root here.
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

/**
 * `./templates/x.jpg` → the absolute path the app server would have served.
 *
 * The exporter loads pictures with `loadImage(src)`, which reads a path straight off disk when one
 * exists and otherwise treats the string as a remote URL — so an absolute path is the whole shim,
 * and a genuinely missing asset stays missing here instead of being silently skipped.
 */
function resolveAsset(src) {
  if (typeof src !== 'string' || !src) return src;
  if (src.startsWith('data:') || src.startsWith('blob:') || /^(https?:)?\/\//.test(src)) return src;
  const path = `${ASSET_ROOT}${src.replace(/^(\.?\/)+/, '')}`;
  if (existsSync(path)) return path;
  console.log('⚠ missing asset', src);
  return src;
}

const [which, out, widthArg] = process.argv.slice(2);
if (!which || !out) {
  console.error('usage: npm run preview:page -- <template-id> <out.png> [width] [--guides]');
  process.exit(2);
}
const drawGuides = process.argv.includes('--guides');
const width = Number(widthArg ?? 1100);

const server = await createServer({
  server: { middlewareMode: true, hmr: false },
  appType: 'custom',
  logLevel: 'error',
});
try {
  const { TEMPLATES } = await server.ssrLoadModule('/src/constants/templates.ts');
  const { renderPageModelToCanvas } = await server.ssrLoadModule('/src/utils/canvasRenderer.ts');

  const tpl = TEMPLATES.find((entry) => entry.id === which);
  if (!tpl) throw new Error(`no template ${which}`);
  const page = tpl.project.pages[0];

  /*
   * Pictures are pointed at their real files before painting. Only the copy is touched — the
   * catalogue keeps its portable `./templates/…` sources.
   */
  const renderable = {
    ...page,
    elements: page.elements.map((el) => (el.type === 'image' ? { ...el, src: resolveAsset(el.src) } : el)),
  };

  const scale = width / page.width;
  const canvas = await renderPageModelToCanvas(renderable, scale);

  if (drawGuides && (page.guides ?? []).length) {
    /*
     * Seam guides belong in the editor and never in the artwork, so the exporter does not draw them
     * and neither does this by default. `--guides` is the editor's view, for a reviewer checking what
     * the guillotine will do to the composition.
     */
    const ctx = canvas.getContext('2d');
    ctx.save();
    ctx.strokeStyle = 'rgba(220,38,38,0.6)';
    ctx.setLineDash([6, 6]);
    ctx.lineWidth = 1;
    for (const guide of page.guides) {
      ctx.beginPath();
      if (guide.orientation === 'vertical') {
        ctx.moveTo(guide.position * scale, 0);
        ctx.lineTo(guide.position * scale, canvas.height);
      } else {
        ctx.moveTo(0, guide.position * scale);
        ctx.lineTo(canvas.width, guide.position * scale);
      }
      ctx.stroke();
    }
    ctx.restore();
  }

  mkdirSync(out.replace(/\/[^/]+$/, '') || '.', { recursive: true });
  writeFileSync(out, canvas.toBuffer('image/png'));

  /*
   * Which families this preview drew in a fallback. The export path is the real one, so this is also
   * the list of faces a print would miss on a machine that has not downloaded them — the gate that
   * matters is `check:wordart`, which asserts every style face is in `public/fonts`.
   */
  const used = new Set(
    page.elements.filter((el) => el.type === 'text').map((el) => el.fontFamily).filter(Boolean)
  );
  const remote = [...used].filter((family) => !faces.has(family) && !GlobalFonts.has(family));
  console.log(`wrote ${out} ${canvas.width}×${canvas.height} — ${page.elements.length} elements`);
  if (remote.length) {
    console.log(
      `\n· ${remote.join(', ')} ${remote.length === 1 ? 'is a system face' : 'are system faces'} — ` +
        'drawn by the host machine, so these widths are only as shipped on a machine with them.'
    );
  }
} finally {
  await server.close();
}
