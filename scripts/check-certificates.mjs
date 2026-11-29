/**
 * The twenty certificates, held to the rules the templates promise.
 *
 * A certificate is the one template a school prints and signs, so the failures that matter are the
 * quiet ones: a signature line typed as `'______\nPrincipal'`, a font that is not loaded (so the
 * browser silently substitutes), a logo frame that the design pass fills with stock art, or a WordArt
 * style whose own paint fails contrast against the band it sits on — `enhanceText` then repaints it
 * and the template no longer looks like the one that was designed.
 *
 * Every check below runs on the same object the app ships, and the pipeline checks run the real
 * `enhanceProject` → `polishProject` pair and compare the result to the authored geometry, because
 * "the layout agents must not move this" is a claim about code, not about coordinates.
 *
 *   npm run check:certs
 */
import { existsSync, readFileSync, statSync } from 'node:fs';
import { inflateSync } from 'node:zlib';
import { createServer } from 'vite';

const server = await createServer({
  server: { middlewareMode: true },
  appType: 'custom',
  logLevel: 'error',
});

const { CERTIFICATE_TEMPLATES } = await server.ssrLoadModule(
  '/src/constants/certificateTemplates.ts',
);
const { GOOGLE_FONTS_CATALOG, SYSTEM_FONTS } = await server.ssrLoadModule('/src/constants/fonts.ts');
const { enhanceProject } = await server.ssrLoadModule('/src/utils/templateEnhance.ts');
const { polishProject, polishPage, placeArtwork, TEMPLATE_POLISH_STATS } = await server.ssrLoadModule(
  '/src/utils/templatePolish.ts',
);
const { wordArtCarriesContrast, wordArtPaint } = await server.ssrLoadModule('/src/utils/wordArt.ts');
const { SAMPLE_GRAPHICS } = await server.ssrLoadModule('/src/constants/sampleGraphics.ts');
const { STICKER_CATALOG, getStickerById } = await server.ssrLoadModule(
  '/src/constants/stickerLibrary.ts',
);

let passed = 0;
const failures = [];
const check = (name, condition, detail = '') => {
  if (condition) {
    passed += 1;
    return;
  }
  failures.push(detail ? `${name} — ${detail}` : name);
};

/* ── colour ─────────────────────────────────────────────────────────────────────────────── */

const rgb = (hex) => {
  const clean = String(hex || '').replace('#', '');
  const full =
    clean.length === 3
      ? clean
          .split('')
          .map((c) => c + c)
          .join('')
      : clean;
  if (full.length !== 6) return null;
  return [0, 2, 4].map((i) => parseInt(full.slice(i, i + 2), 16));
};

