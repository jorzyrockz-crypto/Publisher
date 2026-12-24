/**
 * Flip H and Flip V on an image.
 *
 * For as long as the buttons have existed, neither turned a picture over — on the canvas or in the export. The
 * screen renderer turned the whole element and then turned the `<img>` inside it; the exporter did the same in its
 * main loop and again in `drawImageElement`. Two mirrors are none. Every image ever flipped was drawn the way it
 * was before the click: a school clipart corner mirrored into the other three, a collage slot's Flip, and the
 * Awards cover's top-right ribbon, which is a top-left piece placed at the right edge with `flipH`.
 *
 * The rule now is one layer per element. An image turns its **own picture** inside its frame (so the frame, its
 * shadow, a polaroid's caption strip and an empty slot's "photo here" mark keep their place); every other element
 * is turned whole. And the light does not turn with the picture: CSS applies a filter, or a gradient, in the
 * element's own coordinates before its transform, so a sticker's soft shadow and Glossy sheen are painted
 * mirrored to land where the export — whose canvas shadow offset ignores the transform — already puts them.
 *
 * The buttons that write a flip are held here too: each wears the glyph that draws its own mirror (see "The buttons", below).
 * So is the one place a flip meets the side-handle crop: the picture a person sees has to stay where it is while the frame's
 * edge moves over it (see "Cropping a turned picture", below).
 *
 * This gate pins that structure and the arithmetic under it. What it cannot do is look at pixels, which is how the
 * bug was found and how the fix was proved: a lopsided test picture, flipped on screen and in the export, compared
 * quadrant by quadrant and against its own mirror.
 *
 *   npm run check:flip
 */
import { readFileSync, readdirSync } from 'node:fs';
import { flipsWholeElement, imageContentRect, panFromDrag } from '../src/utils/imageFrame.ts';
import { cropFrame, croppedImage } from '../src/utils/imageCrop.ts';
import { STICKER_SHEEN_ANGLE, mirroredGradientAngle, stickerShadowDrop } from '../src/utils/stickerStyle.ts';

let failures = 0;
let total = 0;
const check = (name, condition, detail = '') => {
  total += 1;
  if (!condition) {
    failures += 1;
    console.log(`  FAIL  ${name}${detail ? ` — ${detail}` : ''}`);
  }
};
const read = (p) => readFileSync(p, 'utf8').replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n');
/** Source without its comments — for "this must not appear" checks, which would otherwise trip on an explanation that quotes the old code. */
const code = (source) => source.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
/** The text of a top-level function, up to the next one. */
const functionBody = (source, name) => {
  const start = source.search(new RegExp(`(?:^|\\n)(?:export )?(?:async )?function ${name}\\b`));
  if (start < 0) return '';
  const next = source.slice(start + 10).search(/\n(?:export )?(?:async )?function \w/);
  return next < 0 ? source.slice(start) : source.slice(start, start + 10 + next);
};

const screen = code(read('src/components/canvas/ElementRenderer.tsx'));
const exporter = code(read('src/utils/canvasRenderer.ts'));

// ── Who turns an element ─────────────────────────────────────────────────────────────────────────────────────
const types = [...(read('src/types/publisher.ts').match(/export type ElementType = ([^;]+);/)?.[1] ?? '').matchAll(/'(\w+)'/g)].map((m) => m[1]);
check('the element types are read from the type file', types.length >= 8 && types.includes('image') && types.includes('text'), types.join(', '));
check('an image is not turned whole — it turns its own picture', flipsWholeElement({ type: 'image' }) === false);
for (const type of types.filter((t) => t !== 'image')) {
  check(`a ${type} is turned whole`, flipsWholeElement({ type }) === true);
}

