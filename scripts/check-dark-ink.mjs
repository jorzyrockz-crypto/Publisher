/**
 * Dark mode's ink, held to contrast rather than to taste.
 *
 * Dark mode was written against the class names that existed at the time. Nine `text-[#...]` hexes got an
 * override; the rest of the app kept writing new ones, and on a dark surface they stayed the colour they were
 * on paper. `#4a3f9e` - the ink on every secondary modal button - measured 1.96:1. `#b42318` - destructive
 * text - measured 2.51:1. Neither is a matter of preference: WCAG AA wants 4.5:1, and a muted label that
 * cannot be read is not a muted label, it is a missing one.
 *
 * Two things are checked, because there are two ways to get this wrong:
 *
 *   1. Coverage. Every `text-[#hex]` in the source either has a `html.dark` override, or already clears AA
 *      unaided because it was written light enough to work on both grounds.
 *   2. The overrides themselves. Each hex a `html.dark` rule maps *to* clears AA against the card surface.
 *      An override that exists and still cannot be read is worse than none, because it looks handled.
 *
 *   npm run check:dark
 */
import { readFileSync, readdirSync } from 'node:fs';

let failures = 0;
let total = 0;
const check = (name, condition, detail = '') => {
  total += 1;
  if (condition) return;
  failures += 1;
  console.log('FAIL', name, detail ? `- ${detail}` : '');
};

/* WCAG 2.1 relative luminance and contrast */

const luminance = (hex) => {
  const h = hex.replace('#', '');
  const channels = [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);
  const linear = channels.map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * linear[0] + 0.7152 * linear[1] + 0.0722 * linear[2];
};
const contrast = (a, b) => {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
};

const AA = 4.5;

/*
 * The surface an ink has to be read against. `#1a1f2b` is `--sp-surface` in dark - the card and panel colour
 * that nearly every one of these inks sits on. Sunken surfaces (`#222836`) are lighter and therefore easier,
 * so testing against the surface is the strict case.
 */
const CARD_SURFACE = '#1a1f2b';

const walk = (dir) =>
  readdirSync(dir, { withFileTypes: true }).flatMap((entry) =>
    entry.isDirectory()
      ? walk(`${dir}/${entry.name}`)
      : entry.name.endsWith('.tsx') || entry.name.endsWith('.ts')
        ? [`${dir}/${entry.name}`]
        : []
  );

const sources = walk('src').map((file) => ({ file, text: readFileSync(file, 'utf8') }));

