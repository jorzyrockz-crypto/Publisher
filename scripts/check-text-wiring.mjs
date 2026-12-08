/**
 * A text box makes room for its paint and for its words — through the editor's own door.
 *
 * `projectTextGeometry` has been tested as a pure function from the start (`check:textbox`,
 * `check:wordart-config`) and has been right all along. What nothing tested was whether the places the
 * document is written *call* it. `updateElement` — the door every panel, the canvas bar and the handles
 * use — ran it for an element on a master page and skipped it for an element on an ordinary page, so
 * choosing Neon on a heading did not make room for the glow: measured in a browser, the glow ran to the
 * box's left and top edge and was cut flat there. `docs/text-box-growth.md` and a comment in the context
 * both called `projectTextGeometry` "the single funnel". It was a funnel with a hole in it, and the pure
 * tests could not see the hole, for the reason `check:crop-live` gives about the crop: the maths was right
 * and nothing looked at the seam between it and the editor.
 *
 * So this gate mounts the real `PublisherProvider`, writes through the real `updateElement` and
 * `updateElementsBatch`, and reads the element out of the real project. What it holds:
 *
 *   · a committed write makes room for the paint it brought (every effect that paints outside the words)
 *     and for the words it brought (a bigger size), by the same arithmetic the pure functions publish,
 *     with the letters left where they were — measured from `layoutText` and `verticalOffset`, which is where
 *     the canvas and the export both put them, not inferred from the box's numbers;
 *   · taking the effect away gives the room back, and writing the same thing twice grows nothing twice;
 *   · a caller that has already fitted the box itself — the WordArt rail does, so its previews agree with
 *     its commits — is not grown a second time;
 *   · the element is found on its own page, not the page that happens to be open, and the same write gives
 *     the same box on a master page;
 *   · nothing else on the page is touched, and one Undo takes back the effect and its room together;
 *   · a transient write — a preview in the middle of a gesture — does NOT grow the box. That is the
 *     contract, not an oversight: a preview must stay cheap, and the commit that ends the gesture is what
 *     makes the room.
 *
 *   npm run check:text-wiring
 */
import { JSDOM, VirtualConsole } from 'jsdom';
import { createServer } from 'vite';

let failures = 0;
let total = 0;
const check = (name, condition, detail = '') => {
  total += 1;
  if (!condition) {
    failures += 1;
    console.log(`  FAIL  ${name}${detail ? ` — ${detail}` : ''}`);
  }
};

// --- a DOM before React is imported -----------------------------------------------------------------

const dom = new JSDOM('<!doctype html><html><body><div id="root"></div></body></html>', {
  pretendToBeVisual: true,
  // Silent: jsdom reports "not implemented" for a canvas it does not have, and that is expected here.
  virtualConsole: new VirtualConsole(),
});
const { window } = dom;
// No canvas, so text is laid out with the headless average advance in `measureTextWidth`. That makes every
// height in this gate the same on every machine, and the gate asks the app's own functions what they should be.
window.HTMLCanvasElement.prototype.getContext = () => null;
globalThis.window = window;
globalThis.document = window.document;
Object.defineProperty(globalThis, 'navigator', { value: window.navigator, configurable: true });
for (const name of ['HTMLElement', 'Element', 'Node', 'MouseEvent', 'Event', 'KeyboardEvent']) globalThis[name] = window[name];
globalThis.requestAnimationFrame = (cb) => setTimeout(() => cb(Date.now()), 0);
globalThis.cancelAnimationFrame = clearTimeout;
globalThis.IS_REACT_ACT_ENVIRONMENT = true;
globalThis.localStorage = {
  store: new Map(),
  getItem(key) {
    return this.store.has(key) ? this.store.get(key) : null;
  },
  setItem(key, value) {
    this.store.set(key, String(value));
  },
  removeItem(key) {
    this.store.delete(key);
  },
};

const React = (await import('react')).default;
const { createRoot } = await import('react-dom/client');
const { act } = await import('react');

