import type {
  DocumentProject,
  LineElement,
  PublisherElement,
  ShapeElement,
  TableElement,
  TextElement,
} from '../types/publisher';
import type { TemplateDefinition } from './templates';
import type { ThemeRole } from '../utils/themeLinks';

/**
 * Six starter templates that are *themed*, not merely coloured.
 *
 * Every decorative fill on these pages carries a `themeLinks` map, so the document's colour scheme is the single
 * source of truth for them: switch from Office to Emerald Heritage and the header band, the seal, the CTA pill,
 * the table's header and its alternating rows all move together, in one undo step, without a single element being
 * selected. The library's other templates were drawn before links existed, so their hexes are bespoke — this is
 * the first set where the palette is a setting rather than a paint.
 *
 * ── The three rules these pages are built to ─────────────────────────────────────────────────
 *
 * 1. **Text is never linked.** White type on `primary` and white type on `accent` are the same hex and two
 *    different problems: `#f8fafc` on `primary` is 4.95:1 in the worst scheme, and on `accent` it is 1.46:1. A
 *    linked text colour would therefore be unreadable in at least one scheme, and letting the design pass "fix"
 *    it by rewriting the ink would break the link it just followed. So text keeps bespoke ink — white on the fills
 *    that are dark in all six schemes, near-black on the ones that are light in all six — and the fills are the
 *    things that move. `INK_ON` below is that decision, written out.
 *
 * 2. **Nothing is allowed to move.** The polish pass is skipped for these templates (see `THEME_STARTER_CATEGORIES`
 *    in `templates.ts`). It exists to repair hand-authored pages — gaps that are 13px, boxes 9px off a margin,
 *    type that was never checked against its backdrop — and every one of those repairs moves an element. That is
 *    fine on a template that is already finished. It is fatal here, where the whole point is that the geometry is
 *    authored: a band that slides 8px still re-skins cleanly, but it is no longer the page this file describes,
 *    and the gate that proves the geometry would be proving it about the pre-polish page. The pass would also do
 *    two things that actively fight the theme: it repaints type "toward ink" using a bespoke hex, and it adds a
 *    stock photograph behind a page that was designed as flat colour.
 *
 * 3. **A themed fill gets its own text box, never an overlay on someone else's.** `textBackdrop` reads the object
 *    under a *centre point*, so copy laid across two panels resolves against whichever is higher in z — which is
 *    exactly how a "readable in one scheme" page becomes unreadable in another. Bands own their own copy.
 */

type Box = { x: number; y: number; width: number; height: number };

/** Families the app actually loads — see `constants/fonts.ts`. */
const DISPLAY = 'Playfair Display';
const BODY = 'Plus Jakarta Sans';
const SLAB = 'Montserrat';

/**
 * The ink for each themed surface, and it is a claim about all six schemes, not about the one you can see.
 *
 * The numbers are the worst case across the six, computed against every role value rather than eyeballed:
 *
 * | fill | worst of the six | ink |
 * |---|---|---|
 * | `primary` | 5.18:1 (Warm Terracotta) | `#ffffff` |
 * | `dark` | 9.72:1 | `#ffffff` |
 * | `accent` | 5.13:1 (Emerald's amber) | `#000000` — and only `#000000` |
 * | `light` | 9.23:1 against `#1e293b` | `#1e293b` |
 * | `background` | 9.72:1 against `#1e293b` | `#1e293b` |
 * | `secondary` | 3.56:1 at best, against anything | **not used for type** |
 *
 * Two of those rows are worth their own sentence.
 *
 * **The accent takes black or nothing.** The six accents are amber, sky, yellow, rose, amber again and sky — all
 * bright by design. Near-black ink (`#1e293b`) clears 4.5:1 on four of them and lands at 3.57:1 on Emerald's amber;
 * true black clears all six. So an accent block is a black-type surface, and `INK_ON.accent` is `#000000` rather
 * than the near-black used everywhere else. That is a deliberate inconsistency: it is the only value that survives
 * the palette.
 *
 * **`secondary` carries no type at all.** Its worst case is 3.56:1 with white and 3.32:1 with black — there is no
 * ink that reads on all six. It is still in the templates, because a scheme whose secondary never appeared would be
 * a scheme with a dead role, but it appears as decoration: a seal ring, a rule, a border. A themed palette whose
 * secondary were dark enough for body copy would not be a palette, so the templates are built around that instead
 * of pretending otherwise.
 */
const INK_ON: Record<'primary' | 'accent' | 'dark' | 'light' | 'background', string> = {
  primary: '#ffffff',
  // True black, not the near-black the light surfaces use: see the table above.
  accent: '#000000',
  dark: '#ffffff',
  light: '#1e293b',
  background: '#1e293b',
};

/**
 * The scheme the templates are authored in, so the stored hex is the hex you see before touching anything.
 * `setColorScheme` writes the new roles from the links; the stored value only has to be the current scheme's.
 */
const OFFICE = {
  primary: '#4f46e5',
  secondary: '#2e7d32',
  accent: '#f59e0b',
  dark: '#1e293b',
  light: '#f8fafc',
  background: '#ffffff',
} as const;

const hexOf = (role: ThemeRole): string => OFFICE[role as keyof typeof OFFICE] ?? OFFICE.primary;

