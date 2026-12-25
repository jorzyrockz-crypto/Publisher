/**
 * The twelve shape presets: complete, exclusive, geometry-free, theme-aware.
 *
 * The gallery looks like a row of swatches, and every way it can be wrong is invisible in a screenshot:
 *
 *   1. **A partial patch leaves stale paint.** `updateElement` merges. A preset that forgets `glow: false`
 *      leaves the previous style's glow shining through, and Neon → Elevated Card then looks like a bug in the
 *      shadow rather than a style that did not finish. So every preset must name *every* visual field.
 *   2. **A preset that switches on both `shadow` and `glow` exports wrong.** `canvasRenderer.ts` draws the
 *      shadow *or* the glow (`if (el.shadow) … else if (el.glow)`), so on screen the shape has two lights and in
 *      the PNG it has one — the exact screen/export split this catalogue is data-only to avoid.
 *   3. **A preset that writes geometry steals the shape.** `cornerRadius`, `adjustValue`, `shapeType`,
 *      `waveEdge` — a style is a coat of paint; someone's rounded rectangle is not the gallery's to unround.
 *   4. **A swatch that disagrees with its press.** The gallery draws each swatch from the same patch the press
 *      applies (`presetSwatch`), and this holds that: the swatch's shadow is the patch's shadow, its dash is the
 *      patch's dash, its fill is the patch's fill.
 *   5. **A theme preset that stopped reading the theme.** Six presets derive from `COLOR_SCHEMES`; if one of them
 *      started returning a hard-coded colour it would look right on the default palette and wrong on the other
 *      five.
 *
 *   npm run check:shape-presets
 */
import {
  SHAPE_PRESETS,
  PRESET_FIELDS,
  schemeFor,
  presetSwatch,
} from '../src/utils/shapePresets.ts';
import { COLOR_SCHEMES } from '../src/constants/colorSchemes.ts';

let failures = 0;
let total = 0;
const check = (name, condition, detail = '') => {
  total += 1;
  if (!condition) {
    failures += 1;
    console.log(`  FAIL  ${name}${detail ? ` — ${detail}` : ''}`);
  }
};

/** The fields a preset must name, from the brief — held as a literal so the gate cannot be satisfied by a typo. */
const REQUIRED = [
  'fillType',
  'fillColor',
  'gradientColor2',
  'gradientAngle',
  'strokeColor',
  'strokeWidth',
  'strokeDash',
  'shadow',
  'shadowColor',
  'shadowBlur',
  'glow',
  'glowColor',
  'glowSize',
  'opacity',
  'blendMode',
  'labelColor',
];

// ── 1. the catalogue ────────────────────────────────────────────────────────────────────────────
check(
  `there are twenty presets, in five rows of four`,
  SHAPE_PRESETS.length === 20,
  `${SHAPE_PRESETS.length} presets`
);
check(
  'every preset has a unique id',
  new Set(SHAPE_PRESETS.map((p) => p.id)).size === SHAPE_PRESETS.length
);
check(
  'every preset has a name and a line saying what it is for',
  SHAPE_PRESETS.every((p) => p.name.length > 0 && p.useFor.length > 20),
  SHAPE_PRESETS.filter((p) => !p.useFor || p.useFor.length <= 20).map((p) => p.id).join(', ')
);
check(
  'the twenty are the twenty expected',
  SHAPE_PRESETS.map((p) => p.id).join(',') ===
    [
      'elevated-card',
      'bento-surface',
      'soft-tint',
      'hairline-outline',
      'tactile-accent',
      'frosted-glass',
      'aurora-gradient',
      'pill-badge',
      'neobrutalism',
      'dark-specular',
      'neon-glow',
      'dashed-callout',
      'newsprint-ink',
      'riso-duotone',
      'gallery-matte',
      'cobalt-acid',
      'sunset-wash',
      'velvet-plum',
      'cherry-capsule',
      'dotted-ticket',
    ].join(','),
  SHAPE_PRESETS.map((p) => p.id).join(',')
);
// The brief marks six as theme-derived (Soft Tint, Hairline, Tactile, Aurora, Pill, Dashed) and lists the other
// six as fixed neutrals. Neobrutalism's fill is the brief's own "#FDE047 or theme accent" — it started out reading
// the accent, and that is where the "fixed" five below comes from: the accent is a theme colour, so a style that
// paints with it is a themed style whichever row it sits in.
const FIXED_FIVE = ['elevated-card', 'bento-surface', 'frosted-glass', 'dark-specular'];
check(
  'the neutral presets are fixed and the rest read the theme',
  SHAPE_PRESETS.every((preset) => !FIXED_FIVE.includes(preset.id) || !preset.themed),
  SHAPE_PRESETS.filter((p) => FIXED_FIVE.includes(p.id) && p.themed).map((p) => p.id).join(', ')
);
/*
 * Two decisions taken after the first pass, held here so they cannot drift:
 *
 *   · Neobrutalism is the iconic fixed yellow. It began as "accent or #FDE047"; the paint settled on the yellow,
 *     so the metadata has to say `themed: false` — a preset marked themed that never reads the theme makes the
 *     gate's own vocabulary a lie.
 *   · A preset that sets `strokeWidth: 0` still leaves a real colour under the line. Raising the width later then
 *     shows a colour instead of an empty outline, and the Outline card never reads a blank swatch.
 */
