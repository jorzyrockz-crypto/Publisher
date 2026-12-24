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
 * And the box's growth for that paint must not move the type: a fitted box keeps its letters where they were (section 5b).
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
import { layoutText, resolveCurvePlan, verticalOffset } from '../src/utils/textLayout.ts';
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
  'gallery offers every usable style, legacy colourways and school styles included',
  hiddenColorways.every((id) => WORD_ART_GALLERY_STYLES.some((style) => style.id === id)) &&
    WORD_ART_GALLERY_STYLES.some((style) => style.id === 'cartoon-bubble-blue') &&
    ['eco-leaf', 'underwater-bubble', 'chrome', 'gradient-blue', 'brush-blush', 'champs-level-emergent'].every(
      (id) => WORD_ART_GALLERY_STYLES.some((style) => style.id === id)
    ) &&
    WORD_ART_GALLERY_STYLES.length === WORD_ART_STYLES.length
);
check(
  'legacy colorways retain their renderer paint specs',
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
check('a multi-block shadow keeps all blocks and adds the configured one', twoBlocks?.shadows.length === 3 && twoBlocks?.castShadow?.dy === 9);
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

// ── 5b. A box that grew for its paint keeps its letters where they were ────────────────────
// `fitTextBoxToEffects` grows the box by the room the paint needs and says it does so "with the letters kept exactly where they were".
// The numbers it writes (x, y, size, padding) only keep that promise if the layout reads them the way the fit assumes. It did not:
// `padding` moves a straight block in from the left and right but never down from the top, so a box that grew upward took the letters
// with it — they rode up by the whole inset while staying put sideways — and a curve, which reads `padding` for how wide a row may be
// and how big the circle can get, re-shaped by the width of the glow. So this asks the layout where the letters end up, before and
// after the document's own geometry pass (`projectTextGeometry`, the pass a master-page write, a WordArt write and — since
// `check:text-wiring` — an ordinary page write all run), rather than trusting the box's numbers.
/** A heading as the Text panel adds one: top-aligned, 360 × 84 at 100, 100. */
const headingEl = (patch = {}) => ({
  id: 'h-1', type: 'text', name: 'h-1', x: 100, y: 100, width: 360, height: 84, rotation: 0, zIndex: 1,
  text: 'Add a heading', fontFamily: 'Inter', fontSize: 38, fontWeight: 'bold', fontStyle: 'normal', textDecoration: 'none',
  color: '#1e293b', textAlign: 'left', verticalAlign: 'top', columns: 1, columnGap: 12, lineHeight: 1.2, padding: 8, visible: true,
  ...patch,
});
/** Where every run of letters (or every glyph on a curve) sits on the page, from `layoutText` and `verticalOffset` — what the canvas and the export both read. */
const lettersOf = (el) => {
  const layout = layoutText(el);
  const top = el.y + verticalOffset(layout, el);
  if (layout.curve) return { points: layout.curve.chars.map((c) => [el.x + c.x, top + c.y]) };
  return {
    points: layout.lines.flatMap((line) => line.runs.map((run) => [el.x + run.x, top + line.textTop + run.baselineShift])),
    blockTop: top,
    blockBottom: top + layout.contentHeight,
  };
};
/** The furthest any letter is from where it was (Infinity when the two layouts do not have the same letters). */
const movedBy = (a, b) =>
  a.points.length !== b.points.length || a.points.length === 0
    ? Infinity
    : Math.max(...a.points.map(([x, y], i) => Math.hypot(x - b.points[i][0], y - b.points[i][1])));
const STILL = 1e-6;
const px = (v) => (Number.isFinite(v) ? `${v.toFixed(2)} px` : 'a different set of letters');
/** The document's own geometry pass for one element changing from `before` to `before + patch`. */
const pass = (before, patch) => projectTextGeometry([{ ...before, ...patch }], [before])[0];

for (const verticalAlign of ['top', 'middle', 'bottom']) {
  for (const effect of ['shadow', 'neon', 'fire']) {
    const before = headingEl({ verticalAlign });
    const after = pass(before, { textEffect: effect });
    const inset = after.effectInset ?? 0;
    check(`${verticalAlign} + ${effect}: the box is given room (effectInset ${inset}), so the next checks are not vacuous`, inset > 0);
    const moved = movedBy(lettersOf(before), lettersOf(after));
    check(`${verticalAlign} + ${effect}: the letters have not moved`, moved < STILL, `moved ${px(moved)}`);
    const b = lettersOf(after);
    check(`${verticalAlign} + ${effect}: …with at least the inset of room above the letters`, b.blockTop - after.y >= inset - STILL, `${(b.blockTop - after.y).toFixed(2)} above, wanted ${inset}`);
    check(`${verticalAlign} + ${effect}: …and below them`, after.y + after.height - b.blockBottom >= inset - STILL, `${(after.y + after.height - b.blockBottom).toFixed(2)} below, wanted ${inset}`);
  }
}
{
  const before = headingEl({ text: 'A classroom bulletin needs a sentence long enough to wrap three or four times at a large size.', fontSize: 20, height: 140 });
  const moved = movedBy(lettersOf(before), lettersOf(pass(before, { textEffect: 'neon' })));
  check('a wrapped paragraph keeps every line where it was, and wraps at the same words', moved < STILL, px(moved));
}
{
  // A curve builds its own glyph positions from `padding`. How wide a row may be, how big the circle can get and where a wave centres
  // depend on the padding the type was set with, not on the room an effect asked for. They used to, so a glow pinched the arc.
  const arc = headingEl({ textCurve: 40, height: 150 });
  check('(the arc really is laid out as an arc, so the next check is not vacuous)', Boolean(layoutText(arc).curve) && !resolveCurvePlan(arc).wave);
  const arcAfter = pass(arc, { textEffect: 'neon' });
  check('(…and it was given room)', (arcAfter.effectInset ?? 0) > 0);
  check('an arc keeps every letter where it was when it is given room for a glow', movedBy(lettersOf(arc), lettersOf(arcAfter)) < STILL, px(movedBy(lettersOf(arc), lettersOf(arcAfter))));

  // A word wider than the box, on a near-full ring: the one case where the circle is held to what the box can carry.
  const ring = headingEl({ text: 'Supercalifragilisticexpialidocious', textCurve: 90, width: 300, height: 220 });
  check('(the ring really is laid out as an arc)', Boolean(layoutText(ring).curve) && !resolveCurvePlan(ring).wave);
  const ringAfter = pass(ring, { textEffect: 'neon' });
  check('a near-full ring, with a word wider than its box, keeps every letter where it was', movedBy(lettersOf(ring), lettersOf(ringAfter)) < STILL, px(movedBy(lettersOf(ring), lettersOf(ringAfter))));

  const wave = headingEl({ isWordArt: true, wordArtStyle: 'outline', wordArtConfig: { curveType: 'wave', curveAmount: 60 }, height: 150 });
  check('(the wave really is laid out as a wave)', Boolean(layoutText(wave).curve) && resolveCurvePlan(wave).wave);
  const waveAfter = pass(wave, { wordArtConfig: { ...wave.wordArtConfig, shadowBlur: 60 } });
  check('(…and it was given room)', (waveAfter.effectInset ?? 0) > 0);
  check('a wave keeps every letter where it was when it is given room for a shadow', movedBy(lettersOf(wave), lettersOf(waveAfter)) < STILL, px(movedBy(lettersOf(wave), lettersOf(waveAfter))));
}
{
  // No effect, no change: a box with no `effectInset` renders exactly as it did before the inset existed, for any alignment.
  let same = true;
  let detail = '';
  for (const verticalAlign of ['top', 'middle', 'bottom']) {
    for (const height of [40, 84, 300]) {
      const el = headingEl({ verticalAlign, height, padding: 8 });
      const layout = layoutText(el);
      const boxH = Math.max(1, el.height - 16);
      const legacy = verticalAlign === 'middle' ? Math.max(0, (boxH - layout.contentHeight) / 2) : verticalAlign === 'bottom' ? Math.max(0, boxH - layout.contentHeight) : 0;
      if (Math.abs(verticalOffset(layout, el) - legacy) > STILL) {
        same = false;
        detail = `${verticalAlign}, height ${height}: ${verticalOffset(layout, el)} vs ${legacy}`;
      }
    }
  }
  check('a straight box with no effect inset is laid out exactly as before (no saved document without an effect moves)', same, detail);

  // A saved document opens exactly as it was drawn. A box fitted before `effectRoom` existed has an `effectInset` and no room: the old layout
  // never set its type down by the inset, so its letters were drawn where its top edge put them, and this layout must put them there too.
  // The numbers are a real save — Gold 3D Extrusion added from the Text tab's gallery on the build before this one, stored fitted (x 73,
  // y 73, 402 × 126, padding 29, effectInset 21); on the build with the room unconditional its letters sat 21 px lower (a span's `top`
  // 7.6 → 28.6 px) and this pins that they do not. Section 5b's passes through `projectTextGeometry` write the room; this box has none.
  let asDrawn = true;
  let asDrawnDetail = '';
  for (const verticalAlign of ['top', 'middle', 'bottom']) {
    const saved = headingEl({ x: 73, y: 73, width: 402, height: 126, padding: 29, effectInset: 21, isWordArt: true, wordArtStyle: 'gold3d', text: 'HEADLINE', verticalAlign });
    const layout = layoutText(saved);
    const boxH = Math.max(1, saved.height - layout.padding * 2);
    const legacy = verticalAlign === 'middle' ? Math.max(0, (boxH - layout.contentHeight) / 2) : verticalAlign === 'bottom' ? Math.max(0, boxH - layout.contentHeight) : 0;
    const shift = verticalOffset(layout, saved) - legacy;
    if (Math.abs(shift) > STILL) {
      asDrawn = false;
      asDrawnDetail = `${verticalAlign}: ${shift} px lower than it was drawn`;
    }
  }
  check('a saved fitted box (a gallery WordArt: effectInset 21, no effectRoom) opens with its text exactly where it was drawn', asDrawn, asDrawnDetail);

  // Editing a saved box's effect from here: when the paint grows, the letters stay where the box drew them (only the growth is room);
  // when the effect is taken away, the box shrinks as it always did.
  {
    const saved = headingEl({ x: 73, y: 73, width: 402, height: 126, padding: 29, effectInset: 21, isWordArt: true, wordArtStyle: 'gold3d', text: 'HEADLINE' });
    const bigger = pass(saved, { wordArtConfig: { shadowBlur: 60 } });
    const growth = (bigger.effectInset ?? 0) - 21;
    check('(editing a saved box grows its inset, so the next checks are not vacuous)', growth > 0, `inset ${bigger.effectInset}`);
    check('…the room it is given is only the growth, not the inset it already had', Math.abs((bigger.effectRoom ?? -1) - growth) < STILL, `room ${bigger.effectRoom}, growth ${growth}`);
    check('…and its letters stay where they were drawn', movedBy(lettersOf(saved), lettersOf(bigger)) < STILL, px(movedBy(lettersOf(saved), lettersOf(bigger))));
    const gone = pass(saved, { isWordArt: false, wordArtStyle: undefined, wordArtConfig: undefined });
    check('…and taking its effect away never leaves room behind', (gone.effectInset ?? 0) === 0 && (gone.effectRoom ?? 0) === 0, `inset ${gone.effectInset}, room ${gone.effectRoom}`);
  }
  // A box fitted by this layout, walked through bigger and smaller effects: at every step the letters are where the plain heading had them,
  // so the room has to follow the inset up AND down (a room copied from one step's growth, or never lowered, drifts on the way back).
  for (const verticalAlign of ['top', 'middle', 'bottom']) {
    const plain = headingEl({ verticalAlign });
    let step = plain;
    let worst = 0;
    let walked = '';
    for (const effect of ['shadow', 'neon', 'fire', 'shadow', 'neon', 'none']) {
      step = pass(step, { textEffect: effect });
      const d = movedBy(lettersOf(plain), lettersOf(step));
      if (!(d <= worst)) worst = d;
      walked += `${effect}:${(step.effectInset ?? 0)}/${(step.effectRoom ?? 0)} `;
    }
    check(`${verticalAlign}: walked shadow → neon → fire → shadow → neon → none, the letters never leave where the plain heading had them`, worst < STILL, `${px(worst)} (inset/room ${walked.trim()})`);
  }
  // The same for a box that was fitted by this layout: taking the paint away puts the letters nowhere new, and leaves no room behind.
  for (const verticalAlign of ['top', 'middle', 'bottom']) {
    const plain = headingEl({ verticalAlign });
    const fitted = pass(plain, { textEffect: 'neon' });
    const cleared = pass(fitted, { textEffect: 'none' });
    check(`${verticalAlign}: taking an effect away leaves no room behind (inset ${cleared.effectInset ?? 0}, room ${cleared.effectRoom ?? 0})`, (cleared.effectInset ?? 0) === 0 && (cleared.effectRoom ?? 0) === 0);
    check(`${verticalAlign}: …and the letters are where they were before the effect was ever chosen`, movedBy(lettersOf(plain), lettersOf(cleared)) < STILL, px(movedBy(lettersOf(plain), lettersOf(cleared))));
  }

  // Curves have no formula to compare with, so these are the numbers the layout produced before the inset existed (taken from the
  // commit this section was added on top of, headless text metrics, six decimals): glyph count, first / middle / last glyph, block height.
  const GOLDEN = {
    arc: { patch: { textCurve: 40 }, n: 13, pts: [[86.295307, 92.190528], [180, 30.8], [273.704693, 92.190528]], h: 121.924892 },
    ring: { patch: { text: 'Supercalifragilisticexpialidocious', textCurve: 90, width: 300, height: 220 }, n: 34, pts: [[105.501021, 251.841694], [159.552359, 31.197415], [194.498979, 251.841694]], h: 275.671499 },
    wave: { patch: { isWordArt: true, wordArtStyle: 'outline', wordArtConfig: { curveType: 'wave', curveAmount: 60 } }, n: 13, pts: [[53.44, 76.010235], [172, 67.28], [290.56, 58.549765]], h: 124.26 },
  };
  for (const [name, g] of Object.entries(GOLDEN)) {
    const curve = layoutText(headingEl({ height: 150, ...g.patch })).curve;
    const at = [0, Math.floor(curve.chars.length / 2), curve.chars.length - 1].map((i) => [curve.chars[i].x, curve.chars[i].y]);
    const same3 = curve.chars.length === g.n && Math.abs(curve.contentHeight - g.h) < 1e-4 && at.every(([x, y], i) => Math.abs(x - g.pts[i][0]) < 1e-4 && Math.abs(y - g.pts[i][1]) < 1e-4);
    check(`a plain ${name} lays out exactly as it did before (${g.n} glyphs, to 4 decimals)`, same3, JSON.stringify({ n: curve.chars.length, at, h: curve.contentHeight }));
  }

  // A curve saved with an inset and no room is shaped from the whole padding, as it was: pinched by the width of its glow and, with the
  // gate's headless metrics, one glyph short (the row broke at the space). The boxes are written out as the build before the room stored
  // them (a saved document is literal, not whatever the fit would write today — the wave's height differs, because growth measures the layout),
  // and the numbers are what that build's layout drew in them.
  const LEGACY = {
    arc: { box: { x: 47, y: 47, width: 466, height: 256, padding: 61, effectInset: 53, textEffect: 'neon', textCurve: 40 }, n: 12, pts: [[194.247409, 98.344091], [194.247409, 143.944091], [284.867077, 160.389136]], h: 137.598899 },
    ring: { box: { x: 47, y: 47, width: 406, height: 326, padding: 61, effectInset: 53, textEffect: 'neon', textCurve: 90, text: 'Supercalifragilisticexpialidocious' }, n: 34, pts: [[179.009246, 202.970305], [208.149967, 84.014259], [226.990754, 202.970305]], h: 172.265504 },
    wave: { box: { x: 58, y: 58, width: 444, height: 270, padding: 50, effectInset: 42, isWordArt: true, wordArtStyle: 'outline', wordArtConfig: { curveType: 'wave', curveAmount: 60, shadowBlur: 60 } }, n: 12, pts: [[132.48, 130.722406], [132.48, 190.44537], [231.28, 139.051921]], h: 169.86 },
  };
  for (const [name, g] of Object.entries(LEGACY)) {
    const saved = headingEl(g.box);
    const curve = layoutText(saved).curve;
    const at = [0, Math.floor(curve.chars.length / 2), curve.chars.length - 1].map((i) => [curve.chars[i].x, curve.chars[i].y]);
    const same3 = curve.chars.length === g.n && Math.abs(curve.contentHeight - g.h) < 1e-4 && at.every(([x, y], i) => Math.abs(x - g.pts[i][0]) < 1e-4 && Math.abs(y - g.pts[i][1]) < 1e-4);
    check(`a saved ${name} (inset, no room) is shaped exactly as it was drawn (${g.n} glyphs, to 4 decimals)`, same3, JSON.stringify({ n: curve.chars.length, at, h: curve.contentHeight }));
  }
}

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
// The bar itself opens no section on selection — that much is unchanged. What selection *does* open
// is the Edit drawer, and only that: see the rail pins in §7.
check('the WordArt branch of the bar opens no section by itself', !/WordArtActionBar[\s\S]{0,80}openTextControl/.test(context));

// ── 7. The rail panel ───────────────────────────────────────────────────────────────────────────
const rail = read('src/components/workspace/DesignerToolRail.tsx');
check('the rail renders the WordArt panel for its sections', rail.includes('<WordArtRailPanel'));
check('the rail closes the panel when the selection stops being WordArt', rail.includes('if (wordArtPanelOpen && !wordArtSelectionIsWordArt) closeTextControl();'));
// A WordArt box has no default panel to open, so selection itself hands the drawer the Edit pane —
// on the edge only, so a panel closing or another pane being chosen does not drag it back.
check(
  'selecting a WordArt box hands the drawer its Edit pane, on the selection edge only',
  /if \(!singleSelectionKey \|\| singleSelectionKey === previous\) return;\s*if \(!wordArtSelectionIsWordArt\) return;/.test(rail) &&
    /setActiveDrawer\('edit'\);\s*setDrawerOpen\(true\);/.test(rail)
);
check(
  'a panel already standing in for the box keeps the drawer as it is',
  rail.includes('if (textControlSection || collageControlSection || colourControl) return;')
);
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
{
  const circleAt = panel.indexOf("value === 'circle'");
  const circleBranch = circleAt === -1 ? '' : panel.slice(circleAt, panel.indexOf(": value !== 'none'", circleAt));
  check(
    'Circle always sets the amount to 100',
    circleBranch.includes('{ curveAmount: 100 }') && !circleBranch.includes('config.curveAmount'),
    circleBranch.trim()
  );
  check(
    'other curve shapes keep their amount and only seed a bend when it is 0',
    panel.includes(": value !== 'none' && config.curveAmount === 0") && panel.includes('? { curveAmount: 35 }'),
    'curve click branch'
  );
}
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
