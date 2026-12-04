/**
 * Text-box growth, held to its one rule: **the box grows to hold its words, downward, and never
 * shrinks itself.**
 *
 * The layout engine has a headless fallback for glyph widths, so the arithmetic is checkable
 * without a browser — the numbers are approximate, the relationships are not.
 *
 *   npm run check:textbox
 */
import {
  growTextBoxToFitContent,
  projectTextGeometry,
  textBoxContentHeight,
} from '../src/utils/textBoxGrowth.ts';
import { resizeTextBox } from '../src/utils/textResize.ts';
import { buildFontString, cssFontFamily } from '../src/utils/textLayout.ts';
import { GOOGLE_FONTS_CATALOG, SYSTEM_FONTS } from '../src/constants/fonts.ts';

let failures = 0;
const check = (name, condition, detail = '') => {
  if (condition) return;
  failures += 1;
  console.log('FAIL', name, detail);
};

/** @type {import('../src/types/publisher.ts').TextElement} */
const base = {
  id: 'txt-1',
  type: 'text',
  x: 100,
  y: 100,
  width: 320,
  height: 60,
  rotation: 0,
  zIndex: 1,
  text: 'Short',
  fontFamily: 'Inter',
  fontSize: 16,
  fontWeight: 'normal',
  fontStyle: 'normal',
  textDecoration: 'none',
  color: '#1e293b',
  textAlign: 'left',
  verticalAlign: 'top',
  columns: 1,
  columnGap: 12,
  lineHeight: 1.4,
  padding: 8,
};

const long =
  'A classroom bulletin needs a sentence long enough to wrap three or four times, because that is ' +
  'the case where the box used to cut the words off instead of getting taller.';

const grown = (patch) => ({ ...base, ...patch });

// 1. Words that do not fit grow the box …
const shortPatch = growTextBoxToFitContent(base);
check('short text in a tall-enough box does not grow', shortPatch === null);

const longNeeded = textBoxContentHeight(grown({ text: long }));
const longPatch = growTextBoxToFitContent(grown({ text: long }));
check('long text grows the box', longPatch !== null);
check('growth sets exactly the needed height', longPatch?.height === longNeeded, `${longPatch?.height} vs ${longNeeded}`);
check('growth only touches the height', longPatch !== null && Object.keys(longPatch).join(',') === 'height');
check('grown box is taller than the old one', (longPatch?.height ?? 0) > base.height);

// 2. … and never shrinks it.
const roomy = grown({ text: long, height: 4000 });
check('a box with room is left alone', growTextBoxToFitContent(roomy) === null);
check('the needed height is the same whatever the frame is', textBoxContentHeight(roomy) === longNeeded);

// 2b. The words stay put: a centred box grows upward by half, a bottom-aligned one by all of it.
const centred = growTextBoxToFitContent(grown({ text: long, verticalAlign: 'middle' }));
const centredBefore = base.y + base.height / 2;
const centredAfter = (centred?.y ?? 0) + (centred?.height ?? 0) / 2;
check('a centred box keeps its text centred', Math.abs(centredAfter - centredBefore) < 0.51, `${centredAfter} vs ${centredBefore}`);
const bottomed = growTextBoxToFitContent(grown({ text: long, verticalAlign: 'bottom' }));
check('a bottom-aligned box grows upward', bottomed?.y === base.y + base.height - (bottomed?.height ?? 0));
const topped = growTextBoxToFitContent(grown({ text: long }));
check('a top-aligned box does not move', topped !== null && !('y' in topped));

// 3. Growth is idempotent: apply it twice, nothing moves.
const once = grown({ text: long, ...longPatch });
check('growth is idempotent', growTextBoxToFitContent(once) === null);

// 4. The opt-out is honoured.
check(
  'autoSizeText === false is never grown',
  growTextBoxToFitContent(grown({ text: long, autoSizeText: false })) === null
);

