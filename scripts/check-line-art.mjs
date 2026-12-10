/**
 * The pixel engine behind Clean Line Art and Hand-Drawn Doodle.
 *
 * Two halves, because the feature has two claims:
 *
 *   1. **What the pass does.** `stylizePixels` is pure — a buffer in, a buffer out, no canvas and
 *      no document — so this gate runs it in Node against synthetic pictures and asks the questions
 *      a screenshot would: does blank paper stay blank, does an edge come out black, does more
 *      strength mean more ink, is the knockout a real hole, does the doodle actually wander. The
 *      radius formula is checked at both ends (the 1000 px preview and the 1800 px export) because
 *      that is the whole reason the two surfaces look like one drawing.
 *
 *   2. **Where it is wired.** The screen derives at preview size, the exporter at export size, the
 *      drawer exposes the ink colour and the three numbers only while the preset is a pixel one — and neither the
 *      engine nor either renderer may write the result back onto the element. `src` is never
 *      rewritten: the photograph stays under the effect, which is what makes it non-destructive and
 *      what makes `swapPictureContents` leave the parameters where they are.
 *
 *   npm run check:line-art
 */
import { readFileSync, readdirSync } from 'node:fs';
import {
  blurRadiusFor,
  stylizeCacheKey,
  stylizePixels,
  PREVIEW_MAX_SIDE,
  EXPORT_MAX_SIDE,
} from '../src/utils/lineArtFilter.ts';
import {
  isPixelEffectPreset,
  FILTER_EFFECT_PRESETS,
  LINE_DETAIL_DEFAULT,
  LINE_INK_COLOR_DEFAULT,
  LINE_STRENGTH_DEFAULT,
} from '../src/utils/pictureEffects.ts';
import { pictureContents, PICTURE_CONTENT_FIELDS } from '../src/utils/swapPictureContents.ts';

let failures = 0;
let total = 0;
const check = (name, condition, detail = '') => {
  total += 1;
  if (condition) return;
  failures += 1;
  console.log(`FAIL ${name}${detail ? ` — ${detail}` : ''}`);
};
const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');
const code = (source) => source.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');

/* ── synthetic pictures ─────────────────────────────────────────────────────────────────────────── */

const makeImage = (width, height, pixel) => {
  const data = new Uint8ClampedArray(width * height * 4);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const [r, g, b, a = 255] = pixel(x, y);
      const p = (y * width + x) * 4;
      data[p] = r;
      data[p + 1] = g;
      data[p + 2] = b;
      data[p + 3] = a;
    }
  }
  return data;
};
const pixelAt = (data, x, y, width) => {
  const p = (y * width + x) * 4;
  return [data[p], data[p + 1], data[p + 2], data[p + 3]];
};
const meanInk = (data) => {
  let sum = 0;
  for (let i = 0; i < data.length; i += 4) sum += data[i];
  return sum / (data.length / 4);
};
const identical = (a, b) => a.length === b.length && a.every((value, i) => value === b[i]);
const lineArt = (over = {}) => ({
  preset: 'line-art',
  lineDetail: LINE_DETAIL_DEFAULT,
  lineStrength: 55,
  knockoutWhite: false,
  ...over,
});

/* ── the pass ───────────────────────────────────────────────────────────────────────────────────── */

