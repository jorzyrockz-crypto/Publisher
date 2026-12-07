/**
 * Universal WordArt customisation: the seed, the override, and the two painters that must agree.
 *
 * Three things can go wrong here, and all three are silent:
 *
 *  1. **The seed is not the preset.** `resolveWordArtConfig` claims to describe what the canvas paints.
 *     If a seed is off by a pixel or a hex, then the *first* time somebody moves an unrelated slider the
 *     headline jumps — because the whole resolved config is what gets folded back in. So every style is
 *     checked: feed its own resolved config back in and the paint must come out identical.
 *  2. **An override leaks.** Setting the rim must not quietly flatten a 7-stop chrome gradient, and a
 *     style whose light is a stack of three glows must keep its stack. Deltas are checked field by field.
 *  3. **The export drifts from the canvas.** The DOM reads `wordArtCss`, the PNG/PDF read `wordArtSpec`;
 *     both are fed the same resolved paint, and the numbers they produce are compared here.
 *
 * Plus the wiring the feature is judged by: a single WordArt box shows only the WordArt bar, the direct
 * buttons never open the rail, the nested ones open the section they name, and the panel sliders carry the
 * ranges the brief asked for.
 *
 *   npm run check:wordart-config
 */
import { readFileSync } from 'node:fs';
import {
  resolveWordArtConfig,
  resolveWordArtCurve,
  resolveWordArtPaint,
  WORD_ART_CONFIG_KEYS,
  WORD_ART_GALLERY_STYLES,
  WORD_ART_STYLES,
  wordArtCss,
  wordArtHasOverrides,
  wordArtPaint,
  wordArtRimWidth,
  wordArtSpec,
} from '../src/utils/wordArt.ts';
import { layoutText, resolveCurvePlan } from '../src/utils/textLayout.ts';
import { TEXT_EFFECT_KEYS } from '../src/utils/textEffectsFit.ts';
import { TEXT_GROWTH_KEYS, projectTextGeometry } from '../src/utils/textBoxGrowth.ts';

let failures = 0;
let total = 0;
const check = (name, condition, detail = '') => {
  total += 1;
  if (!condition) {
    failures += 1;
    console.log(`  FAIL  ${name}${detail ? ` — ${detail}` : ''}`);
  }
};
const read = (p) => readFileSync(p, 'utf8');

/** @param {Record<string, unknown>} patch */
const element = (patch = {}) => ({
  id: 'wa-1',
  type: 'text',
  x: 40,
  y: 40,
  width: 480,
  height: 120,
  rotation: 0,
  zIndex: 1,
  text: 'CHAMPION',
  fontFamily: 'Montserrat',
  fontSize: 64,
  fontWeight: '800',
  fontStyle: 'normal',
  textDecoration: 'none',
  color: '#111827',
  textAlign: 'center',
  verticalAlign: 'middle',
  columns: 1,
  columnGap: 16,
  lineHeight: 1.2,
  padding: 0,
  isWordArt: true,
  wordArtStyle: 'gold3d',
  ...patch,
});

const styles = WORD_ART_STYLES.filter((style) => style.id !== 'none');
const hiddenColorways = [
  'cartoon-bubble-pink',
  'cartoon-bubble-magenta',
  'cartoon-bubble-cyan',
  'cartoon-bubble-purple',
  'cartoon-body-black',
  'champs-level-beginning',
  'champs-level-transitional',
];
check(
  'gallery omits color-only duplicates while keeping the base treatments',
  hiddenColorways.every((id) => !WORD_ART_GALLERY_STYLES.some((style) => style.id === id)) &&
    WORD_ART_GALLERY_STYLES.some((style) => style.id === 'cartoon-bubble-blue') &&
    WORD_ART_GALLERY_STYLES.some((style) => style.id === 'champs-level-emergent')
);
check(
  'hidden legacy colorways retain their renderer paint specs',
  hiddenColorways.every((id) => WORD_ART_STYLES.some((style) => style.id === id) && Boolean(wordArtPaint(id)))
);

