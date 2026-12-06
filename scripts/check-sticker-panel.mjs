/**
 * A sticker: what makes an image one, what it is painted with, and the drawer panel that sets it.
 *
 * The Inspector's "Sticker Studio" card was the only place a die-cut sticker could be styled, and the left drawer
 * handed every picture to `PicturePanel` *except* a sticker — whose frame and outline controls would have done
 * nothing. This gate holds the panel that replaced the card, and the two small decisions it stands on:
 *
 *   · **One test for "is a sticker".** The renderers count `isSticker` *or* `effectPreset === 'sticker'` — the
 *     second is what the Picture panel's Sticker look and a collage's stickers set, without the first — and the
 *     drawer and the canvas bar asked only `isSticker`. A picture given the Sticker look was painted as a
 *     sticker, shown the Picture panel, and offered no sticker controls anywhere on the left.
 *   · **One definition of "painted".** The renderers' fallbacks (`?? 5`, `|| '#ffffff'`, …) were the only record
 *     of what an unset field looks like, and a control that shows the stored field shows `undefined` over a 5 px
 *     white rim. `stickerPaint` is that record, read by both renderers and by the panel, so a number in the
 *     drawer can be checked against the page.
 *
 *   npm run check:sticker-panel
 */
import { readFileSync } from 'node:fs';
import {
  STICKER_DEFAULTS,
  STICKER_FINISHES,
  STICKER_OUTLINE_PRESETS,
  STICKER_OUTLINE_SWATCHES,
  STICKER_PEEL_ANGLES,
  STICKER_RING_ON_WIDTH,
  isStickerImage,
  stickerOutlineColourPatch,
  stickerPaint,
} from '../src/utils/stickerStyle.ts';
import { FILTER_EFFECT_PRESETS } from '../src/utils/pictureEffects.ts';

let failures = 0;
let total = 0;
const check = (name, condition, detail = '') => {
  total += 1;
  if (!condition) {
    failures += 1;
    console.log(`  FAIL  ${name}${detail ? ` — ${detail}` : ''}`);
  }
};
const read = (p) => readFileSync(p, 'utf8').replace(/\r\n?/g, '\n');
/** Source without its comments — for "this must not appear" checks, which would otherwise trip on an explanation that quotes the old code. */
const code = (source) => source.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');

// ── What is painted ──────────────────────────────────────────────────────────────────────────────────────
const unset = stickerPaint({});
check(
  'an unset sticker is a 5 px white rim, no ring, matte, with a sky-blue glow in reserve',
  unset.outlineWidth === 5 &&
    unset.outlineColour === '#ffffff' &&
    unset.ringWidth === 0 &&
    unset.ringColour === '#4f46e5' &&
    unset.finish === 'matte' &&
    unset.glowColour === '#38bdf8',
  JSON.stringify(unset)
);
check(
  '…and those are the defaults the table names, so a renderer cannot have its own',
  unset.outlineWidth === STICKER_DEFAULTS.outlineWidth &&
    unset.outlineColour === STICKER_DEFAULTS.outlineColour &&
    unset.ringWidth === STICKER_DEFAULTS.ringWidth &&
    unset.ringColour === STICKER_DEFAULTS.ringColour &&
    unset.finish === STICKER_DEFAULTS.finish &&
    unset.glowColour === STICKER_DEFAULTS.glowColour
);
const none = stickerPaint({ stickerOutlineWidth: 0, stickerOutlineWidth2: 0 });
check('0 is a width, not "unset": a rim set to None stays None', none.outlineWidth === 0 && none.ringWidth === 0, JSON.stringify(none));
const blank = stickerPaint({ stickerOutlineColor: '', stickerOutlineColor2: '', stickerGlowColor: '', stickerFinish: undefined });
check(
  'an empty colour is not a colour: it falls back, as it always painted',
  blank.outlineColour === '#ffffff' && blank.ringColour === '#4f46e5' && blank.glowColour === '#38bdf8' && blank.finish === 'matte',
  JSON.stringify(blank)
);
const stored = stickerPaint({
  stickerOutlineWidth: 10,
  stickerOutlineColor: '#ec4899',
  stickerOutlineWidth2: 7,
  stickerOutlineColor2: '#0f172a',
  stickerFinish: 'neon',
  stickerGlowColor: '#f59e0b',
});
check(
  'a stored value is what is painted',
  stored.outlineWidth === 10 &&
    stored.outlineColour === '#ec4899' &&
    stored.ringWidth === 7 &&
    stored.ringColour === '#0f172a' &&
    stored.finish === 'neon' &&
    stored.glowColour === '#f59e0b',
  JSON.stringify(stored)
);