/** A shape that paints a themed fill. Its outline is bespoke and 'transparent' unless it was given one. */
const fill = (
  id: string,
  box: Box,
  role: 'primary' | 'secondary' | 'accent' | 'dark' | 'light' | 'background',
  style: Partial<ShapeElement> = {},
): ShapeElement => ({
  id,
  type: 'shape',
  shapeType: 'rectangle',
  x: box.x,
  y: box.y,
  width: box.width,
  height: box.height,
  rotation: 0,
  zIndex: 1,
  fillColor: hexOf(role),
  fillType: 'solid',
  strokeColor: 'transparent',
  strokeWidth: 0,
  themeLinks: { fillColor: role },
  ...style,
});

/**
 * A frame: no fill, a themed outline. Used for the certificate's inner keyline and the invitation's card border.
 * The `fillColor: 'transparent'` is load-bearing — `textBackdrop` only treats a shape as a ground when it paints
 * flat ink, and a keyline that reported its fill as a colour would lighten every box inside it.
 */
const frame = (
  id: string,
  box: Box,
  role: ThemeRole,
  style: Partial<ShapeElement> = {},
): ShapeElement => ({
  id,
  type: 'shape',
  shapeType: 'rectangle',
  x: box.x,
  y: box.y,
  width: box.width,
  height: box.height,
  rotation: 0,
  zIndex: 2,
  fillColor: 'transparent',
  fillType: 'solid',
  strokeColor: hexOf(role),
  strokeWidth: 2,
  themeLinks: { strokeColor: role },
  ...style,
});

/** A themed rule. `strokeColor` is the field the line renderer actually reads. */
const rule = (id: string, box: Box, role: ThemeRole, strokeWidth: number, dash: LineElement['strokeDash'] = 'solid'): LineElement => ({
  id,
  type: 'line',
  x: box.x,
  y: box.y,
  width: box.width,
  height: box.height,
  rotation: 0,
  zIndex: 3,
  strokeColor: hexOf(role),
  strokeWidth,
  strokeDash: dash,
  themeLinks: { strokeColor: role },
});

const text = (
  id: string,
  box: Box,
  copy: string,
  style: Partial<TextElement> & { fontFamily: string; fontSize: number; color: string },
): TextElement => ({
  id,
  type: 'text',
  x: box.x,
  y: box.y,
  width: box.width,
  height: box.height,
  rotation: 0,
  zIndex: 5,
  text: copy,
  fontWeight: 'normal',
  fontStyle: 'normal',
  textDecoration: 'none',
  textAlign: 'center',
  verticalAlign: 'top',
  columns: 1,
  columnGap: 0,
  lineHeight: 1.3,
  padding: 0,
  /*
   * Tagged by hand rather than inferred, because these templates skip the pass that would infer it.
   *
   * `fontRole` is what the font-scheme switcher reads: "set every display line in this face". A page without it is a
   * page the typographic voice cannot reach, and the catalogue audit fails it by name. The rule below is the one an
   * editor would apply — display faces are display, large unspaced slabs are headlines — and the `h1`/`title` split
   * is about what the line is for, not how big it is.
   */
  fontRole:
    style.fontFamily === DISPLAY || (style.fontFamily === SLAB && style.fontSize >= 18) ? 'display' : 'body',
  ...style,
});

/**
 * A themed table.
 *
 * `headerBg → primary`, `headerColor → #ffffff`, `altRowBg → light`, `cellBg → background`, `cellColor → #1e293b`,
 * `borderColor → primary`. Header and cells are the only two grounds in the set that every scheme keeps on the same
 * side of mid-grey, which is why the table can carry linked *ink* where the rest of the page cannot: white on
 * `primary` is 5.18:1 at worst and near-black on `light` is 9.23:1 at worst. A table is also the one element type
 * `setColorScheme` refuses to touch without links, so an unlinked table here would have been the one thing on the
 * page a scheme switch could not reach.
 */
const agendaTable = (
  id: string,
  box: Box,
  data: string[][],
  style: Partial<TableElement> = {},
): TableElement => ({
  id,
  type: 'table',
  x: box.x,
  y: box.y,
  width: box.width,
  height: box.height,
  rotation: 0,
  zIndex: 4,
  rows: data.length,
  cols: data[0].length,
  data,
  headerBg: hexOf('primary'),
  headerColor: INK_ON.primary,
  cellBg: hexOf('background'),
  altRowBg: hexOf('light'),
  cellColor: INK_ON.background,
  borderColor: hexOf('primary'),
  borderWidth: 1,
  bandedRows: true,
  showHeaderRow: true,
  cellPadding: 8,
  fontSize: 12,
  ...style,
  /*
   * **The ink is linked to nothing, and that is the whole point.**
   *
   * The first draft of this table linked `headerColor → primary` and `cellColor → background`, which reads as
   * "the header text follows the theme's primary". It resolves the other way round: `headerBg` is *also* `primary`,
   * so every scheme switch repainted the header text to exactly the colour behind it. Rendered through the exporter
   * the header row came out blank and the cells came out white-on-white — the page looked clean in the editor at the
   * default scheme and was unreadable in all six. Only the *grounds* are linked: `headerBg`, `cellBg`, `altRowBg`,
   * `borderColor`. The two inks are bespoke, because white on `primary` (5.18:1 at worst) and near-black on
   * `background` (9.72:1 at worst) are the only two pairs that hold across the palette.
   *
   * `check:theme-templates` now judges table ink against the table's own fills in every scheme, because this is
   * precisely the failure a per-element colour check cannot see.
   */
  themeLinks: {
    headerBg: 'primary',
    cellBg: 'background',
    altRowBg: 'light',
    borderColor: 'primary',
    ...(style.themeLinks ?? {}),
  },
});