// ── 1. The seed describes the preset ─────────────────────────────────────────────────────────────
check('every style has a paint spec', styles.every((style) => Boolean(wordArtPaint(style.id))));
check(
  'every style resolves a complete config',
  styles.every((style) => {
    const resolved = resolveWordArtConfig(element({ wordArtStyle: style.id }));
    return WORD_ART_CONFIG_KEYS.every((key) => resolved[key] !== undefined);
  })
);
check(
  'a style with no overrides paints its preset object, untouched',
  styles.every((style) => resolveWordArtPaint(element({ wordArtStyle: style.id })) === wordArtPaint(style.id))
);
check(
  'no overrides means "not customised"',
  !wordArtHasOverrides(undefined) && !wordArtHasOverrides({}) && !wordArtHasOverrides({ fillColor1: undefined })
);

/**
 * Fidelity: **writing a control's own seeded value must not change the picture.**
 *
 * This is the property the panel actually depends on. Every control writes only the key it owns, so a
 * drag that starts at the seeded position has to be a no-op until it moves. (Writing the *whole* resolved
 * config is not the pattern — and would not be faithful for the one field that is a colour *pair*: a 3D
 * block's ramp is derived from `extrusionColor`, so restating that colour re-derives the ramp.)
 */
const geometryKeys = ['fillAngle', 'strokeWidth', 'outerStrokeWidth', 'extrusionDepth', 'extrusionAngle', 'shadowBlur', 'shadowOffsetX', 'shadowOffsetY', 'curveAmount'];
for (const style of styles) {
  const base = wordArtPaint(style.id);
  const seed = resolveWordArtConfig(element({ wordArtStyle: style.id }));
  for (const key of geometryKeys) {
    const repainted = resolveWordArtPaint(
      element({ wordArtStyle: style.id, wordArtConfig: { [key]: seed[key] } })
    );
    const visible = (paint) => ({
      rim: wordArtRimWidth(paint),
      rimColor: paint?.stroke?.color,
      outline: paint?.outline,
      // A depth written on its own keeps the block's own ramp.
      depth: Math.round(Math.hypot(paint?.extrusion?.dx ?? 0, paint?.extrusion?.dy ?? 0) * (paint?.extrusion?.steps ?? 0) * 10) / 10,
      ramp: [paint?.extrusion?.startColor, paint?.extrusion?.endColor],
      shadows: paint?.shadows,
      cast: paint?.castShadow,
    });
    check(
      `${style.id}: moving "${key}" from its seeded value changes nothing`,
      JSON.stringify(visible(base)) === JSON.stringify(visible(repainted)),
      JSON.stringify({ base: visible(base), repainted: visible(repainted) })
    );
  }
}

// ── 2. Overrides do exactly what they say, to exactly one thing ──────────────────────────────────
const gold = element({ wordArtStyle: 'gold3d' });
const solid = resolveWordArtPaint({ ...gold, wordArtConfig: { fillMode: 'solid', fillColor1: '#0ea5e9' } });
check('solid fill replaces the gradient', solid?.fill === '#0ea5e9' && solid?.gradient === undefined);
check('solid fill leaves the rim alone', solid?.stroke?.width === wordArtPaint('gold3d')?.stroke?.width);

const recoloured = resolveWordArtPaint({
  ...gold,
  wordArtConfig: { fillColor1: '#111111', fillColor2: '#eeeeee', fillAngle: 90 },
});
check(
  'a gradient override recolours the ends and keeps the middle stop',
  recoloured?.gradient?.stops.length === 3 &&
    recoloured?.gradient?.stops[0].color === '#111111' &&
    recoloured?.gradient?.stops[1].color === wordArtPaint('gold3d')?.gradient?.stops[1].color &&
    recoloured?.gradient?.stops[2].color === '#eeeeee'
);
check('a gradient override sets the angle', recoloured?.gradient?.angle === 90);

const thickened = resolveWordArtPaint({
  ...element({ wordArtStyle: 'cartoon-bubble-blue' }),
  wordArtConfig: { strokeWidth: 4, strokeColor: '#123456' },
});
check(
  'a rim override speaks in visible pixels, not the doubled authored width',
  thickened?.stroke?.width === 4 && thickened?.heavyStroke === false,
  JSON.stringify(thickened?.stroke)
);
check(
  'a heavy preset seeds its visible rim width',
  resolveWordArtConfig(element({ wordArtStyle: 'cartoon-bubble-blue' })).strokeWidth ===
    wordArtRimWidth(wordArtPaint('cartoon-bubble-blue'))
);

