/**
 * Saved looks, held to their naming contract.
 *
 * A saved style is a card in Brand ▸ Schemes ▸ Saved Styles. Its title and its type line are the only
 * things a person can use to tell one card from another, so both have to be readable and the two lines
 * must not repeat each other. That means:
 *
 *   · a WordArt look is named from the style's human label (Rainbow Gradient), not its raw key (rainbow);
 *   · picture and text looks are named from what they actually hold;
 *   · a custom name is never overwritten;
 *   · saving the same name twice adds a numbered suffix instead of creating two identical cards.
 *
 *   npm run check:saved-styles
 */
import { readFileSync } from 'node:fs';
import {
  captureSavedStyle,
  savedStyleSummary,
  savedStyleSwatch,
  SAVED_STYLE_KIND_LABELS,
} from '../src/utils/savedStyles.ts';
import { WORD_ART_STYLES } from '../src/utils/wordArt.ts';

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

const wordart = (patch = {}) => ({
  id: 'wa-1',
  type: 'text',
  text: 'HELLO',
  fontFamily: 'Montserrat',
  fontWeight: '800',
  isWordArt: true,
  wordArtStyle: 'rainbow',
  ...patch,
});

// ── WordArt looks use the human style label ───────────────────────────────────────────────────────
const styles = WORD_ART_STYLES.filter((style) => style.id !== 'none');
const badWordArtNames = [];
for (const style of styles) {
  const saved = captureSavedStyle(wordart({ wordArtStyle: style.id }));
  if (!saved || saved.name !== style.label || savedStyleSummary(saved) !== style.label) {
    badWordArtNames.push(`${style.id}: ${saved?.name ?? 'null'} / ${saved ? savedStyleSummary(saved) : 'null'}`);
  }
}
check(
  `every WordArt style is named by its human label (${styles.length} styles)`,
  styles.length > 0 && badWordArtNames.length === 0,
  badWordArtNames.slice(0, 5).join(', ')
);

const rainbow = captureSavedStyle(
  wordart({ wordArtStyle: 'rainbow', wordArtConfig: { fillColor1: '#ff0000', fillColor2: '#00ff00' } })
);
check(
  'a saved WordArt look never uses the raw style key as its name',
  rainbow?.name === 'Rainbow Gradient' && rainbow?.name !== 'rainbow' && rainbow?.name !== 'WordArt · rainbow',
  rainbow?.name
);
check(
  'the WordArt kind line reads WordArt · Rainbow Gradient',
  rainbow ? `${SAVED_STYLE_KIND_LABELS[rainbow.kind]} · ${savedStyleSummary(rainbow)}` === 'WordArt · Rainbow Gradient' : false,
  rainbow ? `${SAVED_STYLE_KIND_LABELS[rainbow.kind]} · ${savedStyleSummary(rainbow)}` : 'no saved style'
);
check(
  'a custom name is kept as given',
  captureSavedStyle(wordart(), 'My headline')?.name === 'My headline',
  captureSavedStyle(wordart(), 'My headline')?.name
);

// ── Picture and text looks are named from what they hold ────────────────────────────────────────
const picture = captureSavedStyle({
  id: 'img-1',
  type: 'image',
  filterPresetId: 'vintage',
  duotoneOn: true,
  duotoneDark: '#1e1b4b',
  duotoneLight: '#fde68a',
  halftone: 30,
});
check('a saved picture look is named from its preset', picture?.name === 'Picture look · Vintage', picture?.name);
check(
  'a picture style summary names the preset and its custom passes',
  picture ? savedStyleSummary(picture) === 'Vintage · duotone · halftone' : false,
  picture ? savedStyleSummary(picture) : 'no saved style'
);
check(
  'a duotone picture swatch paints the duotone pair',
  picture ? /linear-gradient.*#1e1b4b.*#fde68a/.test(savedStyleSwatch(picture)) : false,
  picture ? savedStyleSwatch(picture) : 'no saved style'
);
check(
  'a hand-tuned picture is named Custom, not Original',
  captureSavedStyle({ id: 'img-2', type: 'image', filterPresetId: 'custom' })?.name === 'Picture look · Custom',
  captureSavedStyle({ id: 'img-2', type: 'image', filterPresetId: 'custom' })?.name
);

const text = { id: 'txt-1', type: 'text', fontFamily: 'Inter', fontWeight: 'bold', textEffect: 'shadow', color: '#111827', isWordArt: false };
const textLook = captureSavedStyle(text);
check('a saved text look is named from its effect', textLook?.name === 'Text look · shadow', textLook?.name);
check(
  'a plain text look has no dangling effect suffix',
  captureSavedStyle({ ...text, textEffect: 'none' })?.name === 'Text look',
  captureSavedStyle({ ...text, textEffect: 'none' })?.name
);
check(
  'a text style summary names its face and effect',
  textLook ? savedStyleSummary(textLook) === 'Inter · shadow' : false,
  textLook ? savedStyleSummary(textLook) : 'no saved style'
);
check('a selection that cannot be saved returns null', captureSavedStyle({ id: 'sh-1', type: 'shape' }) === null);

// ── Storing a style keeps names unique and the card reads the same fields ─────────────────────────
const context = read('src/context/PublisherContext.tsx');
const saveBlock = context.slice(context.indexOf('const saveSavedStyle'), context.indexOf('const deleteSavedStyle'));
check(
  'saving the same name twice adds a numbered suffix',
  saveBlock.includes('let n = 2;') &&
    saveBlock.includes('while (existing.some((s) => s.name === `${style.name} ${n}`)) n += 1;') &&
    saveBlock.includes('name = `${style.name} ${n}`;'),
  'saveSavedStyle suffix'
);

const brand = read('src/components/workspace/DesignerBrandPanel.tsx');
check(
  'Brand ▸ Schemes draws the kind, summary and swatch from savedStyles',
  brand.includes('{SAVED_STYLE_KIND_LABELS[saved.kind]} · {savedStyleSummary(saved)}') &&
    brand.includes('savedStyleSwatch(saved)'),
  'Saved Styles card'
);

const saveButton = read('src/components/workspace/SaveLookButton.tsx');
check(
  'the one Save look button captures through savedStyles',
  saveButton.includes('captureSavedStyle(element)') && saveButton.includes('saveSavedStyle(captured)'),
  'SaveLookButton'
);
const picturePanel = read('src/components/workspace/PicturePanel.tsx');
const wordArtPanel = read('src/components/canvas/WordArtRailPanel.tsx');
const textEffectsPanel = read('src/components/workspace/TextEffectsPanel.tsx');
check(
  'picture, WordArt and text panels all use the same Save look button',
  picturePanel.includes('<SaveLookButton') && wordArtPanel.includes('<SaveLookButton') && textEffectsPanel.includes('<SaveLookButton'),
  'SaveLookButton call sites'
);

console.log(`saved styles: ${total - failures}/${total} checks passed`);
if (failures > 0) {
  console.log(`${failures} saved-style checks failed`);
  process.exit(1);
}