// ── Sticker mode ─────────────────────────────────────────────────────────────────────────────────────────
check('a plain picture is not a sticker', !isStickerImage({}) && !isStickerImage({ effectPreset: 'clay' }));
check('isSticker makes a sticker', isStickerImage({ isSticker: true }));
check(
  'so does the effect preset on its own — the flag a collage sets and the Picture panel’s look sets',
  isStickerImage({ effectPreset: 'sticker' })
);
const stickerLook = FILTER_EFFECT_PRESETS.find((preset) => preset.name === 'Sticker');
check(
  'applying the Picture panel’s Sticker look puts the picture in sticker mode (it sets no isSticker, so both flags must count)',
  Boolean(stickerLook) && stickerLook.vals.effectPreset === 'sticker' && !('isSticker' in stickerLook.vals) && isStickerImage(stickerLook.vals),
  stickerLook ? JSON.stringify(stickerLook.vals) : 'there is no Sticker look'
);
check(
  '"Turn back into a picture" leaves sticker mode whichever flag put it there',
  !isStickerImage({ isSticker: false, effectPreset: 'none' }) &&
    !isStickerImage({ ...{ isSticker: true, effectPreset: 'sticker' }, ...{ isSticker: false, effectPreset: 'none' } })
);

// ── A colour on a rim ────────────────────────────────────────────────────────────────────────────────────
const bare = stickerOutlineColourPatch({ stickerOutlineWidth: 0 }, '#ec4899');
check(
  'a rim colour on a sticker with no rim brings the default width — otherwise the press changes nothing you can see',
  bare.stickerOutlineColor === '#ec4899' && bare.stickerOutlineWidth === STICKER_DEFAULTS.outlineWidth,
  JSON.stringify(bare)
);
const worn = stickerOutlineColourPatch({ stickerOutlineWidth: 6 }, '#ec4899');
check(
  '…and leaves the width alone when a rim is already painted',
  worn.stickerOutlineColor === '#ec4899' && !('stickerOutlineWidth' in worn),
  JSON.stringify(worn)
);
check(
  '…an unset rim counts as painted (it is 5 px), so a pick on a fresh sticker writes the colour and nothing else',
  JSON.stringify(stickerOutlineColourPatch({}, '#ec4899')) === JSON.stringify({ stickerOutlineColor: '#ec4899' })
);