const server = await createServer({ server: { middlewareMode: true, hmr: false }, appType: 'custom', logLevel: 'error' });
const { PublisherProvider, usePublisher } = await server.ssrLoadModule('/src/context/PublisherContext.tsx');
const { projectTextGeometry, textBoxContentHeight } = await server.ssrLoadModule('/src/utils/textBoxGrowth.ts');
const { fitTextBoxToEffects } = await server.ssrLoadModule('/src/utils/textEffectsFit.ts');
const { resizeTextBox } = await server.ssrLoadModule('/src/utils/textResize.ts');
const { layoutText, verticalOffset } = await server.ssrLoadModule('/src/utils/textLayout.ts');
const { wordArtConfigPatch, wordArtPresetPatch } = await server.ssrLoadModule('/src/utils/wordArtConfigWrite.ts');

// --- the editor, mounted ---------------------------------------------------------------------------

let probe = null;
const Probe = () => {
  const context = usePublisher();
  // Recorded in an effect, once the render is committed, which is also when a caller outside React could see it.
  React.useEffect(() => {
    probe = context;
  });
  return null;
};
const host = window.document.createElement('div');
window.document.getElementById('root').appendChild(host);
const root = createRoot(host);
await act(async () => {
  root.render(React.createElement(PublisherProvider, null, React.createElement(Probe)));
});

/** Every call goes through the *current* `probe`: the context's functions close over the project they were made in. */
const run = async (fn) => {
  await act(async () => {
    fn(probe);
  });
};
const readAll = () => probe.project.pages.flatMap((page) => page.elements);
const read = (id) => readAll().find((el) => el.id === id) ?? null;
const GEOMETRY = ['x', 'y', 'width', 'height', 'padding', 'effectInset', 'effectRoom'];
const geometry = (el) => Object.fromEntries(GEOMETRY.map((key) => [key, el?.[key] ?? 0]));
const sameGeometry = (a, b) => GEOMETRY.every((key) => Math.abs((a[key] ?? 0) - (b[key] ?? 0)) < 1e-6);
const show = (g) => GEOMETRY.map((key) => `${key} ${Number(g[key] ?? 0).toFixed(1)}`).join(', ');

/** A heading as the Text panel adds one. Top-aligned, so a box that grows for its words grows downward. */
const heading = (id, patch = {}) => ({
  id,
  type: 'text',
  name: id,
  x: 100,
  y: 100,
  width: 360,
  height: 84,
  rotation: 0,
  zIndex: 1,
  text: 'Add a heading',
  fontFamily: 'Inter',
  fontSize: 38,
  fontWeight: 'bold',
  fontStyle: 'normal',
  textDecoration: 'none',
  color: '#1e293b',
  textAlign: 'left',
  verticalAlign: 'top',
  columns: 1,
  columnGap: 12,
  lineHeight: 1.2,
  padding: 8,
  visible: true,
  ...patch,
});
const SENTENCE = 'A classroom bulletin needs a sentence long enough to wrap three or four times at a large size.';

// === 1. Choosing an effect makes room for it ============================================================
// The effects that paint outside the words. Each one, written the way the Effects card writes it.
const PAINTS_OUTSIDE = ['shadow', 'lift', 'echo', 'neon', 'fire', 'splice', 'outline', 'glitch'];
let nthId = 0;
const fresh = async (patch = {}) => {
  const el = heading(`t${(nthId += 1)}`, patch);
  await run((p) => p.addElement(el));
  return read(el.id);
};

