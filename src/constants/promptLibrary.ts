import type { AIArtStyle, AICreationType } from '../utils/aiImageGenerator';

/**
 * The curated prompt library — the ideas a teacher actually needs, written for print.
 *
 * This is data, not copy generated from the catalogue: every entry is a sentence a teacher could paste into
 * Puter or their own assistant and get something they can drop straight onto a page. The print cues are the
 * reason these exist rather than the generic presets in `aiImageGenerator`: a clipart ornament needs its own
 * white background so the background remover can lift it cleanly, and a backdrop needs negative space where
 * the headline will sit. A prompt without those clauses produces a picture that looks fine in the dialog and
 * fights the layout once it is on the sheet.
 *
 * `creationType` and `artStyle` are optional on purpose. Where a prompt implies a mode — a sticker, an emblem,
 * a backdrop — the card sets them, because choosing a sticker prompt and leaving the studio generating a
 * photograph is a mismatch the teacher should not have to notice. Where it does not, they are left alone so a
 * teacher who has already dialled in a style keeps it.
 */

export type PromptCategory = 'teachers' | 'certificates' | 'events' | 'office' | 'stickers';

export interface PromptLibraryEntry {
  /** Stable id — also the React key and the clipboard-dedupe key. */
  id: string;
  category: PromptCategory;
  title: string;
  /** The string that lands in the prompt box. */
  prompt: string;
  /** Extra words the search matches, beyond the title and prompt text. */
  keywords: string[];
  /** Set only when the prompt only makes sense in that mode. */
  creationType?: AICreationType;
  artStyle?: AIArtStyle;
}

export const PROMPT_CATEGORIES: { id: PromptCategory | 'all'; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'teachers', label: 'Teachers' },
  { id: 'certificates', label: 'Certificates' },
  { id: 'events', label: 'Events' },
  { id: 'office', label: 'Office' },
  { id: 'stickers', label: 'Stickers' },
];