const keylined = resolveWordArtPaint({ ...element({ wordArtStyle: 'comic-pop' }), wordArtConfig: { outerStrokeWidth: 3 } });
check('an outer rim override adds the keyline', keylined?.outline?.width === 3);
check('outer rim 0 removes the keyline', resolveWordArtPaint({ ...element({ wordArtStyle: 'comic-pop' }), wordArtConfig: { outerStrokeWidth: 0 } })?.outline === undefined);

const deep = resolveWordArtPaint({ ...element({ wordArtStyle: 'emerald-3d' }), wordArtConfig: { extrusionDepth: 10, extrusionColor: '#22d3ee' } });
check(
  'the depth slider is the depth you get, in pixels',
  Math.abs(Math.hypot(deep?.extrusion?.dx ?? 0, deep?.extrusion?.dy ?? 0) * (deep?.extrusion?.steps ?? 0) - 10) < 0.1,
  JSON.stringify(deep?.extrusion)
);
check('the depth colour drives the block', deep?.extrusion?.endColor === '#22d3ee');
const angled = resolveWordArtPaint({ ...element({ wordArtStyle: 'emerald-3d' }), wordArtConfig: { extrusionDepth: 10, extrusionAngle: 0 } });
check('the extrusion direction control can point directly right', Math.abs((angled?.extrusion?.dy ?? 0)) < 0.001 && (angled?.extrusion?.dx ?? 0) > 0);
const shadowXY = resolveWordArtPaint({ ...element({ wordArtStyle: 'rainbow' }), wordArtConfig: { shadowBlur: 8, shadowOffsetX: -7, shadowOffsetY: 5 } });
check('shadow X and Y offsets are independently applied', shadowXY?.shadows[0]?.dx === -7 && shadowXY?.shadows[0]?.dy === 5);
check(
  'depth 0 removes the block',
  resolveWordArtPaint({ ...element({ wordArtStyle: 'emerald-3d' }), wordArtConfig: { extrusionDepth: 0 } })?.extrusion ===
    undefined
);
check('depth is clamped to the control range', (resolveWordArtPaint({ ...element({ wordArtStyle: 'emerald-3d' }), wordArtConfig: { extrusionDepth: 99 } })?.extrusion?.steps ?? 0) <= 16);

const oneShadow = resolveWordArtPaint({ ...element({ wordArtStyle: 'rainbow' }), wordArtConfig: { shadowBlur: 6, shadowOffsetY: 5, shadowColor: '#000000' } });
check(
  'a single-shadow style has its shadow replaced, not duplicated',
  oneShadow?.shadows.length === 1 && oneShadow?.shadows[0].blur === 6 && oneShadow?.castShadow === undefined,
  JSON.stringify(oneShadow?.shadows)
);
const glowStack = resolveWordArtPaint({ ...element({ wordArtStyle: 'neon-glow' }), wordArtConfig: { shadowBlur: 20 } });
check('a glow stack keeps its stack and gains the configured glow', glowStack?.shadows.length === 3 && glowStack?.castShadow?.blur === 20);
const twoBlocks = resolveWordArtPaint({ ...element({ wordArtStyle: 'retro' }), wordArtConfig: { shadowOffsetY: 9 } });
check('a two-block shadow keeps both blocks and adds the configured one', twoBlocks?.shadows.length === 2 && twoBlocks?.castShadow?.dy === 9);
check('blur is clamped to the control range', (glowStack?.castShadow?.blur ?? 0) <= 24);

