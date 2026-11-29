import { fitTextToBox } from './designBlueprints';
import { CUSTOM_FONT_SCHEME_ID } from '../constants/fontSchemes';
import type {
  DocumentProject,
  FontRole,
  FontScheme,
  PublisherElement,
  TextElement,
} from '../types/publisher';

/**
 * Restyling a document's type by *job* rather than by box.
 *
 * `setColorScheme` works because colour has three slots and every element names one of them. Type does not:
 * a certificate has an Old English heading, a script recipient name, a serif title, body paragraphs and
 * caption-sized fine print, and nothing in the model said which was which. This module supplies the missing
 * half — a role per text element, inferred from what the element already is — and then two operations that
 * are only possible once roles exist:
 *
 *   · **a scheme** — four families, applied to every role at once, across the page or the document;
 *   · **universal restyle** — "make every title look like this one", which is what a person means when they
 *     have finally got one heading right.
 *
 * Two rules run through both:
 *
 *   1. **`fixed` is a promise.** Old English DepEd headers and anything locked are never touched unless the
 *      caller asks for fixed elements by name. A scheme that silently rewrote the school's name in a
 *      different face would be the last time anyone used it.
 *   2. **Type is refitted, not trusted.** A wider face in the same box clips. Every element this module
 *      changes goes through `fitTextToBox` — the same estimator the blueprints use — so the size only ever
 *      comes down, and only as far as it must.
 *
 * `docs/font-schemes-plan.md`.
 */

/** Faces that are doing a script's job by name, whatever their size says. */
export const SCRIPT_FACES = [
  'Kaushan Script',
  'Dancing Script',
  'Pacifico',
  'Lobster',
  'Baloo 2',
  'Patrick Hand',
];

/** The Old English face the DepEd certificates are titled in. Never restyled by accident. */
export const FIXED_FACE = 'UnifrakturMaguntia';

/** The type floor and ceiling a scheme may scale into. */
export const MIN_TYPE_SIZE = 8;
export const MAX_TYPE_SIZE = 160;

export const ROLE_LABEL: Record<FontRole, string> = {
  display: 'Display',
  script: 'Script',
  body: 'Body',
  meta: 'Meta',
  fixed: 'Fixed',
};

export const ROLE_HINT: Record<FontRole, string> = {
  display: 'Titles and headings',
  script: 'Names and script headlines',
  body: 'Paragraphs',
  meta: 'Captions and small print',
  fixed: 'DepEd headers, locked text — left alone',
};

const clampSize = (size: number): number =>
  Math.max(MIN_TYPE_SIZE, Math.min(MAX_TYPE_SIZE, Math.round(size)));

/**
 * What job is this text doing?
 *
 * An explicit `fontRole` always wins — that is what the field is for, and it is how a person corrects a
 * guess. Otherwise: the fixed face and locked text are fixed; a style tag settles the common cases; and the
 * rest is read off the element's own properties (a script face at headline size, a word-art block, caption
 * size with letter-spacing, everything else body).
 */
export function inferFontRole(el: TextElement): FontRole {
  if (el.fontRole) return el.fontRole;
  if (el.fontFamily === FIXED_FACE || el.locked) return 'fixed';

  const tag = el.textStyleId;
  if (tag === 'title' || tag === 'h1' || tag === 'h2' || tag === 'h3') return 'display';
  if (tag === 'caption') return 'meta';
  if (tag === 'body' || tag === 'quote') return 'body';

  if (SCRIPT_FACES.includes(el.fontFamily) && el.fontSize >= 28) return 'script';
  if (el.isWordArt || el.fontSize >= 26) return 'display';
  if (el.fontSize <= 12 && (el.letterSpacing ?? 0) >= 1) return 'meta';
  return 'body';
}

/** The family a scheme gives a role. A fixed element only reaches this when the caller opted in. */
export function familyForRole(scheme: FontScheme, role: FontRole): string {
  if (role === 'fixed') return scheme.display;
  return scheme[role];
}

/** Every family a scheme needs on the page — what the context loads before committing. */
export function schemeFamilies(scheme: FontScheme): string[] {
  return Array.from(new Set([scheme.display, scheme.script, scheme.body, scheme.meta]));
}

/** The width a column of text actually has, which is what the fitter must be measured against. */
function columnWidth(el: TextElement): number {
  const columns = Math.max(1, el.columns ?? 1);
  const gaps = (columns - 1) * (el.columnGap ?? 0);
  return Math.max(8, (el.width - el.padding * 2 - gaps) / columns);
}

/**
 * The largest size ≤ `size` at which the text still fits its box in `family` — never larger than it is now,
 * because a font swap is not an invitation to grow a heading into its neighbour.
 */
export function fittedSize(el: TextElement, family: string, size: number): number {
  const boxW = columnWidth(el);
  const boxH = Math.max(8, el.height - el.padding * 2);
  const start = clampSize(size);
  const { fontSize } = fitTextToBox(
    el.text,
    family,
    el.fontWeight,
    start,
    MIN_TYPE_SIZE,
    boxW,
    boxH,
    el.lineHeight,
    el.letterSpacing ?? 0
  );
  return Math.max(MIN_TYPE_SIZE, Math.min(start, Math.round(fontSize)));
}