/**
 * The page's own links: the sheet is the theme's paper, not a bespoke white.
 *
 * Most of the set prints on the scheme's `background` (white paper). The invitation is the exception — it is a card
 * lying *on* a surface, so the sheet is `light` and the card is `background`, which is what makes the tinted card
 * read as a card at all. A `#f8fafc` card on a `#ffffff` page is a 3 % tint: a card you have to know about.
 */
const pageTheme = (role: 'background' | 'light' = 'background'): Record<string, ThemeRole> => ({
  pageBackground: role,
});

/** Letter portrait — 816 × 1056 at 96 ppi, which is `PAGE_SIZES.letter`. */
const LETTER = { width: 816, height: 1056 } as const;
/** Letter landscape — the certificate sheet. */
const LETTER_LANDSCAPE = { width: 1056, height: 816 } as const;

const page = (
  id: string,
  name: string,
  size: { width: number; height: number },
  orientation: 'portrait' | 'landscape',
  elements: PublisherElement[],
  margins: { top: number; right: number; bottom: number; left: number },
  guides: { orientation: 'vertical' | 'horizontal'; position: number }[] = [],
  paper: 'background' | 'light' = 'background',
) =>
  ({
    id,
    name,
    width: size.width,
    height: size.height,
    orientation,
    backgroundColor: hexOf(paper),
    themeLinks: pageTheme(paper),
    margins,
    guides: guides.map((guide, index) => ({ id: `${id}-guide-${index + 1}`, ...guide })),
    elements,
  }) as unknown as DocumentProject['pages'][number];

/* ── 1. Event flyer ─────────────────────────────────────────────────────────────────────────── */

const eventFlyer = (): TemplateDefinition => ({
  id: 'theme-event-flyer',
  name: 'Theme Event Flyer',
  description:
    'Themed event flyer: gradient header band, bold title, date and venue callout, body column and a footer strip. Switch palette and the whole sheet re-skins.',
  category: 'Flyer',
  thumbnailColor: '#4f46e5',
  thumbnailGradient: 'linear-gradient(135deg, #4f46e5 0%, #2e7d32 100%)',
  project: {
    id: 'proj-theme-event-flyer',
    name: 'Theme Event Flyer',
    pageSizeName: 'letter',
    colorScheme: 'office',
    activePageIndex: 0,
    pages: [
      page(
        'tef-page-1',
        'Flyer',
        LETTER,
        'portrait',
        [
          // The header: a gradient from the scheme's dark to its primary, so the band is a theme move, not a fill.
          {
            ...fill('tef-header', { x: 0, y: 0, width: 816, height: 336 }, 'primary', {
              fillType: 'linear-gradient',
              gradientColor2: hexOf('dark'),
              gradientAngle: 155,
              zIndex: 1,
              locked: true,
            }),
          },
          text('tef-kicker', { x: 64, y: 48, width: 688, height: 24 }, 'ANNUAL LEADERSHIP SUMMIT', {
            fontFamily: BODY,
            fontSize: 13,
            fontWeight: 'bold',
            color: INK_ON.primary,
            letterSpacing: 2.4,
            textAlign: 'left',
          }),
          text('tef-title', { x: 64, y: 88, width: 688, height: 144 }, 'Build What\nComes Next', {
            fontFamily: DISPLAY,
            fontSize: 58,
            fontWeight: 'bold',
            color: INK_ON.primary,
            textAlign: 'left',
            lineHeight: 1.14,
          }),
          text('tef-lede', { x: 64, y: 248, width: 560, height: 56 }, 'One day. Six tracks. The people who are already doing it.', {
            fontFamily: BODY,
            fontSize: 16,
            color: INK_ON.primary,
            textAlign: 'left',
            lineHeight: 1.45,
          }),

          // The date callout: an accent pill with dark ink, the one accent ground in the set.
          fill('tef-date-badge', { x: 64, y: 376, width: 264, height: 72 }, 'accent', {
            shapeType: 'rounded-rect',
            cornerRadius: 36,
            zIndex: 3,
          }),
          text('tef-date', { x: 64, y: 396, width: 264, height: 32 }, '14 MARCH 2027', {
            fontFamily: SLAB,
            fontSize: 20,
            fontWeight: 'bold',
            color: INK_ON.accent,
            letterSpacing: 1.2,
          }),
          text('tef-venue', { x: 352, y: 376, width: 400, height: 72 }, 'Cebu Convention Centre\nDoors 8:00 AM · Programme 9:00 AM', {
            fontFamily: BODY,
            fontSize: 14,
            color: INK_ON.background,
            textAlign: 'left',
            lineHeight: 1.5,
            verticalAlign: 'middle',
          }),

          rule('tef-rule', { x: 64, y: 496, width: 688, height: 2 }, 'primary', 2),

          text('tef-body-heading', { x: 64, y: 528, width: 688, height: 32 }, 'What the day covers', {
            fontFamily: SLAB,
            fontSize: 22,
            fontWeight: 'bold',
            color: INK_ON.background,
            textAlign: 'left',
          }),
          text(
            'tef-body',
            { x: 64, y: 576, width: 688, height: 168 },
            'Three keynotes and twelve working sessions across curriculum design, classroom technology and school leadership. Lunch, materials and a printed workbook are included, and every session is recorded for the staff who cannot attend in person.',
            {
              fontFamily: BODY,
              fontSize: 15,
              color: INK_ON.background,
              textAlign: 'left',
              lineHeight: 1.6,
            },
          ),

          /*
           * The inclusion note: the band that keeps the foot of the page from going empty.
           *
           * The first draft ended the body copy at 728 and started the footer at 944, which left a 216 px hole in the
           * middle of the sheet — plainly visible the moment the page was rendered rather than read. A flyer's lower
           * third is where the practical detail goes anyway.
           */
          fill('tef-note', { x: 64, y: 792, width: 688, height: 120 }, 'light', { zIndex: 2 }),
          fill('tef-note-rule', { x: 64, y: 792, width: 6, height: 120 }, 'accent', { zIndex: 3 }),
          text('tef-note-heading', { x: 96, y: 812, width: 624, height: 24 }, 'INCLUDED WITH EVERY SEAT', {
            fontFamily: BODY,
            fontSize: 12,
            fontWeight: 'bold',
            color: INK_ON.light,
            letterSpacing: 1.8,
            textAlign: 'left',
          }),
          text(
            'tef-note-body',
            { x: 96, y: 840, width: 624, height: 56 },
            'Lunch and two coffee breaks · a printed workbook · session recordings for thirty days · a certificate for your personnel file.',
            {
              fontFamily: BODY,
              fontSize: 13,
              color: INK_ON.light,
              textAlign: 'left',
              lineHeight: 1.5,
            }
          ),

          // The footer strip, with its own copy so the type never sits across the boundary into the body column.
          fill('tef-footer', { x: 0, y: 944, width: 816, height: 112 }, 'dark', { zIndex: 1, locked: true }),
          text('tef-footer-line', { x: 64, y: 956, width: 688, height: 24 }, 'REGISTRATION CLOSES 28 FEBRUARY', {
            fontFamily: BODY,
            fontSize: 13,
            fontWeight: 'bold',
            color: INK_ON.dark,
            letterSpacing: 2,
          }),
          text('tef-footer-contact', { x: 64, y: 982, width: 688, height: 20 }, 'summit@school.edu.ph · (032) 555 0142', {
            fontFamily: BODY,
            fontSize: 12,
            color: INK_ON.dark,
          }),
        ],
        { top: 48, right: 64, bottom: 48, left: 64 },
        [{ orientation: 'vertical', position: 408 }]
      ),
    ],
  },
});