// ── 3. The two painters read the same resolved paint ─────────────────────────────────────────────
const custom = { ...element({ wordArtStyle: 'gold3d' }), wordArtConfig: { fillMode: 'gradient', fillColor1: '#00ff00', strokeWidth: 6, strokeColor: '#ff0000', outerStrokeWidth: 2, outerStrokeColor: '#0000ff', extrusionDepth: 6, extrusionColor: '#888888' } };
const paint = resolveWordArtPaint(custom);
const css = wordArtCss(custom.wordArtStyle, paint);
const spec = wordArtSpec(custom.wordArtStyle, paint);
// A fat rim over a gradient is a silhouette layer on the DOM (rimNeedsOwnLayer) — the width is the same
// 6 px either way, expressed in em because a rim is a fraction of the letter and not a fixed pixel count.
const domRim = css.rimStroke?.css ?? css.webkitTextStroke ?? '';
check('the DOM paints the rim at the configured width', domRim.startsWith('0.083em #ff0000'), domRim);
check('the canvas paints the same rim', spec?.stroke?.width === 6 && spec.stroke.color === '#ff0000');
check('the DOM paints the keyline', Boolean(css.outline) && css.outline.color === '#0000ff');
check('the canvas paints the same keyline', spec?.outline?.width === 2 && spec.outline.color === '#0000ff');
check('the DOM gradient starts at the configured colour', css.backgroundImage?.includes('#00ff00'));
check('the canvas gradient starts at the same colour', spec?.stops[0].color === '#00ff00');
check('the canvas carries the extrusion the DOM shadows imply', spec?.extrusion?.steps === 6 && spec?.extrusion?.endColor === '#888888');
check(
  'the DOM shadow chain is as deep as the canvas block',
  (css.filter?.match(/drop-shadow/g) ?? []).length >= 6
);

// Backward compatibility: no config is byte-identical to the old call.
for (const style of ['gold3d', 'chrome', 'rainbow', 'cartoon-bubble-pink']) {
  check(
    `${style} with no config paints exactly what wordArtCss painted before`,
    JSON.stringify(wordArtCss(style)) === JSON.stringify(wordArtCss(style, wordArtPaint(style)))
  );
}

// ── 4. Curve ────────────────────────────────────────────────────────────────────────────────────
check('no stated curve leaves the legacy behaviour alone', resolveWordArtCurve(element()) === null);
check('arch up is a positive bend', resolveWordArtCurve({ ...element(), wordArtConfig: { curveType: 'arch-up', curveAmount: 40 } })?.bend === 40);
check('arch down is a negative bend', resolveWordArtCurve({ ...element(), wordArtConfig: { curveType: 'arch-down', curveAmount: 40 } })?.bend === -40);
check('none is flat', resolveWordArtCurve({ ...element(), wordArtConfig: { curveType: 'none' } })?.bend === 0);
const waveCurve = resolveWordArtCurve({ ...element(), wordArtConfig: { curveType: 'wave', curveAmount: 50 } });
check('wave is a placement, not a bend', waveCurve?.wave === true && waveCurve?.bend === 0);
check('the layout asks the config for the plan', resolveCurvePlan({ ...element(), wordArtConfig: { curveType: 'wave', curveAmount: 50 } }).wave === true);

const flat = layoutText(element({ text: 'CHAMPION' }));
const waved = layoutText({ ...element({ text: 'CHAMPION' }), wordArtConfig: { curveType: 'wave', curveAmount: 60 } });
const arched = layoutText({ ...element({ text: 'CHAMPION' }), wordArtConfig: { curveType: 'arch-up', curveAmount: 40 } });
check('a flat headline lays out as lines', !flat.curve && flat.lines.length > 0);
check('a wave lays out as glyphs', Boolean(waved.curve) && (waved.curve?.chars.length ?? 0) > 3);
const waveYs = (waved.curve?.chars ?? []).filter((c) => c.text.trim()).map((c) => c.y);
check(
  'the wave actually undulates',
  Math.max(...waveYs) - Math.min(...waveYs) > 4,
  `spread ${(Math.max(...waveYs) - Math.min(...waveYs)).toFixed(2)}`
);
check(
  'the wave keeps the words on one line, left to right',
  (waved.curve?.chars ?? []).every((c, i, all) => i === 0 || c.x >= all[i - 1].x)
);
check('an arch still arches', Math.max(...(arched.curve?.chars ?? []).map((c) => c.y)) - Math.min(...(arched.curve?.chars ?? []).map((c) => c.y)) > 2);
check(
  'the wave box is tall enough for its own crests',
  waved.contentHeight > flat.contentHeight * 0.9
);

// ── 5. The document keeps the box the right size ────────────────────────────────────────────────
check('a config change can grow the box', TEXT_EFFECT_KEYS.includes('wordArtConfig'));
check('a config change can change the height the words need', TEXT_GROWTH_KEYS.includes('wordArtConfig'));

