/**
 * Preview a registered catalogue page as a PNG, at canvas scale, before it is committed.
 *
 * No built-in tarpapel poster IDs are currently registered. Once replacements are supplied, pass a new
 * catalogue ID to `npm run tarpapel:preview -- TEMPLATE_ID /tmp/tarpapel.png 1100`.
 *
 * Not a gate: a second pair of eyes. The gates assert geometry and assets; whether a poster *reads*
 * is the thing they cannot measure, so every layout change should end with this picture on screen.
 *
 * It is a best-effort approximation of the browser renderer, not a copy of it: solid and gradient
 * fills, corner radii and strokes, contain-fit images, and word art as its gradient fill inside a
 * white die-cut. Enough to judge hierarchy, balance, contrast and crowding — not to judge shadows,
 * extrusions or arcs, which it does not paint.
 *
 * **Positions come from the app's own layout engine.** `layoutText` and `runBaseline` are imported,
 * not re-implemented: they are the functions the DOM renderer and the PDF exporter both use, so the
 * line boxes, the centred runs and the baseline in this picture are the ones the document has. An
 * earlier version centred each line by its measured width and put the baseline three quarters down
 * an em box, which is off by tens of pixels on a 620 pt title — enough to make a correct lockup look
 * like it had a gap under it. A preview that places glyphs its own way is a preview of a poster that
 * does not exist.
 *
 * **The face is the element's, and that matters more than it looks.** A word-art style paints a
 * gradient and a rim; it does not choose the letters. The renderer sets `fontFamily` from the
 * element (`cssFontFamily(element.fontFamily)`), which is why picking a style writes the style's own
 * face onto the element — and why measuring a title in a *different* face is measuring a different
 * poster. The display faces (Bungee, Lilita One, Bangers, Chewy) come from Google Fonts in the app
 * and are not in `public/fonts`, so this registers whatever it can find and says so, loudly, when a
 * face it needs is missing. A preview set in a fallback is a preview of a poster that does not exist.
 */
import { GlobalFonts, createCanvas, loadImage } from '@napi-rs/canvas';
import { writeFileSync } from 'node:fs';
import { createServer } from 'vite';

const FONT_FILES = [
  ['public/fonts/fredoka/fredoka-latin-700-normal.woff2', 'Fredoka'],
  ['public/fonts/fredoka/fredoka-latin-600-normal.woff2', 'Fredoka'],
  ['public/fonts/fredoka/fredoka-latin-400-normal.woff2', 'Fredoka'],
  ['public/fonts/plus-jakarta-sans/plus-jakarta-sans-latin-800-normal.woff2', 'Plus Jakarta Sans'],
  ['public/fonts/plus-jakarta-sans/plus-jakarta-sans-latin-700-normal.woff2', 'Plus Jakarta Sans'],
  ['public/fonts/plus-jakarta-sans/plus-jakarta-sans-latin-600-normal.woff2', 'Plus Jakarta Sans'],
  ['public/fonts/baloo-2/baloo-2-latin-800-normal.woff2', 'Baloo 2'],
  ['public/fonts/montserrat/montserrat-latin-800-normal.woff2', 'Montserrat'],
  ['public/fonts/playfair-display/playfair-display-latin-800-normal.woff2', 'Playfair Display'],
  ['public/fonts/nunito/nunito-latin-800-normal.woff2', 'Nunito'],
  ['public/fonts/inter/inter-latin-800-normal.woff2', 'Inter'],
  ['public/fonts/kaushan-script/kaushan-script-latin-400-normal.woff2', 'Kaushan Script'],
  ['public/fonts/bungee/bungee-latin-400-normal.woff2', 'Bungee'],
  ['public/fonts/lilita-one/lilita-one-latin-400-normal.woff2', 'Lilita One'],
  ['public/fonts/bangers/bangers-latin-400-normal.woff2', 'Bangers'],
  ['public/fonts/lora/lora-latin-700-normal.woff2', 'Lora'],
  ['public/fonts/lora/lora-latin-400-normal.woff2', 'Lora'],
  ['public/fonts/lato/lato-latin-700-normal.woff2', 'Lato'],
  ['public/fonts/lato/lato-latin-400-normal.woff2', 'Lato'],
  ['public/fonts/chewy/chewy-latin-400-normal.woff2', 'Chewy'],
  ['public/fonts/pacifico/pacifico-latin-400-normal.woff2', 'Pacifico'],
  ['public/fonts/patrick-hand/patrick-hand-latin-400-normal.woff2', 'Patrick Hand'],
];
const haveFaces = new Set();
for (const [path, family] of FONT_FILES) {
  try {
    GlobalFonts.registerFromPath(path, family);
    haveFaces.add(family);
  } catch {
    /* A missing weight is fine; a missing family is reported below. */
  }
}
/**
 * Families the app can name that this sandbox cannot draw.
 *
 * Empty, and meant to stay that way: every face a WordArt style can ask for now ships in
 * `public/fonts`, so a missing one means the preview is about to show a poster that does not exist —
 * which is exactly when it should say so. The set stays as the place to declare an exception if a
 * face is ever fetched again.
 */
