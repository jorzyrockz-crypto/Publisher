import { TEMPLATES, TemplateCategory, TemplateDefinition } from '../../constants/templates';
import { PAGE_SIZES } from '../../constants/pageSizes';

/**
 * The vocabulary the Home gallery filters with.
 *
 * The old gallery printed one wrapping block of fourteen category pills and grouped its results
 * into fourteen sections underneath. Two shapes of the same taxonomy, both of which pushed the
 * artwork below the fold. Here the groups are the *filter bar* — a single scrollable row — and the
 * results are one flat grid, which is the shape a gallery wants: the pictures are the content, and
 * the taxonomy is a control.
 */

export interface TemplateGroup {
  categories: TemplateCategory[];
  /** Only where the chip's wording is not simply the category, pluralised. */
  label?: string;
}

/** A chip's wording: the group's own name, else its category pluralised. */
export const groupLabel = ({ label, categories: [first] }: TemplateGroup) => label ?? `${first}s`;

/**
 * The filter bar, in the order a school reaches for things.
 *
 * Two rules decide a position:
 *
 *   · **Asked for by a date, every term, at every level** — certificates (a card per quarter, per section),
 *     recognition and graduation programs, reading-corner signage, and the posters and flyers that go up around
 *     campus. The Tarpapel Posters group now holds ten refreshed school designs plus the retained Dive Into Reading banner.
 *   · Then **also every term, but on a calendar rather than a deadline** — the term report, newsletters to
 *     parents, collages and photo recaps, cards and invitations, calendars, social posts.
 *
 * The commercial categories sit below those rather than being removed — a school is one of many users, and no
 * catalogue entry should become unreachable. "Blank" stays last, as the exit.
 */
export const TEMPLATE_GROUPS: TemplateGroup[] = [
  { categories: ['Certificate'] },
  { categories: ['Program'] },
  ...(TEMPLATES.some((template) => template.category === 'Tarpapel')
    ? [{ categories: ['Tarpapel'] as TemplateCategory[], label: 'Tarpapel Posters' }]
    : []),
  { categories: ['Champs Reading'], label: 'Reading Corner' },
  { categories: ['Poster', 'Flyer'], label: 'Posters & Flyers' },
  { categories: ['Cover Document', 'Narrative Report'], label: 'Reports & Covers' },
  { categories: ['Newsletter', 'Email'], label: 'Newsletters' },
  { categories: ['Collage'] },
  { categories: ['Card', 'Invitation', 'Postcard'], label: 'Cards & Invitations' },
  { categories: ['Calendar'] },
  { categories: ['Social Media'], label: 'Social Media' },
  { categories: ['Presentation'] },
  { categories: ['Brochure'] },
  { categories: ['Menu'] },
  { categories: ['Resume'] },
  { categories: ['Business Card'] },
  { categories: ['Hero Banner', 'Logo'], label: 'Web & Branding' },
  { categories: ['Blank'], label: 'Blank' },
];

export type FormatFilter = 'all' | 'portrait' | 'landscape' | 'tiled';

export const FORMAT_FILTERS: { id: FormatFilter; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'portrait', label: 'Portrait' },
  { id: 'landscape', label: 'Landscape' },
  ...(TEMPLATES.some((template) => template.category === 'Tarpapel')
    ? [{ id: 'tiled' as const, label: 'Tiled' }]
    : []),
];

export type TemplateFormat = 'portrait' | 'landscape' | 'tiled';

/**
 * Portrait / landscape / tiled.
 *
 * "Tiled" is not a shape, it is a job: a tarpapel is one poster printed across a grid of sheets, so
 * it is grouped by what it *is* rather than by the proportions it happens to have. Everything else
 * is simply which way up it is.
 */
export function templateFormat(tpl: TemplateDefinition): TemplateFormat {
  if (tpl.category === 'Tarpapel') return 'tiled';
  const page = tpl.project.pages[0];
  if (!page) return 'portrait';
  return page.width > page.height ? 'landscape' : 'portrait';
}

const SHORT_SIZE: Record<string, string> = {
  letter: 'Letter',
  a4: 'A4',
  'a4-landscape': 'A4 landscape',
  tabloid: 'Tabloid',
  a3: 'A3',
  trifold: 'Trifold',
  flyer: 'Flyer',
  poster: 'Poster',
  'hero-banner': 'Web banner',
  'brand-logo': 'Logo',
  certificate: 'Certificate',
  slideshow: '16:9 slideshow',
  logo: 'Logo',
  'business-card': 'Business card',
  postcard: 'Postcard',
  'greeting-card': 'Greeting card',
  'ig-post': 'Square post',
  'ig-story': 'Story',
  'yt-thumb': 'YouTube',
  'fb-cover': 'Facebook cover',
  'linkedin-banner': 'LinkedIn banner',
};