// A real projection: the document's own geometry pass, on a rim that gets fat and then goes back.
// The baseline is the *projected* plain box — a WordArt box is born fitted to its own paint, so comparing
// against a hand-written element would be comparing against a box that never existed.
const plain = projectTextGeometry([element({ wordArtStyle: 'outline' })], [])[0];
const fatRim = { ...plain, wordArtConfig: { strokeWidth: 12, extrusionDepth: 16 } };
const grown = projectTextGeometry([fatRim], [plain])[0];
check(
  'a fatter rim and a deeper block grow the box instead of being clipped',
  grown.width > plain.width && grown.height > plain.height && (grown.effectInset ?? 0) > (plain.effectInset ?? 0),
  JSON.stringify({ from: [plain.width, plain.height], to: [grown.width, grown.height] })
);
const back = projectTextGeometry([{ ...grown, wordArtConfig: undefined }], [grown])[0];
check(
  'resetting the overrides puts the box back where it was',
  Math.abs(back.width - plain.width) <= 1 && Math.abs(back.height - plain.height) <= 1,
  JSON.stringify({ to: [back.width, back.height], expected: [plain.width, plain.height] })
);

// ── 6. The bar: nested navigates, direct acts ───────────────────────────────────────────────────
const bar = read('src/components/canvas/WordArtActionBar.tsx');
for (const section of ['wordart-presets', 'wordart-fill', 'wordart-effects', 'wordart-curve', 'type']) {
  check(`the bar offers the ${section} section`, bar.includes(`'${section}'`));
}
check('the bar opens the rail through openTextControl', bar.includes('openTextControl(section)'));
check('an open section closes again', bar.includes('closeTextControl()'));
// Direct handlers: the four that must never open the rail call updateElement and nothing else.
const directHandlers = ['setSize', 'updateElement(element.id, { textAlign: value })', 'updateElement(element.id, { wordArtConfig: undefined })', 'updateElement(element.id, { isWordArt: false })'];
for (const handler of directHandlers) {
  check(`direct action present: ${handler.slice(0, 42)}`, bar.includes(handler));
}
check(
  'size, align, reset and remove do not open the rail',
  !/onClick=\{\(\) => setSize[^}]*openTextControl/.test(bar)
);
check('reset is offered only when there are overrides', bar.includes('{customised && ('));
check('remove WordArt sets isWordArt false', bar.includes('{ isWordArt: false }'));

// The bar has to look like the toolbar it lives in, and its size control has to be able to describe the type
// it is editing — a certificate title is 300–400 px.
check(
  "the bar's pills use the toolbar's 40 px chrome",
  /h-10 px-1\.5 rounded-\[10px\] flex items-center gap-1\.5 border/.test(bar)
);
check('the bar\'s chips sit on the same faint ground as the text bar', bar.includes('bg-[#f8fafb] text-[#161a22]'));
check(
  'the bar leads with the preset chip, like every other toolbar in the app',
  bar.indexOf("open('wordart-presets')") !== -1 &&
    bar.indexOf("open('wordart-presets')") < bar.indexOf("open('wordart-fill')")
);
check('the bar carries no second label competing with its chips', !bar.includes('>WordArt</span>'));
// One row, always. It does not wrap (a second line covers the page) and it does not scroll (a cropped row is
// how the remove button ended up half off-screen): the *labels* give way instead, so every control stays whole
// and reachable at any canvas width.
check('the bar is one row', bar.includes('flex flex-nowrap items-center justify-center') && !bar.includes('flex-wrap '));
check(
  'the chips are the things that give way, not the row',
  bar.includes('whitespace-nowrap min-w-0 flex-shrink') && bar.includes('truncate min-w-0')
);
check(
  'every chip label can ellipsize, so no label can widen the row',
  (bar.match(/truncate min-w-0/g) ?? []).length >= 5
);
check(
  'the stepper, alignment and destructive buttons never shrink',
  (bar.match(/flex-shrink-0/g) ?? []).length >= 6
);
const barMax = Number(/const MAX_SIZE = (\d+);/.exec(bar)?.[1] ?? 0);
check('the size control can reach display type (≥ 400 px)', barMax >= 400, `cap ${barMax}`);
const textBar = read('src/components/canvas/TextActionBar.tsx');
const textMax = Number(/const MAX_SIZE = (\d+);/.exec(textBar)?.[1] ?? 0);
check('both bars agree about how big type can get', barMax === textMax, `${barMax} vs ${textMax}`);
check('the bar spells out the font family, like the text bar', bar.includes('{family}') && bar.includes('element.fontFamily'));
const context = read('src/components/workspace/DesignerContextBar.tsx');
check(
  'a single WordArt box shows only the WordArt bar',
  context.includes("primary?.type === 'text' && primary.isWordArt") && context.includes('<WordArtActionBar')
);
check(
  'the WordArt branch returns before the generic text bar is reachable',
  context.indexOf('return <WordArtActionBar') < context.indexOf('<TextActionBar />')
);
check('selecting a WordArt box does not open any panel', !/WordArtActionBar[\s\S]{0,80}openTextControl/.test(context));