{
  const blank = makeImage(24, 24, () => [255, 255, 255]);
  stylizePixels(blank, 24, 24, lineArt());
  check(
    'a blank sheet of paper stays a blank sheet of paper',
    blank.every((value) => value === 255),
    `first pixels ${[...blank.slice(0, 8)].join(',')}`
  );
}
{
  // Half ink, half paper: the edge is what the colour-dodge pass exists to find.
  const step = makeImage(32, 32, (x) => (x < 16 ? [0, 0, 0] : [255, 255, 255]));
  stylizePixels(step, 32, 32, lineArt());
  const column = (x) => {
    let sum = 0;
    for (let y = 0; y < 32; y++) sum += step[(y * 32 + x) * 4];
    return sum / 32;
  };
  check('the ink side of an edge is black', column(0) < 8, `${column(0)}`);
  check('the paper side of an edge is white', column(31) > 250, `${column(31)}`);
  check(
    'the result is grey — the pass writes ink, not colour',
    step.every((value, i) => i % 4 === 3 || (i % 4 === 0 ? value === step[i + 1] && value === step[i + 2] : true))
  );
}
{
  // A soft dark blob: midtones for the ink curve to bite on, which a hard edge does not give.
  const blob = (width = 400, height = 200) =>
    makeImage(width, height, (x, y) => {
      const dx = x - width / 2;
      const dy = y - height / 2;
      const d = Math.sqrt(dx * dx + dy * dy) / (width / 11.7);
      const t = d >= 1 ? 1 : d * d * (3 - 2 * d);
      const v = Math.round(255 * t);
      return [v, v, v];
    });

  const weak = blob();
  stylizePixels(weak, 400, 200, lineArt({ lineStrength: 10 }));
  const strong = blob();
  stylizePixels(strong, 400, 200, lineArt({ lineStrength: 90 }));
  check(
    'more ink strength means more ink — the curve is monotonic, not decorative',
    meanInk(strong) < meanInk(weak),
    `strength 90 → ${meanInk(strong).toFixed(1)}, strength 10 → ${meanInk(weak).toFixed(1)}`
  );

  const loose = blob();
  stylizePixels(loose, 400, 200, lineArt({ lineDetail: 0 }));
  const tight = blob();
  stylizePixels(tight, 400, 200, lineArt({ lineDetail: 100 }));
  check(
    'line detail changes the blur the dodge reads, so it changes the drawing',
    !identical(loose, tight)
  );

  const again = blob();
  stylizePixels(again, 400, 200, lineArt({ lineStrength: 10 }));
  check('the pass is deterministic — the preview and the export agree', identical(weak, again));

  const doodle = blob();
  stylizePixels(doodle, 400, 200, lineArt({ preset: 'doodle' }));
  check('the doodle draws a different line than the technical pen', !identical(doodle, weak));

  const knockout = blob();
  stylizePixels(knockout, 400, 200, lineArt({ knockoutWhite: true }));
  const centre = pixelAt(knockout, 200, 100, 400);
  const corner = pixelAt(knockout, 2, 2, 400);
  check(
    'knockout makes the paper a hole and keeps the ink',
    centre[3] > 240 && centre[0] === 0 && corner[3] < 16 && corner[0] === 0,
    `centre ${centre.join(',')} corner ${corner.join(',')}`
  );
}
{
  const faded = makeImage(24, 24, (x) => (x < 12 ? [0, 0, 0, 100] : [255, 255, 255, 100]));
  stylizePixels(faded, 24, 24, lineArt());
  check(
    'the source alpha survives the line pass',
    faded.every((value, i) => i % 4 !== 3 || value === 100)
  );
}
{
  // Ink colour: the same pass, a different pen. Navy is #1e3a5f = (30, 58, 95).
  const inked = makeImage(32, 32, (x) => (x < 16 ? [0, 0, 0] : [255, 255, 255]));
  stylizePixels(inked, 32, 32, lineArt({ inkColor: '#1e3a5f', knockoutWhite: true }));
  const stroke = pixelAt(inked, 0, 5, 32);
  const paper = pixelAt(inked, 31, 5, 32);
  check(
    'knockout writes the ink colour on the stroke and a hole in the paper',
    stroke[0] === 30 && stroke[1] === 58 && stroke[2] === 95 && stroke[3] > 240 && paper[3] === 0,
    `stroke ${stroke.join(',')} paper ${paper.join(',')}`
  );

  const tinted = makeImage(32, 32, (x) => (x < 16 ? [0, 0, 0] : [255, 255, 255]));
  stylizePixels(tinted, 32, 32, lineArt({ inkColor: '#1e3a5f' }));
  const dark = pixelAt(tinted, 0, 5, 32);
  const white = pixelAt(tinted, 31, 5, 32);
  check(
    'without knockout the stroke takes the ink colour and the paper stays #ffffff',
    dark[0] === 30 && dark[1] === 58 && dark[2] === 95 &&
      white[0] === 255 && white[1] === 255 && white[2] === 255,
    `dark ${dark.join(',')} white ${white.join(',')}`
  );

  const chalk = makeImage(32, 32, (x) => (x < 16 ? [0, 0, 0] : [255, 255, 255]));
  stylizePixels(chalk, 32, 32, lineArt({ inkColor: '#ffffff', knockoutWhite: true }));
  const chalkStroke = pixelAt(chalk, 0, 5, 32);
  const chalkPaper = pixelAt(chalk, 31, 5, 32);
  check(
    'chalk ink is white where the line is and still a hole in the paper',
    chalkStroke[0] === 255 && chalkStroke[1] === 255 && chalkStroke[2] === 255 &&
      chalkStroke[3] > 240 && chalkPaper[3] === 0,
    `stroke ${chalkStroke.join(',')} paper ${chalkPaper.join(',')}`
  );
}