const shrinkFrame = grown({ autoFit: 'shrink' });
check('explicit shrink-to-fit prevents automatic frame growth', growTextBoxToFitContent({
  ...shrinkFrame,
  text: long,
}) === null);
const shrinkTyped = projectTextGeometry(
  [{ ...shrinkFrame, text: long }],
  [shrinkFrame]
);
check('typing in shrink-to-fit keeps the frame height fixed', shrinkTyped[0].height === shrinkFrame.height);
const shrinkDisabled = projectTextGeometry(
  [{ ...shrinkFrame, text: long, autoFit: 'none' }],
  [{ ...shrinkFrame, text: long, autoFit: 'shrink' }]
);
check(
  'turning shrink-to-fit off grows the frame to hold the chosen type size',
  shrinkDisabled[0].height === longNeeded,
  `${shrinkDisabled[0].height} vs ${longNeeded}`
);


// 5. A narrower measure needs more height, a wider one less — the same function decides both.
const narrow = textBoxContentHeight(grown({ text: long, width: 180 }));
const wide = textBoxContentHeight(grown({ text: long, width: 640 }));
check('narrower measure needs more height', narrow > longNeeded, `${narrow} vs ${longNeeded}`);
check('wider measure needs less height', wide < longNeeded, `${wide} vs ${longNeeded}`);

// 6. Dragging a side handle lands on the same number as typing would, because both ask the
//    same function. This is the whole point of the normalisation.
const resized = resizeTextBox(grown({ text: long }), { x: 100, y: 100, width: 320, height: 60 }, {
  handle: 'e',
  startWidth: 260,
  startHeight: 60,
});
check('side-handle resize agrees with typing', resized.height === longPatch?.height, `${resized.height} vs ${longPatch?.height}`);
check('side-handle resize does not silently enable shrink-to-fit', resized.autoFit === undefined);

const cornerResized = resizeTextBox(base, { x: 100, y: 100, width: 640, height: 120 }, {
  handle: 'se',
  startWidth: 320,
  startHeight: 60,
  startFontSize: 16,
});
check('corner resize scales the type proportionally', cornerResized.fontSize === 32, String(cornerResized.fontSize));
check('corner resize does not silently enable shrink-to-fit', cornerResized.autoFit === undefined);
check(
  'corner resize keeps the full text inside the resized frame',
  cornerResized.height >= textBoxContentHeight({ ...base, ...cornerResized }),
  String(cornerResized.height)
);

const verticalResized = resizeTextBox(grown({ text: long }), { x: 100, y: 100, width: 320, height: 40 }, {
  handle: 's',
  startWidth: 320,
  startHeight: 60,
});
check(
  'vertical resize cannot make the text overflow its frame',
  verticalResized.height >= longNeeded,
  `${verticalResized.height} vs ${longNeeded}`
);
check('vertical resize does not silently enable shrink-to-fit', verticalResized.autoFit === undefined);
check('vertical resize always returns its requested frame height', verticalResized.height >= 40);

const centredResize = resizeTextBox(grown({ text: long, verticalAlign: 'middle' }), {
  x: 100, y: 100, width: 320, height: 40,
}, { handle: 's', startWidth: 320, startHeight: 60 });
check('middle-aligned resize grows the frame when required', centredResize.height >= longNeeded);
check(
  'middle-aligned resize keeps its centre anchored',
  Math.abs((centredResize.y ?? 0) + centredResize.height / 2 - (100 + 60 / 2)) < 0.51
);

const explicitlyShrunk = resizeTextBox(grown({ text: long, autoFit: 'shrink' }), {
  x: 100, y: 100, width: 320, height: 60,
}, { handle: 'e', startWidth: 320, startHeight: 60 });
check('an explicit shrink-to-fit choice is preserved', explicitlyShrunk.autoFit === 'shrink');