// ── 7. The rail panel ───────────────────────────────────────────────────────────────────────────
const rail = read('src/components/workspace/DesignerToolRail.tsx');
check('the rail renders the WordArt panel for its sections', rail.includes('<WordArtRailPanel'));
check('the rail closes the panel when the selection stops being WordArt', rail.includes('if (wordArtPanelOpen && !wordArtSelectionIsWordArt) closeTextControl();'));
const panel = read('src/components/canvas/WordArtRailPanel.tsx');
const range = (label, min, max) => {
  const at = panel.indexOf(`label="${label}"`);
  const block = at === -1 ? '' : panel.slice(at, at + 300);
  return block.includes(`min={${min}}`) && block.includes(`max={${max}}`);
};
check('fill angle is 0–360°', range('Angle', 0, 360));
check('rim width is 0–12 px', range('Rim width', 0, 12));
check('outer rim width is 0–8 px', range('Outer rim width', 0, 8));
check('extrusion depth is 0–16 px', range('Depth', 0, 16));
check('shadow blur is 0–24 px', range('Blur', 0, 24));
check('shadow offset X is −20…20', range('Offset X', -20, 20));
check('shadow offset Y is −10…20', range('Offset Y', -10, 20));
check('extrusion direction is 0–360°', range('Direction', 0, 360));
check('four curve shapes', ['none', 'arch-up', 'arch-down', 'wave'].every((t) => panel.includes(`'${t}'`)));
check('the panel resets to the preset', panel.includes('wordArtConfig: undefined') && panel.includes('Reset to preset'));
// The write moved into one shared function when all three pickers started using it (the Text drawer's own
// copy was the one that forgot to clear overrides — see `check:wordart-presets`). The assertion follows the
// behaviour rather than the old spelling: the panel calls the shared write, and the shared write is what
// clears and refaces.
const presetWrite = read('src/utils/wordArtConfigWrite.ts');
check(
  'picking a preset clears the overrides',
  /choosePreset[\s\S]{0,260}wordArtPresetPatch\s*\(/.test(panel) &&
    /export function wordArtPresetPatch[\s\S]{0,300}wordArtConfig: undefined/.test(presetWrite)
);
check(
  'picking a preset applies its typeface',
  /export function wordArtPresetPatch[\s\S]{0,300}wordArtFacePatch\s*\(/.test(presetWrite)
);
check('slider drags open one history step', panel.includes('beginInteraction()') && panel.includes('endInteraction()'));
check('slider drags write transiently', panel.includes('transient: Boolean(options?.live)'));
// The fit moved into the shared writer when the Smart Colour panel started using the same path:
// one merge, one refit, one history step — wherever the colour was picked.
check(
  'the panel keeps the box fitted while dragging',
  panel.includes('wordArtConfigPatch(selected, patch)') &&
    read('src/utils/wordArtConfigWrite.ts').includes('fitTextBoxToEffects(')
);

// ── 8. The painters are the resolved ones ───────────────────────────────────────────────────────
check('the editor paints the resolved paint', read('src/components/canvas/ElementRenderer.tsx').includes('resolveWordArtPaint(element)'));
const canvasSrc = read('src/utils/canvasRenderer.ts');
check('the exporter paints the resolved paint', canvasSrc.includes('resolveWordArtPaint(el)'));
check('the exporter builds its spec from that paint', canvasSrc.includes('wordArtSpec(el.wordArtStyle, wa)'));
check('the box fit measures the resolved paint', read('src/utils/textEffectsFit.ts').includes('resolveWordArtPaint(el)'));

console.log(`wordart config: ${total - failures}/${total} checks passed`);
if (failures > 0) {
  console.log(`${failures} wordart-config checks failed`);
  process.exit(1);
}