check(
  'the screen wrapper turns an element only when flipsWholeElement says so',
  /const wholeFlip = flipsWholeElement\(element\);\s*const scaleX = wholeFlip && element\.flipH \? -1 : 1;\s*const scaleY = wholeFlip && element\.flipV \? -1 : 1;/.test(screen),
  'an image mirrored by the wrapper as well as by its own <img> is turned twice, which is not at all'
);
check(
  'the exporter turns the whole element only when flipsWholeElement says so',
  /if \(flipsWholeElement\(el\) && \(el\.flipH \|\| el\.flipV\)\) ctx\.scale\(el\.flipH \? -1 : 1, el\.flipV \? -1 : 1\);/.test(exporter)
);
{
  // Every mirror the exporter makes, by its arguments: a flip is any ctx.scale that names a flip flag or a -1.
  const mirrors = [...exporter.matchAll(/ctx\.scale\(([^)]*)\)/g)].map((m) => m[1].replace(/\s+/g, ' ').trim()).filter((args) => /-1|flip/.test(args));
  const FLIP = 'el.flipH ? -1 : 1, el.flipV ? -1 : 1';
  check(
    'the exporter has exactly two mirrors — the picture inside drawImageElement, then the whole-element one in the main loop',
    JSON.stringify(mirrors) === JSON.stringify([FLIP, FLIP]),
    mirrors.join(' | ') || 'none',
  );
  check(
    'the main loop\'s transform is: move to the element\'s centre, turn it, mirror it unless it is an image, move back — and nothing else',
    /ctx\.translate\(el\.x \+ el\.width \/ 2, el\.y \+ el\.height \/ 2\);\s*if \(el\.rotation\) ctx\.rotate\(\(el\.rotation \* Math\.PI\) \/ 180\);\s*if \(flipsWholeElement\(el\) && \(el\.flipH \|\| el\.flipV\)\) ctx\.scale\(el\.flipH \? -1 : 1, el\.flipV \? -1 : 1\);\s*ctx\.translate\(-el\.width \/ 2, -el\.height \/ 2\);/.test(exporter),
    'a statement between the two translates is a transform an image would be given twice',
  );
  check(
    'the picture is mirrored about the middle of its frame, after the picture\'s own turn is set up — the order the screen\'s `rotate(r) scaleX(-1)` has',
    /if \(el\.imageRotation \|\| el\.flipH \|\| el\.flipV\) \{\s*ctx\.translate\(innerW \/ 2, innerH \/ 2\);\s*if \(el\.imageRotation\) ctx\.rotate\(\(el\.imageRotation \* Math\.PI\) \/ 180\);\s*if \(el\.flipH \|\| el\.flipV\) ctx\.scale\(el\.flipH \? -1 : 1, el\.flipV \? -1 : 1\);\s*ctx\.translate\(-innerW \/ 2, -innerH \/ 2\);\s*\}/.test(functionBody(exporter, 'drawImageElement')),
    'the exporter would turn a picture one way and the screen another, which only shows once the picture is both turned and flipped',
  );
}
check(
  'the screen has one mirror of its own — the picture\'s, written once in pictureFlip — and the wrapper\'s scale is the only other turn',
  (screen.match(/scaleX\(-1\)/g) ?? []).length === 1 && (screen.match(/scaleY\(-1\)/g) ?? []).length === 1 && !/scale\(-1|rotate[XY]\(180/.test(screen) &&
    /transform: scaleX !== 1 \|\| scaleY !== 1 \? `scale\(\$\{scaleX\}, \$\{scaleY\}\)` : undefined,/.test(screen),
  'a second mirror for images, however it is spelled, turns them twice'
);
check(
  'the screen turns the picture itself, on its <img>',
  /const pictureFlip = \[element\.flipH \? 'scaleX\(-1\)' : '', element\.flipV \? 'scaleY\(-1\)' : ''\]\.filter\(Boolean\)\.join\(' '\);/.test(screen) &&
    /element\.imageRotation \? `rotate\(\$\{element\.imageRotation\}deg\)` : '',\s*pictureFlip,/.test(screen)
);

// ── The light ────────────────────────────────────────────────────────────────────────────────────────────────
check(
  'the soft shadow\'s offset is written through stickerShadowDrop, whichever finish casts it',
  /drop-shadow\(0px \$\{stickerShadowDrop\(8, element\.flipV\)\}px 12px/.test(screen) &&
    /drop-shadow\(0px \$\{stickerShadowDrop\(5, element\.flipV\)\}px 8px/.test(screen) &&
    !/drop-shadow\(0px [58]px/.test(screen),
  'a literal offset on the <img> that carries the flip falls over the sticker once it is flipped vertically'
);
check(
  'the Glossy sheen is turned with the picture and painted at the mirrored angle',
  /transform: pictureFlip \|\| undefined,/.test(screen) &&
    /linear-gradient\(\$\{mirroredGradientAngle\(STICKER_SHEEN_ANGLE, element\.flipH, element\.flipV\)\}deg,/.test(screen) &&
    !/linear-gradient\(125deg/.test(screen),
  'a sheen cut from the unturned picture shines on the empty corner the picture left'
);
check(
  'the export\'s soft-shadow offset stays in device space — the screen\'s compensation counts on it',
  /ctx\.shadowOffsetY = finish === 'puffy' \? 8 : 5;/.test(exporter),
  'a canvas shadow offset ignores the transform; making the exporter flip-aware as well would flip the shadow twice'
);

check('a vertical flip carries a downward offset to the top, so the offset is negated', stickerShadowDrop(5, true) === -5 && stickerShadowDrop(8, true) === -8);
check('…and nothing else touches it', stickerShadowDrop(5) === 5 && stickerShadowDrop(8, false) === 8);
check(
  'the sheen\'s light comes from the top-left, as it always has',
  STICKER_SHEEN_ANGLE === 125 && mirroredGradientAngle(STICKER_SHEEN_ANGLE) === 125,
  String(STICKER_SHEEN_ANGLE)
);
check(
  'the mirrored sheen angles are 235° for Flip H, 55° for Flip V and 305° for both',
  mirroredGradientAngle(125, true, false) === 235 && mirroredGradientAngle(125, false, true) === 55 && mirroredGradientAngle(125, true, true) === 305
);
{
  // A gradient at angle a runs along (sin a, −cos a). Mirrored across an axis, the painted angle must look like
  // the wanted one: the mirror of the vector, for every angle, not just the one in use.
  const direction = (deg) => [Math.sin((deg * Math.PI) / 180), -Math.cos((deg * Math.PI) / 180)];
  let worst = 0;
  for (let deg = 0; deg < 360; deg += 15) {
    for (const [h, v] of [[true, false], [false, true], [true, true]]) {
      const [x, y] = direction(deg);
      const [gx, gy] = direction(mirroredGradientAngle(deg, h, v));
      worst = Math.max(worst, Math.abs(gx - (h ? -x : x)), Math.abs(gy - (v ? -y : y)));
    }
  }
  check('for every angle the painted gradient points where the mirror of the wanted one does', worst < 1e-9, `off by ${worst}`);
}

// ── The pan gesture was always written for a mirrored picture ────────────────────────────────────────────────
{
  // A picture twice the size of its box can slide. Drag it 9 px right and 6 px up: its centre, as the eye sees it
  // (turned about the centre of the box), must move 9 right and 6 up whichever way it is flipped.
  const box = { width: 100, height: 100 };
  const natural = { width: 100, height: 100 };
  const frame = { fit: 'contain', scale: 2 };
  const seen = (pan, flipH, flipV) => {
    const r = imageContentRect(box, natural, frame, pan);
    const x = r.left + r.width / 2;
    const y = r.top + r.height / 2;
    return { x: flipH ? box.width - x : x, y: flipV ? box.height - y : y };
  };
  for (const [flipH, flipV, label] of [[false, false, 'unturned'], [true, false, 'flipped left-right'], [false, true, 'flipped top-bottom'], [true, true, 'flipped both ways']]) {
    const pan = { panX: 10, panY: -8 };
    const before = seen(pan, flipH, flipV);
    const after = seen(panFromDrag(pan, { x: 9, y: -6 }, box, natural, { ...frame, flipH, flipV }), flipH, flipV);
    check(
      `dragging a ${label} picture moves it with the cursor`,
      Math.abs(after.x - before.x - 9) < 0.5 && Math.abs(after.y - before.y + 6) < 0.5,
      `moved ${(after.x - before.x).toFixed(1)}, ${(after.y - before.y).toFixed(1)}`
    );
  }
}

// ── Cropping a turned picture ──────────────────────────────────────────────────────────────────────────
// A side-handle crop freezes the picture and moves the frame over it. A turned picture is mirrored about the middle of the frame,
// and the crop moves the frame — so the middle moves, and a crop that solved for the picture *unturned* kept that one still and let
// the one on the screen slide a fifth of the frame's width along with the edge (measured in a browser, on every turned axis). The
// maths below is the browser's, written down: where the picture is SEEN, in page px, before and after.
{
  const natural = { photo: { width: 4000, height: 2000 }, square: { width: 1000, height: 1000 } };
  const pictures = [
    ['a photo, fitted to fill', { x: 100, y: 100, width: 300, height: 200, objectFit: 'cover', imageScale: 1, panX: 0, panY: 0 }, natural.photo],
    ['a photo zoomed 1.8× and slid off-centre', { x: 100, y: 100, width: 300, height: 200, objectFit: 'cover', imageScale: 1.8, panX: 20, panY: -15 }, natural.photo],
    ['a drawing kept whole, zoomed 1.5× and slid', { x: 40, y: 60, width: 300, height: 200, objectFit: 'contain', imageScale: 1.5, panX: 10, panY: -10 }, natural.square],
  ];
  const states = [[false, false, 'unturned'], [true, false, 'turned left-right'], [false, true, 'turned top-bottom'], [true, true, 'turned both ways']];
  /** Where the picture is seen on the page: its rectangle in the frame, mirrored about the frame's middle on each turned axis. */
  const seenOnPage = (el, size) => {
    const r = imageContentRect({ width: el.width, height: el.height }, size, { fit: el.objectFit, scale: el.imageScale }, { panX: el.panX, panY: el.panY });
    return {
      left: el.flipH ? el.x + el.width - r.left - r.width : el.x + r.left,
      top: el.flipV ? el.y + el.height - r.top - r.height : el.y + r.top,
      width: r.width,
      height: r.height,
    };
  };
  const crop = (el, side, delta, size) => {
    const frame = cropFrame({ x: el.x, y: el.y, width: el.width, height: el.height }, side, delta);
    return { ...el, ...croppedImage(el, frame, side, size) };
  };
  const SIDES = ['e', 'w', 's', 'n'];
  // In: the edge moves toward the middle. Out: it moves away — far enough to meet the picture's own edge, where the window stops.
  const DRAGS = [['in', { e: -60, w: 60, s: -50, n: 50 }], ['out', { e: 90, w: -90, s: 70, n: -70 }]];
  for (const [what, base, size] of pictures) {
    for (const [flipH, flipV, how] of states) {
      for (const [direction, deltas] of DRAGS) {
        let worstMove = 0;
        let worstWhere = '';
        let overrun = 0;
        for (const side of SIDES) {
          const el = { type: 'image', id: 'p', ...base, flipH, flipV };
          const before = seenOnPage(el, size);
          const after = crop(el, side, deltas[side], size);
          const seen = seenOnPage(after, size);
          const moved = Math.max(Math.abs(seen.left - before.left), Math.abs(seen.top - before.top), Math.abs(seen.width - before.width), Math.abs(seen.height - before.height));
          if (moved > worstMove) { worstMove = moved; worstWhere = side; }
          // The window may not run past the picture it is a window onto (a pixel of slack for the whole-px frame).
          overrun = Math.max(overrun, seen.left - after.x, after.x + after.width - (seen.left + seen.width), seen.top - after.y, after.y + after.height - (seen.top + seen.height));
        }
        check(
          `cropping ${what}, ${how}, ${direction === 'in' ? 'inward' : 'outward'}: the picture seen on the page stays where it is`,
          worstMove < 0.25,
          `the ${worstWhere} side moved it ${worstMove.toFixed(2)} px`
        );
        check(
          `cropping ${what}, ${how}, ${direction === 'in' ? 'inward' : 'outward'}: the window stays on the picture`,
          overrun <= 1,
          `ran ${overrun.toFixed(2)} px past it`
        );
      }
    }
  }
  // The window stops at the picture's seen edge. Pull each side out far past it: the edge that moved must end on the picture's
  // own edge as it is seen — the right edge of a picture turned left-right is where its *left* edge was drawn.
  for (const [what, base, size] of pictures.slice(1)) {
    for (const [flipH, flipV, how] of states) {
      const el = { type: 'image', id: 'p', ...base, flipH, flipV };
      const seen = seenOnPage(el, size);
      const ends = { e: (c) => c.x + c.width, w: (c) => c.x, s: (c) => c.y + c.height, n: (c) => c.y };
      const edge = { e: seen.left + seen.width, w: seen.left, s: seen.top + seen.height, n: seen.top };
      // A side with no picture beyond the frame has nowhere to go; the window just stays (checked above by "stays on the picture").
      const room = { e: edge.e - (el.x + el.width), w: el.x - edge.w, s: edge.s - (el.y + el.height), n: el.y - edge.n };
      const wrong = SIDES.filter((side) => room[side] > 2).map((side) => {
        const out = crop(el, side, side === 'e' || side === 's' ? 5000 : -5000, size);
        return { side, got: ends[side](out), want: edge[side] };
      }).filter((r) => Math.abs(r.got - r.want) > 1);
      check(
        `pulled far out, ${what}, ${how}: each window stops at the picture's seen edge`,
        wrong.length === 0 && SIDES.some((side) => room[side] > 2),
        wrong.map((r) => `${r.side} ends ${r.got.toFixed(1)}, the picture ${r.want.toFixed(1)}`).join(' · ') || 'no side had picture to reveal, so nothing was tested'
      );
    }
  }
  const crops = code(read('src/utils/imageCrop.ts'));
  check(
    'the crop solver reads the picture\'s flip',
    /\bflipH\b/.test(crops) && /\bflipV\b/.test(crops),
    'a solver that never hears of a flip solves for the unturned picture'
  );
}

// ── Documents that carry a flip ──────────────────────────────────────────────────────────────────────────────
// Now that a flip shows, a flip stored in a template shows too. Exactly one is shipped, on purpose.
{
  const stored = [];
  for (const file of readdirSync('src/constants').filter((f) => f.endsWith('.ts'))) {
    read(`src/constants/${file}`).split('\n').forEach((line, i) => {
      if (/\bflip[HV]\s*:\s*true\b/.test(line)) stored.push(`${file}:${i + 1} ${line.trim()}`);
    });
  }
  const allowed = [
    (entry) => /slideshowTemplates\.ts/.test(entry) && /aw-cover-corner/.test(entry),
    (entry) => /programSuiteTemplates\.ts/.test(entry) && /cover-corner-right/.test(entry),
  ];
  check(
    'the only template pictures shipped flipped are the mirrored top-right corner ornaments',
    stored.length === allowed.length &&
      allowed.every((match) => stored.some(match)) &&
      stored.every((entry) => allowed.some((match) => match(entry))),
    stored.join(' | ') || 'none found'
  );
}
check(
  'a collage slot\'s Flip reaches the placed picture, as the builder\'s preview shows it',
  /flipH: slotState\.flipH,/.test(read('src/utils/collageBuild.ts')) && /slotState\.flipH \? 'scaleX\(-1\)' : ''/.test(read('src/components/modals/CollageModal.tsx')),
  'the preview mirrored the photo while the placed picture was drawn unmirrored'
);

// ── The buttons: each draws the mirror it makes ──────────────────────────────────────────────────────────────
// Flip H mirrors across a vertical axis and Flip V across a horizontal one. lucide 1.x kept the old names
// (`FlipHorizontal2`, `FlipVertical2`) as aliases for the *opposite* pictures, so for as long as the bar and the
// Inspector had a pair of buttons, the left-right one drew a top-bottom mirror. The Inspector's pair went in step 12. The glyphs are asked for by what they draw, and the
// icon data is read so a release that moves a picture fails here instead of shipping the wrong one.
{
  const iconPaths = async (name) =>
    (await import(`../node_modules/lucide-react/dist/esm/icons/${name}.mjs`)).__iconData.node.map(([, attrs]) => attrs.d);
  const dashes = (paths) => paths.filter((d) => /^M[\d.]+ [\d.]+[hvHV]-?[\d.]+$/.test(d));
  const verticalAxis = dashes(await iconPaths('carets-to-axis-dashed-vertical'));
  const horizontalAxis = dashes(await iconPaths('carets-to-axis-dashed-horizontal'));
  check(
    'the glyph named Vertical draws a vertical dashed axis and the one named Horizontal a horizontal one',
    verticalAxis.length >= 3 && verticalAxis.every((d) => /v/i.test(d.slice(-8)) && /^M12 /.test(d)) &&
      horizontalAxis.length >= 3 && horizontalAxis.every((d) => /h/i.test(d.slice(-8)) && / 12[hH]/.test(d)),
    `${verticalAxis.join(' | ')}  /  ${horizontalAxis.join(' | ')}`
  );

  const sourceFiles = (dir) =>
    readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
      const path = `${dir}/${entry.name}`;
      return entry.isDirectory() ? sourceFiles(path) : /\.tsx?$/.test(entry.name) ? [path] : [];
    });
  const sources = sourceFiles('src').map((file) => ({ file, text: code(read(file)) }));

  const aliasUses = sources.flatMap(({ file, text }) => (text.match(/\bFlip(?:Horizontal|Vertical)2?\b/g) ?? []).map((name) => `${file} ${name}`));
  check(
    'no source file names a lucide Flip icon — the old names draw the opposite mirror, so the glyph is asked for by its own name',
    aliasUses.length === 0,
    aliasUses.join(' | ')
  );

  // The glyph is tied to the write, not to the label: a button that writes flipH wears the vertical-axis glyph, whatever
  // its title says. Every button in the app that writes a flip is looked at.
  const buttons = sources.flatMap(({ file, text }) =>
    [...text.matchAll(/<button\b[\s\S]*?<\/button>/g)].map((m) => ({ file, body: m[0] })).filter(({ body }) => /\bflip[HV]\s*:/.test(body))
  );
  const forH = buttons.filter(({ body }) => /\bflipH\s*:/.test(body) && !/\bflipV\s*:/.test(body));
  const forV = buttons.filter(({ body }) => /\bflipV\s*:/.test(body) && !/\bflipH\s*:/.test(body));
  const places = (list) => [...new Set(list.map(({ file }) => file.replace('src/components/', '')))].sort();
  check(
    'the buttons that write a flip are the ones known: the canvas bar, the sticker panel and the collage builder — the Inspector\u2019s copy went with step 12 of docs/edit-panel.md',
    JSON.stringify(places(forH)) === JSON.stringify(['modals/CollageModal.tsx', 'workspace/DesignerContextBar.tsx', 'workspace/StickerPanel.tsx']) &&
      JSON.stringify(places(forV)) === JSON.stringify(['workspace/DesignerContextBar.tsx', 'workspace/StickerPanel.tsx']) &&
      buttons.length === forH.length + forV.length,
    `H: ${places(forH).join(', ')} · V: ${places(forV).join(', ')} · ${buttons.length} buttons`
  );
  check(
    'every button that writes flipH wears the vertical-axis glyph',
    forH.length > 0 && forH.every(({ body }) => /<CaretsToAxisDashedVertical\b/.test(body) && !/<CaretsToAxisDashedHorizontal\b/.test(body)),
    forH.filter(({ body }) => !/<CaretsToAxisDashedVertical\b/.test(body) || /<CaretsToAxisDashedHorizontal\b/.test(body)).map(({ file }) => file).join(', ')
  );
  check(
    'every button that writes flipV wears the horizontal-axis glyph',
    forV.length > 0 && forV.every(({ body }) => /<CaretsToAxisDashedHorizontal\b/.test(body) && !/<CaretsToAxisDashedVertical\b/.test(body)),
    forV.filter(({ body }) => !/<CaretsToAxisDashedHorizontal\b/.test(body) || /<CaretsToAxisDashedVertical\b/.test(body)).map(({ file }) => file).join(', ')
  );
}

console.log(failures === 0 ? `All ${total} flip checks passed.` : `${failures} of ${total} flip checks failed.`);
process.exitCode = failures === 0 ? 0 : 1;
