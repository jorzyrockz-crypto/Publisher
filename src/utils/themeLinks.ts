/**
 * Theme links: which colours belong to the document's colour scheme, and which are bespoke.
 *
 * The editor stores raw hex on every element — `ShapeElement.fillColor`, `page.backgroundPattern.color` — and it
 * gained a colour-scheme switch before it had any way to say "this hex *is* the scheme's primary". So switching
 * schemes had to guess: `setColorScheme` built a pool of every scheme's primary/secondary/accent/light and rewrote
 * any element whose hex appeared in it. A hand-picked `#f59e0b` that happened to be another palette's accent was
 * silently hijacked; a table's own `TABLE_THEMES` colours were overwritten outright; the page ground and the
 * pattern ink were never reached at all.
 *
 * `themeLinks` replaces the guess with a recorded decision. It is a map from a field name on the element — or on
 * the page — to the scheme role that field is following:
 *
 *     { fillColor: 'primary', strokeColor: 'accent' }
 *
 * A field in the map is *themed*: a scheme switch rewrites it to the new role's colour. A field not in the map is
 * *bespoke*: its hex is the user's, and no switch will ever touch it. The hex is always stored, so the renderers,
 * the exporter and every reader that predates this feature keep working on plain strings — the link is extra
 * information, not a replacement.
 *
 * **Nothing prompts.** The rule is one sentence and it is the same everywhere: *picking from the Theme group links
 * the field; picking anything else unlinks it.* That covers the Smart Colour panel's theme swatches, a themed
 * Quick style, "Match theme" on a page, and a table preset — the last two clear the links as a side effect of
 * writing their own colours.
 */

/** The roles a colour can follow. The four the schemes define in full, plus the two surfaces. */
export type ThemeRole = 'primary' | 'secondary' | 'accent' | 'dark' | 'light' | 'background';

export const THEME_ROLES: ThemeRole[] = ['primary', 'secondary', 'accent', 'dark', 'light', 'background'];

/**
 * The fields a link may name, and what each is on.
 *
 * Kept as data so a typo in a link is a failed gate rather than a field that never updates: `check:theme` reads
 * this list against the element types and the page.
 */
export const THEME_FIELDS = [
  // ShapeElement
  'fillColor',
  'gradientColor2',
  'strokeColor',
  'patternColor',
  'patternBgColor',
  'patternBgColor2',
  'labelColor',
  'glowColor',
  // TextElement
  'color',
  'backgroundColor',
  'borderColor',
  // TableElement
  'headerBg',
  'headerColor',
  'cellBg',
  'altRowBg',
  'cellColor',
  // LineElement / AccentElement
  'accentColor',
  'secondaryColor',
  // Page
  'pageBackground',
  'gradientColor1',
  'gradientColor2',
] as const;

export type ThemeField = (typeof THEME_FIELDS)[number];

/** A field → role map. Sparse: only the fields that are following the theme appear. */
export type ThemeLinks = Partial<Record<ThemeField, ThemeRole>>;

/**
 * The page's own links.
 *
 * `gradientColor2` is shared with `ShapeElement`, which is deliberate — it is the same idea in the same shape, and
 * a link is always read against the thing it sits on. The two page-only fields are spelled apart because a page
 * has no `backgroundColor` to confuse with a text box's `backgroundColor`.
 */
export type PageThemeLinks = Pick<ThemeLinks, 'pageBackground' | 'gradientColor1' | 'gradientColor2' | 'patternColor'>;

/** Adds one link and returns a new map — never mutates. An absent role removes the link instead. */
export const withLink = (links: ThemeLinks | undefined, field: ThemeField, role: ThemeRole | undefined): ThemeLinks => {
  const next: ThemeLinks = { ...(links ?? {}) };
  if (role) next[field] = role;
  else delete next[field];
  return next;
};

/** Removes a link. Provided so the "bespoke" path reads as clearly as the "themed" one at every call site. */
export const withoutLink = (links: ThemeLinks | undefined, field: ThemeField): ThemeLinks =>
  withLink(links, field, undefined);

/** The role a field follows, if any. */
export const roleOf = (links: ThemeLinks | undefined, field: ThemeField): ThemeRole | undefined =>
  links ? links[field] : undefined;

/**
 * Applies a scheme to an element's fields, following only the links.
 *
 * Pure: element in, patch out. The caller commits it, so a scheme switch is still one undo step. Returns an empty
 * object when nothing is linked, which is how a document with no links is left exactly as it was.
 */
export const themedFieldPatch = <T extends Record<string, unknown>>(
  hexOf: (role: ThemeRole) => string,
  links: ThemeLinks | undefined,
  fields: readonly ThemeField[]
): Partial<Record<ThemeField, string>> => {
  const patch: Partial<Record<ThemeField, string>> = {};
  if (!links) return patch;
  for (const field of fields) {
    const role = links[field];
    if (role) patch[field] = hexOf(role);
  }
  return patch;
};