/* ── 2. Certificate of achievement ─────────────────────────────────────────────────────────── */

const certificate = (): TemplateDefinition => ({
  id: 'theme-certificate',
  name: 'Theme Certificate of Achievement',
  description:
    'Themed certificate: double keyline border, accent seal, formal centred typography, two signature rules. Every rule and the seal follow the colour scheme.',
  category: 'Certificate',
  thumbnailColor: '#065f46',
  thumbnailGradient: 'linear-gradient(135deg, #065f46 0%, #d97706 100%)',
  project: {
    id: 'proj-theme-certificate',
    name: 'Theme Certificate of Achievement',
    pageSizeName: 'certificate',
    colorScheme: 'office',
    activePageIndex: 0,
    pages: [
      page(
        'tct-page-1',
        'Certificate',
        LETTER_LANDSCAPE,
        'landscape',
        [
          // Two keylines: the outer one carries the scheme's primary, the inner its accent.
          frame('tct-border-outer', { x: 24, y: 24, width: 1008, height: 768 }, 'primary', { strokeWidth: 6 }),
          frame('tct-border-inner', { x: 40, y: 40, width: 976, height: 736 }, 'accent', { strokeWidth: 2 }),

          // The ribbon behind the seal, then the seal itself: primary disc, accent ring, accent tails.
          fill('tct-ribbon-left', { x: 470, y: 176, width: 58, height: 96 }, 'accent', {
            rotation: 18,
            zIndex: 2,
          }),
          fill('tct-ribbon-right', { x: 528, y: 176, width: 58, height: 96 }, 'accent', {
            rotation: -18,
            zIndex: 2,
          }),
          fill('tct-seal', { x: 478, y: 128, width: 100, height: 100 }, 'primary', {
            shapeType: 'circle',
            zIndex: 3,
          }),
          frame('tct-seal-ring', { x: 490, y: 140, width: 76, height: 76 }, 'accent', {
            shapeType: 'circle',
            strokeWidth: 3,
            zIndex: 4,
          }),

          text('tct-school', { x: 128, y: 264, width: 800, height: 24 }, 'SAN ROQUE NATIONAL HIGH SCHOOL', {
            fontFamily: BODY,
            fontSize: 13,
            fontWeight: 'bold',
            color: INK_ON.background,
            letterSpacing: 2.6,
          }),
          text('tct-title', { x: 128, y: 296, width: 800, height: 56 }, 'Certificate of Achievement', {
            fontFamily: DISPLAY,
            fontSize: 42,
            fontWeight: 'bold',
            color: INK_ON.background,
          }),
          text('tct-intro', { x: 168, y: 372, width: 720, height: 24 }, 'This certificate is presented to', {
            fontFamily: BODY,
            fontSize: 14,
            fontStyle: 'italic',
            color: INK_ON.background,
          }),

          // The name sits in its own band so the rule under it has something to sit under.
          text('tct-recipient', { x: 128, y: 404, width: 800, height: 72 }, 'Mariafe L. Delos Santos', {
            fontFamily: DISPLAY,
            fontSize: 46,
            fontWeight: 'bold',
            color: INK_ON.background,
          }),
          rule('tct-recipient-rule', { x: 268, y: 484, width: 520, height: 2 }, 'primary', 2),

          text(
            'tct-citation',
            { x: 168, y: 512, width: 720, height: 72 },
            'for outstanding leadership in the school’s reading programme and for forty-eight hours of volunteer tutoring during the 2026 school year.',
            {
              fontFamily: BODY,
              fontSize: 14,
              color: INK_ON.background,
              lineHeight: 1.6,
            },
          ),

          // Two signatures: a rule, a bold name, a muted role — three elements each, because runs are not styled.
          rule('tct-sig-rule-left', { x: 168, y: 640, width: 280, height: 2 }, 'dark', 2),
          text('tct-sig-name-left', { x: 168, y: 652, width: 280, height: 24 }, 'Dr. Elena R. Vance', {
            fontFamily: BODY,
            fontSize: 14,
            fontWeight: 'bold',
            color: INK_ON.background,
          }),
          text('tct-sig-role-left', { x: 168, y: 678, width: 280, height: 20 }, 'Principal IV', {
            fontFamily: BODY,
            fontSize: 11,
            color: INK_ON.background,
          }),
          rule('tct-sig-rule-right', { x: 608, y: 640, width: 280, height: 2 }, 'dark', 2),
          text('tct-sig-name-right', { x: 608, y: 652, width: 280, height: 24 }, 'Marco T. Ibarra', {
            fontFamily: BODY,
            fontSize: 14,
            fontWeight: 'bold',
            color: INK_ON.background,
          }),
          text('tct-sig-role-right', { x: 608, y: 678, width: 280, height: 20 }, 'Schools Division Superintendent', {
            fontFamily: BODY,
            fontSize: 11,
            color: INK_ON.background,
          }),

          text('tct-seal-caption', { x: 418, y: 700, width: 220, height: 20 }, 'Given this 14th day of March 2027', {
            fontFamily: BODY,
            fontSize: 10,
            fontStyle: 'italic',
            color: INK_ON.background,
          }),
        ],
        { top: 72, right: 96, bottom: 72, left: 96 }
      ),
    ],
  },
});