export interface FontSchemeOptions {
  /** `all` (default, matching `setColorScheme`) or just the page being looked at. */
  scope?: 'all' | 'active';
  /** Restyle `fixed` (Old English / locked-by-role) elements too. Off by default, on purpose. */
  includeFixed?: boolean;
  /** Multiply every size before refitting, clamped to 8–160. */
  scaleFactor?: number;
}

function restyleForScheme(
  el: TextElement,
  scheme: FontScheme,
  includeFixed: boolean,
  scaleFactor?: number
): TextElement {
  // Locked is locked: not a role question, a permission one.
  if (el.locked) return el;
  const role = inferFontRole(el);
  if (role === 'fixed' && !includeFixed) return el;

  const family = familyForRole(scheme, role);
  const scaled = scaleFactor ? clampSize(el.fontSize * scaleFactor) : el.fontSize;
  const fontSize = fittedSize(el, family, scaled);
  if (family === el.fontFamily && fontSize === el.fontSize) return el;
  return { ...el, fontFamily: family, fontSize };
}

const mapElements = (
  elements: PublisherElement[],
  mapper: (el: PublisherElement) => PublisherElement
): PublisherElement[] => elements.map(mapper);

/** Apply a whole typographic voice, page-wide or document-wide. Returns a new project. */
export function applyFontSchemeToProject(
  project: DocumentProject,
  scheme: FontScheme,
  options: FontSchemeOptions = {}
): DocumentProject {
  const { scope = 'all', includeFixed = false, scaleFactor } = options;
  const restyle = (el: PublisherElement): PublisherElement =>
    el.type === 'text' ? restyleForScheme(el, scheme, includeFixed, scaleFactor) : el;

  const pages = project.pages.map((pg, idx) =>
    scope === 'active' && idx !== project.activePageIndex
      ? pg
      : { ...pg, elements: mapElements(pg.elements, restyle) }
  );

  // Masters carry the chrome that repeats on every page, so a document-wide scheme has to reach them;
  // a page-scoped one must not, or "just this page" would quietly rewrite every page's header.
  const masterPage =
    project.masterPage && scope === 'all'
      ? { ...project.masterPage, elements: mapElements(project.masterPage.elements, restyle) }
      : project.masterPage;

  const masterPages =
    project.masterPages && scope === 'all'
      ? project.masterPages.map((master) => ({
          ...master,
          elements: mapElements(master.elements, restyle),
        }))
      : project.masterPages;

  return {
    ...project,
    pages,
    masterPage,
    masterPages,
    fontScheme: scheme.id,
    customFontScheme: scheme.id === CUSTOM_FONT_SCHEME_ID ? scheme : undefined,
  };
}

export interface TextStyleOptions {
  mode: 'font-only' | 'full-style';
  scope: 'active' | 'all';
}

/**
 * "Make every box doing this job look like this one."
 *
 * The source element's role decides the targets: change a script name and every script name follows, change
 * a title and every title follows. `font-only` keeps each box's weight, colour and spacing; `full-style`
 * copies the whole face. Colour is skipped on word art, whose fill is the artwork.
 */
export function applyTextStyleUniversally(
  project: DocumentProject,
  sourceEl: TextElement,
  options: TextStyleOptions
): DocumentProject {
  const { mode, scope } = options;
  const targetRole = inferFontRole(sourceEl);
  const targets = (elements: PublisherElement[]): PublisherElement[] =>
    elements.map((el) => {
      if (el.type !== 'text' || el.locked) return el;
      if (inferFontRole(el) !== targetRole) return el;

      const next: TextElement = { ...el, fontFamily: sourceEl.fontFamily };
      if (mode === 'full-style') {
        next.fontWeight = sourceEl.fontWeight;
        next.fontStyle = sourceEl.fontStyle;
        next.letterSpacing = sourceEl.letterSpacing;
        next.lineHeight = sourceEl.lineHeight;
        // Word art's colour is its paint, not a type setting.
        if (!el.isWordArt) next.color = sourceEl.color;
      }
      next.fontSize = fittedSize(next, next.fontFamily, el.fontSize);
      return next;
    });

  const pages = project.pages.map((pg, idx) =>
    scope === 'active' && idx !== project.activePageIndex ? pg : { ...pg, elements: targets(pg.elements) }
  );

  // Same rule as a scheme: a page-scoped restyle stays on its page, masters included in nothing.
  const touchesMasters = scope === 'all';
  return {
    ...project,
    pages,
    masterPage:
      touchesMasters && project.masterPage
        ? { ...project.masterPage, elements: targets(project.masterPage.elements) }
        : project.masterPage,
    masterPages: touchesMasters
      ? project.masterPages?.map((master) => ({ ...master, elements: targets(master.elements) }))
      : project.masterPages,
  };
}
