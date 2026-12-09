/**
 * The picture's CSS filter chain, spelled once.
 *
 * `buildImageCssFilter` is the single source of truth for what a picture's tone sliders and
 * `effectPreset` paint — on the screen (`ElementRenderer.getFilterStyle`), in the export
 * (`canvasRenderer.drawImageElement`), and in the collage preview (`getEffectCssFilter`). This gate
 * holds two things:
 *
 *   1. **The output** — the guards (`!== 100`, `> 0`, `!== 0`), the slider order, the three
 *      `effectPreset` extra chains, and the `''`-means-no-filter contract, including the stacks the
 *      shipped presets actually produce (tone chain first, preset chain last, exactly as both
 *      renderers used to build them by hand).
 *   2. **The delegation** — the renderers and the collage preview must *call* it, and no other file
 *      may still carry a hard-coded copy of one of the preset chains: two spellings is how a preset
 *      ends up right on the page and wrong in the PNG.
 *
 * It also pins the tone sliders' one-gesture-one-undo wiring, because that is the other half of this
 * refactor: `transient` ticks closed by `beginInteraction`/`endInteraction`, with the double-click
 * reset still a single committed update.
 *
 *   npm run check:image-filter
 */
import { readFileSync, readdirSync } from 'node:fs';
import { buildImageCssFilter, FILTER_EFFECT_PRESETS, isPixelEffectPreset } from '../src/utils/pictureEffects.ts';

let failures = 0;
let total = 0;
const check = (name, condition, detail = '') => {
  total += 1;
  if (condition) return;
  failures += 1;
  console.log(`FAIL ${name}${detail ? ` — ${detail}` : ''}`);
};
const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');
/** Comments stripped, so a comment cannot hide a literal from a source scan. */
const code = (source) => source.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');

/* ── the output ─────────────────────────────────────────────────────────────────────────────────── */

check('no fields at all is no filter', buildImageCssFilter({}) === '', JSON.stringify(buildImageCssFilter({})));
check(
  'every value at its default is no filter',
  buildImageCssFilter({
    brightness: 100,
    contrast: 100,
    saturate: 100,
    grayscale: 0,
    sepia: 0,
    blur: 0,
    hueRotate: 0,
    effectPreset: 'none',
  }) === ''
);
check(
  "the 'none' preset is no filter",
  buildImageCssFilter(FILTER_EFFECT_PRESETS.find((p) => p.name === 'Original').vals) === ''
);
check(
  "the 'cartoon' chain, appended after the tones",
  buildImageCssFilter({ effectPreset: 'cartoon' }) === 'contrast(130%) saturate(135%)'
);
check(
  "the 'retro-film' chain",
  buildImageCssFilter({ effectPreset: 'retro-film' }) ===
    'sepia(35%) contrast(112%) saturate(90%) brightness(102%)'
);
check(
  "the 'duotone-pop' chain",
  buildImageCssFilter({ effectPreset: 'duotone-pop' }) ===
    'saturate(175%) contrast(125%) brightness(104%)'
);
check(
  'a preset with no chain of its own still answers with the tones and nothing else',
  buildImageCssFilter({ effectPreset: 'sticker', brightness: 106 }) === 'brightness(106%)' &&
    buildImageCssFilter({ effectPreset: 'clay' }) === '' &&
    buildImageCssFilter({ effectPreset: 'animation' }) === ''
);

// Custom tone slider values, in the order the sliders show them.
const customTones = {
  brightness: 140,
  contrast: 80,
  saturate: 0, // 0% saturation is a value, not an absence — it must survive the `!== 100` guard.
  grayscale: 45,
  sepia: 12,
  blur: 2,
  hueRotate: 195,
};
check(
  'custom tone values ride in slider order',
  buildImageCssFilter(customTones) ===
    'brightness(140%) contrast(80%) saturate(0%) grayscale(45%) sepia(12%) blur(2px) hue-rotate(195deg)',
  buildImageCssFilter(customTones)
);
check(
  'the default guards: 100 and 0 are skipped, a real 0% on the percentages is not',
  buildImageCssFilter({ brightness: 100, grayscale: 0, sepia: 0, blur: 0, hueRotate: 0 }) === '' &&
    buildImageCssFilter({ contrast: 100 }) === '' &&
    buildImageCssFilter({ saturate: 0 }) === 'saturate(0%)'
);
const toneChain = buildImageCssFilter(customTones);
const presetChain = buildImageCssFilter({ effectPreset: 'cartoon', ...customTones });
check(
  'the preset chain is appended after the tone chain, never before it',
  presetChain === `${toneChain} contrast(130%) saturate(135%)`,
  presetChain
);