const luminance = (hex) => {
  const channels = rgb(hex);
  if (!channels) return null;
  const [r, g, b] = channels.map((value) => {
    const c = value / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};

const ratio = (a, b) => {
  const la = luminance(a);
  const lb = luminance(b);
  if (la === null || lb === null) return null;
  const light = Math.max(la, lb);
  const dark = Math.min(la, lb);
  return Math.round(((light + 0.05) / (dark + 0.05)) * 100) / 100;
};

const mixRgb = (a, b, t) => {
  const ca = rgb(a);
  const cb = rgb(b);
  if (!ca || !cb) return a;
  const out = ca.map((v, i) => Math.round(v + (cb[i] - v) * Math.min(1, Math.max(0, t))));
  return `#${out.map((v) => v.toString(16).padStart(2, '0')).join('')}`;
};

const centreOf = (el) => ({ x: el.x + el.width / 2, y: el.y + el.height / 2 });
const contains = (el, point) =>
  point.x >= el.x - 1 &&
  point.x <= el.x + el.width + 1 &&
  point.y >= el.y - 1 &&
  point.y <= el.y + el.height + 1;

/** What the letters actually sit on: the topmost shape under them, sampled where they sit. */
const backdropFor = (el, elements, page) => {
  const point = centreOf(el);
  const under = elements
    .filter((other) => other.id !== el.id && other.type === 'shape' && (other.zIndex ?? 0) < (el.zIndex ?? 0))
    .filter((other) => (other.width * other.height) < page.width * page.height * 0.85)
    .filter((other) => other.fillType === 'linear-gradient' || (other.fillColor && other.fillColor !== 'transparent'))
    .filter((other) => contains(other, point))
    .sort((a, b) => (b.zIndex ?? 0) - (a.zIndex ?? 0));
  const top = under[0];
  if (!top) return page.backgroundColor || '#ffffff';
  if (top.fillType === 'linear-gradient') {
    const vertical = (top.gradientAngle ?? 90) % 180 === 90;
    const t = vertical
      ? (point.y - top.y) / Math.max(1, top.height)
      : (point.x - top.x) / Math.max(1, top.width);
    return mixRgb(top.fillColor || '#ffffff', top.gradientColor2 || '#ffffff', t);
  }
  if (top.fillType === 'pattern') return page.backgroundColor || '#ffffff';
  return top.fillColor || page.backgroundColor || '#ffffff';
};

const isBackground = (el, page) =>
  (el.type === 'shape' || el.type === 'image') &&
  el.width * el.height >= page.width * page.height * 0.85;

/** The DepEd letterhead's prefix (`dp-ac`, `dp-k3m`, …), read from the page it belongs to. */
const prefixOf = (elements, _spec) =>
  (elements.find((el) => el.type === 'text' && /-region$/.test(el.id))?.id ?? '-region').replace(/-region$/, '');

const signatureIds = (elements) =>
  [
    ...new Set(
      elements
        .filter((el) => el.type === 'text' && /-sig(?:-[lrc])?-(name|role)$/.test(el.id))
        .map((el) => el.id.replace(/-(name|role)$/, '')),
    ),
  ];

/* ── what each certificate promises ─────────────────────────────────────────────────────── */

const SPECS = {
  'cert-school-honor-roll': {
    wordArt: { 'ch-title': ['trophy-gold', 'Playfair Display'] },
    gradients: [
      ['ch-banner', '#0f172a', '#1e3a8a'],
      ['ch-banner-rule', '#d97706', null],
    ],
    logoSlots: ['ch-logo-left', 'ch-logo-right'],
    script: { 'ch-student': ['Kaushan Script', 56] },
    qr: {},
    signatures: ['ch-sig-l', 'ch-sig-r'],
  },
  'cert-school-star-student': {
    wordArt: {
      'cs-title': ['champs-basa-blue', 'Fredoka'],
      'cs-ribbon': ['champs-gold-ribbon', 'Nunito'],
    },
    gradients: [['cs-card', '#ffffff', null]],
    logoSlots: [],
    script: {},
    qr: {},
    signatures: ['cs-sig-l', 'cs-sig-r'],
    confetti: ['cs-confetti-a', 'cs-confetti-b', 'cs-confetti-c', 'cs-confetti-d', 'cs-confetti-e', 'cs-confetti-f'],
  },
  'cert-school-stem': {
    wordArt: { 'st-title': ['portfolio-indigo', 'Montserrat'] },
    gradients: [
      ['st-sidebar', '#0f172a', '#0e7490'],
      ['st-side-rule', '#22d3ee', null],
    ],
    logoSlots: [],
    script: {},
    qr: { 'st-qr': 96 },
    signatures: ['st-sig'],
  },
  'cert-office-employee-month': {
    wordArt: { 'em-title': ['portfolio-editorial', 'Playfair Display'] },
    gradients: [
      ['em-gold-bar', '#f59e0b', '#fde047'],
      ['em-border', null, null],
    ],
    logoSlots: [],
    script: {},
    qr: {},
    signatures: ['em-sig-l', 'em-sig-r'],
  },
  'cert-office-training': {
    wordArt: { 'tr-title': ['portfolio-indigo', 'Plus Jakarta Sans'] },
    gradients: [['tr-header', '#0f766e', '#115e59']],
    logoSlots: [],
    script: {},
    qr: { 'tr-qr': 72 },
    signatures: ['tr-sig-l', 'tr-sig-r'],
  },
  'cert-deped-academic-excellence': {
    wordArt: { 'dp-ac-title': ['trophy-gold', 'Playfair Display'] },
    logoSlots: ['dp-ac-crest-left', 'dp-ac-crest-right'],
    script: { 'dp-ac-name': ['Kaushan Script', 50] },
    signatures: ['dp-ac-sig-l', 'dp-ac-sig-r'],
    citation: { id: 'dp-ac-citation', clear: 16 },
    schoolYear: '2026–2027',
  },
  'cert-deped-k3-merit': {
    wordArt: {
      'dp-k3m-title': ['champs-basa-blue', 'Fredoka'],
      'dp-k3m-ribbon': ['champs-gold-ribbon', 'Nunito'],
    },
    logoSlots: ['dp-k3m-crest-left', 'dp-k3m-crest-right'],
    script: { 'dp-k3m-name': ['Baloo 2', 52] },
    signatures: ['dp-k3m-sig-l', 'dp-k3m-sig-r'],
    school: 'San Roque Elementary School',
    schoolYear: '2026–2027',
  },
  'cert-deped-character-traits': {
    wordArt: { 'dp-ct-title': ['eco-champion', 'Fredoka'] },
    logoSlots: ['dp-ct-crest-left', 'dp-ct-crest-right'],
    script: {},
    signatures: ['dp-ct-sig-l', 'dp-ct-sig-r'],
    school: 'San Roque Elementary School',
    // The Core Values band: the line is centred inside the pill, not sitting on its top edge.
    pill: { text: 'dp-ct-values', shape: 'dp-ct-values-pill' },
  },
  'cert-deped-perfect-attendance': {
    wordArt: {
      'dp-att-title': ['champs-kasadya-coral', 'Fredoka'],
      'dp-att-ribbon': ['champs-gold-ribbon', 'Nunito'],
    },
    logoSlots: ['dp-att-crest-left', 'dp-att-crest-right'],
    script: { 'dp-att-name': ['Baloo 2', 50] },
    signatures: ['dp-att-sig-l', 'dp-att-sig-r'],
    school: 'San Roque Elementary School',
    schoolYear: '2026–2027',
  },
  'cert-deped-leadership-special': {
    wordArt: { 'dp-lead-title': ['trophy-gold', 'Playfair Display'] },
    logoSlots: ['dp-lead-crest-left', 'dp-lead-crest-right'],
    script: { 'dp-lead-name': ['Kaushan Script', 50] },
    signatures: ['dp-lead-sig-l', 'dp-lead-sig-r'],
    citation: { id: 'dp-lead-citation', clear: 32 },
  },
  'cert-deped-inset-lac': {
    wordArt: { 'dp-lac-title': ['portfolio-indigo', 'Plus Jakarta Sans'] },
    logoSlots: ['dp-lac-crest-left', 'dp-lac-crest-right'],
    script: {},
    qr: { 'dp-lac-qr': 88 },
    signatures: ['dp-lac-sig-l', 'dp-lac-sig-r'],
  },
  'cert-service-appreciation': {
    wordArt: { 'ap-title': ['trophy-gold', 'Playfair Display'] },
    gradients: [
      ['ap-rule-a', null, null],
      ['ap-rule-b', null, null],
    ],
    logoSlots: [],
    script: { 'ap-name': ['Kaushan Script', 56] },
    qr: {},
    signatures: ['ap-sig-l', 'ap-sig-r'],
  },

  /* ── the drawn-frame set: eight sheets of white paper under a cut frame ───────────────── */

  'cert-deped-swoosh-maroon': {
    frame: 'cert-frame-swoosh-maroon',
    wordArt: { 'dp-sm-title': ['gold3d', 'Playfair Display'] },
    logoSlots: ['dp-sm-crest-left', 'dp-sm-crest-right'],
    script: { 'dp-sm-name': ['Kaushan Script', 56] },
    signatures: ['dp-sm-sig-l', 'dp-sm-sig-r', 'dp-sm-sig-c'],
    citation: { id: 'dp-sm-citation', clear: 16 },
    schoolYear: '2026–2027',
  },
  'cert-deped-swoosh-emerald': {
    frame: 'cert-frame-swoosh-emerald',
    wordArt: { 'dp-se-title': ['gold3d', 'Playfair Display'] },
    logoSlots: ['dp-se-crest-left', 'dp-se-crest-right'],
    script: { 'dp-se-name': ['Kaushan Script', 56] },
    signatures: ['dp-se-sig-l', 'dp-se-sig-r', 'dp-se-sig-c'],
    citation: { id: 'dp-se-citation', clear: 16 },
    schoolYear: '2026–2027',
  },
  'cert-deped-swoosh-navy': {
    frame: 'cert-frame-swoosh-navy',
    wordArt: { 'dp-sn-title': ['gold3d', 'Playfair Display'] },
    logoSlots: ['dp-sn-crest-left', 'dp-sn-crest-right'],
    script: { 'dp-sn-name': ['Kaushan Script', 56] },
    signatures: ['dp-sn-sig-l', 'dp-sn-sig-r', 'dp-sn-sig-c'],
    citation: { id: 'dp-sn-citation', clear: 16 },
    schoolYear: '2026–2027',
    // The one sheet in the set that carries a drawn seal as well as its crests.
    seal: { id: 'dp-sn-seal', size: 72 },
  },
  'cert-deped-k3-teamwork': {
    frame: 'cert-frame-k3-green-laurel',
    wordArt: { 'dp-k3t-title': ['eco-champion', 'Fredoka'] },
    logoSlots: ['dp-k3t-seal'],
    signatures: ['dp-k3t-sig-l', 'dp-k3t-sig-r'],
    citation: { id: 'dp-k3t-citation', clear: 8 },
    schoolYear: '2026–2027',
    stickers: { 'dp-k3t-kids-left': 216, 'dp-k3t-kids-right': 216, 'dp-k3t-badge': 72 },
  },
  'cert-deped-k3-conduct': {
    frame: 'cert-frame-k3-blue-stars',
    wordArt: { 'dp-k3c-title': ['trophy-gold', 'Fredoka'] },
    logoSlots: ['dp-k3c-seal'],
    signatures: ['dp-k3c-sig-l', 'dp-k3c-sig-r'],
    citation: { id: 'dp-k3c-citation', clear: 8 },
    schoolYear: '2026–2027',
    stickers: { 'dp-k3c-kids-left': 216, 'dp-k3c-kids-right': 216, 'dp-k3c-badge': 72 },
  },
  'cert-deped-k3-participation': {
    frame: 'cert-frame-k3-rainbow-wavy',
    wordArt: { 'dp-k3p-title': ['champs-basa-blue', 'Fredoka'] },
    logoSlots: ['dp-k3p-seal'],
    signatures: ['dp-k3p-sig-l', 'dp-k3p-sig-r'],
    citation: { id: 'dp-k3p-citation', clear: 8 },
    schoolYear: '2026–2027',
    stickers: { 'dp-k3p-kids-left': 216, 'dp-k3p-kids-right': 216, 'dp-k3p-badge': 72 },
  },
  'cert-deped-k3-cleanliness': {
    frame: 'cert-frame-k3-aqua-sparkle',
    wordArt: { 'dp-k3cl-title': ['portfolio-indigo', 'Montserrat'] },
    logoSlots: ['dp-k3cl-seal'],
    signatures: ['dp-k3cl-sig-l', 'dp-k3cl-sig-r'],
    citation: { id: 'dp-k3cl-citation', clear: 8 },
    schoolYear: '2026–2027',
    stickers: { 'dp-k3cl-kids-left': 216, 'dp-k3cl-kids-right': 216, 'dp-k3cl-badge': 72 },
  },
  'cert-deped-stakeholders-asymmetric': {
    frame: 'cert-frame-asymmetric-coral',
    wordArt: { 'dp-sh-title': ['gold3d', 'Kaushan Script'] },
    // Two 48px crests on the coral letterhead and one 112px division seal: the sizes below are the
    // three families the slots check knows, and each one is asserted at its own size, not "a slot".
    compactSlots: ['dp-sh-crest-left', 'dp-sh-crest-right'],
    sealSlots: ['dp-sh-division-seal'],
    script: { 'dp-sh-title': ['Kaushan Script', 56] },
    signatures: ['dp-sh-sig'],
    citation: { id: 'dp-sh-citation', clear: 16 },
    pill: { text: 'dp-sh-name', shape: 'dp-sh-name-pill' },
  },
};

const loadedFamilies = new Set(
  [...SYSTEM_FONTS, ...GOOGLE_FONTS_CATALOG].map((font) => font.family),
);

check(
  'twenty certificates are exported',
  CERTIFICATE_TEMPLATES.length === 20,
  `got ${CERTIFICATE_TEMPLATES.length}`,
);

for (const template of CERTIFICATE_TEMPLATES) {
  const spec = SPECS[template.id];
  const page = template.project.pages[0];
  const elements = page.elements;
  const byId = new Map(elements.map((el) => [el.id, el]));
  const label = template.id;

  check(`${label}: has a spec`, Boolean(spec));

  /* catalogue */
  check(`${label}: is a Certificate`, template.category === 'Certificate');
  check(`${label}: landscape 1056×816`, page.width === 1056 && page.height === 816 && page.orientation === 'landscape');
  check(`${label}: ids are unique`, byId.size === elements.length);
  check(`${label}: has elements`, elements.length >= 8, `${elements.length}`);

  /* no typed-in signature lines, anywhere */
  for (const el of elements) {
    if (el.type !== 'text') continue;
    check(`${label}:${el.id}: no typed signature`, !/_{3,}/.test(el.text), JSON.stringify(el.text));
  }

  /* fonts are loaded */
  for (const el of elements) {
    if (el.type !== 'text') continue;
    check(`${label}:${el.id}: font is loaded`, loadedFamilies.has(el.fontFamily), el.fontFamily);
  }

  /* paper tooth: the sheet's own pattern, at 5–7%, behind everything */
  const pattern = page.backgroundPattern;
  check(`${label}: paper has a pattern`, Boolean(pattern) && pattern.type !== 'none', String(pattern?.type));
  const patternOpacity = pattern?.opacity ?? 0;
  check(`${label}: paper pattern is 5–7%`, patternOpacity >= 0.05 && patternOpacity <= 0.07, `${patternOpacity}`);
  check(`${label}: paper pattern tiles`, (pattern?.scale ?? 0) >= 24, `${pattern?.scale}`);
  check(
    `${label}: no watermark shape spends an element`,
    // A full-page *shape* is the failure this guards: it paints 'transparent' between its motifs
    // and every contrast check then reads that as the colour behind the type. A full-page *image*
    // is a drawn ground, which is how these certificates get their paper.
    elements.filter((el) => el.type === 'shape' && el.width === page.width && el.height === page.height)
      .length === 0,
  );

  /* anything that calls itself the drawn sheet is pinned, and points at a drawn file */
  for (const el of elements) {
    if (el.type !== 'image' || !/-(ground|border)$/.test(el.id)) continue;
    check(`${label}:${el.id}: is pinned`, el.locked === true);
    check(`${label}:${el.id}: points at a drawn asset`, /^(\.\/)?assets\/certificates\//.test(String(el.src)), String(el.src));
  }

  /* furniture is pinned: a border that the align pass can nudge is a border that drifts */
  for (const id of ['ch-outer', 'ch-inner', 'cs-card', 'st-sidebar', 'st-side-rule', 'em-border', 'tr-frame', 'tr-header', 'ap-card', 'ap-rule-a', 'ap-rule-b']) {
    const el = byId.get(id);
    if (!el) continue;
    check(`${label}:${id}: is pinned`, el.locked === true);
  }

  /* everything is on the page (a certificate has bleed, not overflow) */
  for (const el of elements) {
    check(
      `${label}:${el.id}: inside the sheet`,
      el.x >= 0 && el.y >= 0 && el.x + el.width <= page.width + 0.5 && el.y + el.height <= page.height + 0.5,
      `${el.x},${el.y} ${el.width}×${el.height}`,
    );
    check(`${label}:${el.id}: has area`, el.width > 0 && el.height > 0);
  }

  /* every requested WordArt piece: style, family, and paint that needs no rescue */
  for (const [id, [style, family]] of Object.entries(spec?.wordArt ?? {})) {
    const el = byId.get(id);
    check(`${label}:${id}: exists as WordArt`, Boolean(el) && el.isWordArt === true && el.wordArtStyle === style, el?.wordArtStyle);
    check(`${label}:${id}: keeps its face`, el?.fontFamily === family, el?.fontFamily);
    // A style survives `enhanceText` when it either supplies its own separation (rim, ground,
    // wide gradient) or its paint simply reads against what is behind it.
    const paint = wordArtPaint(style);
    const stops = paint?.gradient ? paint.gradient.stops.map((stop) => stop.color) : [paint?.fill].filter(Boolean);
    const ground = el ? backdropFor(el, elements, page) : '#ffffff';
    const rim = paint?.stroke?.color ? ratio(paint.stroke.color, ground) : null;
    const best = Math.max(0, ...stops.map((stop) => ratio(stop, ground) ?? 0), rim ?? 0);
    const plain = el ? (ratio(el.color, ground) ?? 0) : 0;
    // Two questions, both real:
    //  - the paint has to give the eye something to follow. Not *every* stop: a ramp from rose to
    //    wine crossing a plum board has one end that matches the ground, and that is the point of
    //    a ramp — the light end and the rim carry the glyph edges. So it is the best stop or the
    //    rim, not the worst stop, that has to separate.
    //  - and if a renderer ignores WordArt altogether, the element's own `color` is what prints,
    //    so that has to read too.
    check(
      `${label}:${id}: reads on its ground`,
      wordArtCarriesContrast(style) || (best >= 3 && plain >= 3),
      `${style} on ${ground} = best ${best}:1, plain ${plain}:1`,
    );
  }

  /* gradients and accents */
  for (const [id, from, to] of spec?.gradients ?? []) {
    const el = byId.get(id);
    check(`${label}:${id}: exists`, Boolean(el));
    if (!el) continue;
    if (to) {
      check(
        `${label}:${id}: gradient ${from}→${to}`,
        el.fillType === 'linear-gradient' &&
          el.fillColor?.toLowerCase() === from &&
          el.gradientColor2?.toLowerCase() === to,
        `${el.fillType} ${el.fillColor}→${el.gradientColor2}`,
      );
    } else {
      check(`${label}:${id}: solid ${from ?? 'stroke'}`, el.fillColor?.toLowerCase() === from || Boolean(el.strokeColor), `${el.fillColor}`);
    }
  }

  /* logo slots: empty on purpose, and the design pass knows it */
  for (const id of spec?.logoSlots ?? []) {
    const el = byId.get(id);
    check(`${label}:${id}: is an image slot`, el?.type === 'image');
    check(`${label}:${id}: is empty`, el?.src === '', String(el?.src).slice(0, 24));
    check(
      `${label}:${id}: is a square round slot`,
      Boolean(el) && el.width === el.height && el.width >= 56 && el.width <= 72 && el.maskShape === 'circle',
      `${el?.width}×${el?.height} ${el?.maskShape}`,
    );
    check(`${label}:${id}: is marked as a logo slot`, el?.slotKind === 'logo' && el?.isPlaceholder === true);
  }

  /* compact crests and the large seal: same promise as a logo slot, at their own sizes */
  for (const id of spec?.compactSlots ?? []) {
    const el = byId.get(id);
    check(
      `${label}:${id}: is a 48px round crest`,
      Boolean(el) && el.type === 'image' && el.width === el.height && el.width >= 40 && el.width <= 56 && el.maskShape === 'circle',
      `${el?.width}×${el?.height} ${el?.maskShape}`,
    );
    check(`${label}:${id}: is empty`, el?.src === '', String(el?.src).slice(0, 24));
    check(`${label}:${id}: is marked as a logo slot`, el?.slotKind === 'logo' && el?.isPlaceholder === true);
  }
  for (const id of spec?.sealSlots ?? []) {
    const el = byId.get(id);
    check(
      `${label}:${id}: is a large round seal`,
      Boolean(el) && el.type === 'image' && el.width === el.height && el.width >= 96 && el.width <= 128 && el.maskShape === 'circle',
      `${el?.width}×${el?.height} ${el?.maskShape}`,
    );
    check(`${label}:${id}: is empty`, el?.src === '', String(el?.src).slice(0, 24));
    check(`${label}:${id}: is marked as a logo slot`, el?.slotKind === 'logo' && el?.isPlaceholder === true);
  }

  /* the drawn frame, and the stickers cut for it */
  if (spec?.frame) {
    const frame = elements.find(
      (el) => el.type === 'image' && String(el.src).endsWith(`${spec.frame}.png`),
    );
    check(`${label}: draws ${spec.frame}`, Boolean(frame));
    check(`${label}: the frame is pinned`, frame?.locked === true);
    check(
      `${label}: the frame is the sheet`,
      frame?.x === 0 && frame?.y === 0 && frame?.width === 1056 && frame?.height === 816,
      frame ? `${frame.x},${frame.y} ${frame.width}×${frame.height}` : 'missing',
    );
    check(`${label}: the frame sits over the paper`, frame?.zIndex === 2 && frame?.objectFit === 'fill');
    check(
      `${label}: one drawn frame, not a stack of them`,
      elements.filter((el) => el.type === 'image' && /^dp-/.test(el.id) && /-(frame|ground|border)$/.test(el.id)).length === 1,
    );
  }
  for (const [id, size] of Object.entries(spec?.stickers ?? {})) {
    const el = byId.get(id);
    check(
      `${label}:${id}: is a ${size}px die-cut`,
      Boolean(el) && el.type === 'image' && el.width === size && el.height === size,
      `${el?.width}×${el?.height}`,
    );
    const file = String(el?.src ?? '').replace(/^\.\//, '');
    check(`${label}:${id}: points at a drawn sticker`, /^assets\/certificates\/cert-stk-/.test(file), file.slice(0, 48));
    check(
      `${label}:${id}: is a registered sticker`,
      STICKER_CATALOG.some((s) => String(s.dataUri).replace(/^\.\//, '') === file),
      file.slice(0, 48),
    );
  }
  if (spec?.seal) {
    const el = byId.get(spec.seal.id);
    check(
      `${label}:${spec.seal.id}: is a ${spec.seal.size}px drawn seal`,
      Boolean(el) && el.type === 'image' && el.width === spec.seal.size && el.height === spec.seal.size,
      `${el?.width}×${el?.height}`,
    );
    check(`${label}:${spec.seal.id}: points at a drawn seal`, /cert-seal-/.test(String(el?.src)));
  }

  /* signatures: a real rule, a bold name, a muted small-caps role */
  const sigs = signatureIds(elements);
  for (const id of spec?.signatures ?? []) {
    check(`${label}:${id}: is a signature block`, sigs.includes(id), sigs.join(','));
    const rule = byId.get(`${id}-line`);
    const name = byId.get(`${id}-name`);
    const role = byId.get(`${id}-role`);
    check(`${label}:${id}: has a rule`, rule?.type === 'line' && rule?.strokeWidth === 1.5, `${rule?.type} ${rule?.strokeWidth}`);
    check(`${label}:${id}: name is bold`, name?.type === 'text' && name?.fontWeight === 'bold');
    check(
      `${label}:${id}: role is muted small caps`,
      role?.type === 'text' && role?.fontWeight === '600' && (role?.letterSpacing ?? 0) >= 1,
      `${role?.fontWeight} / ${role?.letterSpacing}`,
    );
    check(`${label}:${id}: rule sits above the name`, Boolean(rule && name) && rule.y < name.y);
  }

  /* script names stay script and stay big */
  for (const [id, [family, size]] of Object.entries(spec?.script ?? {})) {
    const el = byId.get(id);
    check(`${label}:${id}: ${family} ${size}`, el?.fontFamily === family && el?.fontSize === size, `${el?.fontFamily} ${el?.fontSize}`);
  }

  /* QR blocks are scannable, not decorative */
  for (const [id, size] of Object.entries(spec?.qr ?? {})) {
    const el = byId.get(id);
    check(`${label}:${id}: is a QR`, el?.type === 'qr' && el?.width === size && el?.height === size);
    check(`${label}:${id}: holds a URL`, /^https:\/\//.test(el?.value ?? ''), String(el?.value).slice(0, 32));
  }

  /* a band edge exists where the design claims one */
  if (template.id === 'cert-office-training') {
    const header = byId.get('tr-header');
    check(`${label}: header has a wave edge`, header?.waveEdge === 'bottom');
  }
  if (template.id === 'cert-service-appreciation') {
    const a = byId.get('ap-rule-a');
    const b = byId.get('ap-rule-b');
    check(
      `${label}: double gold rule`,
      a?.strokeColor === '#d97706' && a?.strokeWidth === 1 && b?.strokeColor === '#d97706' && b?.strokeWidth === 3,
    );
    check(
      `${label}: rule sits inside the frame`,
      Boolean(a && b) && a.x > 32 && b.x > a.x && b.width < a.width,
    );
  }
  if (template.id === 'cert-school-star-student') {
    const confetti = (spec?.confetti ?? []).filter((id) => byId.has(id));
    check(`${label}: confetti`, confetti.length === 6, `${confetti.length}`);
  }

  /* contrast of everything that is not carrying its own paint */
  for (const el of elements) {
    if (el.type !== 'text' || el.isWordArt) continue;
    if (!el.color || el.color === 'transparent') continue;
    const backdrop = backdropFor(el, elements, page);
    const value = ratio(el.color, backdrop);
    const large = el.fontSize >= 24 || Number(el.fontWeight) >= 700 || el.fontWeight === 'bold';
    const floor = large ? 3 : 4.5;
    check(
      `${label}:${el.id}: ${value}:1 on ${backdrop} (needs ${floor})`,
      value !== null && value >= floor,
      `${value} vs ${floor}`,
    );
  }

  /* the citation stops short of the signatures, with the air the template promises */
  if (spec?.citation) {
    const citation = byId.get(spec.citation.id);
    const rules = (spec.signatures ?? []).map((id) => byId.get(`${id}-line`)).filter(Boolean);
    const ruleTop = rules.length ? Math.min(...rules.map((rule) => rule.y)) : page.height;
    check(`${label}:${spec.citation.id}: exists`, Boolean(citation));
    if (citation) {
      const gap = ruleTop - (citation.y + citation.height);
      check(
        `${label}:${spec.citation.id}: clears the signatures by ${spec.citation.clear}px`,
        gap >= spec.citation.clear,
        `${Math.round(gap)}px`,
      );
      // A taller box is only worth it if the copy actually sits inside one — an empty band under
      // the citation is the same bug wearing a bigger number.
      check(
        `${label}:${spec.citation.id}: stays above the signatures`,
        citation.y + citation.height <= ruleTop,
      );
    }
  }

  /* the letterhead names the school that issues this award */
  if (spec?.school) {
    const region = byId.get(`${prefixOf(elements, spec)}-region`);
    check(
      `${label}: letterhead names ${spec.school}`,
      Boolean(region) && region.text.includes(spec.school),
      region?.text,
    );
  }

  /* the school year on an award follows the order it is issued under */
  if (spec?.schoolYear) {
    const dated = elements.filter((el) => el.type === 'text' && /School Year|SY \d{4}/.test(el.text ?? ''));
    check(`${label}: has a dated line`, dated.length > 0);
    for (const el of dated) {
      check(
        `${label}:${el.id}: carries ${spec.schoolYear}`,
        el.text.includes(spec.schoolYear),
        el.text.slice(0, 60),
      );
    }
  }

  /* a label inside a pill is centred in it, not sitting on the pill's top edge */
  if (spec?.pill) {
    const line = byId.get(spec.pill.text);
    const pill = byId.get(spec.pill.shape);
    check(`${label}:${spec.pill.text}: centred in its pill`, Boolean(line && pill) && line.verticalAlign === 'middle' && line.y + line.height / 2 === pill.y + pill.height / 2, line && pill ? `${line.y + line.height / 2} vs ${pill.y + pill.height / 2}` : 'missing');
  }

  /* the signature band belongs to the signatures */
  const band = (spec?.signatures ?? [])
    .map((id) => byId.get(`${id}-line`))
    .filter(Boolean);
  if (band.length === 2) {
    const [left, right] = band.sort((a, b) => a.x - b.x);
    check(`${label}: signature rules do not overlap`, left.x + left.width <= right.x);
    const box = {
      x: left.x,
      y: Math.min(left.y, right.y) - 2,
      width: right.x + right.width - left.x,
      height: 58,
    };
    const intruders = elements.filter(
      (el) =>
        el.type !== 'text' &&
        el.type !== 'line' &&
        !isBackground(el, page) &&
        (el.zIndex ?? 0) > 2 &&
        !el.id.startsWith('ch-sig') &&
        !el.id.startsWith('cs-sig') &&
        !el.id.startsWith('st-sig') &&
        !el.id.startsWith('em-sig') &&
        !el.id.startsWith('tr-sig') &&
        !el.id.startsWith('ap-sig') &&
        el.x < box.x + box.width &&
        el.x + el.width > box.x &&
        el.y < box.y + box.height &&
        el.y + el.height > box.y,
    );
    check(`${label}: signature band is clear`, intruders.length === 0, intruders.map((el) => el.id).join(','));
  }

  /* ── the pipeline ─────────────────────────────────────────────────────────────────────── */

  const before = JSON.parse(JSON.stringify(elements));
  const beforeIds = before.map((el) => el.id).join('|');

  const enhanced = enhanceProject(template.project, 'Certificate', '#6e56cf').project;

  // Prominent recipient/awardee name fields must be prepared to shrink when real names
  // are longer than the sample copy. This is a content-fit safeguard, not a geometry rewrite.
  const recipientFields = elements.filter(
    (el) =>
      el.type === 'text' &&
      el.fontSize >= 24 &&
      /(recipient|awardee|student|learner|honoree|name)/i.test(`${el.id} ${el.name ?? ''}`),
  );
  const enhancedById = new Map(enhanced.pages[0].elements.map((el) => [el.id, el]));
  for (const field of recipientFields) {
    check(
      `${label}:${field.id}: long recipient names can shrink to fit`,
      enhancedById.get(field.id)?.autoFit === 'shrink',
      String(enhancedById.get(field.id)?.autoFit ?? 'unset'),
    );
  }

  // Every kind of school/division mark is a user-owned placeholder. The artwork
  // pass must not silently fill compact crests or oversized seals either.
  const allLogoSlotIds = [
    ...(spec?.logoSlots ?? []),
    ...(spec?.compactSlots ?? []),
    ...(spec?.sealSlots ?? []),
  ];
  const slotArtwork = placeArtwork(
    { ...enhanced.pages[0], elements: enhanced.pages[0].elements },
    'Certificate',
    { artwork: 0, heroes: 0, masks: 0, rounded: 0, contrast: 0, lightened: 0, balanced: 0, snappedToMargins: 0, snappedToGrid: 0, rhythm: 0, tidied: 0, composed: 0, keptOriginal: 0 },
    '',
  );
  for (const id of allLogoSlotIds) {
    const slot = slotArtwork.find((el) => el.id === id);
    check(`${label}:${id}: artwork pass preserves the empty logo slot`, slot?.src === '', String(slot?.src).slice(0, 32));
  }

  // Ask the artwork pass directly: a page that keeps the authored candidate never shows what the
  // slot filler would have done, so "the slot was left alone" has to be measured on its own.
  const slotted = placeArtwork(
    { ...enhanced.pages[0], elements: enhanced.pages[0].elements },
    'Certificate',
    { artwork: 0, heroes: 0, masks: 0, rounded: 0, contrast: 0, lightened: 0, balanced: 0, snappedToMargins: 0, snappedToGrid: 0, rhythm: 0, tidied: 0, composed: 0, keptOriginal: 0 },
    '',
  );
  for (const id of spec?.logoSlots ?? []) {
    const el = slotted.find((other) => other.id === id);
    check(`${label}:${id}: artwork pass leaves it empty`, el?.src === '', String(el?.src).slice(0, 32));
  }
  const keptBefore = TEMPLATE_POLISH_STATS.keptOriginal;
  const tidiedBefore = TEMPLATE_POLISH_STATS.tidied;
  const composedBefore = TEMPLATE_POLISH_STATS.composed;
  const polished = polishProject(enhanced, 'Certificate');
  const winner =
    TEMPLATE_POLISH_STATS.tidied > tidiedBefore
      ? 'tidied'
      : TEMPLATE_POLISH_STATS.composed > composedBefore
        ? 'composed'
        : TEMPLATE_POLISH_STATS.keptOriginal > keptBefore
          ? 'original'
          : 'unchanged';

  /* The shipped page, and — separately — what the tidy pass alone would have made of it. The
     templates should rank as "original", but a page that only survives by winning the ranking is a
     page the next scoring tweak can ruin, so both are held to the same rules. */
  const stages = [
    ['shipped', polished.pages[0].elements],
    ['tidied', polishPage(enhanced.pages[0], 'Certificate').elements],
  ];

  for (const [stage, after] of stages) {
    const afterById = new Map(after.map((el) => [el.id, el]));

    check(`${label}:${stage}: keeps every element`, after.map((el) => el.id).join('|') === beforeIds);
    check(`${label}:${stage}: adds nothing`, after.length === before.length, `${before.length} → ${after.length}`);

    let worstMove = 0;
    let worstId = '';
    for (const el of before) {
      const next = afterById.get(el.id);
      if (!next) continue;
      const moved = Math.max(
        Math.abs(next.x - el.x),
        Math.abs(next.y - el.y),
        Math.abs(next.width - el.width),
        Math.abs(next.height - el.height),
      );
      if (moved > worstMove) {
        worstMove = moved;
        worstId = el.id;
      }
    }
    check(
      `${label}:${stage}: nothing moves more than the grid step`,
      worstMove <= 8,
      `${worstId} moved ${worstMove}px`,
    );
    console.log(
      `  · ${label}: ${stage === 'shipped' ? `shipped ${winner}` : 'tidied candidate'}${
        worstMove > 0 ? `, largest move ${worstMove}px on ${worstId}` : ', geometry untouched'
      }`,
    );

    for (const el of before) {
      if (el.type !== 'text') continue;
      const next = afterById.get(el.id);
      if (!next) continue;
      check(
        `${label}:${stage}:${el.id}: colour survives the contrast pass`,
        next.color === el.color,
        `${el.color} → ${next.color}`,
      );
      check(
        `${label}:${stage}:${el.id}: font survives`,
        next.fontFamily === el.fontFamily,
        `${el.fontFamily} → ${next.fontFamily}`,
      );
      if (el.isWordArt) {
        check(
          `${label}:${stage}:${el.id}: WordArt style survives`,
          next.wordArtStyle === el.wordArtStyle && next.isWordArt === true,
          `${el.wordArtStyle} → ${next.wordArtStyle}`,
        );
      }
    }
    for (const id of allLogoSlotIds) {
      const next = afterById.get(id);
      check(
        `${label}:${stage}:${id}: still empty after artwork placement`,
        next?.src === '',
        String(next?.src).slice(0, 24),
      );
    }
    for (const field of recipientFields) {
      check(
        `${label}:${stage}:${field.id}: long-name autofit survives`,
        afterById.get(field.id)?.autoFit === 'shrink',
        String(afterById.get(field.id)?.autoFit ?? 'unset'),
      );
    }
    for (const el of after) {
      check(
        `${label}:${stage}:${el.id}: still on the sheet`,
        el.x >= 0 && el.y >= 0 && el.x + el.width <= page.width + 0.5 && el.y + el.height <= page.height + 0.5,
        `${el.x},${el.y} ${el.width}×${el.height}`,
      );
    }
  }
}


/* ── the drawn assets ──────────────────────────────────────────────────────────────────── */

/** PNG header: width, height, and whether the file carries an alpha channel. */
const pngInfo = (buffer) => {
  const signature = buffer.toString('latin1', 1, 4);
  if (signature !== 'PNG') return null;
  return {
    width: buffer.readUInt32BE(16),
    height: buffer.readUInt32BE(20),
    hasAlpha: buffer[25] === 6,
  };
};

/** WebP header: RIFF/VP8X, VP8L or VP8. Enough to know the file's real size. */
const webpInfo = (buffer) => {
  if (buffer.toString('latin1', 0, 4) !== 'RIFF' || buffer.toString('latin1', 8, 12) !== 'WEBP') {
    return null;
  }
  const fourcc = buffer.toString('latin1', 12, 16);
  if (fourcc === 'VP8X') {
    return { width: buffer.readUIntLE(24, 3) + 1, height: buffer.readUIntLE(27, 3) + 1 };
  }
  if (fourcc === 'VP8L') {
    const bits = buffer.readUInt32LE(21);
    return { width: (bits & 0x3fff) + 1, height: ((bits >> 14) & 0x3fff) + 1 };
  }
  if (fourcc === 'VP8 ') {
    return { width: buffer.readUInt16LE(26) & 0x3fff, height: buffer.readUInt16LE(28) & 0x3fff };
  }
  return null;
};

/**
 * A real read of the pixels. A header tells you a file is 1600×1200 RGBA; it cannot tell you whether
 * the middle is actually transparent or whether the silhouette steps from opaque to clear in one
 * pixel (which is what makes a cut-out look saw-toothed on a dark page). Only 8-bit RGBA without
 * interlacing is supported, which is every file this folder ships.
 */
const readRgba8 = (file) => {
  const buffer = readFileSync(file);
  if (pngInfo(buffer) === null) return null;
  const width = buffer.readUInt32BE(16);
  const height = buffer.readUInt32BE(20);
  const depth = buffer[24];
  const colorType = buffer[25];
  const interlace = buffer[28];
  if (depth !== 8 || colorType !== 6 || interlace !== 0) return null;

  const idat = [];
  let offset = 8;
  while (offset + 8 <= buffer.length) {
    const length = buffer.readUInt32BE(offset);
    const type = buffer.toString('latin1', offset + 4, offset + 8);
    if (type === 'IDAT') idat.push(buffer.subarray(offset + 8, offset + 8 + length));
    if (type === 'IEND') break;
    offset += length + 12;
  }

  const raw = inflateSync(Buffer.concat(idat));
  const bpp = 4;
  const stride = width * bpp;
  const data = Buffer.alloc(stride * height);
  let previous = Buffer.alloc(stride);
  for (let y = 0; y < height; y += 1) {
    const filter = raw[y * (stride + 1)];
    const line = raw.subarray(y * (stride + 1) + 1, (y + 1) * (stride + 1));
    const row = data.subarray(y * stride, (y + 1) * stride);
    line.copy(row);
    for (let x = 0; x < stride; x += 1) {
      const left = x >= bpp ? row[x - bpp] : 0;
      const up = previous[x];
      const upLeft = x >= bpp ? previous[x - bpp] : 0;
      if (filter === 0) continue;
      if (filter === 1) row[x] = (row[x] + left) & 0xff;
      else if (filter === 2) row[x] = (row[x] + up) & 0xff;
      else if (filter === 3) row[x] = (row[x] + ((left + up) >> 1)) & 0xff;
      else if (filter === 4) {
        const p = left + up - upLeft;
        const pa = Math.abs(p - left);
        const pb = Math.abs(p - up);
        const pc = Math.abs(p - upLeft);
        row[x] = (row[x] + (pa <= pb && pa <= pc ? left : pb <= pc ? up : upLeft)) & 0xff;
      } else return null;
    }
    previous = row;
  }
  return { width, height, data };
};

/**
 * The three things a transparent asset has to get right, whichever kind it is.
 * `kind` decides the extra promise: a frame owes you a hollow middle, a sticker owes you a clean
 * canvas edge (`kind: 'sticker'`), a rule is allowed to run off the sides.
 */
const checkCutout = (label, file, kind) => {
  const image = readRgba8(file);
  check(`${label}: pixels decode`, Boolean(image), file);
  if (!image) return;

  const { width, height, data } = image;
  let partial = 0;
  let hard = 0;
  let paper = 0;
  // A highlight is not a sheet. The gold on a frame's scrollwork has flecks of (255, 255, 242) — a
  // step off paper to a colour test, and nothing like a sheet of it to the eye. So the white-paper
  // rule is asked of the largest *connected* patch of near-white, not the summed pixels: paper left
  // behind is a rectangle, and 1,400 two-pixel sparkles are a gilded flourish.
  const nearWhite = kind === 'frame' ? new Uint8Array(width * height) : null;
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const i = (y * width + x) * 4;
      const alpha = data[i + 3];
      if (alpha > 0 && alpha < 255) partial += 1;
      if (nearWhite && alpha > 200) {
        const r = data[i];
        const g = data[i + 1];
        const b = data[i + 2];
        if (Math.min(r, g, b) > 230 && Math.max(r, g, b) - Math.min(r, g, b) < 26) {
          paper += 1;
          nearWhite[y * width + x] = 1;
        }
      }
      // a silhouette that goes 255 → 0 with nothing between is a jagged edge
      if (alpha === 255) {
        if (x + 1 < width && data[i + 7] === 0) hard += 1;
        if (y + 1 < height && data[i + width * 4 + 3] === 0) hard += 1;
      } else if (alpha === 0) {
        if (x + 1 < width && data[i + 7] === 255) hard += 1;
        if (y + 1 < height && data[i + width * 4 + 3] === 255) hard += 1;
      }
    }
  }

  const area = width * height;
  check(`${label}: the cut-out has soft pixels`, partial > area * 0.001, `${partial}`);
  check(`${label}: the silhouette is anti-aliased`, hard === 0, `${hard} hard 255↔0 steps`);

  if (kind === 'frame') {
    let interiorMax = 0;
    for (let y = Math.round(height * 0.3); y < Math.round(height * 0.7); y += 1) {
      for (let x = Math.round(width * 0.3); x < Math.round(width * 0.7); x += 1) {
        interiorMax = Math.max(interiorMax, data[(y * width + x) * 4 + 3]);
      }
    }
    check(`${label}: the middle is hollow so the paper shows through`, interiorMax === 0, `max alpha ${interiorMax}`);
    let sheet = 0;
    if (nearWhite) {
      const seen = new Uint8Array(width * height);
      const stack = new Int32Array(width * height);
      for (let start = 0; start < nearWhite.length; start += 1) {
        if (!nearWhite[start] || seen[start]) continue;
        let top = 0;
        let size = 0;
        stack[top++] = start;
        seen[start] = 1;
        while (top > 0) {
          const index = stack[--top];
          size += 1;
          const x = index % width;
          for (const next of [index - width, index + width, x > 0 ? index - 1 : -1, x < width - 1 ? index + 1 : -1]) {
            if (next < 0 || next >= nearWhite.length || !nearWhite[next] || seen[next]) continue;
            seen[next] = 1;
            stack[top++] = next;
          }
        }
        if (size > sheet) sheet = size;
      }
    }
    check(
      `${label}: no sheet of white paper is left behind`,
      sheet <= area * 0.0002,
      `${sheet} px in the largest patch, ${paper} px in total`,
    );
  }

  if (kind === 'sticker') {
    let edgeMax = 0;
    for (let x = 0; x < width; x += 1) {
      for (const y of [0, 1, height - 2, height - 1]) {
        edgeMax = Math.max(edgeMax, data[(y * width + x) * 4 + 3]);
      }
    }
    for (let y = 0; y < height; y += 1) {
      for (const x of [0, 1, width - 2, width - 1]) {
        edgeMax = Math.max(edgeMax, data[(y * width + x) * 4 + 3]);
      }
    }
    check(`${label}: the canvas edge is clean, not a white frame`, edgeMax === 0, `max alpha ${edgeMax}`);
  }
};

const certificateAssets = SAMPLE_GRAPHICS.filter((g) => g.category === 'Certificates');
check('certificate assets are registered', certificateAssets.length >= 10, `${certificateAssets.length}`);
check(
  'certificate asset ids are unique',
  new Set(certificateAssets.map((g) => g.id)).size === certificateAssets.length,
);

for (const asset of certificateAssets) {
  const label = asset.id;
  const relative = String(asset.src).replace(/^\.\//, '');
  const file = `public/${relative}`;
  check(`${label}: ships in public/assets/certificates`, relative.startsWith('assets/certificates/'), relative);
  check(`${label}: file exists`, existsSync(file), file);
  if (!existsSync(file)) continue;
  const bytes = readFileSync(file);
  const info = relative.endsWith('.png') ? pngInfo(bytes) : webpInfo(bytes);
  check(`${label}: header parses`, Boolean(info), relative);
  if (!info) continue;
  check(
    `${label}: declared size matches the file`,
    info.width === asset.width && info.height === asset.height,
    `file ${info.width}×${info.height} vs declared ${asset.width}×${asset.height}`,
  );
  check(`${label}: is at least 1200px wide`, info.width >= 1200, `${info.width}`);
  check(
    `${label}: under the weight budget`,
    statSync(file).size <= 2_500_000,
    `${Math.round(statSync(file).size / 1024)} kB`,
  );
  if (relative.endsWith('.png')) {
    check(`${label}: PNG carries an alpha channel`, info.hasAlpha === true);
    check(`${label}: transparent art is page-sized`, asset.insertAs !== 'page' || info.width === 1600);
    // A frame is a frame: `cert-border-*` and `cert-frame-*` both owe a hollow middle and no
    // sheet of white paper left inside it.
    const kind = label.startsWith('cert-border-') || label.startsWith('cert-frame-') ? 'frame' : 'rule';
    checkCutout(label, file, kind);
  } else {
    check(`${label}: WebP ground is page-sized`, info.width === 1600 && info.height === 1200);
    check(`${label}: ground inserts as the page`, asset.insertAs === 'page');
  }
}

// The seals and award stickers are drawn PNGs, registered in the sticker catalog so a template can
// reach them through `stickerUri()` exactly like a vector sticker.
const certificateStickers = STICKER_CATALOG.filter((s) => s.category === 'certificates');
check(
  'certificate seals and stickers are registered',
  certificateStickers.length === 17,
  `${certificateStickers.length}`,
);
check(
  'certificate sticker ids are unique',
  new Set(certificateStickers.map((s) => s.id)).size === certificateStickers.length,
);
check(
  'certificate stickers do not collide with vector stickers',
  new Set(STICKER_CATALOG.map((s) => s.id)).size === STICKER_CATALOG.length,
);

for (const sticker of certificateStickers) {
  const label = sticker.id;
  const relative = String(sticker.dataUri).replace(/^\.\//, '');
  const file = `public/${relative}`;
  check(`${label}: dataUri points at the drawn file`, relative.startsWith('assets/certificates/'), relative);
  check(`${label}: file exists`, existsSync(file), file);
  if (!existsSync(file)) continue;
  const bytes = readFileSync(file);
  const info = pngInfo(bytes);
  check(`${label}: PNG header parses`, Boolean(info), relative);
  if (!info) continue;
  // The declared size is the sticker's own viewBox, not a constant: the seals are 512 and the
  // classroom pairs are 768, and a file that disagrees with its wrapper is a blurry sticker.
  const declared = /viewBox="0 0 (\d+) (\d+)"/.exec(sticker.svg);
  const declaredW = Number(declared?.[1] ?? 512);
  const declaredH = Number(declared?.[2] ?? 512);
  check(
    `${label}: is ${declaredW}×${declaredH} as its wrapper declares`,
    info.width === declaredW && info.height === declaredH,
    `file ${info.width}×${info.height}`,
  );
  check(`${label}: declared square`, declaredW === declaredH, `${declaredW}×${declaredH}`);
  check(`${label}: PNG carries an alpha channel`, info.hasAlpha === true);
  // 1.6 bytes per pixel: the seals sit at 1.53 at 400 kB / 512², so a 768² die-cut gets its own
  // honest ceiling rather than a number tuned for a different size.
  const budget = Math.round(declaredW * declaredH * 1.6);
  check(
    `${label}: under the weight budget`,
    statSync(file).size <= budget,
    `${Math.round(statSync(file).size / 1024)} kB of ${Math.round(budget / 1024)} kB`,
  );
  checkCutout(label, file, 'sticker');
  check(`${label}: svg wrapper embeds the drawn file`, sticker.svg.includes(relative));
  check(`${label}: svg wrapper is a self-contained document`, sticker.svg.startsWith('<svg xmlns='));
  // `stickerUri()` in certificateTemplates.ts reaches a seal by id alone; this is that lookup.
  check(
    `${label}: resolves by id the way a template asks for it`,
    getStickerById(sticker.id)?.dataUri === sticker.dataUri,
  );
}

/* ── the gallery's weight ───────────────────────────────────────────────────────────────── */
//
// A template card draws its whole page at 252×162 CSS px, so the artwork under it is a full-plate
// PNG squeezed into a postage stamp. Each one has a ≤400px WebP beside it in `thumbs/`, and the card
// budget below is what stops the next heavy plate from being added without one.

const THUMB_BUDGET = 64 * 1024;
const CARD_BUDGET = 260 * 1024;
const thumbPathFor = (src) =>
  `${src.replace(/^\.\//, '').replace(/\/([^/]+)\.[a-z0-9]+$/i, '/thumbs/$1.webp')}`;

const referenced = new Map();
for (const template of CERTIFICATE_TEMPLATES) {
  const set = new Set();
  for (const page of template.project.pages) {
    for (const el of page.elements) {
      if (el.type === 'image' && typeof el.src === 'string' && el.src.startsWith('./assets/')) {
        set.add(el.src);
      }
    }
  }
  referenced.set(template.id, set);
}

const thumbBytes = new Map();
for (const [label, set] of referenced) {
  let card = 0;
  let stretched = 0;
  for (const src of set) {
    const thumb = thumbPathFor(src);
    const full = `public/${src.replace(/^\.\//, '')}`;
    const small = `public/${thumb}`;
    check(`${label}:${src.split('/').pop()}: has a gallery thumb`, existsSync(small), thumb);
    if (!existsSync(small)) continue;
    const size = statSync(small).size;
    const source = existsSync(full) ? statSync(full).size : 0;
    thumbBytes.set(thumb, size);
    card += size;
    check(
      `${label}:${src.split('/').pop()}: thumb is under ${THUMB_BUDGET / 1024} kB`,
      size <= THUMB_BUDGET,
      `${(size / 1024).toFixed(1)} kB`,
    );
    check(
      `${label}:${src.split('/').pop()}: thumb actually saves bytes`,
      size < source,
      `${(size / 1024).toFixed(1)} kB vs ${(source / 1024).toFixed(0)} kB`,
    );
    if (size > THUMB_BUDGET) stretched += 1;
  }
  check(
    `${label}: a gallery card costs under ${CARD_BUDGET / 1024} kB of art`,
    card <= CARD_BUDGET,
    `${(card / 1024).toFixed(0)} kB`,
  );
}

const biggestCard = [...referenced].reduce(
  (worst, [label, set]) => {
    const bytes = [...set].reduce((n, src) => n + (thumbBytes.get(thumbPathFor(src)) ?? 0), 0);
    return bytes > worst.bytes ? { label, bytes } : worst;
  },
  { label: '—', bytes: 0 },
);
check(
  'the whole gallery of thumbnails fits in one video frame',
  [...thumbBytes.values()].reduce((n, b) => n + b, 0) <= 4 * 1024 * 1024,
  `${([...thumbBytes.values()].reduce((n, b) => n + b, 0) / 1024).toFixed(0)} kB`,
);

await server.close();

if (failures.length > 0) {
  console.error(`\n${failures.length} check(s) failed:\n`);
  for (const failure of failures) console.error(`  ✗ ${failure}`);
  console.error(`\n${passed} passed, ${failures.length} failed\n`);
  process.exit(1);
}
console.log(`\nAll ${passed} certificate checks passed.\n`);
console.log(
  `  gallery weight: ${thumbBytes.size} thumbs, ${([...thumbBytes.values()].reduce((n, b) => n + b, 0) / 1024).toFixed(0)} kB total · ` +
    `heaviest card ${biggestCard.label} ${(biggestCard.bytes / 1024).toFixed(0)} kB`,
);