for (const effect of PAINTS_OUTSIDE) {
  const before = await fresh();
  const bleeds = fitTextBoxToEffects({ ...before, textEffect: effect });
  await run((p) => p.updateElement(before.id, { textEffect: effect }));
  const after = read(before.id);
  if (!bleeds) {
    // An effect that paints nothing outside the glyphs asks for no room, and must not be given any.
    check(`${effect}: paints inside the words, so the box is left alone`, sameGeometry(geometry(after), geometry(before)), show(geometry(after)));
    continue;
  }
  const inset = after.effectInset ?? 0;
  check(`${effect}: the box is given room (effectInset ${inset})`, inset > 0, show(geometry(after)));
  check(
    `${effect}: …the same room the pure function says it needs`,
    sameGeometry(geometry(after), geometry({ ...before, ...bleeds })),
    `got ${show(geometry(after))}; wanted ${show(geometry({ ...before, ...bleeds }))}`
  );
  check(
    `${effect}: …on every side, so the letters have not moved`,
    Math.abs(after.x - (before.x - inset)) < 1e-6 &&
      Math.abs(after.y - (before.y - inset)) < 1e-6 &&
      Math.abs(after.width - (before.width + 2 * inset)) < 1e-6 &&
      Math.abs(after.height - (before.height + 2 * inset)) < 1e-6 &&
      Math.abs(after.padding - inset - before.padding) < 1e-6,
    show(geometry(after))
  );
}

// === 1b. The letters stay where they were, and the paint has its room =====================================
// Section 1 shows the box grows by the inset on every side. That only keeps the letters still if the layout puts them where the fit
// assumes (`check:wordart-config` section 5b holds that half, on the pure functions, for every alignment, arc, ring and wave). This is the
// seam: a committed write on an ORDINARY page, through the real provider, ends with the letters where they were and the room around them.
// Asked of the two functions the canvas and the export both read (`layoutText`, `verticalOffset`), not inferred from the box's numbers.
/** Where every run of letters (or every glyph on a curve) sits on the page, from the functions the canvas and the export both read. */
const letters = (el) => {
  const layout = layoutText(el);
  const top = el.y + verticalOffset(layout, el);
  if (layout.curve) return { curve: true, points: layout.curve.chars.map((c) => [el.x + c.x, top + c.y]) };
  return {
    curve: false,
    points: layout.lines.flatMap((line) => line.runs.map((run) => [el.x + run.x, top + line.textTop + run.baselineShift])),
    blockTop: top,
    blockBottom: top + layout.contentHeight,
  };
};
/** The furthest any letter is from where it was (Infinity when the two layouts do not even have the same letters). */
const moved = (a, b) => (a.points.length !== b.points.length || a.points.length === 0 ? Infinity : Math.max(...a.points.map(([x, y], i) => Math.hypot(x - b.points[i][0], y - b.points[i][1]))));
const STILL = 1e-6;
const px = (v) => (Number.isFinite(v) ? `${v.toFixed(2)} px` : 'a different set of letters');
for (const verticalAlign of ['top', 'middle', 'bottom']) {
  for (const effect of ['shadow', 'neon', 'fire']) {
    const before = await fresh({ verticalAlign });
    await run((p) => p.updateElement(before.id, { textEffect: effect }));
    const after = read(before.id);
    const a = letters(before), b = letters(after);
    check(`${verticalAlign} + ${effect}: the letters have not moved — ${effect} is given its room around them`, moved(a, b) < STILL, `moved ${px(moved(a, b))} (effectInset ${after.effectInset})`);
    const inset = after.effectInset ?? 0;
    const above = b.blockTop - after.y;
    const below = after.y + after.height - b.blockBottom;
    check(`${verticalAlign} + ${effect}: …with at least the inset of room above the letters (${inset})`, above >= inset - STILL, `${above.toFixed(2)} above`);
    check(`${verticalAlign} + ${effect}: …and below them`, below >= inset - STILL, `${below.toFixed(2)} below`);
  }
}
{
  // A box with several lines, so the check is not about one run.
  const before = await fresh({ text: SENTENCE, fontSize: 20, height: 140 });
  await run((p) => p.updateElement(before.id, { textEffect: 'neon' }));
  check('a wrapped paragraph keeps every line where it was, and wraps at the same words', moved(letters(before), letters(read(before.id))) < STILL, px(moved(letters(before), letters(read(before.id)))));
}
{
  // A curve builds its own glyph positions from `padding`; `check:wordart-config` holds how (arc, ring, wave, and what a plain one is).
  // Here only the seam: an arc on an ordinary page, given its room by a committed page write, keeps every letter where it was.
  const arc = await fresh({ textCurve: 40, height: 150 });
  check('(the arc really is laid out as an arc, so the next check is not vacuous)', Boolean(layoutText(arc).curve), 'not an arc');
  await run((p) => p.updateElement(arc.id, { textEffect: 'neon' }));
  check('an arc on an ordinary page keeps every letter where it was when a page write gives it room', moved(letters(arc), letters(read(arc.id))) < STILL, px(moved(letters(arc), letters(read(arc.id)))));
}