const REMOTE_FACES = new Set();

/*
 * The layout engine measures through `document.createElement('canvas')`, which does not exist in
 * Node — without this it silently falls back to "0.52 em per character" for every run, and an
 * 8-letter title measures as a 1000 px word sitting where a 2000 px word is drawn. The shim is the
 * smallest thing that makes the browser code path run: a `document` whose canvases are @napi-rs
 * canvases, so `measureText` reads the real faces this file just registered.
 */
const fakeDocument = {
  createElement: (tag) =>
    tag === 'canvas'
      ? createCanvas(8, 8)
      : { style: {}, getContext: () => null, appendChild() {}, setAttribute() {} },
};
globalThis.document = fakeDocument;
globalThis.window = globalThis.window ?? globalThis;

const [which, out, widthArg] = process.argv.slice(2);
const server = await createServer({
  server: { middlewareMode: true, hmr: false },
  appType: 'custom',
  logLevel: 'error',
});
try {
  /*
   * Load the shipping catalogue, not the spec. A tarpapel spec is the design as authored; the app
   * renders it after `enhanceProject` and `polishProject` have re-seated blocks and nudged colour, and
   * those passes move elements by tens of pixels. Previewing the spec would show a poster that no
   * school ever sees — so this asks `TEMPLATES` for the page the canvas actually mounts.
   */
  const { TEMPLATES } = await server.ssrLoadModule('/src/constants/templates.ts');
  const { layoutText, verticalOffset, runBaseline, buildFontString } = await server.ssrLoadModule(
    '/src/utils/textLayout.ts'
  );
  const spec = TEMPLATES.find((s) => s.id === which);
  if (!spec) throw new Error(`no template ${which}`);
  const els = spec.project.pages[0].elements;
  const geoW = Math.max(...els.map((e) => e.x + e.width));
  const geoH = Math.max(...els.map((e) => e.y + e.height));
  const S = Number(widthArg ?? 1100) / geoW;
  const c = createCanvas(Math.round(geoW * S), Math.round(geoH * S));
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, c.width, c.height);

  /* Faces the page asks for that this machine cannot draw. Collected, then reported once. */
  const missingFaces = new Set();

  const images = new Map();
  for (const el of els.filter((e) => e.type === 'image' && e.src)) {
    try {
      images.set(el.src, await loadImage(`public/${el.src.replace(/^\.\//, '')}`));
    } catch (err) {
      console.log('missing', el.src, String(err));
    }
  }

  const WORDART = {
    'sticker-coral': ['#fbbf24', '#f97316', '#dc2626'],
    'fiesta-mosaic': ['#dc2626', '#eab308', '#16a34a', '#0d9488', '#78350f'],
    'trophy-gold': ['#fffbeb', '#fde047', '#eab308', '#ca8a04'],
    'eco-champion': ['#fef08a', '#facc15', '#eab308', '#ca8a04'],
    'champs-basa-blue': ['#ffffff', '#38bdf8', '#0284c7'],
    'sticker-royal': ['#a78bfa', '#6d28d9'],
    'sticker-teal': ['#5eead4', '#0f766e'],
    'obsidian-gold': ['#111827', '#fbbf24'],
    'storybook-crayon': ['#fca5a5', '#f97316'],
  };

  for (const el of [...els].sort((a, b) => (a.zIndex ?? 0) - (b.zIndex ?? 0))) {
    ctx.save();
    ctx.globalAlpha = el.opacity ?? 1;
    /* reset per element: a shape's round join must not leak into the next text run */
    ctx.lineJoin = 'miter';
    ctx.lineCap = 'butt';
    ctx.filter = 'none';
    if (el.type === 'shape') {
      const r = Math.min(el.cornerRadius ?? 0, Math.min(el.width, el.height) / 2) * S;
      ctx.beginPath();
      if (el.shapeType === 'ellipse') ctx.ellipse((el.x + el.width / 2) * S, (el.y + el.height / 2) * S, (el.width / 2) * S, (el.height / 2) * S, 0, 0, Math.PI * 2);
      else ctx.roundRect(el.x * S, el.y * S, el.width * S, el.height * S, r);
      if (el.fillColor2) {
        const g = ctx.createLinearGradient(el.x * S, el.y * S, el.x * S, (el.y + el.height) * S);
        g.addColorStop(0, el.fillColor);
        g.addColorStop(1, el.fillColor2);
        ctx.fillStyle = g;
      } else ctx.fillStyle = el.fillColor ?? '#ccc';
      ctx.fill();
      if (el.strokeWidth) {
        ctx.strokeStyle = el.strokeColor;
        ctx.lineWidth = el.strokeWidth * S;
        ctx.stroke();
      }
    } else if (el.type === 'image') {
      const img = images.get(el.src);
      if (img) {
        if (el.objectFit === 'fill') ctx.drawImage(img, el.x * S, el.y * S, el.width * S, el.height * S);
        else if (el.objectFit === 'cover') {
          /* Crop, do not squash: the same rule the canvas renderer follows. */
          const k = Math.max((el.width * S) / img.width, (el.height * S) / img.height);
          const w = img.width * k;
          const h = img.height * k;
          ctx.save();
          ctx.beginPath();
          ctx.rect(el.x * S, el.y * S, el.width * S, el.height * S);
          ctx.clip();
          ctx.drawImage(img, (el.x + el.width / 2) * S - w / 2, (el.y + el.height / 2) * S - h / 2, w, h);
          ctx.restore();
        } else {
          const k = Math.min((el.width * S) / img.width, (el.height * S) / img.height);
          const w = img.width * k;
          const h = img.height * k;
          ctx.drawImage(img, (el.x + el.width / 2) * S - w / 2, (el.y + el.height / 2) * S - h / 2, w, h);
        }
      } else {
        ctx.fillStyle = 'rgba(220,38,38,0.35)';
        ctx.fillRect(el.x * S, el.y * S, el.width * S, el.height * S);
      }
    } else if (el.type === 'text') {
      /*
       * The app's layout, not a re-derivation of it.
       *
       * `layoutText` decides the font string (face, weight, italic), the wrapped lines, the run
       * positions and the vertical offset; `runBaseline` puts a baseline inside a line box the same
       * way the renderer does. Everything below is pure painting.
       */
      const layout = layoutText(el);
      const top = verticalOffset(layout, el);
      const face = el.fontFamily || 'Fredoka';
      if (!haveFaces.has(face) && REMOTE_FACES.has(face)) missingFaces.add(face);
      const size = layout.fontSize;
      const stops = el.isWordArt ? WORDART[el.wordArtStyle] ?? ['#ef4444', '#7f1d1d'] : null;

      for (const line of layout.lines) {
        const baseline = top + line.textTop + runBaseline(buildFontString(el, size), size, line.height);
        for (const run of line.runs) {
          if (!run.text || run.kind === 'space' || run.kind === 'leader') continue;
          /*
           * Scale the *type* with everything else. `layoutText` works in document pixels and this
           * canvas is `S` of a document pixel, so a run laid out at 49 px must be drawn at 49·S —
           * passing the raw size here paints every line S times too big, pushing titles off the sheet
           * while every position stays where the layout put it. That bug is why this preview is worth
           * checking against a second scale before trusting it.
           */
          ctx.font = buildFontString(el, run.fontSize * S);
          const x = (el.x + run.x) * S;
          const y = (el.y + baseline) * S;
          if (stops) {
            /*
             * White die-cut first, then the gradient fill over its inner half — the way the sticker
             * styles paint, and at the width the paint spec actually asks for.
             *
             * `wordArtRimWidth('sticker-coral')` is 14 px at the 72 px reference size, i.e. 0.194 em,
             * stroked centred and then half-covered by the fill, so the white band that reads on the
             * wall is ~0.1 em. The preview used to draw a 0.09 em *total* stroke — 1.1 em of ink where
             * the poster has 1.4 — which made every sticker title look lighter and tighter than it is.
             */
            ctx.lineJoin = 'round';
            ctx.strokeStyle = '#ffffff';
            ctx.lineWidth = size * 0.194 * S;
            ctx.strokeText(run.text, x, y);
            const g = ctx.createLinearGradient(0, y - size * 0.8 * S, 0, y);
            stops.forEach((col, i) => g.addColorStop(i / Math.max(1, stops.length - 1), col));
            ctx.fillStyle = g;
            ctx.fillText(run.text, x, y);
          } else {
            ctx.fillStyle = el.color ?? '#111';
            ctx.fillText(run.text, x, y);
          }
        }
      }
    }
    ctx.restore();
  }
  writeFileSync(out, c.toBuffer('image/png'));
  console.log('wrote', out, `${c.width}×${c.height}`, els.length, 'elements');
  if (missingFaces.size) {
    console.log(
      `\n⚠ ${[...missingFaces].join(', ')} ${missingFaces.size === 1 ? 'is' : 'are'} loaded from Google Fonts in the app and ` +
        `not present in public/fonts — the preview drew the fallback, so its letter widths are NOT the shipped ones.`
    );
  }
} finally {
  await server.close();
}