/* ── the radius formula, at both surfaces' sizes ────────────────────────────────────────────────── */

check('the preview derives at 1000 px and the export at 1800 px', PREVIEW_MAX_SIDE === 1000 && EXPORT_MAX_SIDE === 1800);
check('the defaults the presets bake are 50 / 50', LINE_DETAIL_DEFAULT === 50 && LINE_STRENGTH_DEFAULT === 50);
check('the ink default is black, beside the other line defaults', LINE_INK_COLOR_DEFAULT === '#000000');
check(
  'detail maps to 1–8 px at the 1000 px reference',
  blurRadiusFor(0, 1000, 1000) === 1 && blurRadiusFor(100, 1000, 1000) === 8
);
check(
  'and scales with the bitmap, so the 1800 px export blurs by the same fraction as the preview',
  blurRadiusFor(100, 1800, 1800) === Math.round((8 * 1800) / 1000),
  `${blurRadiusFor(100, 1800, 1800)}`
);
check(
  'a small source still gets a radius it can use, and a huge one cannot wander off',
  blurRadiusFor(50, 200, 200) >= 1 && blurRadiusFor(100, 8000, 8000) === 16
);
check(
  'the radius grows with detail and never shrinks',
  [0, 25, 50, 75, 100].every((detail, i, all) => i === 0 || blurRadiusFor(detail, 1000, 1000) >= blurRadiusFor(all[i - 1], 1000, 1000))
);

/* ── the model: parameters, presets, and what a swap leaves alone ───────────────────────────────── */