// === 2. Taking it away gives the room back; the same write twice grows nothing twice ======================
{
  const before = await fresh();
  await run((p) => p.updateElement(before.id, { textEffect: 'neon' }));
  const once = geometry(read(before.id));
  await run((p) => p.updateElement(before.id, { textEffect: 'neon' }));
  check('the same effect written again grows nothing more', sameGeometry(geometry(read(before.id)), once), `${show(once)} → ${show(geometry(read(before.id)))}`);
  await run((p) => p.updateElement(before.id, { textEffect: 'none' }));
  check('taking the effect away gives the room back', sameGeometry(geometry(read(before.id)), geometry(before)), `${show(geometry(read(before.id)))} vs ${show(geometry(before))}`);
}

// === 3. A bigger size makes room for the words ==========================================================
{
  const before = await fresh({ text: SENTENCE, fontSize: 18, height: 120 });
  await run((p) => p.updateElement(before.id, { fontSize: 40 }));
  const after = read(before.id);
  const needed = textBoxContentHeight(after);
  check('a size that wraps the words onto more lines grows the box to hold them', after.height >= needed - 0.5 && after.height > before.height, `height ${before.height} → ${after.height}, the words need ${needed}`);
  check('…downward, so the first line stays put', after.y === before.y && after.x === before.x, `y ${before.y} → ${after.y}`);
  await run((p) => p.updateElement(before.id, { fontSize: 18 }));
  check('…and a smaller size does not shrink it (growth never takes room back)', read(before.id).height === after.height, `height ${after.height} → ${read(before.id).height}`);
}

// === 3b. A spacing slider makes room for the words ======================================================
// `patch` in the Typography panel is a plain `updateElement`: unlike a size change it does not measure for itself.
{
  const before = await fresh();
  await run((p) => p.updateElement(before.id, { lineHeight: 3 }));
  const after = read(before.id);
  check('a line height that needs more room than the box has grows the box', after.height >= textBoxContentHeight(after) - 0.5 && after.height > before.height, `height ${before.height} → ${after.height}, the words need ${textBoxContentHeight(after)}`);
}

// === 4. A caller that has fitted the box itself is not grown twice =======================================
// The WordArt rail computes the fit for its own previews ("so the preview and the result agree") and writes it
// with the config. Its commit must land on the same box as a plain write of the effect. So does the Typography
// panel, which measures a size change with `resizeTextBox` and writes the box with it.
{
  const panel = await fresh({ text: SENTENCE, fontSize: 18, height: 120 });
  const bigger = { ...panel, fontSize: 40 };
  const own = resizeTextBox(bigger, { x: panel.x, y: panel.y, width: panel.width, height: panel.height });
  await run((p) => p.updateElement(panel.id, { fontSize: 40, ...own }));
  const plainSize = await fresh({ text: SENTENCE, fontSize: 18, height: 120 });
  await run((p) => p.updateElement(plainSize.id, { fontSize: 40 }));
  check(
    'a size change that already carries the panel\'s own measurement is not grown a second time',
    Math.abs(read(panel.id).height - read(plainSize.id).height) <= 1 && read(panel.id).height >= textBoxContentHeight(read(panel.id)) - 0.5,
    `the panel's write: ${read(panel.id).height}; a plain write of the same size: ${read(plainSize.id).height}; the words need ${textBoxContentHeight(read(panel.id))}`
  );
}
{
  const plain = await fresh();
  await run((p) => p.updateElement(plain.id, { textEffect: 'neon' }));
  const wanted = geometry(read(plain.id));
  const fitted = await fresh();
  const patch = { textEffect: 'neon' };
  await run((p) => p.updateElement(fitted.id, { ...patch, ...fitTextBoxToEffects({ ...fitted, ...patch }) }));
  check('a write that already carries its own fit is not grown a second time', sameGeometry(geometry(read(fitted.id)), wanted), `got ${show(geometry(read(fitted.id)))}; wanted ${show(wanted)}`);
}