/* ── the shipped presets, stacked the way both renderers used to stack them ─────────────────────── */

const presetStacks = {
  Sticker: 'brightness(106%) contrast(112%) saturate(125%)',
  'Clay-Style': 'brightness(108%) contrast(104%) saturate(118%)',
  Cartoon: 'brightness(105%) contrast(145%) saturate(165%) contrast(130%) saturate(135%)',
  Animation: 'brightness(114%) contrast(115%) saturate(155%)',
  'Retro Film':
    'brightness(106%) contrast(96%) saturate(90%) sepia(32%) sepia(35%) contrast(112%) saturate(90%) brightness(102%)',
  'Duotone Pop': 'contrast(125%) saturate(150%) hue-rotate(320deg) saturate(175%) contrast(125%) brightness(104%)',
  'B&W': 'brightness(105%) contrast(120%) grayscale(100%)',
  Vintage: 'brightness(105%) contrast(95%) saturate(85%) sepia(65%)',
  Vivid: 'brightness(108%) contrast(118%) saturate(155%)',
  Cool: 'brightness(102%) contrast(110%) saturate(110%) hue-rotate(195deg)',
  'Soft Blur': 'brightness(108%) contrast(95%) saturate(95%) blur(3px)',
  // The two pixel presets carry no CSS chain at all: their look is a derived bitmap
  // (`check:line-art`), so `buildImageCssFilter` answers the empty string for them.
  'Line Art': '',
  Doodle: '',
};
check(
  'the catalogue holds every preset this gate stacks',
  FILTER_EFFECT_PRESETS.length === 14 &&
    Object.keys(presetStacks).every((name) => FILTER_EFFECT_PRESETS.some((p) => p.name === name)),
  `${FILTER_EFFECT_PRESETS.length} presets`
);
for (const [name, expected] of Object.entries(presetStacks)) {
  const preset = FILTER_EFFECT_PRESETS.find((p) => p.name === name);
  if (!preset) continue;
  check(`the '${name}' preset stacks to its known string`, buildImageCssFilter(preset.vals) === expected, buildImageCssFilter(preset.vals));
}
check(
  'every preset returns a string — never undefined, never the word none',
  FILTER_EFFECT_PRESETS.every((p) => {
    const built = buildImageCssFilter(p.vals);
    return typeof built === 'string' && built !== 'none';
  })
);

/* ── the two presets that are not a CSS chain ────────────────────────────────────────────────────── */

check(
  'isPixelEffectPreset names exactly line-art and doodle',
  isPixelEffectPreset('line-art') &&
    isPixelEffectPreset('doodle') &&
    !isPixelEffectPreset('cartoon') &&
    !isPixelEffectPreset('sticker') &&
    !isPixelEffectPreset('none') &&
    !isPixelEffectPreset(undefined)
);
for (const name of ['Line Art', 'Doodle']) {
  const preset = FILTER_EFFECT_PRESETS.find((p) => p.name === name);
  check(
    `the ${name} preset is a pixel preset and paints no CSS`,
    Boolean(preset) && isPixelEffectPreset(preset.vals.effectPreset) && buildImageCssFilter(preset.vals) === '',
    preset ? buildImageCssFilter(preset.vals) : 'missing'
  );
}
check(
  "the pixel presets bake the engine's defaults as parameters, not as filter functions",
  (() => {
    const lineArt = FILTER_EFFECT_PRESETS.find((p) => p.name === 'Line Art').vals;
    const doodle = FILTER_EFFECT_PRESETS.find((p) => p.name === 'Doodle').vals;
    return (
      lineArt.lineDetail === 50 &&
      lineArt.lineStrength === 55 &&
      lineArt.knockoutWhite === false &&
      doodle.lineDetail === 45 &&
      doodle.lineStrength === 60 &&
      doodle.knockoutWhite === false
    );
  })()
);