check('isPixelEffectPreset names the two and only the two', isPixelEffectPreset('line-art') && isPixelEffectPreset('doodle') && !isPixelEffectPreset('cartoon') && !isPixelEffectPreset(undefined));
{
  const base = { preset: 'line-art', lineDetail: 50, lineStrength: 55, knockoutWhite: false, maxSide: 1000 };
  check(
    'the cache key is preset|detail|strength|knockout|ink|size|src, ink canonicalised',
    stylizeCacheKey('data:,src', { ...base, inkColor: '#1e3a5f' }) ===
      'line-art|50|55|0|#1e3a5f|1000|data:,src',
    stylizeCacheKey('data:,src', { ...base, inkColor: '#1e3a5f' })
  );
  check(
    'two ink colours are two cache entries — the tint is part of the look',
    stylizeCacheKey('s', { ...base, inkColor: '#000000' }) !==
      stylizeCacheKey('s', { ...base, inkColor: '#ffffff' }) &&
      stylizeCacheKey('s', { ...base, inkColor: '#1e3a5f' }) !==
        stylizeCacheKey('s', { ...base, inkColor: '#8b2635' })
  );
  check(
    'the key canonicalises the ink — #abc, #ABC are one look, a bad value is black',
    stylizeCacheKey('s', { ...base, inkColor: '#abc' }) ===
      stylizeCacheKey('s', { ...base, inkColor: '#AABBCC' }) &&
      stylizeCacheKey('s', { ...base, inkColor: 'not-a-colour' }) ===
        stylizeCacheKey('s', { ...base, inkColor: '#000000' })
  );
}
{
  const lineArtPreset = FILTER_EFFECT_PRESETS.find((p) => p.name === 'Line Art');
  const doodlePreset = FILTER_EFFECT_PRESETS.find((p) => p.name === 'Doodle');
  check(
    'both presets ship with the parameters the spec fixes',
    Boolean(lineArtPreset) &&
      Boolean(doodlePreset) &&
      lineArtPreset.vals.effectPreset === 'line-art' &&
      lineArtPreset.vals.lineDetail === 50 &&
      lineArtPreset.vals.lineStrength === 55 &&
      lineArtPreset.vals.knockoutWhite === false &&
      doodlePreset.vals.effectPreset === 'doodle' &&
      doodlePreset.vals.lineDetail === 45 &&
      doodlePreset.vals.lineStrength === 60 &&
      doodlePreset.vals.knockoutWhite === false
  );
}
{
  const contents = pictureContents({
    id: 'pic',
    type: 'image',
    src: 'data:image/png;base64,AAAA',
    alt: 'a dog',
    originalSrc: 'data:image/png;base64,AAAA-original',
    bgRemoved: true,
    brightness: 120,
    lineDetail: 70,
    lineStrength: 80,
    knockoutWhite: true,
    lineInkColor: '#5c4033',
  });
  check(
    'the line parameters are not picture contents — a swap leaves them with the frame, like a tone field',
    !('lineDetail' in contents) &&
      !('lineStrength' in contents) &&
      !('knockoutWhite' in contents) &&
      !('lineInkColor' in contents) &&
      !('brightness' in contents) &&
      contents.src === 'data:image/png;base64,AAAA'
  );
  check(
    'and the contents list still carries exactly the four things that are pixels',
    [...PICTURE_CONTENT_FIELDS].join(',') === 'src,alt,originalSrc,bgRemoved',
    [...PICTURE_CONTENT_FIELDS].join(',')
  );
}

/* ── the wiring: one engine, two surfaces, no write-back ───────────────────────────────────────── */

const engine = code(read('src/utils/lineArtFilter.ts'));
const screen = code(read('src/components/canvas/ElementRenderer.tsx'));
const exporter = code(read('src/utils/canvasRenderer.ts'));
const drawer = code(read('src/components/workspace/PicturePanel.tsx'));
const swapGate = code(read('scripts/check-swap-pictures.mjs'));