export const PROMPT_LIBRARY: PromptLibraryEntry[] = [
  /* ── Teachers ──────────────────────────────────────────────────────────────────────── */
  {
    id: 'reading-corner-watercolor',
    category: 'teachers',
    title: 'Reading corner watercolor illustration',
    prompt:
      'Soft watercolor illustration of a cosy classroom reading corner: a low bookshelf, a bean bag, an open picture book and a small potted plant, warm pastel washes on textured cotton paper, generous empty space around the furniture, isolated on a clean white background for classroom poster use, no text, no lettering',
    keywords: ['reading corner', 'library', 'bookshelf', 'watercolor', 'classroom', 'pastel', 'literacy'],
    creationType: 'clipart',
    artStyle: 'watercolor',
  },
  {
    id: 'science-experiment-flat-vector',
    category: 'teachers',
    title: 'Elementary science experiment flat vector',
    prompt:
      'Flat vector illustration of a simple elementary science experiment: a beaker, a test tube rack, safety goggles and a magnet on a pale blue field, bold clean outlines, friendly rounded shapes, flat colour with no gradients, centred composition with even margins, isolated on pure white for a science fair poster, no text',
    keywords: ['science', 'experiment', 'beaker', 'stem', 'laboratory', 'flat vector', 'science fair'],
    creationType: 'clipart',
    artStyle: 'minimal-vector',
  },
  {
    id: 'teacher-at-whiteboard',
    category: 'teachers',
    title: 'Friendly teacher at the whiteboard',
    prompt:
      'Friendly teacher standing beside a whiteboard, holding a marker and smiling at the class, warm natural light from a window, clean modern classroom in the background, the whiteboard left deliberately blank so text can be laid over it, balanced composition with room above the head, photographic realism',
    keywords: ['teacher', 'whiteboard', 'classroom', 'lesson', 'faculty', 'portrait', 'welcome'],
    creationType: 'photo',
    artStyle: 'photorealistic',
  },
  {
    id: 'classroom-supplies-border',
    category: 'teachers',
    title: 'Colorful classroom supplies border',
    prompt:
      'Decorative border of colourful classroom supplies — crayons, rulers, coloured pencils, paper clips, an eraser and a small pair of scissors — arranged as an even frame around a completely empty white centre, flat vector style with bold outlines, uniform spacing, the inner area left entirely blank for text, no lettering',
    keywords: ['border', 'frame', 'supplies', 'crayons', 'stationery', 'worksheet', 'newsletter', 'flat vector'],
    creationType: 'clipart',
    artStyle: 'minimal-vector',
  },
  {
    id: 'storybook-animal-mascot',
    category: 'teachers',
    title: 'Storybook animal mascot',
    prompt:
      'Endearing storybook animal mascot — a friendly fox in a small school scarf, standing upright and waving — soft hand-painted children\u2019s book illustration, gentle warm palette, rounded forms, centred with clear space on all sides, isolated on plain white for cutting out, no text',
    keywords: ['mascot', 'animal', 'fox', 'storybook', 'children', 'illustration', 'character', 'nursery'],
    creationType: 'clipart',
    artStyle: 'watercolor',
  },
  {
    id: 'reading-week-poster-backdrop',
    category: 'teachers',
    title: 'Reading week backdrop with negative space',
    prompt:
      'Soft full-bleed poster backdrop for a reading week: drifting watercolour book pages, faint script-like marks and a warm cream wash, all detail pushed to the lower third so the upper two thirds stay calm and empty for a headline, no text, no lettering, no figures, balanced negative space',
    keywords: ['backdrop', 'reading week', 'background', 'negative space', 'watercolor', 'cream'],
    creationType: 'backdrop',
    artStyle: 'watercolor',
  },

  /* ── Certificates ──────────────────────────────────────────────────────────────────── */
  {
    id: 'gold-laurel-emblem',
    category: 'certificates',
    title: 'Gold laurel wreath emblem',
    prompt:
      'Gold laurel wreath emblem, symmetrical paired branches curving upward with a clean empty centre, polished metallic gold with soft highlights, crisp vector edges, perfectly centred, isolated on pure white background for use as a certificate seal, no text, no lettering',
    keywords: ['laurel', 'wreath', 'gold', 'emblem', 'seal', 'award', 'badge', 'certificate'],
    creationType: 'logo',
    artStyle: 'minimal-vector',
  },
  {
    id: 'torch-open-book-crest',
    category: 'certificates',
    title: 'Academic torch and open book crest',
    prompt:
      'Academic crest combining a burning torch rising above an open book, symmetrical heraldic composition, deep navy and antique gold with fine line detail, flat vector with crisp edges, centred on pure white background, space above the flame left clear, no text, no lettering',
    keywords: ['torch', 'open book', 'crest', 'academic', 'heraldic', 'school seal', 'graduation', 'navy gold'],
    creationType: 'logo',
    artStyle: 'minimal-vector',
  },
  {
    id: 'rosette-ribbon-seal',
    category: 'certificates',
    title: 'Classic blue-and-gold rosette ribbon seal',
    prompt:
      'Classic award rosette: layered pleated ribbon in royal blue and gold with a smooth circular centre medallion and two short hanging tails, subtle satin sheen, clean symmetrical geometry, centred and isolated on pure white, the medallion face left blank, no text',
    keywords: ['rosette', 'ribbon', 'seal', 'medal', 'blue gold', 'award', 'prize', 'certificate'],
    creationType: 'logo',
    artStyle: 'minimal-vector',
  },
  {
    id: 'certificate-corner-frame',
    category: 'certificates',
    title: 'Subtle geometric certificate corner frame',
    prompt:
      'Subtle decorative corner ornament for a certificate: fine geometric line work in muted gold, an elegant angular flourish that occupies one corner only and fades toward the centre, delicate single-weight strokes, isolated on pure white, designed to sit in the corner of an A4 landscape sheet, no text',
    keywords: ['corner', 'frame', 'ornament', 'border', 'geometric', 'gold', 'certificate', 'elegant'],
    creationType: 'clipart',
    artStyle: 'minimal-vector',
  },
  {
    id: 'certificate-parchment-backdrop',
    category: 'certificates',
    title: 'Warm parchment certificate backdrop',
    prompt:
      'Warm ivory parchment texture backdrop with faint fibres and a very subtle vignette at the edges, one or two fine gold guilloche lines running near the outer margin, completely clear in the centre, no figures, no motifs in the middle, no text, designed as a full-bleed A4 certificate background',
    keywords: ['parchment', 'backdrop', 'ivory', 'certificate background', 'guilloche', 'texture', 'a4'],
    creationType: 'backdrop',
    artStyle: 'editorial',
  },
  {
    id: 'achievement-medal-ribbon',
    category: 'certificates',
    title: 'Achievement medal with ribbon',
    prompt:
      'Single achievement medal: a polished gold disc with a raised beaded rim on a short red-white-and-blue ribbon, three-quarter view with soft studio reflections, crisp edges, centred with even margins, isolated on pure white background, the disc face blank, no text, no lettering',
    keywords: ['medal', 'achievement', 'ribbon', 'gold', 'award', 'prize', 'recognition'],
    creationType: 'clipart',
    artStyle: '3d-render',
  },

  /* ── Events ────────────────────────────────────────────────────────────────────────── */
  {
    id: 'brigada-eskwela-volunteers',
    category: 'events',
    title: 'School clean-up volunteers (Brigada Eskwela)',
    prompt:
      'Cheerful group of school community volunteers in matching shirts sweeping, painting a fence and carrying a bucket, working together on a school grounds clean-up, bright daylight, warm and inclusive, flat vector illustration with bold clean outlines, an even row along the lower half with open space above for a headline, no text',
    keywords: ['brigada eskwela', 'volunteers', 'clean-up', 'community', 'school grounds', 'bayahihan', 'flat vector'],
    creationType: 'clipart',
    artStyle: 'minimal-vector',
  },
  {
    id: 'sports-day-trophy',
    category: 'events',
    title: 'School sports day trophy and medals',
    prompt:
      'Sports day arrangement: a tall gold trophy at the centre flanked by track medals on striped ribbons, a stopwatch and a small laurel sprig, dynamic diagonal arrangement with a soft shadow beneath, bold saturated colours, isolated on pure white background for a poster header, no text, no lettering',
    keywords: ['sports day', 'trophy', 'medals', 'athletics', 'intramurals', 'stopwatch', 'track'],
    creationType: 'clipart',
    artStyle: '3d-render',
  },
  {
    id: 'graduation-celebration',
    category: 'events',
    title: 'Graduation cap and diploma celebration',
    prompt:
      'Graduation celebration still life: a black mortarboard resting on a rolled diploma tied with a gold ribbon, a few falling confetti pieces and a soft bokeh glow behind, warm celebratory lighting, centred composition with clear space above, isolated on pure white background, no text, no lettering',
    keywords: ['graduation', 'cap', 'diploma', 'moving up', 'ceremony', 'confetti', 'completion'],
    creationType: 'clipart',
    artStyle: '3d-render',
  },
  {
    id: 'nutrition-month-harvest-wreath',
    category: 'events',
    title: 'Harvest fruits and vegetables wreath (Nutrition Month)',
    prompt:
      'Circular wreath made of fresh harvest produce — tomatoes, leafy greens, carrots, bananas, a squash and a few mangoes — evenly spaced around a completely empty centre, vibrant natural colours, flat vector with clean outlines, centred and isolated on pure white background, no text',
    keywords: ['nutrition month', 'harvest', 'fruits', 'vegetables', 'wreath', 'healthy', 'garden'],
    creationType: 'clipart',
    artStyle: 'minimal-vector',
  },
  {
    id: 'family-day-celebration',
    category: 'events',
    title: 'Family day celebration scene',
    prompt:
      'Warm family day celebration: a parent and child flying a kite on an open school field, other families picnicking in the soft-focus background, late afternoon golden light, friendly cartoon-realistic style, a wide horizontal composition with clear sky above for a headline, no text',
    keywords: ['family day', 'kite', 'picnic', 'celebration', 'parent', 'field', 'golden hour'],
    creationType: 'clipart',
    artStyle: 'minimal-vector',
  },
  {
    id: 'foundation-day-backdrop',
    category: 'events',
    title: 'Foundation day backdrop with stage light',
    prompt:
      'Festive full-bleed backdrop for a school foundation day: deep indigo to violet gradient with soft bokeh lights, faint confetti and a subtle spotlight glow from the upper left, all detail kept to the edges and the lower band so the centre stays empty for a programme, no text, no figures',
    keywords: ['foundation day', 'anniversary', 'backdrop', 'celebration', 'bokeh', 'stage', 'indigo'],
    creationType: 'backdrop',
    artStyle: 'editorial',
  },

  /* ── Office ────────────────────────────────────────────────────────────────────────── */
  {
    id: 'geometric-header-banner',
    category: 'office',
    title: 'Modern clean geometric header banner',
    prompt:
      'Modern clean geometric header banner: overlapping translucent rectangles and thin arcs in deep indigo, violet and mint on a white field, arranged toward the left third so the right two thirds stay empty, crisp flat vector, generous negative space, no text, no lettering',
    keywords: ['banner', 'header', 'letterhead', 'geometric', 'memo', 'forms', 'indigo'],
    creationType: 'backdrop',
    artStyle: 'minimal-vector',
  },
  {
    id: 'workspace-flatlay',
    category: 'office',
    title: 'Minimalist workspace flat-lay',
    prompt:
      'Minimalist workspace flat-lay photographed from directly above: a closed notebook, a slim pen, a pair of glasses and a small cup of coffee on a pale oak desk, generous empty desk space on the right, soft even daylight, no text visible on the notebook, clean and uncluttered',
    keywords: ['flatlay', 'desk', 'workspace', 'notebook', 'office', 'productivity', 'oak'],
    creationType: 'photo',
    artStyle: 'photorealistic',
  },
  {
    id: 'abstract-wave-background',
    category: 'office',
    title: 'Subtle abstract wave presentation background',
    prompt:
      'Subtle abstract wave background for slides: layered flowing ribbons in soft blue, teal and white with gentle depth and a faint grain, light and airy, the lower two thirds calm and uncluttered so a title and a footer can sit on it, no text, no figures',
    keywords: ['waves', 'presentation', 'slides', 'background', 'teal', 'abstract', 'report'],
    creationType: 'backdrop',
    artStyle: 'minimal-vector',
  },
  {
    id: 'teamwork-illustration',
    category: 'office',
    title: 'Professional teamwork illustration',
    prompt:
      'Professional teamwork illustration: three colleagues gathered around a table discussing a chart on a tablet, modern flat editorial vector style in a restrained navy and coral palette, clean silhouettes, an uncluttered background with clear space above for a caption, no text, no lettering',
    keywords: ['teamwork', 'colleagues', 'meeting', 'staff', 'flat vector', 'report', 'professional'],
    creationType: 'clipart',
    artStyle: 'minimal-vector',
  },
  {
    id: 'certificate-of-recognition-form',
    category: 'office',
    title: 'Clean recognition form header',
    prompt:
      'Clean professional header band for an official form: a single solid deep-teal block across the top with a thin gold rule beneath it and a small abstract mark at the left, entirely flat with no gradient, the whole area below the rule left pure white for form fields, no text',
    keywords: ['form', 'letterhead', 'header', 'official', 'teal', 'gold', 'memorandum'],
    creationType: 'backdrop',
    artStyle: 'minimal-vector',
  },

  /* ── Stickers ──────────────────────────────────────────────────────────────────────── */
  {
    id: 'great-job-star-badge',
    category: 'stickers',
    title: 'Die-cut gold star "Great Job!" badge',
    prompt:
      'Cute die-cut sticker of a rounded gold star badge reading "Great Job!" in bold friendly lettering, chunky cartoon proportions, subtle glossy highlight and a soft dark outline, perfectly centred on a plain white background with no cast shadow, sticker-ready',
    keywords: ['star', 'great job', 'badge', 'praise', 'reward', 'die-cut', 'sticker', 'motivation'],
    creationType: 'clipart',
    artStyle: 'minimal-vector',
  },
  {
    id: 'pencil-and-book-sticker',
    category: 'stickers',
    title: 'Smiling pencil and book sticker',
    prompt:
      'Smiling pencil character with tiny arms giving a thumbs up, standing beside a cheerful open book, cute kawaii style with bright primary colours, bold clean outlines, centred on a plain white background with no shadow, die-cut sticker ready, no text',
    keywords: ['pencil', 'book', 'kawaii', 'cute', 'study', 'school supplies', 'die-cut'],
    creationType: 'clipart',
    artStyle: 'minimal-vector',
  },
  {
    id: 'rainbow-reading-award',
    category: 'stickers',
    title: 'Rainbow reading award badge',
    prompt:
      'Circular reading award badge: a rainbow arching over an open book with small stars and the words "Top Reader" beneath, cheerful flat vector with a thick white outer ring and a clean dark edge, centred on a plain white background, die-cut sticker ready',
    keywords: ['rainbow', 'reading award', 'top reader', 'badge', 'sticker', 'literacy', 'prize'],
    creationType: 'clipart',
    artStyle: 'minimal-vector',
  },
  {
    id: 'globe-magnifier-sticker',
    category: 'stickers',
    title: 'Cute globe and magnifying glass sticker',
    prompt:
      'Cute globe character with a friendly face peeking through an oversized magnifying glass, soft blue and green palette with a coral accent, rounded chunky shapes, bold outline, centred on a plain white background with no shadow, die-cut sticker ready, no text',
    keywords: ['globe', 'magnifier', 'discovery', 'geography', 'cute', 'sticker', 'explore'],
    creationType: 'clipart',
    artStyle: 'minimal-vector',
  },
  {
    id: 'attendance-champion-sticker',
    category: 'stickers',
    title: 'Attendance champion ribbon sticker',
    prompt:
      'Cheerful die-cut sticker of a ribbon rosette reading "Attendance Champion" with a small calendar icon tucked into the centre, bright indigo and yellow palette, thick clean outline and a white border, centred on a plain white background with no shadow',
    keywords: ['attendance', 'champion', 'ribbon', 'rosette', 'sticker', 'award', 'calendar'],
    creationType: 'clipart',
    artStyle: 'minimal-vector',
  },
];

/**
 * Match a prompt against a search box.
 *
 * Deliberately a plain substring match on lowercased text rather than fuzzy scoring: a teacher typing
 * "cert" wants the certificate prompts, and a fuzzy matcher would also hand back "concrete" and "concert".
 * Every word typed has to appear somewhere in the entry, which makes a two-word search narrow rather than
 * wander.
 */
export function matchesPromptQuery(entry: PromptLibraryEntry, query: string): boolean {
  const needle = query.trim().toLowerCase();
  if (!needle) return true;
  const haystack = [entry.title, entry.prompt, ...entry.keywords].join(' ').toLowerCase();
  return needle.split(/\s+/).every((word) => haystack.includes(word));
}