// ── The lists the panel draws ────────────────────────────────────────────────────────────────────────────
const types = read('src/types/publisher.ts');
const finishType = (types.match(/stickerFinish\?: ([^;]+);/) || [])[1] || '';
const typeFinishes = [...finishType.matchAll(/'(\w+)'/g)].map((m) => m[1]);
check(
  'the finish chips are exactly the finishes the type allows',
  typeFinishes.length === 4 &&
    STICKER_FINISHES.length === typeFinishes.length &&
    STICKER_FINISHES.every((finish) => typeFinishes.includes(finish.id)),
  `${STICKER_FINISHES.map((f) => f.id).join(',')} vs ${typeFinishes.join(',')}`
);
check(
  'the rim presets run from None to a width the slider can reach, and each is a different width',
  STICKER_OUTLINE_PRESETS[0].width === 0 &&
    STICKER_OUTLINE_PRESETS.every((preset) => preset.width >= 0 && preset.width <= 14) &&
    new Set(STICKER_OUTLINE_PRESETS.map((preset) => preset.width)).size === STICKER_OUTLINE_PRESETS.length
);
check(
  'the quick swatches are lowercase #rrggbb, because the panel compares them with the painted colour',
  STICKER_OUTLINE_SWATCHES.length === 6 && STICKER_OUTLINE_SWATCHES.every((colour) => /^#[0-9a-f]{6}$/.test(colour))
);
check(
  'the peel angles include 0 and stay within a believable tilt',
  STICKER_PEEL_ANGLES.includes(0) && STICKER_PEEL_ANGLES.every((degrees) => Math.abs(degrees) <= 30)
);
check('a ring switched on takes a width the ring slider can show (1–10)', STICKER_RING_ON_WIDTH >= 1 && STICKER_RING_ON_WIDTH <= 10);

// ── Both renderers, and everything else, read the one definition ──────────────────────────────────────────
const screenRenderer = read('src/components/canvas/ElementRenderer.tsx');
const exporter = read('src/utils/canvasRenderer.ts');
const frame = read('src/utils/imageFrame.ts');
const panel = read('src/components/workspace/StickerPanel.tsx');
const host = read('src/components/workspace/ColourControlPanel.tsx');
const drawer = read('src/components/workspace/DesignerEditPanel.tsx');
const reveal = read('src/utils/revealDrawerCard.ts');

check(
  'the screen renderer and the exporter both ask isStickerImage and paint from stickerPaint',
  /import \{ isStickerImage, stickerPaint \} from '\.\.\/\.\.\/utils\/stickerStyle'/.test(screenRenderer) &&
    /const isStickerMode = isStickerImage\(element\)/.test(screenRenderer) &&
    /stickerPaint\(element\)/.test(screenRenderer) &&
    /import \{ isStickerImage, stickerPaint \} from '\.\/stickerStyle'/.test(exporter) &&
    /const isStickerMode = isStickerImage\(el\)/.test(exporter) &&
    /stickerPaint\(el\)/.test(exporter)
);
// The fallbacks are the thing that must exist once. Spelling `stickerOutlineWidth ?? 5` anywhere else is a second
// definition that will, one day, disagree.
const FALLBACKS = [
  /stickerOutlineWidth\s*\?\?/,
  /stickerOutlineColor\s*\|\|/,
  /stickerOutlineWidth2\s*\?\?/,
  /stickerOutlineColor2\s*\|\|/,
  /stickerFinish\s*\|\|/,
  /stickerGlowColor\s*\|\|/,
];
for (const [name, source] of [
  ['the screen renderer', screenRenderer],
  ['the exporter', exporter],
  ['the sticker panel', panel],
  ['the colour host', host],
]) {
  const spelled = FALLBACKS.filter((pattern) => pattern.test(code(source)));
  check(`${name} spells no sticker fallback of its own`, spelled.length === 0, spelled.join(' '));
}
check(
  'imageFit asks the same question',
  /import \{ isStickerImage \} from '\.\/stickerStyle'/.test(frame) && /isStickerImage\(el\)/.test(code(frame)) && !/=== 'sticker'/.test(code(frame))
);

// ── The drawer ───────────────────────────────────────────────────────────────────────────────────────────
check(
  'the drawer splits a picture from a sticker with isStickerImage, not with one of its two flags',
  /const picture = image && !isStickerImage\(image\) \? image : null;/.test(drawer) &&
    /const sticker = image && isStickerImage\(image\) \? image : null;/.test(drawer) &&
    !/\.isSticker\b/.test(code(drawer))
);
check(
  'the drawer mounts the sticker panel for a sticker, lazily like the others',
  /mode === 'selection' && sticker && <StickerPanel sticker=\{sticker\} \/>/.test(drawer) &&
    /const StickerPanel = React\.lazy\(\(\) => import\('\.\/StickerPanel'\)/.test(drawer),
  'an image in sticker mode with no panel is an image with no home'
);
check(
  'the selection header says Sticker for a sticker',
  /sticker \? 'Sticker selected' : 'Picture selected'/.test(drawer)
);
check(
  'the sticker panel is part of the edit-panels chunk, not the entry',
  /id\.includes\('\/src\/components\/workspace\/StickerPanel'\)/.test(read('vite.config.ts')),
  'a panel outside the chunk is a panel that is not preloaded with the others — or one that lands in the entry'
);
check(
  'the first card carries the id the canvas bar will ask for, and no other card shares it',
  /<Card\s+id=\{STICKER_CARD\}\s+title="Sticker"/.test(panel) &&
    /export const STICKER_CARD = '([\w-]+)'/.test(reveal) &&
    ![reveal.match(/SHAPE_EFFECTS_CARD = '([\w-]+)'/)?.[1], reveal.match(/TEXT_EFFECTS_CARD = '([\w-]+)'/)?.[1]].includes(
      reveal.match(/STICKER_CARD = '([\w-]+)'/)?.[1]
    ),
  'one id for two cards would reveal whichever the page happened to render first'
);

// ── The panel reads what is painted, and writes through the one writer ───────────────────────────────────────
check('the panel reads the painted sticker, not the stored fields', /stickerPaint\(sticker\)/.test(panel));
check('every write goes through updateElement', /updateElement\(sticker\.id, values\)/.test(panel) && !/setProject|commitProject/.test(code(panel)));
check(
  'the rim colour goes through the patch that brings a width, from the swatches and from the colour panel alike',
  /stickerOutlineColourPatch\(sticker, colour\)/.test(panel) && /stickerOutlineColourPatch\(sticker, hex\)/.test(host)
);
check(
  'the panel has no colour popover — Smart Colour is how a drawer is coloured',
  !/<ColorInput/.test(code(panel)) && /openColourControl\(\{ kind: 'sticker'/.test(panel) && /openColourControl\(\{ kind: 'artwork'/.test(panel)
);

console.log(failures === 0 ? `All ${total} sticker-panel checks passed.` : `${failures} of ${total} sticker-panel checks failed.`);
process.exitCode = failures === 0 ? 0 : 1;