/* ── the delegation: one spelling, in one file ──────────────────────────────────────────────────── */

const CHAINS = [
  'sepia(35%) contrast(112%) saturate(90%) brightness(102%)',
  'saturate(175%) contrast(125%) brightness(104%)',
  'contrast(130%) saturate(135%)',
];
const walk = (dir) =>
  readdirSync(dir, { withFileTypes: true }).flatMap((entry) =>
    entry.isDirectory() ? walk(`${dir}/${entry.name}`) : /\.tsx?$/.test(entry.name) ? [`${dir}/${entry.name}`] : []
  );
const carriers = walk('src').filter((file) => {
  const source = code(read(file));
  return CHAINS.some((chain) => source.includes(chain));
});
check(
  'the preset chains live only in pictureEffects.ts',
  carriers.length === 1 && carriers[0].endsWith('pictureEffects.ts'),
  carriers.join(', ')
);

const screenRenderer = read('src/components/canvas/ElementRenderer.tsx');
const exporter = read('src/utils/canvasRenderer.ts');
const collage = read('src/utils/borderArtStyles.ts');
check(
  'the screen renderer asks the one builder',
  /import \{[^}]*buildImageCssFilter[^}]*\} from '\.\.\/\.\.\/utils\/pictureEffects'/.test(screenRenderer) &&
    /buildImageCssFilter\(element\)/.test(screenRenderer) &&
    !code(screenRenderer).includes('brightness(${')
);
check(
  'the exporter asks the same builder',
  /import \{[^}]*buildImageCssFilter[^}]*\} from '\.\/pictureEffects'/.test(exporter) &&
    /buildImageCssFilter\(el\)/.test(exporter) &&
    !code(exporter).includes('brightness(${')
);
check(
  'the collage preview delegates too — a slot that previews one look and lands as another',
  /import \{ buildImageCssFilter \} from '\.\/pictureEffects'/.test(collage) &&
    /buildImageCssFilter\(\{ effectPreset: toPublisherEffect\(effect\) \}\)/.test(collage) &&
    code(collage).includes('|| undefined')
);

/* ── the tone sliders: one gesture, one undo step ───────────────────────────────────────────────── */

const picturePanel = code(read('src/components/workspace/PicturePanel.tsx'));
check('the panel still owns the seven tone sliders', /const TONES = \[/.test(picturePanel));
check(
  'a drag opens one interaction and closes it — transient ticks, one history entry',
  /onPointerDown=\{startToneGesture\}/.test(picturePanel) &&
    /onPointerUp=\{endToneGesture\}/.test(picturePanel) &&
    /onPointerCancel=\{endToneGesture\}/.test(picturePanel) &&
    /onKeyDown=\{startToneGesture\}/.test(picturePanel) &&
    /onKeyUp=\{endToneGesture\}/.test(picturePanel) &&
    /onBlur=\{endToneGesture\}/.test(picturePanel) &&
    /beginInteraction\(\)/.test(picturePanel) &&
    /endInteraction\(\)/.test(picturePanel)
);
check(
  'the tick itself is a transient write, and a change with no gesture commits instead of vanishing',
  /updateElement\(image\.id, values, \{ transient: true \}\)/.test(picturePanel) &&
    /previewTone\(\{ \[tone\.key\]/.test(picturePanel)
);
check(
  'double-click reset is still one committed update, not a transient one',
  /onDoubleClick=\{\(\) => patch\(\{ \[tone\.key\]: tone\.def \} as Partial<ImageElement>\)\}/.test(picturePanel)
);
check(
  'the gesture flag keeps pointer, key and blur from opening two entries for one gesture',
  /toneGestureOpen = React\.useRef\(false\)/.test(picturePanel) &&
    /if \(toneGestureOpen\.current\) return;/.test(picturePanel)
);

console.log(failures === 0 ? `All ${total} image-filter checks passed.` : `${failures} of ${total} image-filter checks failed.`);
process.exitCode = failures === 0 ? 0 : 1;