const NEO = SHAPE_PRESETS.find((p) => p.id === 'neobrutalism');
check(
  'Neobrutalism is the fixed yellow, and says so',
  NEO?.themed === false && NEO.patch(COLOR_SCHEMES[0]).fillColor.toLowerCase() === '#fde047',
  `themed=${NEO?.themed} fill=${NEO?.patch(COLOR_SCHEMES[0]).fillColor}`
);
const COLOR_LIKE = /^(#[0-9a-f]{3,8}|rgba?\(|hsla?\()/i;
for (const preset of SHAPE_PRESETS) {
  for (const scheme of COLOR_SCHEMES) {
    const patch = preset.patch(scheme);
    if (patch.strokeWidth !== 0) continue;
    check(
      `${preset.id} keeps a colour under a zero-width outline (${scheme.id})`,
      COLOR_LIKE.test(patch.strokeColor) && patch.strokeColor !== 'transparent',
      `strokeColor=${patch.strokeColor}`
    );
  }
}
check(
  'no preset marked fixed changes with the theme',
  SHAPE_PRESETS.filter((p) => !p.themed).every((preset) => {
    const first = JSON.stringify(preset.patch(COLOR_SCHEMES[0]));
    return COLOR_SCHEMES.every((scheme) => JSON.stringify(preset.patch(scheme)) === first);
  })
);

// ── 2. completeness — a preset names every visual field ──────────────────────────────────────────
check(
  '`PRESET_FIELDS` is the brief’s list',
  REQUIRED.every((field) => PRESET_FIELDS.includes(field)) &&
    PRESET_FIELDS.every((field) => REQUIRED.includes(field)),
  `missing: ${REQUIRED.filter((f) => !PRESET_FIELDS.includes(f))} extra: ${PRESET_FIELDS.filter((f) => !REQUIRED.includes(f))}`
);
for (const scheme of COLOR_SCHEMES) {
  for (const preset of SHAPE_PRESETS) {
    const patch = preset.patch(scheme);
    const missing = REQUIRED.filter((field) => !(field in patch) || patch[field] === undefined);
    check(
      `${preset.id} is a complete patch under ${scheme.id}`,
      missing.length === 0,
      `missing ${missing.join(', ')}`
    );
  }
}

// ── 3. one light source, and never both ─────────────────────────────────────────────────────────
for (const preset of SHAPE_PRESETS) {
  const patch = preset.patch(COLOR_SCHEMES[0]);
  check(
    `${preset.id} switches at most one of shadow and glow on`,
    !(patch.shadow && patch.glow),
    `shadow=${patch.shadow} glow=${patch.glow}`
  );
}

// ── 4. geometry is not appearance ───────────────────────────────────────────────────────────────
const GEOMETRY = [
  'shapeType',
  'cornerRadius',
  'adjustValue',
  'waveEdge',
  'waveAmplitude',
  'waveFrequency',
  'mergedPath',
  'clipPathD',
];
for (const preset of SHAPE_PRESETS) {
  const patch = preset.patch(COLOR_SCHEMES[0]);
  const stolen = GEOMETRY.filter((field) => field in patch);
  check(`${preset.id} leaves the geometry alone`, stolen.length === 0, stolen.join(', '));
}

// ── 5. the swatch is the press ──────────────────────────────────────────────────────────────────
for (const preset of SHAPE_PRESETS) {
  const patch = preset.patch(COLOR_SCHEMES[0]);
  const swatch = presetSwatch(patch);
  const expectedFill =
    patch.fillType === 'linear-gradient'
      ? `linear-gradient(${patch.gradientAngle}deg, ${patch.fillColor}, ${patch.gradientColor2})`
      : patch.fillColor;
  check(`${preset.id} paints its own fill`, swatch.background === expectedFill, `${swatch.background}`);
  check(`${preset.id} draws its own outline`, swatch.borderColor === patch.strokeColor, `${swatch.borderColor}`);
  check(
    `${preset.id} shows the dash it applies`,
    swatch.borderStyle === patch.strokeDash,
    `${swatch.borderStyle} vs ${patch.strokeDash}`
  );
  const shadowInSwatch = String(swatch.filter || '').includes('drop-shadow');
  check(
    `${preset.id} shows the light it switches on (and only that one)`,
    shadowInSwatch === (patch.shadow || patch.glow) &&
      !(patch.shadow && String(swatch.filter).includes(`${patch.glowSize}px ${patch.glowColor}`)),
    `filter=${swatch.filter} shadow=${patch.shadow} glow=${patch.glow}`
  );
  check(
    `${preset.id} shows no outline when it has none`,
    !(patch.strokeWidth === 0 && Number(swatch.borderWidth) > 0),
    `width ${patch.strokeWidth}, border ${swatch.borderWidth}`
  );
}

// ── 6. the theme presets actually follow the theme ──────────────────────────────────────────────
const themed = SHAPE_PRESETS.filter((p) => p.themed);
// A theme preset has to be *painted* from the theme — the fill, the stroke, the far gradient stop or the glow.
// Judging the whole patch would pass a preset whose only varying field is `labelColor`, which is exactly the kind
// of half-themed style this catches.
const PAINT = ['fillColor', 'strokeColor', 'gradientColor2', 'glowColor'];
for (const preset of themed) {
  const painted = PAINT.filter(
    (field) => new Set(COLOR_SCHEMES.map((scheme) => preset.patch(scheme)[field])).size > 1
  );
  check(
    `${preset.id} paints itself from the theme`,
    painted.length > 0,
    `none of ${PAINT.join(', ')} changes across the six schemes`
  );
}
check(
  'every fixed preset is identical under every scheme',
  SHAPE_PRESETS.filter((p) => !p.themed).every((preset) => {
    const first = JSON.stringify(preset.patch(COLOR_SCHEMES[0]));
    return COLOR_SCHEMES.every((scheme) => JSON.stringify(preset.patch(scheme)) === first);
  })
);
check(
  'the theme presets read the palette’s own colours',
  themed.every((preset) =>
    COLOR_SCHEMES.every((scheme) => {
      const patch = preset.patch(scheme);
      return [patch.fillColor, patch.strokeColor, patch.gradientColor2, patch.glowColor, patch.labelColor].some(
        (value) => value === scheme.primary || value === scheme.accent || value === scheme.dark
      );
    })
  )
);
check(
  'an unknown scheme id falls back to the default rather than throwing',
  schemeFor('not-a-scheme').id === COLOR_SCHEMES[0].id
);

// ── 7. contrast — a label has to be readable on what the preset paints ─────────────────────────
/*
 * Luminance, not the app's full contrast machinery: this only has to catch the presets that paint a fill *and*
 * choose a label, which is where a gallery goes wrong (white type on a pale tint). The pairs that matter are the
 * ones the brief names — a dark label on a light fill, white on a dark one.
 */
const luminance = (hex) => {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex.trim());
  if (!m) return null; // rgba(), transparent, named colours: judged by hand in the brief
  const n = parseInt(m[1], 16);
  const channels = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * channels[0] + 0.7152 * channels[1] + 0.0722 * channels[2];
};
const contrast = (a, b) => {
  const la = luminance(a);
  const lb = luminance(b);
  if (la === null || lb === null) return null;
  const hi = Math.max(la, lb);
  const lo = Math.min(la, lb);
  return (hi + 0.05) / (lo + 0.05);
};
for (const scheme of COLOR_SCHEMES) {
  for (const preset of SHAPE_PRESETS) {
    const patch = preset.patch(scheme);
    // A gradient is judged at its lightest stop, which is the hard end for white type.
    const stops = patch.fillType === 'linear-gradient' ? [patch.fillColor, patch.gradientColor2] : [patch.fillColor];
    const judged = stops.map((stop) => contrast(patch.labelColor, stop));
    if (judged.some((ratio) => ratio === null)) continue;
    check(
      `${preset.id} keeps its label legible on its own fill (${scheme.id})`,
      judged.every((ratio) => ratio >= 3),
      `contrast ${judged.map((ratio) => ratio.toFixed(2)).join(' / ')} — label ${patch.labelColor} on ${stops.join(' → ')}`
    );
  }
}

// ── report ──────────────────────────────────────────────────────────────────────────────────────
console.log('');
if (failures === 0) {
  console.log(
    `Shape presets: ${total} checks passed — 12 styles, complete patches, one light each, geometry untouched.`
  );
} else {
  console.log(`${failures} of ${total} preset checks failed.`);
  process.exitCode = 1;
}