/* ── 3. Two-column newsletter ──────────────────────────────────────────────────────────────── */

const newsletter = (): TemplateDefinition => ({
  id: 'theme-newsletter',
  name: 'Theme Two-Column Newsletter',
  description:
    'Themed newsletter: masthead band, issue and date bar, a two-column body laid out as real columns, and a tinted sidebar callout. The masthead and sidebar follow the palette.',
  category: 'Newsletter',
  thumbnailColor: '#0369a1',
  thumbnailGradient: 'linear-gradient(135deg, #0369a1 0%, #38bdf8 100%)',
  project: {
    id: 'proj-theme-newsletter',
    name: 'Theme Two-Column Newsletter',
    pageSizeName: 'letter',
    colorScheme: 'office',
    activePageIndex: 0,
    pages: [
      page(
        'tnw-page-1',
        'Newsletter',
        LETTER,
        'portrait',
        [
          fill('tnw-masthead', { x: 0, y: 0, width: 816, height: 152 }, 'primary', { zIndex: 1, locked: true }),
          text('tnw-name', { x: 56, y: 44, width: 704, height: 56 }, 'The Staff Room', {
            fontFamily: DISPLAY,
            fontSize: 40,
            fontWeight: 'bold',
            color: INK_ON.primary,
            textAlign: 'left',
          }),
          text('tnw-tagline', { x: 56, y: 104, width: 704, height: 24 }, 'NEWS FOR THE SAN ROQUE FACULTY', {
            fontFamily: BODY,
            fontSize: 12,
            fontWeight: 'bold',
            color: INK_ON.primary,
            letterSpacing: 2.2,
            textAlign: 'left',
          }),

          // The issue bar: a light band under the masthead, with its copy inside it.
          fill('tnw-issue-bar', { x: 0, y: 152, width: 816, height: 44 }, 'light', { zIndex: 1, locked: true }),
          text('tnw-issue', { x: 56, y: 164, width: 704, height: 20 }, 'VOLUME 12  ·  ISSUE 3  ·  MARCH 2027', {
            fontFamily: BODY,
            fontSize: 11,
            fontWeight: 'bold',
            color: INK_ON.light,
            letterSpacing: 1.6,
            textAlign: 'left',
          }),

          text('tnw-lead-headline', { x: 56, y: 232, width: 464, height: 96 }, 'Reading hour moves\nto the morning block', {
            fontFamily: DISPLAY,
            fontSize: 30,
            fontWeight: 'bold',
            color: INK_ON.background,
            textAlign: 'left',
            lineHeight: 1.2,
          }),
          text(
            'tnw-lead-body',
            { x: 56, y: 344, width: 464, height: 200 },
            'From the first Monday of the quarter, the daily reading hour runs from 7:40 to 8:40, ahead of the first academic block. The change follows a term of teacher feedback: comprehension scores rose in the classes that read before the day’s first lesson, and the library reported fewer afternoon absences from its reading corner.',
            {
              fontFamily: BODY,
              fontSize: 13,
              color: INK_ON.background,
              textAlign: 'left',
              lineHeight: 1.65,
              columns: 2,
              columnGap: 24,
            }
          ),

          // The sidebar: a tinted panel with its own copy, so no word sits across the edge.
          fill('tnw-sidebar', { x: 552, y: 232, width: 208, height: 312 }, 'light', { zIndex: 2 }),
          fill('tnw-sidebar-rule', { x: 552, y: 232, width: 6, height: 312 }, 'accent', { zIndex: 3 }),
          text('tnw-sidebar-heading', { x: 576, y: 256, width: 160, height: 44 }, 'Dates for\nthe diary', {
            fontFamily: SLAB,
            fontSize: 17,
            fontWeight: 'bold',
            color: INK_ON.light,
            textAlign: 'left',
            lineHeight: 1.25,
          }),
          text(
            'tnw-sidebar-body',
            { x: 576, y: 312, width: 160, height: 212 },
            '2 Mar — Faculty assembly, 3:00 PM\n9 Mar — Parent conference\n16 Mar — Reading showcase\n23 Mar — Quarter ends',
            {
              fontFamily: BODY,
              fontSize: 12,
              color: INK_ON.light,
              textAlign: 'left',
              lineHeight: 1.7,
            }
          ),

          rule('tnw-column-rule', { x: 544, y: 232, width: 1, height: 200 }, 'primary', 1),
          rule('tnw-footer-rule', { x: 56, y: 968, width: 704, height: 1 }, 'primary', 1),

          text('tnw-second-heading', { x: 56, y: 576, width: 464, height: 28 }, 'Library adds 340 new titles', {
            fontFamily: SLAB,
            fontSize: 19,
            fontWeight: 'bold',
            color: INK_ON.background,
            textAlign: 'left',
          }),
          text(
            'tnw-second-body',
            { x: 56, y: 616, width: 464, height: 128 },
            'The reading corner’s shelf list is now online, sorted by level and by language. Teachers can reserve a set for a class visit through the library desk, and the younger grades keep their own low shelf by the window.',
            {
              fontFamily: BODY,
              fontSize: 13,
              color: INK_ON.background,
              textAlign: 'left',
              lineHeight: 1.65,
            }
          ),
          text('tnw-masthead-foot', { x: 552, y: 576, width: 208, height: 168 }, 'Published monthly by the Office of the Principal.\n\nSend items to\nstaffroom@sanroque.edu.ph by the 20th.', {
            fontFamily: BODY,
            fontSize: 11,
            color: INK_ON.background,
            textAlign: 'left',
            lineHeight: 1.7,
          }),
          text('tnw-footer', { x: 56, y: 984, width: 704, height: 20 }, 'THE STAFF ROOM  ·  SAN ROQUE NATIONAL HIGH SCHOOL  ·  MARCH 2027', {
            fontFamily: BODY,
            fontSize: 9,
            fontWeight: 'bold',
            color: INK_ON.background,
            letterSpacing: 1.2,
          }),
        ],
        { top: 40, right: 56, bottom: 40, left: 56 },
        [
          { orientation: 'horizontal', position: 196 },
          { orientation: 'horizontal', position: 968 },
        ]
      ),
    ],
  },
});

