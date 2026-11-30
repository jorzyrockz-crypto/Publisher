import type {
  ImageElement,
  LineElement,
  PublisherElement,
  QRElement,
  ShapeElement,
  TextElement,
  WordArtStyle,
} from '../types/publisher';
import type { TemplateDefinition } from './templates';
import { getStickerById } from './stickerLibrary';
import { SAMPLE_GRAPHICS } from './sampleGraphics';

/**
 * Adding a sheet? Three things, in this order:
 *
 *   1. draw the art into `public/assets/certificates/`,
 *   2. `npm run assets:thumbs` — the gallery daws every card at 252px and must not pull a megabyte
 *      to do it (`scripts/build-asset-thumbs.mjs`, `docs/asset-weight.md`),
 *   3. add its `SPECS` row in `scripts/check-certificates.mjs`, which is where its promises live.
 */

const stickerUri = (id: string) => getStickerById(id)?.dataUri || '';
const stockUri = (id: string) => SAMPLE_GRAPHICS.find((g) => g.id === id)?.src || '';

/**
 * The twelve certificates, drawn against a small set of shared parts.
 *
 * They used to be six copies of the same object literal, which is why they drifted: one had real
 * signature rules and two had `'______________________\nNames'` typed into a text box, four used
 * `Inter`, and none of them had anything behind the paper. The parts below are the ones that must
 * agree across all six:
 *
 *  - the paper     a page-level dot or grid pattern at 5–6% so the sheet has tooth instead of flat
 *                  colour. It is `page.backgroundPattern`, not a shape: a pattern *shape* paints
 *                  'transparent' between its motifs, and every contrast check reads a shape's
 *                  `fillColor` as the colour behind the type — so a shape watermark made the
 *                  design pass lighten half the sheet's type by 50%.
 *  - `signature`   a real `line` at 1.5px with the name in bold and the role muted beneath it, as
 *                  three elements — the rule, the bold name, the grey role — because runs are not
 *                  styled here, and eight underscores are not a signature
 *  - `logoSlot`    a 64px circular `image` with an empty `src`, marked `slotKind: 'logo'` so the
 *                  design pass leaves it empty for the school's own crest
 *  - `qr`          a scannable code for verifying a project, a completion or a certificate ID
 *
 * Geometry is authored on the 8px grid the polish pass snaps to, so `alignToGrid` and
 * `normaliseRhythm` find nothing to move.
 */

type Box = { x: number; y: number; width: number; height: number };

/** Families that are actually loaded by the app (see constants/fonts.ts). */
const BODY = 'Plus Jakarta Sans';
const DISPLAY = 'Playfair Display';
const SCRIPT = 'Kaushan Script';
const ROUND = 'Fredoka';
const SLAB = 'Montserrat';
const SOFT = 'Nunito';
const BALOO = 'Baloo 2';
/**
 * The Republic's letterhead face. Blackletter is what a Philippine school certificate sets
 * "Republic of the Philippines" in, and the Department has never used anything else there.
 */
const OLD_ENGLISH = 'UnifrakturMaguntia';

const text = (
  id: string,
  box: Box,
  copy: string,
  style: Partial<TextElement> & { fontFamily: string; fontSize: number },
): TextElement =>
  ({
    id,
    type: 'text',
    x: box.x,
    y: box.y,
    width: box.width,
    height: box.height,
    rotation: 0,
    zIndex: 5,
    text: copy,
    fontWeight: style.fontWeight ?? 'normal',
    fontStyle: style.fontStyle ?? 'normal',
    textDecoration: 'none',
    color: style.color ?? '#334155',
    textAlign: style.textAlign ?? 'center',
    lineHeight: style.lineHeight ?? 1.3,
    verticalAlign: style.verticalAlign ?? 'top',
    columns: 1,
    columnGap: 0,
    padding: 0,
    ...style,
  }) as TextElement;

const shape = (
  id: string,
  box: Box,
  style: Partial<ShapeElement> & { fillColor?: string } = {},
): ShapeElement =>
  ({
    id,
    type: 'shape',
    shapeType: 'rectangle',
    x: box.x,
    y: box.y,
    width: box.width,
    height: box.height,
    rotation: 0,
    zIndex: 1,
    fillColor: style.fillColor ?? 'transparent',
    strokeColor: style.strokeColor ?? 'transparent',
    strokeWidth: style.strokeWidth ?? 0,
    ...style,
  }) as ShapeElement;

const line = (id: string, box: Box, strokeColor: string, strokeWidth = 1.5): LineElement => ({
  id,
  type: 'line',
  x: box.x,
  y: box.y,
  width: box.width,
  height: box.height,
  rotation: 0,
  zIndex: 4,
  strokeColor,
  strokeWidth,
});

const qr = (id: string, box: Box, value: string): QRElement => ({
  id,
  type: 'qr',
  x: box.x,
  y: box.y,
  width: box.width,
  height: box.height,
  rotation: 0,
  zIndex: 4,
  value,
  fgColor: '#0f172a',
  bgColor: '#ffffff',
});

/**
 * A circular frame waiting for a crest. Deliberately empty — see `ImageElement.slotKind`.
 * `size` is 64 by default; the DepEd letterhead carries two 60px crests instead, because the
 * Republic line needs the width between them.
 */
const logoSlot = (id: string, x: number, y: number, name: string, size = 64): ImageElement => ({
  id,
  type: 'image',
  name,
  src: '',
  x,
  y,
  width: size,
  height: size,
  rotation: 0,
  zIndex: 6,
  maskShape: 'circle',
  objectFit: 'cover',
  slotKind: 'logo',
  isPlaceholder: true,
});

/**
 * Sign-a-here: the rule, the name in bold, the role in muted small caps under it.
 *
 * Runs are not styled in this editor, so "bold name + muted role" is two text elements stacked on
 * the same box — which is also what lets the role take letter-spacing without dragging the name
 * along with it.
 */
const signature = (
  id: string,
  box: { x: number; y: number; width: number },
  signer: { name: string; role: string },
  ink: { rule?: string; name?: string; role?: string; align?: 'left' | 'center' } = {},
): PublisherElement[] => [
  line(`${id}-line`, { x: box.x, y: box.y, width: box.width, height: 4 }, ink.rule ?? '#94a3b8', 1.5),
  text(
    `${id}-name`,
    { x: box.x, y: box.y + 8, width: box.width, height: 24 },
    signer.name,
    {
      fontFamily: BODY,
      fontSize: 15,
      fontWeight: 'bold',
      color: ink.name ?? '#0f172a',
      textAlign: ink.align ?? 'center',
    },
  ),
  text(
    `${id}-role`,
    { x: box.x, y: box.y + 32, width: box.width, height: 20 },
    signer.role,
    {
      fontFamily: BODY,
      fontSize: 11,
      fontWeight: '600',
      color: ink.role ?? '#64748b',
      textAlign: ink.align ?? 'center',
      letterSpacing: 1.2,
    },
  ),
];

/** Confetti: the small shapes that keep a friendly certificate from looking like a form. */
const confetti = (
  id: string,
  x: number,
  y: number,
  size: number,
  style: { shapeType?: ShapeElement['shapeType']; fillColor: string; rotation?: number },
): ShapeElement =>
  shape(
    id,
    { x, y, width: size, height: size },
    {
      shapeType: style.shapeType ?? 'circle',
      fillColor: style.fillColor,
      rotation: style.rotation ?? 0,
      zIndex: 2,
    },
  );

/**
 * ── The DepEd set ─────────────────────────────────────────────────────────────────────────
 *
 * Six certificates for the Philippine public-school calendar, drawn on the same paper as the six
 * above. They differ from them in one way that matters: the sheet itself is a drawn asset now —
 * a parchment or pastel ground with the department's frame on top — so the layout has to live
 * inside the frame's opening rather than inside the 48px margin. The openings were measured off
 * the shipped PNGs and the columns below sit inside them.
 *
 * The letterhead is the Department's own: two crests, the Republic line, and the region and
 * school beneath it. `depedHeader` draws that block once so all six agree on it, including the
 * 60px crests — circular, empty, and marked `slotKind: 'logo'`, because the school prints its
 * own seal there and stock art is the one thing a teacher would have to delete first.
 *
 * Everything is on the 8px step and every stack has 8px multiples between its boxes, so
 * `alignToGrid` and `normaliseRhythm` find nothing to move and the pages ship as authored.
 */

const SCHOOL = 'San Roque National High School';

/**
 * The Department's letterhead: crest, Republic line, region + school, crest.
 *
 * `width` is 4 more than a multiple of 8 on purpose. The crests are 60 wide, so with a 0-mod-8
 * width the right crest lands 4px off the polish pass's step and gets nudged — and a logo frame
 * that drifts 4px is exactly the thing a legal document must not do. A 4-mod-8 width puts both
 * crests on the step, at the cost of a 2px offset from the sheet's centre line, which no one has
 * ever seen and every grid has.
 */
const depedHeader = (
  id: string,
  box: { x: number; y: number; width: number; ink: string; muted: string },
  // The letterhead names the school, and a K–3 award is issued by the elementary school, not by the
  // high school the rest of the DepEd set belongs to. Passed in rather than swapped afterwards:
  // one block, one source.
  school = SCHOOL,
): PublisherElement[] => {
  const crest = 60;
  // 16px of air would put the line 76px in — 4px off the step, and the polish pass would slide it.
  const inset = crest + 20;
  return [
    logoSlot(`${id}-crest-left`, box.x, box.y, 'DepEd Logo', crest),
    logoSlot(`${id}-crest-right`, box.x + box.width - crest, box.y, 'School Logo', crest),
    text(
      `${id}-republic`,
      // 20, not 16: the browser gives 10px bold text a 17px line box, so a 16px box shaves the descenders
      // off "Philippines". The row below starts 32px in, so there is room.
      { x: box.x + inset, y: box.y + 8, width: box.width - inset * 2, height: 20 },
      'Republic of the Philippines • Department of Education',
      { fontFamily: BODY, fontSize: 10, fontWeight: 'bold', color: box.ink, letterSpacing: 1.3 },
    ),
    text(
      `${id}-region`,
      { x: box.x + inset, y: box.y + 32, width: box.width - inset * 2, height: 16 },
      `Region VI – Western Visayas • ${school}`,
      { fontFamily: BODY, fontSize: 10, fontWeight: '600', color: box.muted, letterSpacing: 0.8 },
    ),
  ];
};

/** A drawn asset placed as art — the frame, a rule, a seal, a sticker. */
const art = (
  id: string,
  box: Box,
  src: string,
  name: string,
  style: Partial<ImageElement> = {},
): ImageElement =>
  ({
    id,
    type: 'image',
    name,
    src,
    x: box.x,
    y: box.y,
    width: box.width,
    height: box.height,
    rotation: 0,
    zIndex: 6,
    objectFit: 'contain',
    ...style,
  }) as ImageElement;

/**
 * The ground and the frame, both pinned: the drawn sheet is furniture, and a frame the align pass
 * may nudge is a frame that drifts off the edge it was cut for. `fill` rather than `cover` because
 * the art is 4:3 and the sheet is 1.29:1 — three percent of stretch is invisible on paper and
 * cropping the frame's own rule would not be.
 */
const drawnSheet = (prefix: string, ground: string, border: string): PublisherElement[] => [
  art(
    `${prefix}-ground`,
    { x: 0, y: 0, width: 1056, height: 816 },
    stockUri(ground),
    'Certificate Paper',
    { zIndex: 1, locked: true, objectFit: 'fill' },
  ),
  art(
    `${prefix}-border`,
    { x: 0, y: 0, width: 1056, height: 816 },
    stockUri(border),
    'Certificate Frame',
    { zIndex: 2, locked: true, objectFit: 'fill' },
  ),
];

/**
 * ── The drawn-frame set ─────────────────────────────────────────────────────────────────
 *
 * Eight certificates printed over a bare white sheet with one of the drawn frames (Task 105) on top,
 * instead of a parchment ground: a school prints these by the hundred on the office laser, and a
 * white page is the cheapest, highest-contrast paper there is. The frame is the only decoration, so
 * every box below has to live inside the frame's *opening* — the clear column measured off the
 * shipped PNG and written up in `.gen/frames-report.md`. Those openings are not rectangles: a swoosh
 * eats a corner, the aqua frame closes the sheet 30px earlier than the laurel, and a seal has to go
 * where the botanical sprig is not. That is why the builders take a column and a starting row rather
 * than agreeing on one margin for all eight.
 *
 * Everything here is authored so the polish pass has nothing to move: coordinates on the 8px step,
 * every gap between two boxes a multiple of 8, and nothing parked within `SNAP_LIMIT` (24px) of a
 * margin edge — a box 8px from the margin gets pulled onto it, and the pass that follows pulls the
 * whole stack behind it.
 */