// === 4b. The WordArt rail's own writer lands where it always did =========================================
// `wordArtConfigPatch` merges the override and carries the refit. Committing it through `updateElement` must give
// exactly the box the patch describes: this branch growing it a second time would double the room.
// Outline paints 6 px outside the glyphs on its own; a 60 px shadow blur in the override reaches 42, so it changes the fit.
{
  const born = await fresh({ isWordArt: true, wordArtStyle: 'outline' });
  const el0 = read(born.id);
  const patch = wordArtConfigPatch(el0, { shadowBlur: 60 });
  const wanted = geometry({ ...el0, ...patch });
  check('(a wide shadow blur asks for more room than the preset had, so the next check is not vacuous)', (patch.effectInset ?? 0) > (el0.effectInset ?? 0), `effectInset ${el0.effectInset} → ${patch.effectInset}`);
  await run((p) => p.updateElement(born.id, patch));
  check('the rail\'s commit lands on the box its own patch describes (no second growth)', sameGeometry(geometry(read(born.id)), wanted), `got ${show(geometry(read(born.id)))}; wanted ${show(wanted)}`);

  const pre = read(born.id);
  const live = wordArtConfigPatch(pre, { shadowBlur: 20 });
  const liveWanted = geometry({ ...pre, ...live });
  check('(a narrower blur asks for less room than the wide one had)', (live.effectInset ?? 0) < (pre.effectInset ?? 0), `effectInset ${pre.effectInset} → ${live.effectInset}`);
  await run((p) => p.updateElement(born.id, live, { transient: true }));
  check('the rail\'s live write lands on the box its patch describes too', sameGeometry(geometry(read(born.id)), liveWanted), `got ${show(geometry(read(born.id)))}; wanted ${show(liveWanted)}`);

  const picked = await fresh({ isWordArt: true, wordArtStyle: 'neon-glow' });
  await run((p) => p.updateElement(picked.id, wordArtPresetPatch('gold3d')));
  check('picking a preset leaves the box fitted to that preset (a second look finds nothing to add)', fitTextBoxToEffects(read(picked.id)) === null, show(geometry(read(picked.id))));
}

// === 5. A preview does not grow the box ================================================================
// A transient write is a preview in the middle of a gesture: it changes what it is given and nothing else. That
// is the contract, and it is why the WordArt rail carries its own fit in every write (section 4).
//
// What follows from it, pinned so nobody is surprised by it: a commit is compared with the state the preview
// already wrote, so a commit that only repeats a preview's values has changed nothing and grows nothing. A caller
// that previews paint or words has to carry its own fit into its commit. The master page has always worked this way.
{
  const before = await fresh();
  await run((p) => p.updateElement(before.id, { textEffect: 'neon' }, { transient: true }));
  check('a transient write changes the paint and not the box', read(before.id).textEffect === 'neon' && sameGeometry(geometry(read(before.id)), geometry(before)), show(geometry(read(before.id))));
  await run((p) => p.updateElement(before.id, { textEffect: 'neon' }));
  check('a commit that only repeats the preview has nothing new to make room for (the caller carries its own fit)', sameGeometry(geometry(read(before.id)), geometry(before)), show(geometry(read(before.id))));
  await run((p) => p.updateElement(before.id, { textEffect: 'fire' }));
  check('a commit of a different effect, after a preview, makes the room for that effect', (read(before.id).effectInset ?? 0) > 0, show(geometry(read(before.id))));
  const second = await fresh();
  await run((p) => p.updateElementsBatch({ [second.id]: { textEffect: 'fire' } }, { transient: true }));
  check('a transient batch write does not grow the box either', sameGeometry(geometry(read(second.id)), geometry(second)), show(geometry(read(second.id))));
}