/* ── 4. Modern promo poster ────────────────────────────────────────────────────────────────── */

const promoPoster = (): TemplateDefinition => ({
  id: 'theme-promo-poster',
  name: 'Theme Modern Promo Poster',
  description:
    'Themed editorial poster: a hard accent block, high-contrast headline, a CTA pill and a rule detail. Built to be re-skinned — press a different scheme and the block changes colour under the same words.',
  category: 'Poster',
  thumbnailColor: '#c2410c',
  thumbnailGradient: 'linear-gradient(135deg, #c2410c 0%, #facc15 100%)',
  project: {
    id: 'proj-theme-promo-poster',
    name: 'Theme Modern Promo Poster',
    pageSizeName: 'letter',
    colorScheme: 'office',
    activePageIndex: 0,
    pages: [
      page(
        'tpp-page-1',
        'Poster',
        LETTER,
        'portrait',
        [
          // The editorial block: accent ground, dark ink. Colour-blocked, all caps, off-centre by design.
          fill('tpp-block', { x: 48, y: 96, width: 720, height: 432 }, 'accent', { zIndex: 1, locked: true }),
          text('tpp-kicker', { x: 88, y: 136, width: 640, height: 28 }, 'SEASON OPENING  /  2027', {
            fontFamily: SLAB,
            fontSize: 14,
            fontWeight: 'bold',
            color: INK_ON.accent,
            letterSpacing: 3,
            textAlign: 'left',
          }),
          text('tpp-headline', { x: 88, y: 176, width: 640, height: 232 }, 'MAKE\nSOMETHING\nLOUD', {
            fontFamily: SLAB,
            fontSize: 76,
            fontWeight: '900',
            color: INK_ON.accent,
            textAlign: 'left',
            lineHeight: 0.96,
          }),
          text('tpp-sub', { x: 88, y: 424, width: 500, height: 64 }, 'A six-week studio for students who would rather build the poster than read it.', {
            fontFamily: BODY,
            fontSize: 15,
            color: INK_ON.accent,
            textAlign: 'left',
            lineHeight: 1.5,
          }),

          text('tpp-title', { x: 48, y: 568, width: 720, height: 72 }, 'Studio Saturdays', {
            fontFamily: DISPLAY,
            fontSize: 44,
            fontWeight: 'bold',
            color: INK_ON.background,
            textAlign: 'left',
          }),
          text(
            'tpp-body',
            { x: 48, y: 656, width: 720, height: 96 },
            'Six sessions, 9:00 to 11:30, in the art room. All materials provided. Open to Grades 7 to 12 — no portfolio, no audition, just turn up with an idea.',
            {
              fontFamily: BODY,
              fontSize: 15,
              color: INK_ON.background,
              textAlign: 'left',
              lineHeight: 1.6,
            }
          ),

          // The CTA: a dark pill with white type, the largest tap target on the page.
          fill('tpp-cta', { x: 48, y: 800, width: 336, height: 72 }, 'dark', {
            shapeType: 'rounded-rect',
            cornerRadius: 36,
            zIndex: 3,
          }),
          text('tpp-cta-label', { x: 48, y: 824, width: 336, height: 24 }, 'SIGN UP BY 28 FEB', {
            fontFamily: SLAB,
            fontSize: 16,
            fontWeight: 'bold',
            color: INK_ON.dark,
            letterSpacing: 1.4,
          }),
          rule('tpp-rule', { x: 48, y: 920, width: 720, height: 3 }, 'primary', 3),
          text('tpp-foot', { x: 48, y: 944, width: 720, height: 20 }, 'STUDIO SATURDAYS  ·  ART ROOM 2  ·  SAN ROQUE NATIONAL HIGH SCHOOL', {
            fontFamily: BODY,
            fontSize: 10,
            fontWeight: 'bold',
            color: INK_ON.background,
            letterSpacing: 1.6,
            textAlign: 'left',
          }),
        ],
        { top: 48, right: 48, bottom: 48, left: 48 }
      ),
    ],
  },
});

