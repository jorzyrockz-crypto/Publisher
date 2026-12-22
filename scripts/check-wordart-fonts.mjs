/**
 * Every WordArt style is drawn for a typeface, and that typeface exists.
 *
 * Two failures this guards against, both silent:
 *
 *   1. A style with no face. It paints a gradient in whatever font the document used, which is how
 *      "a sticker" turns into "a gradient" and nobody can say why.
 *   2. A face the app cannot load. The browser falls back to a system font and the style looks
 *      broken rather than misconfigured. `Lilita One` and `Bangers` were mapped onto sticker and
 *      comic styles for a while before either was in the catalogue.
 *
 *   3. A face the shipped gate cannot measure. A style drawn for a family that lives on a CDN is a
 *      style the tarpapel gate measures in a fallback — see the self-hosted check at the bottom.
 *
 *   npm run check:wordart
 */
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

import { GOOGLE_FONTS_CATALOG, SELF_HOSTED_FONTS, SYSTEM_FONTS } from '../src/constants/fonts.ts';
import {
  WORD_ART_STYLES,
  buildWordArtCssRule,
  wordArtDefaultFont,
  wordArtSpec,
} from '../src/utils/wordArt.ts';

let fail = 0;
const ok = (cond, msg) => {
  if (!cond) {
    fail += 1;
    console.log('FAIL', msg);
  }
};

const families = new Set([...GOOGLE_FONTS_CATALOG, ...SYSTEM_FONTS].map((font) => font.family));

const counts = new Map();
for (const style of WORD_ART_STYLES) {
  const family = wordArtDefaultFont(style.id);
  ok(!!family, `${style.id} has no default typeface`);
  if (!family) continue;
  ok(families.has(family), `${style.id} asks for “${family}”, which no catalogue offers`);
  counts.set(family, (counts.get(family) ?? 0) + 1);

  // The stylesheet is what a gallery tile renders with, so the family has to be in the rule or the
  // tile shows the style in the wrong font.
  const rule = buildWordArtCssRule(style.id);
  ok(rule.includes(`font-family: '${family}'`), `${style.id} rule does not set its face`);

  // And the spec, which is what an export paints with.
  ok(wordArtSpec(style.id).fontFamily === family, `${style.id} spec lost its face`);
}

/*
 * Every face a style is drawn for has to be *on disk*, not merely promised in a catalogue.
 *
 * `check:wordart` used to stop at "the family is a catalog entry", which is true of all twelve even
 * when half of them are only reachable through a Google Fonts request — so the gallery tile, the
 * renderer and the tarpapel gate could each end up drawing a different font, and the one that
 * mattered (the gate that certifies the poster) was drawing the fallback. A self-hosted family must
 * have an `@font-face` in `public/fonts/fonts.css` and at least one `.woff2` beside it.
 */
const ROOT = fileURLToPath(new URL('../', import.meta.url));
const FONT_CSS = readFileSync(`${ROOT}public/fonts/fonts.css`, 'utf8');
const faces = new Set([...FONT_CSS.matchAll(/font-family:\s*'([^']+)'/g)].map((m) => m[1]));
const selfHosted = [...counts.keys()].filter((family) => SELF_HOSTED_FONTS.has(family));
for (const family of selfHosted) {
  ok(faces.has(family), `“${family}” is marked self-hosted but has no @font-face in public/fonts/fonts.css`);
  const slug = family.toLowerCase().replace(/[^a-z0-9]+/g, '-');
  const dir = `${ROOT}public/fonts/${slug}`;
  const files = existsSync(dir) ? readdirSync(dir).filter((f) => f.endsWith('.woff2')) : [];
  ok(files.length > 0, `“${family}” is marked self-hosted but ${slug}/ holds no .woff2`);
}
// Legacy presets must keep self-hosted faces on disk; the 8 new premium presets use paired Google Fonts.
const GOOGLE_PAIRED_PREMIUM = new Set([
  'Fraunces',
  'Bodoni Moda',
  'Bebas Neue',
  'Bricolage Grotesque',
  'Space Grotesk',
  'Cinzel',
  'Berkshire Swash',
  'Permanent Marker',
]);
const nonSelfHosted = [...counts.keys()].filter((f) => !SELF_HOSTED_FONTS.has(f));
const unexpectedExternal = nonSelfHosted.filter((f) => !GOOGLE_PAIRED_PREMIUM.has(f));
ok(
  unexpectedExternal.length === 0,
  `${unexpectedExternal.length} unexpected style faces would be fetched from a third party: ` +
    `${unexpectedExternal.join(', ')}`
);

const tally = [...counts.entries()]
  .sort((a, b) => b[1] - a[1])
  .map(([family, n]) => `${family} ${n}`)
  .join(', ');
console.log(`${WORD_ART_STYLES.length} styles, ${counts.size} faces: ${tally}`);
console.log(fail === 0 ? 'ALL CHECKS PASSED' : `${fail} FAILURES`);
process.exitCode = fail === 0 ? 0 : 1;