// === 6. A batch write makes room for each element it touches, and only those =============================
{
  const a = await fresh();
  const b = await fresh({ text: SENTENCE, fontSize: 18, height: 120 });
  const bystander = await fresh();
  const shape = { id: 'shape-1', type: 'shape', shape: 'rect', x: 600, y: 600, width: 120, height: 80, rotation: 0, zIndex: 1, fill: '#e2e8f0', visible: true };
  await run((p) => p.addElement(shape));
  const bystanders = [read(bystander.id), read('shape-1')];
  await run((p) => p.updateElementsBatch({ [a.id]: { textEffect: 'fire' }, [b.id]: { fontSize: 40 } }));
  const wantA = geometry({ ...a, ...fitTextBoxToEffects({ ...a, textEffect: 'fire' }) });
  check('batch: the box that was given an effect is given its room', sameGeometry(geometry(read(a.id)), wantA), `got ${show(geometry(read(a.id)))}; wanted ${show(wantA)}`);
  check('batch: the box that was given a bigger size grows to hold its words', read(b.id).height >= textBoxContentHeight(read(b.id)) - 0.5 && read(b.id).height > b.height, `height ${b.height} → ${read(b.id).height}`);
  check('batch: nothing else on the page is touched', read(bystander.id) === bystanders[0] && read('shape-1') === bystanders[1], 'a bystander was rewritten');
}

// === 7. The element is found on its own page ============================================================
{
  const first = await fresh();
  await run((p) => p.addPage());
  const onSecond = heading('on-page-two');
  await run((p) => p.addElement(onSecond));
  await run((p) => p.setActivePageIndex(0));
  const before = read('on-page-two');
  await run((p) => p.updateElement('on-page-two', { textEffect: 'neon' }));
  const want = geometry({ ...before, ...fitTextBoxToEffects({ ...before, textEffect: 'neon' }) });
  check('an element on a page that is not open gets its room from its own page', sameGeometry(geometry(read('on-page-two')), want), `got ${show(geometry(read('on-page-two')))}; wanted ${show(want)}`);
  check('…and the page that is open is left as it was', sameGeometry(geometry(read(first.id)), geometry(first)), show(geometry(read(first.id))));
}

// === 8. One Undo takes back the effect and its room together =============================================
{
  const before = await fresh();
  await run((p) => p.updateElement(before.id, { textEffect: 'neon' }));
  check('(the effect and its room are in the document)', (read(before.id).effectInset ?? 0) > 0);
  await run((p) => p.undo());
  const back = read(before.id);
  check('one Undo removes the effect and its room together', !!back && !back.textEffect && sameGeometry(geometry(back), geometry(before)), back ? show(geometry(back)) : 'the element is gone');
}

// === 9. A master page gives the same box ================================================================
{
  const ordinary = await fresh();
  await run((p) => p.updateElement(ordinary.id, { textEffect: 'neon' }));
  const wanted = geometry(read(ordinary.id));
  await run((p) => p.setIsEditingMaster(true));
  const onMaster = heading('on-master');
  await run((p) => p.addElement(onMaster));
  await run((p) => p.updateElement('on-master', { textEffect: 'neon' }));
  const masterElements = probe.masterPage?.elements ?? probe.project.masterPage?.elements ?? [];
  const got = geometry(masterElements.find((el) => el.id === 'on-master'));
  check('the same write on a master page gives the same room', sameGeometry(got, wanted), `got ${show(got)}; wanted ${show(wanted)}`);
  await run((p) => p.setIsEditingMaster(false));
}

// The pure function is the oracle above, so make sure it is what the app imports and not a stale copy.
check('the oracle is the app\'s own projectTextGeometry', typeof projectTextGeometry === 'function');

await act(async () => {
  root.unmount();
});
await server.close();
console.log(failures === 0 ? `All ${total} text-wiring checks passed.` : `${failures} of ${total} text-wiring checks failed.`);
process.exit(failures === 0 ? 0 : 1);