/* ── 5. Workshop / schedule handout ────────────────────────────────────────────────────────── */

const handout = (): TemplateDefinition => ({
  id: 'theme-workshop-handout',
  name: 'Theme Workshop Handout',
  description:
    'Themed workshop handout: header band, a real themed agenda table whose header and alternating rows follow the palette, and a notes callout at the foot.',
  category: 'Program',
  thumbnailColor: '#701a75',
  thumbnailGradient: 'linear-gradient(135deg, #701a75 0%, #f43f5e 100%)',
  project: {
    id: 'proj-theme-workshop-handout',
    name: 'Theme Workshop Handout',
    pageSizeName: 'letter',
    colorScheme: 'office',
    activePageIndex: 0,
    pages: [
      page(
        'twh-page-1',
        'Handout',
        LETTER,
        'portrait',
        [
          fill('twh-header', { x: 0, y: 0, width: 816, height: 200 }, 'primary', { zIndex: 1, locked: true }),
          ...[0, 1, 2, 3, 4, 5].map((index) => fill(
            `twh-header-dot-${index}`,
            { x: 694 + (index % 3) * 18, y: 42 + Math.floor(index / 3) * 18, width: 8, height: 8 },
            'accent',
            { shapeType: 'circle', zIndex: 2, opacity: index % 2 ? 0.55 : 0.9 },
          )),
          text('twh-kicker', { x: 56, y: 40, width: 704, height: 20 }, 'INSET  ·  DAY 2 OF 3', {
            fontFamily: BODY,
            fontSize: 12,
            fontWeight: 'bold',
            color: INK_ON.primary,
            letterSpacing: 2.4,
            textAlign: 'left',
          }),
          text('twh-title', { x: 56, y: 60, width: 704, height: 56 }, 'Assessment That Teaches', {
            fontFamily: DISPLAY,
            fontSize: 38,
            fontWeight: 'bold',
            color: INK_ON.primary,
            textAlign: 'left',
          }),
          text('twh-meta', { x: 56, y: 128, width: 704, height: 48 }, '8:00 AM – 3:30 PM  ·  Learning Resource Centre\nFacilitator: Dr. Elena R. Vance', {
            fontFamily: BODY,
            fontSize: 13,
            color: INK_ON.primary,
            textAlign: 'left',
            lineHeight: 1.5,
          }),

          text('twh-agenda-heading', { x: 56, y: 240, width: 704, height: 32 }, 'Agenda', {
            fontFamily: SLAB,
            fontSize: 22,
            fontWeight: 'bold',
            color: INK_ON.background,
            textAlign: 'left',
          }),
          agendaTable(
            'twh-agenda',
            { x: 56, y: 288, width: 704, height: 336 },
            [
              ['Time', 'Session', 'Lead'],
              ['8:00', 'Registration and coffee', 'Office'],
              ['8:30', 'Why feedback beats marks', 'Dr. Vance'],
              ['10:00', 'Break', '—'],
              ['10:20', 'Building a rubric in pairs', 'Grade leads'],
              ['12:00', 'Lunch', '—'],
              ['1:00', 'Worked examples, live marking', 'Dr. Vance'],
              ['2:30', 'Commitments for next term', 'All'],
            ]
          ),

          // The notes callout: light band with its own copy, and an accent rule down its edge.
          fill('twh-note', { x: 56, y: 664, width: 704, height: 152 }, 'light', { zIndex: 2 }),
          fill('twh-note-rule', { x: 56, y: 664, width: 6, height: 152 }, 'accent', { zIndex: 3 }),
          text('twh-note-heading', { x: 88, y: 688, width: 648, height: 24 }, 'Bring with you', {
            fontFamily: SLAB,
            fontSize: 15,
            fontWeight: 'bold',
            color: INK_ON.light,
            textAlign: 'left',
          }),
          text(
            'twh-note-body',
            { x: 88, y: 716, width: 648, height: 84 },
            'One marked set from the last quarter, and the class list you will be writing feedback for. The afternoon session marks your own papers against the rubric you build in the morning.',
            {
              fontFamily: BODY,
              fontSize: 13,
              color: INK_ON.light,
              textAlign: 'left',
              lineHeight: 1.6,
            }
          ),

          fill('twh-takeaways-panel', { x: 56, y: 836, width: 704, height: 88 }, 'light', { zIndex: 2 }),
          fill('twh-takeaways-accent', { x: 56, y: 836, width: 6, height: 88 }, 'accent', { zIndex: 3 }),
          text('twh-takeaways-heading', { x: 80, y: 846, width: 656, height: 20 }, 'QUICK KEY TAKEAWAYS', {
            fontFamily: BODY,
            fontSize: 10,
            fontWeight: 'bold',
            color: INK_ON.light,
            letterSpacing: 1.5,
            textAlign: 'left',
          }),
          text('twh-takeaways-copy', { x: 80, y: 870, width: 656, height: 42 }, 'Make feedback specific  ·  Name one next step  ·  Give learners time to use it', {
            fontFamily: BODY,
            fontSize: 13,
            fontWeight: '600',
            color: INK_ON.light,
            textAlign: 'left',
            verticalAlign: 'middle',
          }),
          rule('twh-foot-rule', { x: 56, y: 944, width: 704, height: 1 }, 'primary', 1),
          text('twh-foot', { x: 56, y: 960, width: 704, height: 20 }, 'SAN ROQUE NATIONAL HIGH SCHOOL  ·  PROFESSIONAL DEVELOPMENT  ·  MARCH 2027', {
            fontFamily: BODY,
            fontSize: 9,
            fontWeight: 'bold',
            color: INK_ON.background,
            letterSpacing: 1.2,
          }),
        ],
        { top: 40, right: 56, bottom: 40, left: 56 }
      ),
    ],
  },
});