// 7. A box that declares itself a fixed frame (autoSizeText false) still resizes by hand.
const fixedFrame = resizeTextBox(
  grown({ text: long, autoSizeText: false }),
  { x: 100, y: 100, width: 320, height: 60 },
  { handle: 'e', startWidth: 260, startHeight: 60 }
);
check('fixed frames resize to exactly what was dragged', fixedFrame.height === 60, String(fixedFrame.height));

// 8. The funnel itself: typing into a box grows it and leaves everything else alone.
const typed = projectTextGeometry([{ ...base, text: long }], [base]);
check('typing grows the box in the funnel', typed[0].height === longPatch?.height, String(typed[0].height));
check('typing leaves the position alone', typed[0].x === base.x && typed[0].y === base.y);
check('typing leaves the width alone', typed[0].width === base.width);

// 9. …and a move is not a text edit.
const moved = projectTextGeometry([{ ...base, x: 400, y: 300 }], [base]);
check('moving a box does not grow it', moved[0].height === base.height);

// 10. A new word-art box gets its effect inset on the way in, so its paint is not clipped on
//     insert; a new plain box is inserted exactly as authored (templates size their own frames).
const bornWordArt = projectTextGeometry(
  [{ ...base, isWordArt: true, wordArtStyle: 'cartoon-bubble-blue' }],
  []
);
check('a new word-art box is inset for its paint', (bornWordArt[0].effectInset ?? 0) > 0, String(bornWordArt[0].effectInset));
const bornPlain = projectTextGeometry([base], []);
check('a new plain box is inserted as authored', bornPlain[0].height === base.height);

// 11. Every font string the app builds is one a canvas will accept.
//
//    `ctx.font = '700 52px Baloo 2'` does not parse — the context keeps the font it already had,
//    `measureText` answers with the wrong advances, and a name measured at a fifth of its width is
//    laid out centred in a frame it then paints clean out of. This is not a hypothetical: it is why
//    the gallery's Baloo names sat shifted right and cut off at the frame edge. So: a family with a
//    space or a digit in its name must arrive quoted, always.
{
  const families = [
    ...new Set([
      ...SYSTEM_FONTS.map((f) => f.family),
      ...GOOGLE_FONTS_CATALOG.map((f) => f.family),
      // The families the templates and the WordArt styles name directly.
      'Baloo 2',
      'Fredoka',
      'Nunito',
      'Playfair Display',
      'Kaushan Script',
      'Montserrat',
      'Plus Jakarta Sans',
      'Bungee',
      'Lilita One',
      'Bangers',
    ]),
  ];
  const needsQuotes = (family) => !/^[A-Za-z][A-Za-z-]*$/.test(family);
  for (const family of families) {
    const font = buildFontString({ fontFamily: family, fontWeight: 'bold', fontStyle: 'normal' }, 52);
    const quoted = font.includes(`"${family}"`);
    check(
      `"${family}" is quoted in a canvas font string`,
      needsQuotes(family) ? quoted : quoted || font.endsWith(` ${family}`),
      font
    );
    // A family list is passed through untouched — re-quoting a stack names a font nobody has.
    check(
      `"${family}" survives as a bare family with no stray quote`,
      !font.includes('""') && !/px\s*$/.test(font),
      font
    );
  }
  check(
    'the shorthand keeps its weight, size and family in that order',
    buildFontString({ fontFamily: 'Baloo 2', fontWeight: 'bold', fontStyle: 'normal' }, 52) ===
      '700 52px "Baloo 2"',
    buildFontString({ fontFamily: 'Baloo 2', fontWeight: 'bold', fontStyle: 'normal' }, 52)
  );
  check('a stack is left alone', cssFontFamily('Georgia, serif') === 'Georgia, serif');
  check('an empty family still says something', cssFontFamily('') === 'sans-serif');
  check('an already-quoted family is not double-quoted', cssFontFamily('"Baloo 2"') === '"Baloo 2"');
}

console.log(failures === 0 ? 'ALL CHECKS PASSED' : `${failures} FAILURES`);
process.exitCode = failures === 0 ? 0 : 1;