/** The frame, pinned over the page: art at 4:3 stretched to the sheet, exactly as it was cut. */
const drawnFrame = (prefix: string, frameId: string): PublisherElement[] => [
  art(
    `${prefix}-frame`,
    { x: 0, y: 0, width: 1056, height: 816 },
    stockUri(frameId),
    'Certificate Frame',
    { zIndex: 2, locked: true, objectFit: 'fill' },
  ),
];

/**
 * The Department's letterhead in blackletter: crest, Republic, Department, crest; then the region and
 * the school under it. 16px of air beside each crest keeps the type off the circle at every size.
 */
const depedFormalHeader = (
  id: string,
  box: {
    x: number;
    y: number;
    width: number;
    ink: string;
    muted: string;
    gold: string;
    school?: string;
  },
): PublisherElement[] => {
  const crest = 60;
  const inset = crest + 16;
  return [
    logoSlot(`${id}-crest-left`, box.x, box.y, 'DepEd Logo', crest),
    logoSlot(`${id}-crest-right`, box.x + box.width - crest, box.y, 'School Logo', crest),
    text(
      `${id}-republic`,
      // 20: Old English at 13px has an 18px line box and a 16px one clipped its descenders.
      { x: box.x + inset, y: box.y, width: box.width - inset * 2, height: 20 },
      'Republic of the Philippines',
      { fontFamily: OLD_ENGLISH, fontSize: 13, color: box.ink },
    ),
    text(
      `${id}-department`,
      { x: box.x + inset, y: box.y + 24, width: box.width - inset * 2, height: 24 },
      'Department of Education',
      { fontFamily: OLD_ENGLISH, fontSize: 16, color: box.ink },
    ),
    // Below the crests, full width: the two lines are longer than the space between two circles, and
    // a region that wraps to an ellipsis is a school that cannot be traced from its own certificate.
    text(
      `${id}-region`,
      { x: box.x, y: box.y + 56, width: box.width, height: 16 },
      'Region VI – Western Visayas • Schools Division of Aklan',
      { fontFamily: BODY, fontSize: 10, fontWeight: 'bold', color: box.muted, letterSpacing: 1.1 },
    ),
    text(
      `${id}-school`,
      { x: box.x, y: box.y + 80, width: box.width, height: 16 },
      (box.school ?? SCHOOL).toUpperCase(),
      { fontFamily: BODY, fontSize: 11, fontWeight: 'bold', color: box.gold, letterSpacing: 1.4 },
    ),
  ];
};

/**
 * The K–3 letterhead: one seal over the two blackletter lines, nothing else. The elementary sheet is
 * read by a six-year-old and signed by a parent, so the top of it stays a single mark and two lines.
 */
const depedCenteredSealHeader = (
  id: string,
  box: { y: number; ink: string },
): PublisherElement[] => [
  logoSlot(`${id}-seal`, 494, box.y, 'DepEd Seal', 68),
  text(
    `${id}-republic`,
    // 20 for an 18px line box — at 16 the Old English descenders were clipped. Next line is 24px down.
    { x: 328, y: box.y + 72, width: 400, height: 20 },
    'Republic of the Philippines',
    { fontFamily: OLD_ENGLISH, fontSize: 13, color: box.ink },
  ),
  text(
    `${id}-department`,
    { x: 288, y: box.y + 96, width: 480, height: 24 },
    'Department of Education',
    { fontFamily: OLD_ENGLISH, fontSize: 17, color: box.ink },
  ),
];

/**
 * Three signatures, staggered into the triangle a school actually signs in: adviser and school head
 * on the line, the coordinator 48px below and between them, where a stamp does not land on a name.
 */
const tripleSignature = (
  id: string,
  opts: {
    y: number;
    /** The pair is centred on the column, not the sheet: a swoosh that eats 288px of the left edge
     *  leaves the body off-centre, and three signatures balanced on the page would look drunk. */
    centre: number;
    gap: number;
    width: number;
    drop?: number;
    ink: { rule: string; name: string; role: string };
  },
): PublisherElement[] => {
  const drop = opts.drop ?? 48;
  const middle = opts.centre - opts.width / 2;
  return [
    ...signature(
      `${id}-sig-l`,
      { x: opts.centre - opts.gap / 2 - opts.width, y: opts.y, width: opts.width },
      { name: 'Ma. Clarissa B. Bautista', role: 'CLASS ADVISER' },
      opts.ink,
    ),
    ...signature(
      `${id}-sig-r`,
      { x: opts.centre + opts.gap / 2, y: opts.y, width: opts.width },
      { name: 'Dr. Ramon C. Villanueva', role: 'SCHOOL HEAD' },
      opts.ink,
    ),
    ...signature(
      `${id}-sig-c`,
      { x: middle, y: opts.y + drop, width: opts.width },
      { name: 'Dr. Lilia M. Ocampo', role: 'COORDINATOR' },
      opts.ink,
    ),
  ];
};

/**
 * The name, framed. A pill rather than a printed rule, because the recipient is the one line on the
 * sheet that is typed late and often by hand — the outline tells a pen where to stop.
 */
const pillNameBox = (id: string, box: Box, strokeColor: string): ShapeElement =>
  shape(id, box, {
    shapeType: 'rounded-rect',
    fillColor: 'transparent',
    strokeColor,
    strokeWidth: 4,
    cornerRadius: 32,
    zIndex: 3,
  });

/**
 * The formal sheet: letterhead, title, name over a gold rule, citation, the date it was given, and
 * three signatures. The three swooshes differ only in how much paper they leave, so the rhythm is
 * written once and each frame hands in its measured column and its starting row.
 */
const formalRecognition = (opts: {
  prefix: string;
  frame: string;
  title: string;
  header: { x: number; y: number; width: number };
  column: { x: number; width: number };
  top: number;
  citation: string;
  given: string;
  inks: { ink: string; muted: string; gold: string; title: string; name: string; rule: string };
  sig: { centre: number; gap: number; width: number };
  seal?: { x: number; y: number };
  /** The page's one painted title. The enhance pass hands every page a WordArt moment anyway, and on
   *  a certificate it picks the recipient's name — so the title claims it first, in the one style
   *  that keeps a serif (Playfair 800, gold foil) instead of restyling the name into chrome. */
  wordArt?: WordArtStyle;
}): PublisherElement[] => {
  const { prefix, column, top, inks } = opts;
  const centre = column.x + column.width / 2;
  const ruleInset = (column.width - 400) / 2;
  return [
    ...drawnFrame(prefix, opts.frame),
    // A seal is 72px of gold on white; it goes where the frame's own art has already stopped.
    ...(opts.seal
      ? [
          art(
            `${prefix}-seal`,
            { x: opts.seal.x, y: opts.seal.y, width: 72, height: 72 },
            stickerUri('cert-seal-gold-foil'),
            'Gold Foil Seal',
          ),
        ]
      : []),
    ...depedFormalHeader(prefix, {
      x: opts.header.x,
      y: opts.header.y,
      width: opts.header.width,
      ink: inks.ink,
      muted: inks.muted,
      gold: inks.gold,
    }),
    text(`${prefix}-title`, { x: column.x, y: top, width: column.width, height: 56 }, opts.title, {
      fontFamily: DISPLAY,
      fontSize: 44,
      fontWeight: 'bold',
      color: inks.title,
      letterSpacing: 0.6,
      ...(opts.wordArt ? { isWordArt: true, wordArtStyle: opts.wordArt } : {}),
    }),
    line(
      `${prefix}-presented-left`,
      { x: centre - 236, y: top + 80, width: 96, height: 8 },
      inks.rule,
      1,
    ),
    text(
      `${prefix}-presented`,
      { x: centre - 132, y: top + 72, width: 264, height: 24 },
      'is proudly presented to',
      { fontFamily: BODY, fontSize: 12, color: inks.muted, letterSpacing: 2.4 },
    ),
    line(
      `${prefix}-presented-right`,
      { x: centre + 140, y: top + 80, width: 96, height: 8 },
      inks.rule,
      1,
    ),
    text(
      `${prefix}-name`,
      // 68 tall and `shrink`, like the other certificates: a 56px script face is a 73px line box, so a long
      // name wrapped to two lines and lost the second one. Shrinking keeps it on the rule instead.
      { x: column.x, y: top + 104, width: column.width, height: 68 },
      'Juan Miguel A. Dela Cruz',
      { autoFit: 'shrink', fontFamily: SCRIPT, fontSize: 56, color: inks.name },
    ),
    line(
      `${prefix}-name-rule`,
      { x: column.x + ruleInset, y: top + 192, width: 400, height: 8 },
      inks.rule,
      1.5,
    ),
    text(
      `${prefix}-citation`,
      { x: column.x + 40, y: top + 208, width: column.width - 80, height: 64 },
      opts.citation,
      { fontFamily: BODY, fontSize: 14, color: '#3f3a2f', lineHeight: 1.4 },
    ),
    text(
      `${prefix}-given`,
      { x: column.x, y: top + 280, width: column.width, height: 24 },
      opts.given,
      { fontFamily: BODY, fontSize: 12, fontStyle: 'italic', color: inks.muted },
    ),
    ...tripleSignature(prefix, {
      y: top + 320,
      centre: opts.sig.centre,
      gap: opts.sig.gap,
      width: opts.sig.width,
      ink: { rule: inks.rule, name: '#0f172a', role: inks.muted },
    }),
  ];
};

/**
 * The K–3 sheet: seal header, two-tier title, the name over a rule a teacher can also write on, the
 * award in one red line, the citation under it, and a 3D pair either side. Every box is inside the
 * measured opening of its frame; `top` is the one number that moves, because the laurel's ribbon and
 * the aqua's waves close the top of the sheet at different heights.
 */
const k3Award = (opts: {
  prefix: string;
  frame: string;
  top: number;
  sigY: number;
  inks: { ink: string; rule: string; name: string; callout: string; support: string };
  title: { family: string; color: string; wordArt: NonNullable<TextElement['wordArtStyle']> };
  callout: string;
  citation: string;
  sticker: { left: string; right: string; badge: string; badgeAt: { x: number; y: number } };
  sig: { inset: number; width: number };
}): PublisherElement[] => {
  const { prefix, top } = opts;
  const sigInk = { rule: '#94a3b8', name: opts.inks.name, role: opts.inks.support };
  return [
    ...drawnFrame(prefix, opts.frame),
    ...depedCenteredSealHeader(prefix, { y: top, ink: opts.inks.ink }),
    text(
      `${prefix}-title`,
      { x: 176, y: top + 128, width: 704, height: 56 },
      'CERTIFICATE OF RECOGNITION',
      {
        fontFamily: opts.title.family,
        fontSize: 42,
        fontWeight: 'bold',
        color: opts.title.color,
        isWordArt: true,
        wordArtStyle: opts.title.wordArt,
      },
    ),
    text(
      `${prefix}-presented`,
      // 16px bold in a 16px box: the line box is 21px, so the box clipped. 21 tall, next row is 24px down.
      { x: 256, y: top + 192, width: 544, height: 21 },
      'This certificate is proudly presented to',
      { fontFamily: BODY, fontSize: 16, fontWeight: 'bold', color: '#1e293b' },
    ),
    text(
      `${prefix}-name`,
      // 40px Baloo needs a 52px line box for its ascenders; the hand-writing rule sits 56px down.
      { x: 256, y: top + 216, width: 544, height: 52 },
      'Andrea Sofia L. Mercado',
      { autoFit: 'shrink', fontFamily: BALOO, fontWeight: 'bold', fontSize: 40, color: opts.inks.name },
    ),
    // The rule under the name is the hand-writing line as much as it is a divider.
    line(`${prefix}-name-rule`, { x: 328, y: top + 272, width: 400, height: 8 }, opts.inks.rule, 1.5),
    text(
      `${prefix}-inrecog`,
      { x: 256, y: top + 288, width: 544, height: 20 },
      'in recognition of',
      { fontFamily: BODY, fontSize: 15, fontWeight: 'bold', color: '#1e293b' },
    ),
    text(
      `${prefix}-callout`,
      { x: 256, y: top + 312, width: 544, height: 48 },
      opts.callout,
      {
        fontFamily: SLAB,
        fontSize: 36,
        fontWeight: 'bold',
        color: opts.inks.callout,
        letterSpacing: 1.2,
      },
    ),
    text(
      `${prefix}-citation`,
      // 512 wide, not the full column: the 3D pairs stand at x 48 and x 792 from y 368 down, and a
      // citation that runs to 824 is type underneath a sticker's white rim.
      { x: 272, y: top + 368, width: 512, height: 48 },
      opts.citation,
      { fontFamily: BODY, fontSize: 15, color: opts.inks.support, lineHeight: 1.35 },
    ),
    art(
      `${prefix}-kids-left`,
      { x: 48, y: 368, width: 216, height: 216 },
      stickerUri(opts.sticker.left),
      'Classroom Kids (Left)',
    ),
    art(
      `${prefix}-kids-right`,
      { x: 792, y: 368, width: 216, height: 216 },
      stickerUri(opts.sticker.right),
      'Classroom Kids (Right)',
    ),
    art(
      `${prefix}-badge`,
      { x: opts.sticker.badgeAt.x, y: opts.sticker.badgeAt.y, width: 72, height: 72 },
      stickerUri(opts.sticker.badge),
      'Theme Badge',
    ),
    ...signature(
      `${prefix}-sig-l`,
      { x: opts.sig.inset, y: opts.sigY, width: opts.sig.width },
      { name: 'Ma. Clarissa B. Bautista', role: 'CLASS ADVISER' },
      sigInk,
    ),
    ...signature(
      `${prefix}-sig-r`,
      { x: 1056 - opts.sig.inset - opts.sig.width, y: opts.sigY, width: opts.sig.width },
      { name: 'Dr. Ramon C. Villanueva', role: 'SCHOOL HEAD' },
      sigInk,
    ),
  ];
};