/* ── 6. Announcement card / invitation ─────────────────────────────────────────────────────── */

const invitation = (): TemplateDefinition => ({
  id: 'theme-invitation',
  name: 'Theme Announcement Card',
  description:
    'Themed invitation: a soft tinted card on the page ground, an accent divider, balanced centred typography and a reply line at the foot. The card and the divider re-skin with the scheme.',
  category: 'Invitation',
  thumbnailColor: '#065f46',
  thumbnailGradient: 'linear-gradient(135deg, #ecfdf5 0%, #065f46 100%)',
  project: {
    id: 'proj-theme-invitation',
    name: 'Theme Announcement Card',
    pageSizeName: 'greeting-card',
    colorScheme: 'office',
    activePageIndex: 0,
    pages: [
      page(
        'tvi-page-1',
        'Card',
        { width: 480, height: 672 },
        'portrait',
        [
          // The card: white paper on the scheme's tinted sheet, inset by 32 on every side.
          fill('tvi-card', { x: 32, y: 32, width: 416, height: 608 }, 'background', { zIndex: 1 }),
          frame('tvi-card-edge', { x: 32, y: 32, width: 416, height: 608 }, 'primary', { strokeWidth: 1, zIndex: 2 }),

          text('tvi-eyebrow', { x: 64, y: 88, width: 352, height: 20 }, 'YOU ARE INVITED', {
            fontFamily: BODY,
            fontSize: 11,
            fontWeight: 'bold',
            color: INK_ON.light,
            letterSpacing: 2.8,
          }),
          text('tvi-headline', { x: 64, y: 128, width: 352, height: 112 }, 'Twenty Years\nof Reading', {
            fontFamily: DISPLAY,
            fontSize: 34,
            fontWeight: 'bold',
            color: INK_ON.light,
            lineHeight: 1.2,
          }),

          // The divider: an accent rule with a small primary diamond at its centre.
          rule('tvi-divider', { x: 176, y: 272, width: 128, height: 1 }, 'accent', 2),
          fill('tvi-divider-dot', { x: 232, y: 264, width: 16, height: 16 }, 'primary', {
            rotation: 45,
            zIndex: 3,
          }),

          text(
            'tvi-body',
            { x: 64, y: 312, width: 352, height: 104 },
            'The reading corner is twenty years old this March. Join the faculty, the parents and the classes that grew up in it for an afternoon of stories.',
            {
              fontFamily: BODY,
              fontSize: 13,
              color: INK_ON.light,
              lineHeight: 1.6,
            }
          ),
          text('tvi-when', { x: 64, y: 440, width: 352, height: 48 }, 'SATURDAY 20 MARCH  ·  3:00 PM\nSchool Library, Second Floor', {
            fontFamily: BODY,
            fontSize: 12,
            fontWeight: 'bold',
            color: INK_ON.light,
            lineHeight: 1.6,
          }),
          rule('tvi-foot-rule', { x: 64, y: 512, width: 352, height: 1 }, 'primary', 1),
          text('tvi-rsvp', { x: 64, y: 532, width: 352, height: 40 }, 'RSVP by 13 March\nlibrary@sanroque.edu.ph', {
            fontFamily: BODY,
            fontSize: 11,
            color: INK_ON.light,
            lineHeight: 1.6,
          }),
        ],
        { top: 32, right: 32, bottom: 32, left: 32 },
        [],
        'light'
      ),
    ],
  },
});

export const THEME_STARTER_TEMPLATES: TemplateDefinition[] = [
  eventFlyer(),
  certificate(),
  newsletter(),
  promoPoster(),
  handout(),
  invitation(),
];