const textHexes = new Map();
for (const { file, text } of sources) {
  for (const match of text.matchAll(/text-\[#([0-9a-fA-F]{6})\]/g)) {
    const hex = match[1].toLowerCase();
    textHexes.set(hex, [...(textHexes.get(hex) ?? []), file]);
  }
}
check('the walk finds the app', sources.length > 100, `${sources.length} files`);
check('the walk finds ink', textHexes.size > 20, `${textHexes.size} distinct text hexes`);

const css = readFileSync('src/index.css', 'utf8');

/*
 * The hexes a `html.dark` rule names as selectors. The class name in the file is escaped: `.text-\[\#4a3f9e\]`
 * - so the pattern steps through the `\`, the `[`, the `#`, and the optional `\?` that Tailwind emits for a
 * modifier.
 */
const overridden = new Set();
for (const match of css.matchAll(/html\.dark[^{]*\{/g)) {
  for (const hex of match[0].matchAll(/\\\[\\?#([0-9a-fA-F]{6})/g)) overridden.add(hex[1].toLowerCase());
}

/*
 * Naming a class is not the same as restyling it. `html.dark .text-[#4a3f9e] { color: #4a3f9e }` mentions the
 * hex twice over and changes nothing, and a rule can be split so the selector sits in one block and the colour
 * in another. So each hex is paired with the colour its own rule assigns, and only that pairing counts.
 */
const assignedText = new Map();
const assignedBackground = new Map();
for (const match of css.matchAll(/(html\.dark[^{}]*)\{([^}]*)\}/g)) {
  const selectors = match[1];
  const body = match[2];
  const color = /(?:^|[;\s])color:\s*(#[0-9a-fA-F]{6})/.exec(body)?.[1];
  const background = /background-color:\s*(#[0-9a-fA-F]{6}|rgba?\([^)]*\))/.exec(body)?.[1];
  /*
   * A `:hover` rule is not coverage. Styling the hover state of a pale surface leaves the surface itself pale,
   * and a map that accepted the hover as the answer would pass while the reader still sees the glare. Hover is
   * its own, separate concern; only a resting assignment counts here.
   */
  const hoverOnly = /:hover|hover\\:/.test(selectors);
  for (const hex of selectors.matchAll(/\\\[\\?#([0-9a-fA-F]{6})/g)) {
    const key = hex[1].toLowerCase();
    if (hoverOnly) continue;
    if (color) (assignedText.get(key) ?? assignedText.set(key, new Set()).get(key)).add(color.toLowerCase());
    if (background) (assignedBackground.get(key) ?? assignedBackground.set(key, new Set()).get(key)).add(background);
  }
}
check('the override map is found', overridden.size > 20, `${overridden.size} hexes mapped`);
check(
  'the map separates resting rules from :hover ones',
  assignedBackground.size > 20,
  `${assignedBackground.size} surfaces with a resting background`
);

/* 1. coverage: an ink is either mapped, or legible as written */

const unmapped = [];
for (const [hex, files] of textHexes) {
  const assigned = [...(assignedText.get(hex) ?? [])];
  if (assigned.some((value) => contrast(value, CARD_SURFACE) >= AA)) continue;
  const ratio = contrast(`#${hex}`, CARD_SURFACE);
  // No rule at all, and not already legible as written: that is the fault.
  if (assigned.length === 0 && ratio >= AA) continue;
  unmapped.push(
    `#${hex} (${assigned.length ? `-> ${assigned.join('/')}` : `${ratio.toFixed(2)}:1 as written`}, ${files.length} file(s))`
  );
}
check(
  'every ink that is too dark for a dark surface has a dark-mode override',
  unmapped.length === 0,
  unmapped.sort().join(' | ')
);

/* 2. an override has to be legible too */

const brokenOverrides = [];
for (const match of css.matchAll(/(html\.dark[^{}]*)\{\s*color:\s*(#[0-9a-fA-F]{6})/g)) {
  const value = match[2].toLowerCase();
  const ratio = contrast(value, CARD_SURFACE);
  if (ratio >= AA) continue;
  const named = [...match[1].matchAll(/\\\[\\?#([0-9a-fA-F]{6})/g)].map((m) => `#${m[1]}`).join(', ');
  brokenOverrides.push(`${named || '(group)'} -> ${value} (${ratio.toFixed(2)}:1)`);
}
check(
  'every dark-mode ink override clears AA against the card surface',
  brokenOverrides.length === 0,
  brokenOverrides.join(' | ')
);

/* 2b. backgrounds: a pale surface that stays pale is the same fault, upside down */

/*
 * Only surfaces light enough to glare are considered. A mid-grey that is still mid-grey is a deliberate tone;
 * a `#f4f6f9` panel on a `#1a1f2b` card is a light band the reader cannot look past. Measured by luminance
 * rather than by a list of hexes, so the rule covers whatever the next component writes.
 */
const bgHexes = new Map();
for (const { file, text } of sources) {
  for (const match of text.matchAll(/bg-\[#([0-9a-fA-F]{6})\]/g)) {
    const hex = match[1].toLowerCase();
    bgHexes.set(hex, [...(bgHexes.get(hex) ?? []), file]);
  }
}
check('the walk finds surface ink', bgHexes.size > 20, `${bgHexes.size} distinct background hexes`);

const PALEST = 0.62; // luminance above which a surface reads as "paper" on a dark card
const glaringSurfaces = [...bgHexes].filter(([hex]) => luminance(`#${hex}`) >= PALEST);
const unmappedSurfaces = glaringSurfaces.filter(([hex]) => {
  const assigned = [...(assignedBackground.get(hex) ?? [])];
  return assigned.length === 0;
});
check(
  'every pale surface has a dark-mode override',
  unmappedSurfaces.length === 0,
  unmappedSurfaces.map(([hex, files]) => `#${hex} (${files.length} file(s))`).sort().join(' | ')
);

/*
 * An override must do more than exist: the colour it maps to has to actually be dark. A `background-color`
 * mapped back to a pale value is a rule that passes a grep and fails the reader.
 */
const paleOverrides = [];
for (const match of css.matchAll(/(html\.dark[^{}]*)\{\s*background-color:\s*(#[0-9a-fA-F]{6})/g)) {
  const value = match[2];
  if (luminance(value) < PALEST) continue;
  paleOverrides.push(`${value} (${luminance(value).toFixed(2)})`);
}
check('no dark-mode background override resolves back to a pale colour', paleOverrides.length === 0, paleOverrides.join(' | '));

/*
 * The leak worth naming: Tailwind emits `bg-[#efeafd]/45` as a class of its own, and a rule written for the bare
 * `bg-[#efeafd]` does not apply to it. So a translucent pale band — a soft violet wash at 45 % — survived the
 * map completely. Checked for every translucent pale surface the source actually uses, at the very fractions it
 * uses them.
 */
const paleFilms = [];
for (const { text } of sources) {
  for (const match of text.matchAll(/bg-\[#([0-9a-fA-F]{6})\]\/(\d+)/g)) {
    const hex = match[1].toLowerCase();
    const alpha = Number(match[2]);
    if (luminance(`#${hex}`) < PALEST || alpha < 30) continue;
    paleFilms.push(`${hex}/${alpha}`);
  }
}
const uniqueFilms = [...new Set(paleFilms)];
const uncoveredFilms = uniqueFilms.filter(
  // The escaped form Tailwind writes into the stylesheet: `\[\#efeafd\]\/45`.
  (film) => !css.includes(film.replace('#', '').replace('/', '').replace(/^(.*?)(\d+)$/, '\\[\\#$1\\]\\/$2'))
);
check(
  'a translucent pale surface has an override of its own, not just its solid form',
  uncoveredFilms.length === 0,
  uncoveredFilms.join(', ')
);

/*
 * 2c. The ruler draws in inline styles, where no CSS override can reach it.
 *
 * It was the brightest thing on a dark canvas: a #ffffff band twelve pixels tall across the top of a #131720
 * pasteboard, on the grounds that the paper is white and everything that is not paper is muted. That reasoning
 * is about *contrast with the sheet*, not about being a light source. The fills are now a per-theme pair, and the
 * check is that neither the light nor the dark pair is a constant any more, and that the dark pair is dark.
 */
{
  const ruler = readFileSync('src/components/canvas/Ruler.tsx', 'utf8');
  check(
    'the ruler takes its tones per theme rather than one hardcoded pair',
    /FILLS\s*=\s*\{[\s\S]*light:[\s\S]*dark:/.test(ruler),
    'one PAPER_FILL/OUTSIDE_FILL pair again'
  );
  const darkPair = /dark:\s*\{\s*paper:\s*'(#[0-9a-fA-F]{6})',\s*outside:\s*'(#[0-9a-fA-F]{6})'\s*\}/.exec(ruler);
  check('the dark ruler pair is present and dark', Boolean(darkPair), 'no dark pair');
  if (darkPair) {
    for (const hex of [darkPair[1], darkPair[2]]) {
      check(`the dark ruler fill ${hex} is not a pale surface`, luminance(hex) < PALEST, `L=${luminance(hex).toFixed(2)}`);
    }
  }
  check(
    'the canvas passes its theme to both rulers',
    (readFileSync('src/components/canvas/CanvasArea.tsx', 'utf8').match(/theme=\{theme\}/g) ?? []).length === 2,
    'a ruler is still drawn in the light tones'
  );
}

/* 3. every picture of a page is marked as paper */

/*
 * Dark mode rewrites the utility classes the artwork is made of — `html.dark .bg-white` is `#1a1f2b` — and every one of
 * those rules is scoped `:not([data-paper-canvas="true"] *)` so that a *document* keeps the colours it was designed
 * with. `PageCanvas` set that attribute; the galleries did not, which is why the Home template cards repainted a
 * template's white sheets as panels and turned a business card's own white header dark. The editor and the gallery
 * disagreed about what the same template looks like.
 *
 * The invariant: any component that draws a page — a sheet with the page's own background colour and its elements
 * scaled inside it — must carry the marker on the sheet. Enumerated from the source rather than a hand-kept list, so a
 * new renderer is covered the day it is written instead of the day somebody remembers.
 */
const pageRenderers = [];
for (const dir of ['canvas', 'sidebar', 'templates', 'home', 'workspace', 'modals']) {
  const path = `src/components/${dir}`;
  for (const file of readdirSync(path)) {
    if (!file.endsWith('.tsx')) continue;
    const source = readFileSync(`${path}/${file}`, 'utf8');
    /*
     * The tell is the sheet itself: a container that paints a page's own background. `backgroundColor: page.x` is how
     * every renderer does it, and a sheet that has that and no marker is exactly the bug.
     */
    if (!/backgroundColor:\s*(?:page|pg|targetPage)\.backgroundColor/.test(source)) continue;
    /*
     * Comments are stripped first: a renderer may *describe* the marker in prose, and prose is not a fix. Two
     * spellings are then accepted — the attribute written out, or the shared `PAPER_CANVAS` spread the renderers now
     * use so five components cannot drift apart on a string. The gate holds the marker, not one way of typing it.
     */
    const jsx = source.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
    const marked = /data-paper-canvas="true"/.test(jsx) || /\{\.\.\.PAPER_CANVAS\}/.test(jsx);
    pageRenderers.push({ file: `${dir}/${file}`, marked });
  }
}

check(
  'the page renderers were found rather than assumed',
  pageRenderers.length >= 5,
  `${pageRenderers.length} found: ${pageRenderers.map((r) => r.file).join(', ')}`
);
for (const renderer of pageRenderers) {
  check(
    `${renderer.file} marks its page as paper, so dark mode leaves the artwork alone`,
    renderer.marked,
    'a sheet with the page background and no `data-paper-canvas="true"` is repainted by html.dark'
  );
}

/* The shared spread has to hold the exact attribute the stylesheet looks for. */
check(
  'the shared paper marker names the attribute the theme scopes on',
  /'data-paper-canvas':\s*'true'/.test(readFileSync('src/utils/paperCanvas.ts', 'utf8')),
  'the constant and the :not([data-paper-canvas="true"]) guard have to agree'
);

/* The scoping has to exist for the marker to mean anything — and it must not be a single rule out of dozens. */
const themeCss = readFileSync('src/index.css', 'utf8');
const darkClassRules = [...themeCss.matchAll(/^html\.dark [^{]*\{/gm)]
  .map((m) => m[0])
  .filter((rule) => /\.(?:bg|text|border)-/.test(rule));
const guarded = darkClassRules.filter((rule) => rule.includes('data-paper-canvas'));
check(
  'the theme scopes its utility rewrites away from paper',
  guarded.length >= 30 && guarded.length >= darkClassRules.length * 0.8,
  `${guarded.length} of ${darkClassRules.length} class rewrites are guarded`
);

/* 4. the specific inks the screenshots exposed */

/*
 * Not stylistic calls - each one was measured and failed. Named here so that a future edit to the map has to
 * argue with the number rather than quietly revert a colour.
 */
const NAMED = [
  ['#4a3f9e', 'the secondary modal button label'],
  ['#b42318', 'destructive text'],
  ['#9aa4af', 'muted labels'],
  ['#8a8fa3', 'the panel caption'],
  ['#7b8794', 'the quietest body-adjacent grey'],
  ['#3f4a56', 'body text in the sidebar cards'],
];
for (const [named, what] of NAMED) {
  const hex = named.replace('#', '');
  check(
    `${what} (${named}) is mapped for dark mode`,
    overridden.has(hex),
    `${contrast(named, CARD_SURFACE).toFixed(2)}:1 as written`
  );
}

console.log(
  failures === 0
    ? `All ${total} dark-ink checks passed - ${textHexes.size} text hexes, all legible on the card surface.`
    : `${failures} of ${total} dark-ink checks failed.`
);
process.exitCode = failures === 0 ? 0 : 1;