export const CERTIFICATE_TEMPLATES: TemplateDefinition[] = [
  // 1. School: Honor Roll Academic Certificate
  {
    id: 'cert-school-honor-roll',
    name: 'Honor Roll Academic Certificate',
    description: 'Classic school honor roll award with navy header ribbon, laurel wreath, and graduation cap.',
    category: 'Certificate',
    thumbnailColor: '#1e3a8a',
    thumbnailGradient: 'linear-gradient(135deg, #1e3a8a 0%, #f59e0b 100%)',
    project: {
      id: 'proj-cert-honor',
      name: 'Honor Roll Certificate',
      pageSizeName: 'certificate',
      colorScheme: 'ocean-navy',
      activePageIndex: 0,
      masterPage: { elements: [], showOnAllPages: true },
      pages: [
        {
          id: 'page-1',
          name: 'Honor Roll',
          width: 1056,
          height: 816,
          orientation: 'landscape',
          margins: { top: 48, right: 48, bottom: 48, left: 48 },
          backgroundColor: '#fffdf7',
          backgroundPattern: { type: 'dots', color: '#1e3a8a', opacity: 0.06, scale: 32, strokeWidth: 1.5, rotation: 0 },
          guides: [],
          elements: [
            shape('ch-outer', { x: 24, y: 24, width: 1008, height: 768 }, {
              strokeColor: '#1e3a8a',
              strokeWidth: 8,
              locked: true,
              zIndex: 1,
            }),
            // Locked, and the pair is sized so the density pass reads both as the sheet rather
            // than as decoration: an unlocked 82% frame gets shrunk by 12% and floats away from
            // the border it belongs to.
            shape('ch-inner', { x: 36, y: 36, width: 984, height: 744 }, {
              strokeColor: '#d97706',
              strokeWidth: 2,
              locked: true,
              zIndex: 2,
            }),
            // Deep navy, not a flat plate: the gradient keeps the band from reading as a
            // pasted-on rectangle against warm cream paper.
            shape('ch-banner', { x: 48, y: 48, width: 960, height: 120 }, {
              fillColor: '#0f172a',
              fillType: 'linear-gradient',
              gradientColor2: '#1e3a8a',
              gradientAngle: 90,
              zIndex: 3,
            }),
            shape('ch-banner-rule', { x: 48, y: 168, width: 960, height: 4 }, {
              fillColor: '#d97706',
              zIndex: 3,
            }),
            logoSlot('ch-logo-left', 80, 80, 'DepEd Logo'),
            logoSlot('ch-logo-right', 912, 80, 'School Logo'),
            text(
              'ch-title',
              { x: 180, y: 80, width: 696, height: 56 },
              'ACADEMIC HONOR ROLL',
              {
                fontFamily: DISPLAY,
                fontSize: 38,
                fontWeight: 'bold',
                color: '#ffffff',
                isWordArt: true,
                wordArtStyle: 'trophy-gold',
              },
            ),
            text(
              'ch-school',
              { x: 180, y: 136, width: 696, height: 24 },
              'ST. CLAIRE ACADEMY • OFFICE OF ACADEMIC AFFAIRS',
              {
                fontFamily: BODY,
                fontSize: 13,
                fontWeight: 'bold',
                color: '#fde047',
                letterSpacing: 2,
              },
            ),
            text(
              'ch-kicker',
              { x: 140, y: 208, width: 776, height: 32 },
              'THIS CERTIFICATE OF MERIT IS PROUDLY AWARDED TO',
              {
                fontFamily: BODY,
                fontSize: 14,
                fontWeight: '600',
                color: '#64748b',
                letterSpacing: 2,
              },
            ),
            text('ch-student', { x: 140, y: 256, width: 776, height: 96 }, 'Student Full Name', {
              fontFamily: SCRIPT,
              fontSize: 56,
              fontWeight: 'normal',
              color: '#0f172a',
            }),
            line('ch-line', { x: 248, y: 360, width: 560, height: 4 }, '#d97706', 2),
            text(
              'ch-desc',
              { x: 168, y: 384, width: 720, height: 96 },
              'For achieving First Honors distinction with exemplary academic performance, diligence, and leadership during the 2025–2026 School Year.',
              { fontFamily: BODY, fontSize: 17, color: '#334155' },
            ),
            {
              id: 'ch-wreath',
              type: 'image',
              name: 'Laurel Wreath',
              src: stickerUri('stk-laurel-wreath'),
              // The wreath and the cap are one achievement cluster, centred on the page: 424 →
              // 632 is 208 wide around the 528 axis, on the 8px step so neither gets nudged.
              x: 424,
              y: 480,
              width: 120,
              height: 120,
              rotation: 0,
              zIndex: 5,
              objectFit: 'contain',
              effectPreset: 'sticker',
              isSticker: true,
              stickerOutlineColor: '#ffffff',
              stickerOutlineWidth: 4,
            },
            {
              id: 'ch-cap',
              type: 'image',
              name: 'Graduation Cap',
              src: stickerUri('stk-grad-cap'),
              x: 560,
              y: 504,
              width: 72,
              height: 72,
              rotation: 6,
              zIndex: 5,
              objectFit: 'contain',
              effectPreset: 'sticker',
              isSticker: true,
              stickerOutlineColor: '#ffffff',
              stickerOutlineWidth: 4,
            },
            ...signature(
              'ch-sig-l',
              { x: 112, y: 648, width: 248 },
              { name: 'Dr. Elena Rostova', role: 'SCHOOL PRINCIPAL' },
              { rule: '#94a3b8' },
            ),
            ...signature(
              'ch-sig-r',
              { x: 696, y: 648, width: 248 },
              { name: 'Prof. Marcus Vance', role: 'ACADEMIC COORDINATOR' },
              { rule: '#94a3b8' },
            ),
          ],
        },
      ],
    },
  },

  // 2. School: Student Star & Attendance Award
  {
    id: 'cert-school-star-student',
    name: 'Student Star & Attendance Award',
    description: 'Vibrant classroom achievement certificate featuring Wise Owl and Gold Trophy stickers.',
    category: 'Certificate',
    thumbnailColor: '#0284c7',
    thumbnailGradient: 'linear-gradient(135deg, #0ea5e9 0%, #facc15 100%)',
    project: {
      id: 'proj-cert-star',
      name: 'Student Star Award',
      pageSizeName: 'certificate',
      colorScheme: 'ocean-navy',
      activePageIndex: 0,
      masterPage: { elements: [], showOnAllPages: true },
      pages: [
        {
          id: 'page-1',
          name: 'Star Award',
          width: 1056,
          height: 816,
          orientation: 'landscape',
          margins: { top: 48, right: 48, bottom: 48, left: 48 },
          backgroundColor: '#f0f9ff',
          backgroundPattern: { type: 'dots', color: '#0ea5e9', opacity: 0.06, scale: 28, strokeWidth: 1.5, rotation: 0 },
          guides: [],
          elements: [
            shape('cs-card', { x: 36, y: 36, width: 984, height: 744 }, {
              shapeType: 'rounded-rect',
              fillColor: '#ffffff',
              strokeColor: '#0ea5e9',
              strokeWidth: 6,
              cornerRadius: 28,
              locked: true,
              zIndex: 1,
            }),
            // The yellow pill was a shape with a label. This is a WordArt banner, so the ribbon is
            // drawn *by the type* and stays crisp at any size.
            text('cs-ribbon', { x: 320, y: 80, width: 416, height: 48 }, 'STAR STUDENT AWARD', {
              fontFamily: SOFT,
              fontSize: 20,
              fontWeight: 'bold',
              color: '#713f12',
              isWordArt: true,
              wordArtStyle: 'champs-gold-ribbon',
            }),
            confetti('cs-confetti-a', 96, 336, 16, { shapeType: 'star', fillColor: '#fbbf24', rotation: 12 }),
            confetti('cs-confetti-b', 152, 400, 10, { fillColor: '#38bdf8' }),
            confetti('cs-confetti-c', 80, 472, 12, { shapeType: 'star', fillColor: '#f472b6', rotation: -18 }),
            confetti('cs-confetti-d', 928, 336, 14, { shapeType: 'star', fillColor: '#38bdf8', rotation: 22 }),
            confetti('cs-confetti-e', 880, 408, 10, { fillColor: '#fbbf24' }),
            confetti('cs-confetti-f', 944, 472, 12, { shapeType: 'star', fillColor: '#34d399', rotation: -12 }),
            {
              id: 'cs-owl',
              type: 'image',
              name: 'Wise Owl',
              src: stickerUri('stk-wise-owl'),
              x: 88,
              y: 88,
              width: 120,
              height: 120,
              rotation: -8,
              zIndex: 6,
              objectFit: 'contain',
              effectPreset: 'sticker',
              isSticker: true,
              stickerOutlineColor: '#ffffff',
              stickerOutlineWidth: 5,
            },
            {
              id: 'cs-trophy',
              type: 'image',
              name: 'Gold Trophy',
              src: stickerUri('stk-trophy'),
              x: 848,
              y: 88,
              width: 120,
              height: 120,
              rotation: 8,
              zIndex: 6,
              objectFit: 'contain',
              effectPreset: 'sticker',
              isSticker: true,
              stickerOutlineColor: '#ffffff',
              stickerOutlineWidth: 5,
            },
            text(
              'cs-title',
              { x: 160, y: 144, width: 736, height: 72 },
              'CERTIFICATE OF EXCELLENCE',
              {
                fontFamily: ROUND,
                fontSize: 42,
                fontWeight: 'bold',
                color: '#0369a1',
                isWordArt: true,
                wordArtStyle: 'champs-basa-blue',
              },
            ),
            text('cs-name', { x: 140, y: 264, width: 776, height: 80 }, 'Awesome Student Name', {
              autoFit: 'shrink',
              fontFamily: DISPLAY,
              fontSize: 50,
              fontWeight: 'bold',
              color: '#0f172a',
            }),
            line('cs-div', { x: 268, y: 352, width: 520, height: 4 }, '#38bdf8', 3),
            text(
              'cs-body',
              { x: 176, y: 384, width: 704, height: 96 },
              'Awarded for outstanding classroom participation, kindness to classmates, and 100% Perfect Attendance this quarter!',
              { fontFamily: SOFT, fontSize: 18, color: '#334155' },
            ),
            {
              id: 'cs-seal',
              type: 'image',
              name: 'Gold Seal',
              src: stickerUri('stk-gold-seal'),
              x: 480,
              y: 504,
              width: 96,
              height: 96,
              rotation: 0,
              zIndex: 6,
              objectFit: 'contain',
              effectPreset: 'sticker',
              isSticker: true,
              stickerOutlineColor: '#ffffff',
              stickerOutlineWidth: 4,
            },
            ...signature(
              'cs-sig-l',
              { x: 96, y: 648, width: 248 },
              { name: 'Ma. Clarissa Bautista', role: 'CLASS ADVISER' },
              { rule: '#cbd5e1', role: '#64748b' },
            ),
            ...signature(
              'cs-sig-r',
              { x: 712, y: 648, width: 248 },
              { name: 'Mr. Joel Ramirez', role: 'SCHOOL HEAD' },
              { rule: '#cbd5e1', role: '#64748b' },
            ),
          ],
        },
      ],
    },
  },

  // 3. School: STEM & Science Fair Winner
  {
    id: 'cert-school-stem',
    name: 'STEM & Science Fair Winner',
    description: 'Modern teal & cobalt STEM award featuring Science Lab Flasks stock art and geometric accents.',
    category: 'Certificate',
    thumbnailColor: '#0891b2',
    thumbnailGradient: 'linear-gradient(135deg, #0891b2 0%, #1e3a8a 100%)',
    project: {
      id: 'proj-cert-stem',
      name: 'STEM Science Fair Award',
      pageSizeName: 'certificate',
      colorScheme: 'ocean-navy',
      activePageIndex: 0,
      masterPage: { elements: [], showOnAllPages: true },
      pages: [
        {
          id: 'page-1',
          name: 'STEM Certificate',
          width: 1056,
          height: 816,
          orientation: 'landscape',
          margins: { top: 48, right: 48, bottom: 48, left: 48 },
          backgroundColor: '#ecfeff',
          backgroundPattern: { type: 'grid', color: '#0e7490', opacity: 0.05, scale: 40, strokeWidth: 1.5, rotation: 0 },
          guides: [],
          elements: [
            shape('st-sidebar', { x: 0, y: 0, width: 248, height: 816 }, {
              fillColor: '#0f172a',
              fillType: 'linear-gradient',
              gradientColor2: '#0e7490',
              gradientAngle: 90,
              locked: true,
              zIndex: 1,
            }),
            // A lit edge where the panel meets the paper: the only bright line on the page, which
            // is what makes the sidebar read as a printed band rather than a coloured block.
            shape('st-side-rule', { x: 248, y: 0, width: 4, height: 816 }, {
              fillColor: '#22d3ee',
              locked: true,
              zIndex: 2,
            }),
            {
              id: 'st-flask',
              type: 'image',
              name: 'Science Lab Flasks',
              src: stockUri('science-flasks'),
              x: 48,
              y: 112,
              width: 152,
              height: 152,
              rotation: 0,
              zIndex: 4,
              borderRadius: 20,
              objectFit: 'contain',
            },
            text('st-side-txt', { x: 48, y: 312, width: 168, height: 128 }, 'ANNUAL\nSTEM &\nSCIENCE\nFAIR 2026', {
              fontFamily: SLAB,
              fontSize: 22,
              fontWeight: 'bold',
              color: '#22d3ee',
            }),
            text(
              'st-title',
              { x: 312, y: 104, width: 664, height: 64 },
              'INNOVATION & DISCOVERY AWARD',
              {
                fontFamily: SLAB,
                fontSize: 34,
                fontWeight: 'bold',
                color: '#0e7490',
                textAlign: 'left',
                isWordArt: true,
                wordArtStyle: 'portfolio-indigo',
              },
            ),
            text('st-name', { x: 312, y: 232, width: 664, height: 80 }, 'Young Scientist Name', {
              autoFit: 'shrink',
              fontFamily: DISPLAY,
              fontSize: 48,
              fontWeight: 'bold',
              color: '#0f172a',
              textAlign: 'left',
            }),
            line('st-line', { x: 312, y: 328, width: 620, height: 4 }, '#06b6d4', 3),
            text(
              'st-desc',
              { x: 312, y: 352, width: 640, height: 112 },
              'In recognition of creative scientific inquiry, experimental rigor, and presentation excellence at the Regional Science & Engineering Showcase.',
              { fontFamily: BODY, fontSize: 17, color: '#334155', textAlign: 'left' },
            ),
            ...signature(
              'st-sig',
              { x: 312, y: 632, width: 288 },
              { name: 'Dr. Liza Mendoza', role: 'STEM DEPARTMENT CHAIR' },
              { rule: '#94a3b8', align: 'left' },
            ),
            qr('st-qr', { x: 912, y: 640, width: 96, height: 96 }, 'https://stclaire.edu/verify/stem-2026'),
            text('st-qr-caption', { x: 864, y: 744, width: 144, height: 16 }, 'SCAN TO VERIFY', {
              fontFamily: BODY,
              fontSize: 9,
              fontWeight: '600',
              color: '#64748b',
              letterSpacing: 1.6,
            }),
          ],
        },
      ],
    },
  },

  // 4. Office: Employee of the Month Award
  {
    id: 'cert-office-employee-month',
    name: 'Employee of the Month Award',
    description: 'Executive slate & gold corporate recognition certificate with First Place Ribbon graphic.',
    category: 'Certificate',
    thumbnailColor: '#1e293b',
    thumbnailGradient: 'linear-gradient(135deg, #0f172a 0%, #f59e0b 100%)',
    project: {
      id: 'proj-cert-emp',
      name: 'Employee of the Month',
      pageSizeName: 'certificate',
      colorScheme: 'slate-gold',
      activePageIndex: 0,
      masterPage: { elements: [], showOnAllPages: true },
      pages: [
        {
          id: 'page-1',
          name: 'Employee Award',
          width: 1056,
          height: 816,
          orientation: 'landscape',
          margins: { top: 48, right: 48, bottom: 48, left: 48 },
          backgroundColor: '#ffffff',
          backgroundPattern: { type: 'dots', color: '#0f172a', opacity: 0.06, scale: 32, strokeWidth: 1.5, rotation: 0 },
          guides: [],
          elements: [
            shape('em-border', { x: 24, y: 24, width: 1008, height: 768 }, {
              strokeColor: '#0f172a',
              strokeWidth: 10,
              locked: true,
              zIndex: 1,
            }),
            shape('em-gold-bar', { x: 48, y: 48, width: 960, height: 16 }, {
              fillColor: '#f59e0b',
              fillType: 'linear-gradient',
              gradientColor2: '#fde047',
              gradientAngle: 0,
              zIndex: 2,
            }),
            {
              id: 'em-ribbon',
              type: 'image',
              name: 'First Place Ribbon',
              src: stockUri('ribbon-rosette'),
              x: 840,
              y: 96,
              width: 128,
              height: 128,
              rotation: 0,
              zIndex: 4,
              borderRadius: 18,
              objectFit: 'contain',
            },
            text('em-kicker', { x: 88, y: 104, width: 720, height: 32 }, 'CORPORATE EXCELLENCE & LEADERSHIP', {
              fontFamily: BODY,
              fontSize: 13,
              fontWeight: 'bold',
              color: '#b45309',
              textAlign: 'left',
              letterSpacing: 3,
            }),
            text(
              'em-title',
              { x: 88, y: 144, width: 720, height: 72 },
              'EMPLOYEE OF THE MONTH',
              {
                fontFamily: DISPLAY,
                fontSize: 42,
                fontWeight: 'bold',
                color: '#0f172a',
                textAlign: 'left',
                isWordArt: true,
                wordArtStyle: 'portfolio-editorial',
              },
            ),
            text('em-name', { x: 88, y: 288, width: 880, height: 80 }, 'Recipient Full Name', {
              autoFit: 'shrink',
              fontFamily: DISPLAY,
              fontSize: 54,
              fontWeight: 'bold',
              fontStyle: 'italic',
              color: '#1e293b',
              textAlign: 'left',
            }),
            line('em-line', { x: 88, y: 376, width: 680, height: 4 }, '#f59e0b', 3),
            text(
              'em-desc',
              { x: 88, y: 400, width: 824, height: 104 },
              'In grateful recognition of exceptional dedication, teamwork, and measurable impact on client success throughout the month.',
              { fontFamily: BODY, fontSize: 18, color: '#475569', textAlign: 'left' },
            ),
            ...signature(
              'em-sig-l',
              { x: 88, y: 648, width: 264 },
              { name: 'Atty. Renato Cruz', role: 'CHIEF EXECUTIVE OFFICER' },
              { rule: '#cbd5e1', align: 'left' },
            ),
            ...signature(
              'em-sig-r',
              { x: 400, y: 648, width: 264 },
              { name: 'Grace Villanueva', role: 'HUMAN RESOURCES DIRECTOR' },
              { rule: '#cbd5e1', align: 'left' },
            ),
          ],
        },
      ],
    },
  },

  // 5. Office: Workshop & Training Completion
  {
    id: 'cert-office-training',
    name: 'Workshop & Training Completion',
    description: 'Clean corporate training certificate with Knowledge Book, Wax Seal, and accreditation ID.',
    category: 'Certificate',
    thumbnailColor: '#0f766e',
    thumbnailGradient: 'linear-gradient(135deg, #0f766e 0%, #4f46e5 100%)',
    project: {
      id: 'proj-cert-training',
      name: 'Training Completion',
      pageSizeName: 'certificate',
      colorScheme: 'emerald-forest',
      activePageIndex: 0,
      masterPage: { elements: [], showOnAllPages: true },
      pages: [
        {
          id: 'page-1',
          name: 'Completion Certificate',
          width: 1056,
          height: 816,
          orientation: 'landscape',
          margins: { top: 48, right: 48, bottom: 48, left: 48 },
          backgroundColor: '#f8fafc',
          backgroundPattern: { type: 'dots', color: '#0f766e', opacity: 0.06, scale: 32, strokeWidth: 1.5, rotation: 0 },
          guides: [],
          elements: [
            shape('tr-frame', { x: 36, y: 36, width: 984, height: 744 }, {
              shapeType: 'rounded-rect',
              fillColor: '#ffffff',
              strokeColor: '#0f766e',
              strokeWidth: 4,
              cornerRadius: 16,
              locked: true,
              zIndex: 1,
            }),
            // INSET/LAC certificates are handed out with a header band; the wave keeps it from
            // looking like a spreadsheet row.
            shape('tr-header', { x: 48, y: 48, width: 960, height: 88 }, {
              fillColor: '#0f766e',
              fillType: 'linear-gradient',
              gradientColor2: '#115e59',
              gradientAngle: 0,
              waveEdge: 'bottom',
              waveAmplitude: 8,
              waveFrequency: 3,
              locked: true,
              zIndex: 2,
            }),
            {
              id: 'tr-book',
              type: 'image',
              name: 'Knowledge Book',
              src: stockUri('open-book'),
              x: 496,
              y: 56,
              width: 64,
              height: 64,
              rotation: 0,
              zIndex: 4,
              borderRadius: 12,
              objectFit: 'contain',
            },
            text(
              'tr-title',
              { x: 120, y: 184, width: 816, height: 64 },
              'CERTIFICATE OF COMPLETION',
              {
                fontFamily: BODY,
                fontSize: 38,
                fontWeight: 'bold',
                color: '#0f766e',
                letterSpacing: 2,
                isWordArt: true,
                wordArtStyle: 'portfolio-indigo',
              },
            ),
            text('tr-name', { x: 120, y: 280, width: 816, height: 80 }, 'Participant Full Name', {
              autoFit: 'shrink',
              fontFamily: DISPLAY,
              fontSize: 48,
              fontWeight: 'bold',
              color: '#0f172a',
            }),
            text(
              'tr-desc',
              { x: 176, y: 384, width: 704, height: 88 },
              'Has successfully completed 24 Continuing Education Hours in Executive Leadership & Digital Operations Workshop.',
              { fontFamily: BODY, fontSize: 17, color: '#475569' },
            ),
            {
              id: 'tr-seal',
              type: 'image',
              name: 'Official Wax Seal',
              src: stockUri('wax-seal'),
              x: 480,
              y: 504,
              width: 96,
              height: 96,
              rotation: 0,
              zIndex: 4,
              borderRadius: 50,
              objectFit: 'contain',
            },
            ...signature(
              'tr-sig-l',
              { x: 112, y: 648, width: 256 },
              { name: 'Engr. Paolo Reyes', role: 'PROGRAM LEAD TRAINER' },
              { rule: '#94a3b8' },
            ),
            ...signature(
              'tr-sig-r',
              { x: 560, y: 648, width: 256 },
              { name: 'Maria Santos', role: 'TRAINING REGISTRAR' },
              { rule: '#94a3b8' },
            ),
            qr('tr-qr', { x: 936, y: 632, width: 72, height: 72 }, 'https://stclaire.edu/verify/tr-2026'),
            text('tr-id', { x: 872, y: 712, width: 136, height: 20 }, 'ID #TR-2026', {
              fontFamily: BODY,
              fontSize: 10,
              fontWeight: '600',
              color: '#64748b',
              letterSpacing: 1.4,
            }),
          ],
        },
      ],
    },
  },

  // 6. Office / Community: Service & Appreciation Award
  {
    id: 'cert-service-appreciation',
    name: 'Service & Appreciation Award',
    description: 'Warm burgundy & cream appreciation certificate with Botanical Leaf Arch and Gold Seal.',
    category: 'Certificate',
    thumbnailColor: '#881337',
    thumbnailGradient: 'linear-gradient(135deg, #881337 0%, #f59e0b 100%)',
    project: {
      id: 'proj-cert-apprec',
      name: 'Service Appreciation',
      pageSizeName: 'certificate',
      colorScheme: 'crimson-editorial',
      activePageIndex: 0,
      masterPage: { elements: [], showOnAllPages: true },
      pages: [
        {
          id: 'page-1',
          name: 'Appreciation',
          width: 1056,
          height: 816,
          orientation: 'landscape',
          margins: { top: 48, right: 48, bottom: 48, left: 48 },
          backgroundColor: '#fff1f2',
          backgroundPattern: { type: 'dots', color: '#9f1239', opacity: 0.06, scale: 32, strokeWidth: 1.5, rotation: 0 },
          guides: [],
          elements: [
            shape('ap-card', { x: 32, y: 32, width: 992, height: 752 }, {
              fillColor: '#fffdf9',
              strokeColor: '#9f1239',
              strokeWidth: 6,
              locked: true,
              zIndex: 1,
            }),
            // The double gold rule is the whole "engraved stationery" gesture: a hairline and a
            // heavy line a few millimetres in, both inside the burgundy frame.
            shape('ap-rule-a', { x: 48, y: 48, width: 960, height: 720 }, {
              strokeColor: '#d97706',
              strokeWidth: 1,
              locked: true,
              zIndex: 2,
            }),
            // Locked: 12px inside the hairline is the engraved-stationery gap, and the margin
            // snap only knows about one edge — it would flatten the pair into a single rule.
            shape('ap-rule-b', { x: 60, y: 60, width: 936, height: 696 }, {
              strokeColor: '#d97706',
              strokeWidth: 3,
              locked: true,
              zIndex: 2,
            }),
            {
              id: 'ap-arch',
              type: 'image',
              name: 'Botanical Arch',
              src: stockUri('botanical-arch'),
              x: 88,
              y: 88,
              width: 120,
              height: 120,
              rotation: 0,
              zIndex: 4,
              borderRadius: 16,
              objectFit: 'contain',
            },
            text(
              'ap-title',
              { x: 176, y: 104, width: 704, height: 64 },
              'CERTIFICATE OF APPRECIATION',
              {
                fontFamily: DISPLAY,
                fontSize: 38,
                fontWeight: 'bold',
                color: '#881337',
                isWordArt: true,
                wordArtStyle: 'trophy-gold',
              },
            ),
            text(
              'ap-sub',
              { x: 176, y: 192, width: 704, height: 32 },
              'PRESENTED WITH SINCERE GRATITUDE TO',
              {
                fontFamily: BODY,
                fontSize: 13,
                fontWeight: 'bold',
                color: '#b45309',
                letterSpacing: 2.5,
              },
            ),
            text('ap-name', { x: 140, y: 256, width: 776, height: 96 }, 'Honoree Full Name', {
              autoFit: 'shrink',
              fontFamily: SCRIPT,
              fontSize: 56,
              fontWeight: 'normal',
              color: '#0f172a',
            }),
            text(
              'ap-desc',
              { x: 176, y: 376, width: 704, height: 96 },
              'In heartfelt appreciation for your invaluable contribution, dedicated service, and unwavering support to our organization and community.',
              { fontFamily: BODY, fontSize: 17, color: '#334155' },
            ),
            {
              id: 'ap-seal',
              type: 'image',
              name: 'Gold Seal',
              src: stickerUri('stk-gold-seal'),
              x: 480,
              y: 496,
              width: 96,
              height: 96,
              rotation: 0,
              zIndex: 5,
              objectFit: 'contain',
              effectPreset: 'sticker',
              isSticker: true,
              stickerOutlineColor: '#ffffff',
              stickerOutlineWidth: 4,
            },
            ...signature(
              'ap-sig-l',
              { x: 112, y: 648, width: 248 },
              { name: 'Ramon Delgado', role: 'MANAGING DIRECTOR' },
              { rule: '#d6b48c', name: '#3f1d24', role: '#5b6675' },
            ),
            ...signature(
              'ap-sig-r',
              { x: 696, y: 648, width: 248 },
              { name: 'Isabel Mercado', role: 'BOARD CHAIRPERSON' },
              { rule: '#d6b48c', name: '#3f1d24', role: '#5b6675' },
            ),
          ],
        },
      ],
    },
  },

  // ── The DepEd set ───────────────────────────────────────────────────────────────────────
  //
  // Six certificates for the Philippine public-school calendar, on the drawn sheet rather than
  // inside the 48px margin: the layout lives inside the frame's opening, and the opening is not a
  // rectangle. Each border was measured row by row at 1056×816 — the free run across that row,
  // alpha > 24 — because the ornaments climb into the page: royal-gold is clear 125–930 through the
  // middle rows, 204–851 by y656 and 244–811 by y672, which is why its signature pair sits at 248
  // and 560 rather than against the margin. The crayon frame is clear 67–988 through the middle and
  // 142–913 by y656. Every box below is inside the run of the rows it actually occupies.
  //
  // The rhythm is the other half: every box is on the 8px step and every stack gap is a multiple of
  // 8, so `alignToGrid` and `normaliseRhythm` find nothing to fix and the pages ship as authored.
  //
  // A note on the names: a project's `name` is a title now, not a filename — the save supplies
  // `.spress` — so these six carry no extension.

  // 7. DepEd: Academic Excellence (DO 015, s. 2026)
  {
    id: 'cert-deped-academic-excellence',
    name: 'DepEd Academic Excellence Award (DO 015, s. 2026)',
    description:
      'Parchment certificate for a general average of 90 and above under DepEd Order No. 015, s. 2026 — royal-gold frame, gold flourish rule and foil seal.',
    category: 'Certificate',
    thumbnailColor: '#8a6a2f',
    thumbnailGradient: 'linear-gradient(135deg, #fbf6ea 0%, #b08d3f 100%)',
    project: {
      id: 'proj-cert-deped-academic',
      name: 'DepEd Academic Excellence Award',
      pageSizeName: 'certificate',
      colorScheme: 'slate-gold',
      activePageIndex: 0,
      masterPage: { elements: [], showOnAllPages: true },
      pages: [
        {
          id: 'page-1',
          name: 'Academic Excellence',
          width: 1056,
          height: 816,
          orientation: 'landscape',
          margins: { top: 48, right: 48, bottom: 48, left: 48 },
          backgroundColor: '#fbf6ea',
          backgroundPattern: { type: 'dots', color: '#8a6a2f', opacity: 0.06, scale: 32, strokeWidth: 1.5, rotation: 0 },
          guides: [],
          elements: [
            ...drawnSheet('dp-ac', 'cert-bg-parchment-guilloche', 'cert-border-royal-gold'),
            ...depedHeader('dp-ac', { x: 216, y: 176, width: 628, ink: '#4a4234', muted: '#6b6355' }),
            text(
              'dp-ac-title',
              { x: 168, y: 232, width: 720, height: 56 },
              'ACADEMIC EXCELLENCE AWARD',
              {
                fontFamily: DISPLAY,
                fontSize: 36,
                fontWeight: 'bold',
                color: '#3f2f0a',
                isWordArt: true,
                wordArtStyle: 'trophy-gold',
              },
            ),
            art(
              'dp-ac-seal',
              { x: 488, y: 296, width: 80, height: 80 },
              stickerUri('cert-seal-gold-foil'),
              'Gold Foil Seal',
            ),
            text(
              'dp-ac-order',
              { x: 176, y: 384, width: 704, height: 16 },
              'DepEd Order No. 015, s. 2026 • General Average of 90 and Above',
              { fontFamily: BODY, fontSize: 11, fontWeight: 'bold', color: '#7a5a1e', letterSpacing: 1.4 },
            ),
            text('dp-ac-name', { x: 152, y: 408, width: 752, height: 72 }, 'Juan Miguel A. Dela Cruz', {
              autoFit: 'shrink',
              fontFamily: SCRIPT,
              fontSize: 50,
              color: '#241f18',
            }),
            art(
              'dp-ac-rule',
              { x: 328, y: 496, width: 400, height: 32 },
              stockUri('cert-line-gold-flourish'),
              'Gold Flourish Rule',
              { zIndex: 4 },
            ),
            text(
              'dp-ac-citation',
              { x: 176, y: 536, width: 704, height: 64 },
              'For attaining a general average of ninety (90) or higher in all learning areas, and for the discipline and diligence that earned this distinction for School Year 2026–2027.',
              { fontFamily: BODY, fontSize: 15, color: '#3f3a2f', lineHeight: 1.4 },
            ),
            ...signature(
              'dp-ac-sig-l',
              { x: 248, y: 616, width: 248 },
              { name: 'Ma. Clarissa B. Bautista', role: 'CLASS ADVISER' },
              { rule: '#b08d3f', name: '#241f18', role: '#5b5445' },
            ),
            ...signature(
              'dp-ac-sig-r',
              { x: 560, y: 616, width: 248 },
              { name: 'Dr. Ramon C. Villanueva', role: 'SCHOOL PRINCIPAL' },
              { rule: '#b08d3f', name: '#241f18', role: '#5b5445' },
            ),
          ],
        },
      ],
    },
  },

  // 8. DepEd: K–3 Certificate of Merit
  {
    id: 'cert-deped-k3-merit',
    name: 'DepEd K–3 Certificate of Merit',
    description:
      'Pastel-sky certificate for Kinder to Grade 3 — crayon-star frame, star-dotted rule and a smiling star medal.',
    category: 'Certificate',
    thumbnailColor: '#0ea5e9',
    thumbnailGradient: 'linear-gradient(135deg, #e0f2fe 0%, #fbbf24 100%)',
    project: {
      id: 'proj-cert-deped-k3',
      name: 'DepEd K-3 Certificate of Merit',
      pageSizeName: 'certificate',
      colorScheme: 'ocean-navy',
      activePageIndex: 0,
      masterPage: { elements: [], showOnAllPages: true },
      pages: [
        {
          id: 'page-1',
          name: 'K-3 Merit',
          width: 1056,
          height: 816,
          orientation: 'landscape',
          margins: { top: 48, right: 48, bottom: 48, left: 48 },
          backgroundColor: '#eef8ff',
          backgroundPattern: { type: 'dots', color: '#38bdf8', opacity: 0.06, scale: 28, strokeWidth: 1.5, rotation: 0 },
          guides: [],
          elements: [
            ...drawnSheet('dp-k3m', 'cert-bg-k3-pastel-sky', 'cert-border-k3-crayon-stars'),
            ...depedHeader('dp-k3m', { x: 208, y: 136, width: 644, ink: '#26445c', muted: '#4c667a' }, 'San Roque Elementary School'),
            text(
              'dp-k3m-title',
              { x: 152, y: 208, width: 752, height: 56 },
              'CERTIFICATE OF MERIT',
              {
                fontFamily: ROUND,
                fontSize: 40,
                fontWeight: 'bold',
                color: '#1e3a8a',
                isWordArt: true,
                wordArtStyle: 'champs-basa-blue',
              },
            ),
            text(
              'dp-k3m-ribbon',
              { x: 288, y: 288, width: 480, height: 40 },
              'KINDER TO GRADE 3',
              {
                fontFamily: SOFT,
                fontSize: 18,
                fontWeight: 'bold',
                color: '#14343f',
                isWordArt: true,
                wordArtStyle: 'champs-gold-ribbon',
              },
            ),
            text('dp-k3m-name', { x: 152, y: 344, width: 752, height: 72 }, 'Andrea Sofia L. Mercado', {
              autoFit: 'shrink',
              fontFamily: BALOO,
              fontWeight: 'bold',
              fontSize: 52,
              color: '#123c5a',
            }),
            art(
              'dp-k3m-rule',
              { x: 288, y: 432, width: 480, height: 40 },
              stockUri('cert-line-k3-stars'),
              'Star Dotted Rule',
              { zIndex: 4 },
            ),
            text(
              'dp-k3m-citation',
              { x: 232, y: 496, width: 592, height: 64 },
              'For showing remarkable progress, cheerful participation, and a genuine love of learning in the early grades this School Year 2026–2027.',
              { fontFamily: SOFT, fontSize: 16, color: '#2f4a5c', lineHeight: 1.4 },
            ),
            art(
              'dp-k3m-star',
              { x: 112, y: 496, width: 112, height: 112 },
              stickerUri('cert-stk-k3-gold-star'),
              'Smiling Star Medal',
            ),
            ...signature(
              'dp-k3m-sig-l',
              { x: 184, y: 648, width: 248 },
              { name: 'Ma. Clarissa B. Bautista', role: 'CLASS ADVISER' },
              { rule: '#94a3b8', name: '#123c5a', role: '#4c667a' },
            ),
            ...signature(
              'dp-k3m-sig-r',
              { x: 624, y: 648, width: 248 },
              { name: 'Dr. Ramon C. Villanueva', role: 'SCHOOL HEAD' },
              { rule: '#94a3b8', name: '#123c5a', role: '#4c667a' },
            ),
          ],
        },
      ],
    },
  },

  // 9. DepEd: Character Traits Award (Core Values)
  {
    id: 'cert-deped-character-traits',
    name: 'DepEd Character Traits Award (Core Values)',
    description:
      'Emerald-framed core-values award with the four DepEd values in a teal band, an editable trait callout and a values heart.',
    category: 'Certificate',
    thumbnailColor: '#0f766e',
    thumbnailGradient: 'linear-gradient(135deg, #d1fae5 0%, #0f766e 100%)',
    project: {
      id: 'proj-cert-deped-character',
      name: 'DepEd Character Traits Award',
      pageSizeName: 'certificate',
      colorScheme: 'ocean-navy',
      activePageIndex: 0,
      masterPage: { elements: [], showOnAllPages: true },
      pages: [
        {
          id: 'page-1',
          name: 'Character Traits',
          width: 1056,
          height: 816,
          orientation: 'landscape',
          margins: { top: 48, right: 48, bottom: 48, left: 48 },
          backgroundColor: '#f4fbff',
          backgroundPattern: { type: 'dots', color: '#0f766e', opacity: 0.06, scale: 32, strokeWidth: 1.5, rotation: 0 },
          guides: [],
          elements: [
            ...drawnSheet('dp-ct', 'cert-bg-k3-pastel-sky', 'cert-border-emerald-modern'),
            ...depedHeader('dp-ct', { x: 176, y: 144, width: 708, ink: '#1f3f4a', muted: '#4a6a72' }, 'San Roque Elementary School'),
            text(
              'dp-ct-title',
              // 56px box on the 8px step at y208: the sign's rim and extrusion hang ~12px below the
              // glyphs, and the Core Values band starts at 288 — this leaves the band 18px of air.
              { x: 152, y: 208, width: 752, height: 56 },
              'CHARACTER TRAITS AWARD',
              {
                fontFamily: ROUND,
                fontSize: 42,
                fontWeight: 'bold',
                color: '#065f46',
                isWordArt: true,
                // Sage foil on a pastel-sky ground is the same value at thumbnail size. This is a
                // gold sign with a pine keyline: it holds its edge at any scale, and the keyline is
                // the style's own contrast, so the colour pass leaves it alone.
                wordArtStyle: 'eco-champion',
              },
            ),
            // The four Core Values, in one band: the exact wording is fixed by the Department, so
            // it is a text element a teacher can read, not a picture of the words.
            shape('dp-ct-values-pill', { x: 208, y: 288, width: 640, height: 40 }, {
              shapeType: 'rounded-rect',
              fillColor: '#0f766e',
              cornerRadius: 20,
              zIndex: 3,
            }),
            text(
              'dp-ct-values',
              { x: 232, y: 296, width: 592, height: 24 },
              'Maka-Diyos • Makatao • Makakalikasan • Makabansa',
              {
                fontFamily: BODY,
                fontSize: 12,
                fontWeight: 'bold',
                color: '#ffffff',
                letterSpacing: 1.6,
                // 24px line inside a 40px pill at y288: 8px of air above and below, which is what
                // "centred" means here — `middle` centres the line box, not the glyphs.
                verticalAlign: 'middle',
              },
            ),
            text('dp-ct-kicker', { x: 176, y: 352, width: 704, height: 16 }, 'AWARDED TO', {
              fontFamily: BODY,
              fontSize: 12,
              fontWeight: 'bold',
              color: '#3f5a63',
              letterSpacing: 2.4,
            }),
            text('dp-ct-name', { x: 152, y: 376, width: 752, height: 64 }, 'Josefina Marie T. Alonzo', {
              autoFit: 'shrink',
              fontFamily: BALOO,
              fontWeight: 'bold',
              fontSize: 48,
              color: '#123c5a',
            }),
            // The callout is the editable line: every learner is cited for a different trait.
            shape('dp-ct-trait-pill', { x: 320, y: 456, width: 416, height: 64 }, {
              shapeType: 'rounded-rect',
              fillColor: '#fff7ed',
              strokeColor: '#e7c9a9',
              strokeWidth: 2,
              cornerRadius: 28,
              zIndex: 3,
            }),
            text('dp-ct-trait', { x: 344, y: 472, width: 368, height: 36 }, 'Most Helpful & Kind', {
              fontFamily: DISPLAY,
              fontSize: 26,
              fontWeight: 'bold',
              color: '#7c2d12',
            }),
            text(
              'dp-ct-citation',
              { x: 216, y: 528, width: 624, height: 48 },
              'For consistently living the Core Values at home and in school — the first to help, the last to complain, and a steady example to classmates.',
              { fontFamily: BODY, fontSize: 15, color: '#2f4a5c', lineHeight: 1.4 },
            ),
            // The same star rule the K-3 frame is drawn with, closing the citation before the
            // signatures — it is the only ornament in this template that is not a seal.
            art(
              'dp-ct-rule',
              { x: 288, y: 584, width: 480, height: 40 },
              stockUri('cert-line-k3-stars'),
              'Star Dotted Rule',
              { zIndex: 4 },
            ),
            art(
              'dp-ct-heart',
              { x: 88, y: 520, width: 112, height: 112 },
              stickerUri('cert-stk-values-heart'),
              'Values Heart',
            ),
            ...signature(
              'dp-ct-sig-l',
              { x: 168, y: 640, width: 248 },
              { name: 'Ma. Clarissa B. Bautista', role: 'CLASS ADVISER' },
              { rule: '#94a3b8', name: '#123c5a', role: '#4c667a' },
            ),
            ...signature(
              'dp-ct-sig-r',
              { x: 640, y: 640, width: 248 },
              { name: 'Dr. Ramon C. Villanueva', role: 'SCHOOL HEAD' },
              { rule: '#94a3b8', name: '#123c5a', role: '#4c667a' },
            ),
          ],
        },
      ],
    },
  },

  // 10. DepEd: Perfect Attendance Award
  {
    id: 'cert-deped-perfect-attendance',
    name: 'DepEd Perfect Attendance Award',
    description:
      'Crayon-star attendance award with a gold quarter ribbon, the SF2 citation, and the alarm-clock-and-apple medal.',
    category: 'Certificate',
    thumbnailColor: '#e11d48',
    thumbnailGradient: 'linear-gradient(135deg, #ffe4e6 0%, #fb7185 100%)',
    project: {
      id: 'proj-cert-deped-attendance',
      name: 'DepEd Perfect Attendance Award',
      pageSizeName: 'certificate',
      colorScheme: 'ocean-navy',
      activePageIndex: 0,
      masterPage: { elements: [], showOnAllPages: true },
      pages: [
        {
          id: 'page-1',
          name: 'Perfect Attendance',
          width: 1056,
          height: 816,
          orientation: 'landscape',
          margins: { top: 48, right: 48, bottom: 48, left: 48 },
          backgroundColor: '#f7fbff',
          backgroundPattern: { type: 'dots', color: '#f43f5e', opacity: 0.06, scale: 28, strokeWidth: 1.5, rotation: 0 },
          guides: [],
          elements: [
            ...drawnSheet('dp-att', 'cert-bg-k3-pastel-sky', 'cert-border-k3-crayon-stars'),
            ...depedHeader('dp-att', { x: 208, y: 136, width: 644, ink: '#26445c', muted: '#4c667a' }, 'San Roque Elementary School'),
            // The coral ramp runs from rose to deep wine, so it needs a dark ground to read on and
            // a light one would repaint it. The plaque is that ground: a plum board the way a
            // classroom has one, rimmed in the same coral the letters are painted with.
            shape('dp-att-plaque', { x: 232, y: 216, width: 592, height: 72 }, {
              shapeType: 'rounded-rect',
              fillColor: '#4a1526',
              strokeColor: '#fb7185',
              strokeWidth: 2,
              cornerRadius: 32,
              zIndex: 3,
            }),
            text(
              'dp-att-title',
              { x: 256, y: 224, width: 544, height: 56 },
              'PERFECT ATTENDANCE',
              {
                fontFamily: ROUND,
                fontSize: 44,
                fontWeight: 'bold',
                color: '#ffe4e6',
                isWordArt: true,
                wordArtStyle: 'champs-kasadya-coral',
              },
            ),
            text(
              'dp-att-ribbon',
              { x: 288, y: 304, width: 480, height: 40 },
              'FIRST QUARTER • SY 2026–2027',
              {
                fontFamily: SOFT,
                fontSize: 18,
                fontWeight: 'bold',
                color: '#14343f',
                isWordArt: true,
                wordArtStyle: 'champs-gold-ribbon',
              },
            ),
            text('dp-att-name', { x: 152, y: 360, width: 752, height: 64 }, 'Nathaniel P. Rivera', {
              autoFit: 'shrink',
              fontFamily: BALOO,
              fontWeight: 'bold',
              fontSize: 50,
              color: '#123c5a',
            }),
            art(
              'dp-att-rule',
              { x: 288, y: 440, width: 480, height: 40 },
              stockUri('cert-line-k3-stars'),
              'Star Dotted Rule',
              { zIndex: 4 },
            ),
            text(
              'dp-att-citation',
              { x: 248, y: 488, width: 560, height: 64 },
              'For completing the First Quarter of School Year 2026–2027 with zero absences and zero tardiness, as recorded in School Form 2 (SF2).',
              { fontFamily: SOFT, fontSize: 16, color: '#2f4a5c', lineHeight: 1.4 },
            ),
            art(
              'dp-att-star',
              { x: 112, y: 488, width: 128, height: 128 },
              stickerUri('cert-stk-perfect-attendance'),
              'Perfect Attendance Medal',
            ),
            ...signature(
              'dp-att-sig-l',
              { x: 184, y: 648, width: 248 },
              { name: 'Ma. Clarissa B. Bautista', role: 'CLASS ADVISER' },
              { rule: '#94a3b8', name: '#123c5a', role: '#4c667a' },
            ),
            ...signature(
              'dp-att-sig-r',
              { x: 624, y: 648, width: 248 },
              { name: 'Dr. Ramon C. Villanueva', role: 'SCHOOL HEAD' },
              { rule: '#94a3b8', name: '#123c5a', role: '#4c667a' },
            ),
          ],
        },
      ],
    },
  },

  // 11. DepEd: Leadership & Special Recognition
  {
    id: 'cert-deped-leadership-special',
    name: 'DepEd Leadership & Special Recognition Award',
    description:
      'Maroon-heritage leadership award for a contest, a student-government post or a special citation — torch-and-laurel seal.',
    category: 'Certificate',
    thumbnailColor: '#7f1d1d',
    thumbnailGradient: 'linear-gradient(135deg, #faf4e8 0%, #7f1d1d 100%)',
    project: {
      id: 'proj-cert-deped-leadership',
      name: 'DepEd Leadership and Special Recognition',
      pageSizeName: 'certificate',
      colorScheme: 'crimson-editorial',
      activePageIndex: 0,
      masterPage: { elements: [], showOnAllPages: true },
      pages: [
        {
          id: 'page-1',
          name: 'Leadership',
          width: 1056,
          height: 816,
          orientation: 'landscape',
          margins: { top: 48, right: 48, bottom: 48, left: 48 },
          backgroundColor: '#faf4e8',
          backgroundPattern: { type: 'grid', color: '#7f1d1d', opacity: 0.05, scale: 40, strokeWidth: 1.5, rotation: 0 },
          guides: [],
          elements: [
            ...drawnSheet('dp-lead', 'cert-bg-maroon-heritage', 'cert-border-royal-gold'),
            ...depedHeader('dp-lead', { x: 216, y: 176, width: 628, ink: '#4a2a20', muted: '#6b4a3e' }),
            text(
              'dp-lead-title',
              { x: 168, y: 232, width: 720, height: 56 },
              'LEADERSHIP EXCELLENCE',
              {
                fontFamily: DISPLAY,
                fontSize: 36,
                fontWeight: 'bold',
                color: '#3f2f0a',
                isWordArt: true,
                wordArtStyle: 'trophy-gold',
              },
            ),
            text('dp-lead-name', { x: 152, y: 304, width: 752, height: 72 }, 'Maria Isabel D. Santos', {
              autoFit: 'shrink',
              fontFamily: SCRIPT,
              fontSize: 50,
              color: '#2a1a14',
            }),
            art(
              'dp-lead-seal',
              { x: 484, y: 384, width: 88, height: 88 },
              stickerUri('cert-seal-torch-laurel'),
              'Torch and Laurel Seal',
            ),
            art(
              'dp-lead-rule',
              { x: 328, y: 480, width: 400, height: 32 },
              stockUri('cert-line-gold-flourish'),
              'Gold Flourish Rule',
              { zIndex: 4 },
            ),
            text(
              'dp-lead-citation',
              { x: 176, y: 520, width: 704, height: 64 },
              'For outstanding leadership and service as an officer of the Supreme Student Government, and for representing the school in the 2026 Division Leadership Congress.',
              { fontFamily: BODY, fontSize: 15, color: '#3f2a22', lineHeight: 1.4 },
            ),
            ...signature(
              'dp-lead-sig-l',
              { x: 248, y: 616, width: 248 },
              { name: 'Atty. Percival R. Lim', role: 'AWARDS COMMITTEE CHAIR' },
              { rule: '#b08d3f', name: '#241f18', role: '#5b4038' },
            ),
            ...signature(
              'dp-lead-sig-r',
              { x: 560, y: 616, width: 248 },
              { name: 'Dr. Ramon C. Villanueva', role: 'SCHOOL HEAD' },
              { rule: '#b08d3f', name: '#241f18', role: '#5b4038' },
            ),
          ],
        },
      ],
    },
  },

  // 12. DepEd: INSET / LAC & Stakeholder Appreciation
  {
    id: 'cert-deped-inset-lac',
    name: 'DepEd INSET / LAC & Stakeholder Appreciation',
    description:
      'Modern blue certificate for INSET, Learning Action Cell and stakeholder sessions — event metadata, verification QR and foil seal.',
    category: 'Certificate',
    thumbnailColor: '#1d4ed8',
    thumbnailGradient: 'linear-gradient(135deg, #dbeafe 0%, #1e3a8a 100%)',
    project: {
      id: 'proj-cert-deped-inset',
      name: 'DepEd INSET and LAC Certificate',
      pageSizeName: 'certificate',
      colorScheme: 'ocean-navy',
      activePageIndex: 0,
      masterPage: { elements: [], showOnAllPages: true },
      pages: [
        {
          id: 'page-1',
          name: 'INSET / LAC',
          width: 1056,
          height: 816,
          orientation: 'landscape',
          margins: { top: 48, right: 48, bottom: 48, left: 48 },
          backgroundColor: '#f4f8ff',
          backgroundPattern: { type: 'grid', color: '#1d4ed8', opacity: 0.05, scale: 40, strokeWidth: 1.5, rotation: 0 },
          guides: [],
          elements: [
            ...drawnSheet('dp-lac', 'cert-bg-modern-blue-geo', 'cert-border-emerald-modern'),
            ...depedHeader('dp-lac', { x: 176, y: 144, width: 708, ink: '#1f3f4a', muted: '#4a6a72' }),
            text(
              'dp-lac-title',
              { x: 152, y: 216, width: 752, height: 56 },
              'CERTIFICATE OF PARTICIPATION',
              {
                fontFamily: BODY,
                fontSize: 38,
                fontWeight: 'bold',
                color: '#0f172a',
                isWordArt: true,
                wordArtStyle: 'portfolio-indigo',
              },
            ),
            text('dp-lac-name', { x: 152, y: 288, width: 752, height: 56 }, 'Rosalie D. Fernandez', {
              autoFit: 'shrink',
              fontFamily: BODY,
              fontSize: 36,
              fontWeight: 'bold',
              color: '#0f2233',
            }),
            // Topic • date • venue • hours: one line, because that is how a certificate is filed,
            // and every field stays editable.
            text(
              'dp-lac-meta',
              { x: 152, y: 360, width: 752, height: 24 },
              'Contextualized Learning • 12–14 March 2026 • LRC, San Roque NHS • 24 Training Hours',
              { fontFamily: BODY, fontSize: 12, fontWeight: '600', color: '#3f5a63', letterSpacing: 0.6 },
            ),
            text(
              'dp-lac-citation',
              { x: 176, y: 392, width: 704, height: 64 },
              'For completing the School-Based In-Service Training and Learning Action Cell for teachers, and for the participation and collegiality that made the sessions work.',
              { fontFamily: BODY, fontSize: 15, color: '#2f4a5c', lineHeight: 1.4 },
            ),
            art(
              'dp-lac-rule',
              { x: 288, y: 464, width: 480, height: 40 },
              stockUri('cert-line-blue-ribbon'),
              'Ribbon Divider',
              { zIndex: 4 },
            ),
            art(
              'dp-lac-seal',
              { x: 112, y: 512, width: 88, height: 88 },
              stickerUri('cert-seal-gold-foil'),
              'Gold Foil Seal',
            ),
            qr('dp-lac-qr', { x: 856, y: 512, width: 88, height: 88 }, 'https://deped.gov.ph/verify/inset-2026-srnshs'),
            ...signature(
              'dp-lac-sig-l',
              { x: 200, y: 640, width: 296 },
              { name: 'Dr. Ramon C. Villanueva', role: 'SCHOOL HEAD' },
              { rule: '#94a3b8', name: '#123c5a', role: '#4c667a' },
            ),
            ...signature(
              'dp-lac-sig-r',
              { x: 560, y: 640, width: 296 },
              { name: 'Dr. Lilia M. Ocampo', role: 'PUBLIC SCHOOLS DISTRICT SUPERVISOR' },
              { rule: '#94a3b8', name: '#123c5a', role: '#4c667a' },
            ),
          ],
        },
      ],
    },
  },

  // ══ The drawn-frame set ══════════════════════════════════════════════════════════════════
  //
  // Printed with the frames cut in Task 105 and the die-cut stickers cut in Task 106: a bare white
  // sheet, one drawn frame on top, and every box inside the frame's measured opening.

  // 13. DepEd: Recognition Award — maroon and gold swooshes
  {
    id: 'cert-deped-swoosh-maroon',
    name: 'DepEd Recognition Award (Maroon & Gold)',
    description:
      'Formal recognition award on white paper under the maroon-and-gold corner-swoosh frame — blackletter letterhead, gold script name line and three staggered signatures.',
    category: 'Certificate',
    thumbnailColor: '#7f1d1d',
    thumbnailGradient: 'linear-gradient(135deg, #fdf3ec 0%, #7f1d1d 100%)',
    project: {
      id: 'proj-cert-deped-swoosh-maroon',
      name: 'DepEd Recognition Award Maroon and Gold',
      pageSizeName: 'certificate',
      colorScheme: 'royal-berry',
      activePageIndex: 0,
      masterPage: { elements: [], showOnAllPages: true },
      pages: [
        {
          id: 'page-1',
          name: 'Recognition (Maroon)',
          width: 1056,
          height: 816,
          orientation: 'landscape',
          margins: { top: 48, right: 48, bottom: 48, left: 48 },
          backgroundColor: '#ffffff',
          backgroundPattern: { type: 'dots', color: '#7f1d1d', opacity: 0.05, scale: 32, strokeWidth: 1.5, rotation: 0 },
          guides: [],
          elements: formalRecognition({
            prefix: 'dp-sm',
            frame: 'cert-frame-swoosh-maroon',
            title: 'Certificate of Recognition',
            wordArt: 'gold3d',
            header: { x: 248, y: 136, width: 560 },
            column: { x: 176, width: 704 },
            top: 248,
            citation:
              'For outstanding academic performance and for the discipline, curiosity and quiet leadership that carried the whole class forward this School Year 2026–2027.',
            given: 'Given this 18th day of March 2027 at Kalibo, Aklan.',
            inks: { ink: '#7f1d1d', muted: '#7c4b3f', gold: '#a16207', title: '#7f1d1d', name: '#b45309', rule: '#b45309' },
            sig: { centre: 528, gap: 96, width: 232 },
          }),
        },
      ],
    },
  },

  // 14. DepEd: Recognition Award — emerald and gold ribbons
  {
    id: 'cert-deped-swoosh-emerald',
    name: 'DepEd Recognition Award (Emerald & Gold)',
    description:
      'Recognition award on white paper under the emerald-and-gold ribbon frame — blackletter letterhead, deep-green script name line and three staggered signatures.',
    category: 'Certificate',
    thumbnailColor: '#15803d',
    thumbnailGradient: 'linear-gradient(135deg, #effaf1 0%, #15803d 100%)',
    project: {
      id: 'proj-cert-deped-swoosh-emerald',
      name: 'DepEd Recognition Award Emerald and Gold',
      pageSizeName: 'certificate',
      colorScheme: 'emerald-luxury',
      activePageIndex: 0,
      masterPage: { elements: [], showOnAllPages: true },
      pages: [
        {
          id: 'page-1',
          name: 'Recognition (Emerald)',
          width: 1056,
          height: 816,
          orientation: 'landscape',
          margins: { top: 48, right: 48, bottom: 48, left: 48 },
          backgroundColor: '#ffffff',
          backgroundPattern: { type: 'dots', color: '#15803d', opacity: 0.05, scale: 32, strokeWidth: 1.5, rotation: 0 },
          guides: [],
          elements: formalRecognition({
            prefix: 'dp-se',
            frame: 'cert-frame-swoosh-emerald',
            title: 'Certificate of Recognition',
            wordArt: 'gold3d',
            header: { x: 176, y: 136, width: 544 },
            column: { x: 176, width: 704 },
            top: 256,
            citation:
              'For exemplary service to the school community and for the initiative that turned a good plan into a working programme this School Year 2026–2027.',
            given: 'Given this 18th day of March 2027 at Kalibo, Aklan.',
            inks: { ink: '#14532d', muted: '#47624f', gold: '#a16207', title: '#15803d', name: '#166534', rule: '#d97706' },
            sig: { centre: 528, gap: 96, width: 216 },
          }),
        },
      ],
    },
  },

  // 15. DepEd: Recognition Award — royal navy swoosh
  {
    id: 'cert-deped-swoosh-navy',
    name: 'DepEd Recognition Award (Royal Navy & Gold)',
    description:
      'Recognition award on white paper under the royal-navy ribbon frame — the column sits right of the swoosh, a foil seal in the top corner, and three staggered signatures.',
    category: 'Certificate',
    thumbnailColor: '#1e3a8a',
    thumbnailGradient: 'linear-gradient(135deg, #eef3ff 0%, #1e3a8a 100%)',
    project: {
      id: 'proj-cert-deped-swoosh-navy',
      name: 'DepEd Recognition Award Royal Navy and Gold',
      pageSizeName: 'certificate',
      colorScheme: 'corporate-blue',
      activePageIndex: 0,
      masterPage: { elements: [], showOnAllPages: true },
      pages: [
        {
          id: 'page-1',
          name: 'Recognition (Navy)',
          width: 1056,
          height: 816,
          orientation: 'landscape',
          margins: { top: 48, right: 48, bottom: 48, left: 48 },
          backgroundColor: '#ffffff',
          backgroundPattern: { type: 'dots', color: '#1e3a8a', opacity: 0.05, scale: 32, strokeWidth: 1.5, rotation: 0 },
          guides: [],
          elements: formalRecognition({
            prefix: 'dp-sn',
            frame: 'cert-frame-swoosh-navy',
            title: 'Certificate of Recognition',
            wordArt: 'gold3d',
            header: { x: 304, y: 72, width: 592 },
            column: { x: 304, width: 592 },
            top: 192,
            citation:
              'For distinguished contribution to the school and for the steady, unpublicised work that made this School Year 2026–2027 possible for every learner.',
            given: 'Given this 18th day of March 2027 at Kalibo, Aklan.',
            inks: { ink: '#1e3a8a', muted: '#4b5878', gold: '#a16207', title: '#1e3a8a', name: '#b45309', rule: '#b45309' },
            sig: { centre: 600, gap: 96, width: 232 },
            seal: { x: 904, y: 128 },
          }),
        },
      ],
    },
  },

  // 16. DepEd K–3: Teamwork Award — green laurel
  {
    id: 'cert-deped-k3-teamwork',
    name: 'DepEd K–3 Teamwork Award',
    description:
      'Kinder-to-Grade-3 teamwork award under the green laurel frame — seal letterhead, a two-tier title and the 3D teamwork pair either side.',
    category: 'Certificate',
    thumbnailColor: '#15803d',
    thumbnailGradient: 'linear-gradient(135deg, #f2fbf3 0%, #16a34a 100%)',
    project: {
      id: 'proj-cert-deped-k3-teamwork',
      name: 'DepEd K-3 Teamwork Award',
      pageSizeName: 'certificate',
      colorScheme: 'emerald-luxury',
      activePageIndex: 0,
      masterPage: { elements: [], showOnAllPages: true },
      pages: [
        {
          id: 'page-1',
          name: 'K-3 Teamwork',
          width: 1056,
          height: 816,
          orientation: 'landscape',
          margins: { top: 48, right: 48, bottom: 48, left: 48 },
          backgroundColor: '#ffffff',
          backgroundPattern: { type: 'dots', color: '#16a34a', opacity: 0.05, scale: 28, strokeWidth: 1.5, rotation: 0 },
          guides: [],
          elements: k3Award({
            prefix: 'dp-k3t',
            frame: 'cert-frame-k3-green-laurel',
            top: 168,
            sigY: 592,
            inks: { ink: '#134e2a', rule: '#ca8a04', name: '#14532d', callout: '#dc2626', support: '#1e293b' },
            title: { family: ROUND, color: '#15803d', wordArt: 'eco-champion' },
            callout: 'TEAMWORK AWARD',
            citation:
              'for excellent collaboration and cooperation with classmates during TERM 1, School Year 2026–2027',
            sticker: {
              left: 'cert-stk-kids-teamwork-left',
              right: 'cert-stk-kids-teamwork-right',
              badge: 'cert-stk-badge-teamwork',
              badgeAt: { x: 896, y: 168 },
            },
            sig: { inset: 176, width: 248 },
          }),
        },
      ],
    },
  },

  // 17. DepEd K–3: Good Conduct Award — blue stars
  {
    id: 'cert-deped-k3-conduct',
    name: 'DepEd K–3 Good Conduct Award',
    description:
      'Kinder-to-Grade-3 good-conduct award under the blue star frame — seal letterhead, gold trophy title and the 3D conduct pair either side.',
    category: 'Certificate',
    thumbnailColor: '#1d4ed8',
    thumbnailGradient: 'linear-gradient(135deg, #eff6ff 0%, #2563eb 100%)',
    project: {
      id: 'proj-cert-deped-k3-conduct',
      name: 'DepEd K-3 Good Conduct Award',
      pageSizeName: 'certificate',
      colorScheme: 'corporate-blue',
      activePageIndex: 0,
      masterPage: { elements: [], showOnAllPages: true },
      pages: [
        {
          id: 'page-1',
          name: 'K-3 Good Conduct',
          width: 1056,
          height: 816,
          orientation: 'landscape',
          margins: { top: 48, right: 48, bottom: 48, left: 48 },
          backgroundColor: '#ffffff',
          backgroundPattern: { type: 'dots', color: '#2563eb', opacity: 0.05, scale: 28, strokeWidth: 1.5, rotation: 0 },
          guides: [],
          elements: k3Award({
            prefix: 'dp-k3c',
            frame: 'cert-frame-k3-blue-stars',
            top: 168,
            sigY: 592,
            inks: { ink: '#1e2f6b', rule: '#2563eb', name: '#1e3a8a', callout: '#dc2626', support: '#1e293b' },
            title: { family: ROUND, color: '#b45309', wordArt: 'trophy-gold' },
            callout: 'GOOD CONDUCT AWARD',
            citation:
              'for exemplary behavior and following school rules during TERM 1, School Year 2026–2027',
            sticker: {
              left: 'cert-stk-kids-conduct-left',
              right: 'cert-stk-kids-conduct-right',
              badge: 'cert-stk-badge-conduct',
              badgeAt: { x: 880, y: 168 },
            },
            sig: { inset: 176, width: 248 },
          }),
        },
      ],
    },
  },

  // 18. DepEd K–3: Participation Award — rainbow waves
  {
    id: 'cert-deped-k3-participation',
    name: 'DepEd K–3 Participation Award',
    description:
      'Kinder-to-Grade-3 participation award under the rainbow-wave frame — seal letterhead, blue class-title paint and the 3D participation pair either side.',
    category: 'Certificate',
    thumbnailColor: '#7c3aed',
    thumbnailGradient: 'linear-gradient(135deg, #f5f0ff 0%, #7c3aed 100%)',
    project: {
      id: 'proj-cert-deped-k3-participation',
      name: 'DepEd K-3 Participation Award',
      pageSizeName: 'certificate',
      colorScheme: 'royal-berry',
      activePageIndex: 0,
      masterPage: { elements: [], showOnAllPages: true },
      pages: [
        {
          id: 'page-1',
          name: 'K-3 Participation',
          width: 1056,
          height: 816,
          orientation: 'landscape',
          margins: { top: 48, right: 48, bottom: 48, left: 48 },
          backgroundColor: '#ffffff',
          backgroundPattern: { type: 'dots', color: '#7c3aed', opacity: 0.05, scale: 28, strokeWidth: 1.5, rotation: 0 },
          guides: [],
          elements: k3Award({
            prefix: 'dp-k3p',
            frame: 'cert-frame-k3-rainbow-wavy',
            top: 168,
            sigY: 592,
            inks: { ink: '#1e1b4b', rule: '#7c3aed', name: '#1e3a8a', callout: '#dc2626', support: '#1e293b' },
            title: { family: ROUND, color: '#1e3a8a', wordArt: 'champs-basa-blue' },
            callout: 'PARTICIPATION AWARD',
            citation:
              'for active participation in class activities during TERM 1, School Year 2026–2027',
            sticker: {
              left: 'cert-stk-kids-participation-left',
              right: 'cert-stk-kids-participation-right',
              badge: 'cert-stk-badge-participation',
              badgeAt: { x: 880, y: 168 },
            },
            sig: { inset: 176, width: 248 },
          }),
        },
      ],
    },
  },

  // 19. DepEd K–3: Cleanliness Award — aqua sparkle
  {
    id: 'cert-deped-k3-cleanliness',
    name: 'DepEd K–3 Cleanliness Award',
    description:
      'Kinder-to-Grade-3 cleanliness award under the aqua-sparkle frame — seal letterhead, indigo title paint and the 3D cleaning pair either side.',
    category: 'Certificate',
    thumbnailColor: '#0891b2',
    thumbnailGradient: 'linear-gradient(135deg, #ecfeff 0%, #0891b2 100%)',
    project: {
      id: 'proj-cert-deped-k3-cleanliness',
      name: 'DepEd K-3 Cleanliness Award',
      pageSizeName: 'certificate',
      colorScheme: 'office',
      activePageIndex: 0,
      masterPage: { elements: [], showOnAllPages: true },
      pages: [
        {
          id: 'page-1',
          name: 'K-3 Cleanliness',
          width: 1056,
          height: 816,
          orientation: 'landscape',
          margins: { top: 48, right: 48, bottom: 48, left: 48 },
          backgroundColor: '#ffffff',
          backgroundPattern: { type: 'dots', color: '#0891b2', opacity: 0.05, scale: 28, strokeWidth: 1.5, rotation: 0 },
          guides: [],
          elements: k3Award({
            prefix: 'dp-k3cl',
            frame: 'cert-frame-k3-aqua-sparkle',
            top: 168,
            sigY: 592,
            inks: { ink: '#134e4a', rule: '#0891b2', name: '#0f766e', callout: '#dc2626', support: '#1e293b' },
            title: { family: SLAB, color: '#0f766e', wordArt: 'portfolio-indigo' },
            callout: 'CLEANLINESS AWARD',
            citation:
              'for maintaining cleanliness and orderliness during TERM 1, School Year 2026–2027',
            sticker: {
              left: 'cert-stk-kids-cleanliness-left',
              right: 'cert-stk-kids-cleanliness-right',
              badge: 'cert-stk-badge-cleanliness',
              badgeAt: { x: 936, y: 168 },
            },
            // The aqua frame's waves close the sheet at 644, where the other three run to 690: the
            // signatures sit 88px further in so the pair stays on white paper, not on the ribbon.
            sig: { inset: 264, width: 248 },
          }),
        },
      ],
    },
  },

  // 20. DepEd: Stakeholders' and Brigada Eskwela Appreciation — asymmetric coral
  {
    id: 'cert-deped-stakeholders-asymmetric',
    name: "DepEd Stakeholders' & Brigada Eskwela Appreciation",
    description:
      'Modern asymmetric appreciation sheet for Brigada Eskwela partners and stakeholders — coral wedge letterhead, gold script title over a coral slab line, pill name plate and the division seal.',
    category: 'Certificate',
    thumbnailColor: '#e11d48',
    thumbnailGradient: 'linear-gradient(135deg, #ffece2 0%, #e11d48 100%)',
    project: {
      id: 'proj-cert-deped-stakeholders',
      name: 'DepEd Stakeholders and Brigada Eskwela Appreciation',
      pageSizeName: 'certificate',
      colorScheme: 'sunset-warm',
      activePageIndex: 0,
      masterPage: { elements: [], showOnAllPages: true },
      pages: [
        {
          id: 'page-1',
          name: 'Stakeholders',
          width: 1056,
          height: 816,
          orientation: 'landscape',
          margins: { top: 48, right: 48, bottom: 48, left: 48 },
          backgroundColor: '#ffffff',
          backgroundPattern: { type: 'dots', color: '#e11d48', opacity: 0.05, scale: 40, strokeWidth: 1.5, rotation: 0 },
          guides: [],
          elements: [
            ...drawnFrame('dp-sh', 'cert-frame-asymmetric-coral'),
            // White type on a coral wedge needs a coral plate under it: the wedge is layered art, not
            // a colour type can be measured against, and a crest has to read at thirty metres too.
            shape('dp-sh-letterhead-plate', { x: 48, y: 48, width: 328, height: 192 }, {
              shapeType: 'rounded-rect',
              fillColor: '#b4441f',
              cornerRadius: 20,
              zIndex: 3,
            }),
            logoSlot('dp-sh-crest-left', 160, 80, 'DepEd Logo', 48),
            logoSlot('dp-sh-crest-right', 216, 80, 'School Logo', 48),
            text(
              'dp-sh-republic',
              { x: 80, y: 144, width: 264, height: 16 },
              'Republic of the Philippines',
              { fontFamily: BODY, fontSize: 10, fontWeight: 'bold', color: '#ffffff', letterSpacing: 1.1 },
            ),
            text(
              'dp-sh-department',
              { x: 80, y: 168, width: 264, height: 16 },
              'Department of Education',
              { fontFamily: BODY, fontSize: 10, fontWeight: 'bold', color: '#ffffff', letterSpacing: 1.1 },
            ),
            text(
              'dp-sh-region',
              { x: 80, y: 192, width: 264, height: 16 },
              'Region VI – Western Visayas',
              { fontFamily: BODY, fontSize: 10, fontWeight: 'bold', color: '#ffffff', letterSpacing: 1.1 },
            ),
            text(
              'dp-sh-division',
              { x: 80, y: 216, width: 264, height: 16 },
              'Schools Division of Aklan',
              { fontFamily: BODY, fontSize: 10, fontWeight: 'bold', color: '#ffffff', letterSpacing: 1.1 },
            ),
            text('dp-sh-title', { x: 368, y: 56, width: 416, height: 72 }, 'Certificate', {
              fontFamily: SCRIPT,
              fontSize: 56,
              color: '#d97706',
              isWordArt: true,
              wordArtStyle: 'gold3d',
            }),
            text(
              'dp-sh-subtitle',
              { x: 368, y: 128, width: 416, height: 56 },
              'OF RECOGNITION',
              {
                fontFamily: SLAB,
                fontSize: 36,
                fontWeight: 'bold',
                color: '#e11d48',
                letterSpacing: 1.8,
              },
            ),
            text(
              'dp-sh-awarded',
              { x: 264, y: 248, width: 592, height: 32 },
              'This certificate is hereby awarded to',
              { fontFamily: DISPLAY, fontSize: 20, fontStyle: 'italic', color: '#9a3412' },
            ),
            pillNameBox('dp-sh-name-pill', { x: 224, y: 312, width: 672, height: 72 }, '#f4b183'),
            text(
              'dp-sh-name',
              { x: 240, y: 312, width: 640, height: 72 },
              'Juan Miguel A. Dela Cruz',
              {
                autoFit: 'shrink',
                fontFamily: SLAB,
                fontSize: 34,
                fontWeight: 'bold',
                color: '#7f1d1d',
                verticalAlign: 'middle',
              },
            ),
            text(
              'dp-sh-role',
              { x: 288, y: 392, width: 544, height: 24 },
              'Social Mobilization and Networking School Coordinator',
              { fontFamily: BODY, fontSize: 13, color: '#9a3412' },
            ),
            text(
              'dp-sh-citation',
              { x: 264, y: 424, width: 592, height: 64 },
              'for its unwavering partnership and generous support of Brigada Eskwela 2026, and for the volunteerism that readied every classroom and every learner for the opening of classes',
              { fontFamily: BODY, fontSize: 15, color: '#3f3a2f', lineHeight: 1.4 },
            ),
            text(
              'dp-sh-given',
              { x: 264, y: 496, width: 592, height: 48 },
              "Given this 24th day of November 2026 during the Stakeholders' Appreciation and Recognition of Schools.",
              { fontFamily: BODY, fontSize: 12, fontStyle: 'italic', color: '#57534e', lineHeight: 1.4 },
            ),
            ...signature(
              'dp-sh-sig',
              { x: 368, y: 656, width: 272 },
              { name: 'Dr. Lilia M. Ocampo', role: 'SCHOOLS DIVISION SUPERINTENDENT' },
              { rule: '#e58a63', name: '#7f1d1d', role: '#9a3412' },
            ),
            logoSlot('dp-sh-division-seal', 656, 624, 'Division / School Seal', 112),
          ],
        },
      ],
    },
  },

];
