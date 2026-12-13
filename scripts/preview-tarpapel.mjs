/**
 * Preview a tarpapel spec as a PNG, at canvas scale, before it is committed.
 *
 *   npm run tarpapel:preview -- tarpapel-buwan-ng-wika /tmp/buwan.png 1100
 *
 * Not a gate: a second pair of eyes. The gates assert geometry and assets; whether a poster *reads*
 * is the thing they cannot measure, so every layout change should end with this picture on screen.
 *
 * It is a best-effort approximation of the browser renderer, not a copy of it: solid and gradient
 * fills, corner radii and strokes, contain-fit images, and word art as its gradient fill inside a
 * white die-cut. Enough to judge hierarchy, balance, contrast and crowding — not to judge shadows,
 * extrusions or arcs, which it does not paint.
 */
import { GlobalFonts, createCanvas, loadImage } from '@napi-rs/canvas';
import { writeFileSync } from 'node:fs';
import { createServer } from 'vite';

GlobalFonts.registerFromPath('public/fonts/fredoka/fredoka-latin-700-normal.woff2', 'Fredoka');
GlobalFonts.registerFromPath('public/fonts/plus-jakarta-sans/plus-jakarta-sans-latin-800-normal.woff2', 'Plus Jakarta Sans');
GlobalFonts.registerFromPath('public/fonts/baloo-2/baloo-2-latin-800-normal.woff2', 'Baloo 2');
GlobalFonts.registerFromPath('public/fonts/montserrat/montserrat-latin-800-normal.woff2', 'Montserrat');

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
      const size = Math.max(4, el.fontSize * S);
      ctx.font = `${el.fontWeight ?? 'normal'} ${size}px "${el.fontFamily}", sans-serif`;
      const lines = String(el.text ?? '').split('\n');
      let widest = 0;
      for (const ln of lines) widest = Math.max(widest, ctx.measureText(ln).width);
      const lh = size * (el.lineHeight ?? 1.2);
      const total = lines.length * lh;
      let x = el.x * S;
      if (el.textAlign === 'center') x = (el.x + el.width / 2) * S - widest / 2;
      if (el.textAlign === 'right') x = (el.x + el.width) * S - widest;
      let y = (el.y + el.height / 2) * S - total / 2 + lh * 0.8;
      const stops = el.isWordArt ? WORDART[el.wordArtStyle] ?? ['#ef4444', '#7f1d1d'] : null;
      for (const ln of lines) {
        if (stops) {
          /* White die-cut first, then the gradient fill, the way the sticker styles paint. */
          ctx.lineJoin = 'round';
          ctx.strokeStyle = '#ffffff';
          ctx.lineWidth = size * 0.13;
          ctx.strokeText(ln, el.textAlign === 'center' ? (el.x + el.width / 2) * S - ctx.measureText(ln).width / 2 : x, y);
          const g = ctx.createLinearGradient(0, y - size * 0.8, 0, y + size * 0.2);
          stops.forEach((col, i) => g.addColorStop(i / Math.max(1, stops.length - 1), col));
          ctx.fillStyle = g;
          ctx.fillText(ln, el.textAlign === 'center' ? (el.x + el.width / 2) * S - ctx.measureText(ln).width / 2 : x, y);
        } else {
          ctx.fillStyle = el.color ?? '#111';
          ctx.fillText(ln, x, y);
        }
        y += lh;
      }
    }
    ctx.restore();
  }
  writeFileSync(out, c.toBuffer('image/png'));
  console.log('wrote', out, `${c.width}×${c.height}`, els.length, 'elements');
} finally {
  await server.close();
}