/**
 * The badge on a card's preview: the sheet the design prints on.
 *
 * Named sizes read as names ("A4", "Tabloid"), then the category, and only then the measurements, so
 * a template with a bespoke page still says what it is instead of showing nothing.
 */
export function templateSizeLabel(tpl: TemplateDefinition): string {
  const page = tpl.project.pages[0];
  if (!page) return 'Untitled';
  if (tpl.category === 'Tarpapel') {
    // Templates that name their grid get it; the rest are generic tarpapels.
    const named = /(\d)\s*[×x]\s*(\d)\s*tarpapel/i.exec(tpl.name);
    return named ? `${named[1]}×${named[2]} Tarpapel` : 'Tarpapel';
  }
  // Name first, then kind, then measurement. A certificate is a 1056 × 816 sheet, and 1056 × 816 is
  // also letter landscape and also a trifold, so a dimensions-first lookup labelled every
  // certificate in the gallery "Trifold" — the measurement was right and the answer was wrong.
  const named = SHORT_SIZE[tpl.project.pageSizeName] ?? SHORT_SIZE[tpl.category.toLowerCase()];
  if (named) return named;
  const bySize = PAGE_SIZES.find((s) => s.width === page.width && s.height === page.height);
  if (bySize && SHORT_SIZE[bySize.name]) return SHORT_SIZE[bySize.name];
  return `${Math.round(page.width)} × ${Math.round(page.height)}`;
}

/** The muted line under a card's title: what it is and how long it is. */
export function templateSubtitle(tpl: TemplateDefinition): string {
  const pages = tpl.project.pages.length;
  return `${tpl.category} · ${pages} page${pages === 1 ? '' : 's'}`;
}

/** The group a template is filed under, for search and for the chip that filters it. */
export function templateGroupLabel(tpl: TemplateDefinition): string {
  const group = TEMPLATE_GROUPS.find((g) => g.categories.includes(tpl.category));
  return group ? groupLabel(group) : tpl.category;
}

/**
 * Live search.
 *
 * Matched against the words a user would actually type: the template's name, its category, its
 * group ("reading corner" is a group, not a category), its description, and the sheet it prints
 * on ("a4", "tarpapel", "square"). Every word has to appear somewhere, in any order, so
 * "reading a4" still finds the A4 reading signs.
 */
export function matchesSearch(tpl: TemplateDefinition, query: string): boolean {
  const terms = query.toLowerCase().split(/\s+/).filter(Boolean);
  if (terms.length === 0) return true;
  const haystack = [
    tpl.name,
    tpl.category,
    templateGroupLabel(tpl),
    tpl.description,
    templateSizeLabel(tpl),
    tpl.project.pageSizeName,
  ]
    .join(' ')
    .toLowerCase();
  return terms.every((term) => haystack.includes(term));
}

export interface TemplateFilterState {
  group: string;
  format: FormatFilter;
  query: string;
}

/** Everything, filtered as little as the user asked for. Order is the catalogue's. */
export function filterTemplates(state: TemplateFilterState): TemplateDefinition[] {
  const group = TEMPLATE_GROUPS.find((g) => groupLabel(g) === state.group);
  return TEMPLATES.filter(
    (tpl) =>
      (!group || group.categories.includes(tpl.category)) &&
      (state.format === 'all' || templateFormat(tpl) === state.format) &&
      matchesSearch(tpl, state.query)
  );
}

/**
 * The taste of the library Home prints before "Browse all".
 *
 * The catalogue's head is certificates — 23 of them, because a school asks for more of those than anything else.
 * Printed straight through, the first screen is a wall of them. Spreading two per category puts every kind of
 * school work in front of a teacher without a press, and leaves the rest one press away.
 */
export const featuredTemplates = (limit: number): TemplateDefinition[] => {
  const seen: Record<string, number> = {};
  return TEMPLATES.filter((tpl) => (seen[tpl.category] = (seen[tpl.category] ?? 0) + 1) < 3).slice(0, limit);
};

/** How many templates each group holds, so a chip can say so without counting on every render. */
export const GROUP_COUNTS: Record<string, number> = TEMPLATE_GROUPS.reduce(
  (acc, group) => {
    acc[groupLabel(group)] = TEMPLATES.filter((t) => group.categories.includes(t.category)).length;
    return acc;
  },
  { All: TEMPLATES.length } as Record<string, number>
);