check(
  'the engine is pure Canvas 2D with nothing to install — and imports nothing, so the catalogue chunk never pays for it',
  /export function renderStylizedCanvas\(/.test(engine) &&
    /export function stylizePixels\(/.test(engine) &&
    /getImageData\(/.test(engine) &&
    /putImageData\(/.test(engine) &&
    !/^\s*import\b/m.test(engine),
  'an import, a third-party dependency, or a missing export'
);
check(
  'the preset table does not import the engine — that edge is what put the engine in the catalogue chunk',
  !/from '\.\/lineArtFilter'/.test(code(read('src/utils/pictureEffects.ts')))
);
check(
  'the engine never touches the document — no context, no project, no element',
  !/updateElement|PublisherContext|commitProject|setProject/.test(engine) &&
    !/\bel\b\.|\belement\b\./.test(engine)
);
check(
  'the engine downscales to maxSide before it reads a single pixel',
  /opts\.maxSide/.test(engine) && /longest > opts\.maxSide \? opts\.maxSide \/ longest : 1/.test(engine)
);
check(
  'the engine memoises what it derives, within a pixel budget',
  /const cache = new Map/.test(engine) && /MAX_CACHE_PIXELS/.test(engine) && /export function clearStylizedBitmapCache/.test(engine)
);
check(
  'the screen derives at preview size and draws the result — the photograph itself is never replaced',
  /getStylizedDataUrl\(effectSource/.test(screen) &&
    /maxSide: PREVIEW_MAX_SIDE/.test(screen) &&
    /const imageSrc = stylizedSrc \?\? fallbackSrc/.test(screen) &&
    !/element\.src\s*=[^=]/.test(screen) &&
    !/updateElement\([\s\S]{0,160}stylized/.test(screen)
);
check(
  'the exporter derives at export size and paints the result over the same geometry',
  /paintSourceFor\(el, img\)/.test(exporter) &&
    /getStylizedCanvas\(el\.src/.test(exporter) &&
    /maxSide: EXPORT_MAX_SIDE/.test(exporter) &&
    /ctx\.drawImage\(paint, dx, dy, drawW, drawH\)/.test(exporter) &&
    !/el\.src\s*=[^=]/.test(exporter)
);
check(
  'both surfaces pass the element ink colour to the engine — page and sheet tint alike',
  /inkColor: element\.lineInkColor/.test(screen) && /inkColor: el\.lineInkColor/.test(exporter)
);
check(
  'the drawer offers the parameters only while the preset is a pixel one',
  /isPixelEffectPreset\(image\.effectPreset\) &&/.test(drawer) &&
    /aria-label=\{control\.label\}/.test(drawer) &&
    /knockoutWhite: !image\.knockoutWhite/.test(drawer) &&
    /aria-label=\{`Ink \$\{swatch\.name\}`\}/.test(drawer)
);
{
  const card = drawer.slice(drawer.indexOf('Line & ink'), drawer.indexOf('<Card title="Image source">'));
  check(
    'the Line & ink card writes only its own fields — never a new src',
    card.includes('lineDetail') &&
      card.includes('lineStrength') &&
      card.includes('knockoutWhite') &&
      card.includes('lineInkColor') &&
      !/patch\(\{[^}]*src:/.test(card) &&
      !/src:\s*(stylized|paint)/.test(card)
  );
  check(
    'chalk ink knocks the paper out in the same committed patch — white on white is not a look',
    /lineInkColor: swatch\.hex, knockoutWhite: true/.test(card)
  );
  check(
    'a swatch or the colour picker writes straight through patch — one commit, one undo',
    /onClick=\{\(\) =>\s*patch\(/.test(card) && /patch\(\{ lineInkColor: event\.target\.value \}\)/.test(card)
  );
  check(
    'its sliders drag through the same one-gesture-one-undo path as the tone sliders',
    card.includes('onPointerDown={startToneGesture}') &&
      card.includes('onKeyUp={endToneGesture}') &&
      card.includes('previewTone(')
  );
}
check(
  'the swap gate proves the parameters are preserved with the frame',
  /lineDetail: el\.lineDetail/.test(swapGate) &&
    /lineStrength: el\.lineStrength/.test(swapGate) &&
    /knockoutWhite: el\.knockoutWhite/.test(swapGate) &&
    /lineInkColor: el\.lineInkColor/.test(swapGate)
);
check(
  'the engine file exists in the tree the renderers import from',
  readdirSync(new URL('../src/utils', import.meta.url), { withFileTypes: true }).some(
    (entry) => entry.isFile() && entry.name === 'lineArtFilter.ts'
  )
);

console.log(failures === 0 ? `All ${total} line-art checks passed.` : `${failures} of ${total} line-art checks failed.`);
process.exitCode = failures === 0 ? 0 : 1;
