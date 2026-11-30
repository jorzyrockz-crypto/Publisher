import type { Page, TextElement } from '../types/publisher';
import { LayoutProfile, LayoutScore, scoreLayout } from './layoutScore';

/**
 * What this page is *for*, and what — if anything — it needs.
 *
 * Two questions have to be answered before a single suggestion is worth showing:
 *
 *   1. What kind of document is this?   A memo must not become a playful poster because that
 *                                       recipe happens to score well geometrically.
 *   2. Does it need a redesign, a tidy-up, or nothing?   A page at 96/100 with nothing to fix is
 *                                       not improved by a shelf of alternatives scoring 85.
 *
 * Both answers are made here, from the page's own evidence, before the ranking runs. The ranking
 * then only chooses *among* what is eligible and worth the user's time.
 */

export type PagePurpose =
  | 'certificate'
  | 'formal-document'
  | 'event-poster'
  | 'editorial'
  | 'product'
  | 'general';

export const PURPOSE_LABEL: Record<PagePurpose, string> = {
  certificate: 'certificate',
  'formal-document': 'formal document',
  'event-poster': 'event poster',
  editorial: 'editorial page',
  product: 'product page',
  general: 'general page',
};

/** The label with its article: "an event poster", "a certificate". One place, so it is never "a event". */
export const withArticle = (label: string): string => `${/^[aeiou]/i.test(label) ? 'an' : 'a'} ${label}`;

/**
 * The words each purpose is written in. Matched against authored text only — the page title and
 * the text in the boxes — never against element ids or names, which are implementation labels
 * ("event-title" on a page that is not an event).
 */
const PURPOSE_LANGUAGE: Record<Exclude<PagePurpose, 'general'>, RegExp> = {
  // `award` is matched to its whole word only: "Award-winning coffee" is a poster, "Awards Night"
  // is an event, and neither is a certificate.
  certificate:
    /\b(certificate|certification|diploma|award(?![\w-])|recognition|honor roll|honour roll|academic excellence|completion|graduated|graduation|commencement)\b/i,
  'formal-document':
    /\b(report|minutes|memorandum|memo|policy|notice|form|application|assessment|record|agenda|subject|office|department|personnel|concerned|directive|circular)\b/i,
  'event-poster':
    /\b(event|events|festival|fiesta|concert|celebration|launch|program|invitation|poster|fun run|fun walk|symposium|seminar|workshop|webinar|grand opening|sale|fair|race)\b/i,
  editorial:
    /\b(article|editorial|magazine|newsletter|feature|interview|profile|story|stories|issue|volume|chapter|blog|column)\b/i,
  product:
    /\b(product|products|catalog|catalogue|menu|pricing|price list|portfolio|dashboard|app|features?|specs?|order now|shop)\b/i,
};

/** The phrases only an award document uses — the strongest certificate cue there is. */
const RECIPIENT_LANGUAGE =
  /\b(is hereby|is proudly|proudly presented|presented to|awarded to|conferred (upon|on)|in recognition of|has completed|successfully completed|this is to certify)\b/gi;

/**
 * Words that name a document *type* rather than a topic. On their own in the title they are
 * enough: "Office Memorandum" is a memo whether or not the body says so. A topic word ("fun run",
 * "award-winning") is not — it needs a second cue.
 */
const STRONG_TITLE_WORDS =
  /\b(certificate|certification|diploma|memorandum|memo|poster|invitation|invitations|catalog|catalogue|menu|program|programme|agenda|minutes)\b/i;

/** How much a cue is worth. A title names the document; a body word merely mentions it. */
const TITLE_WEIGHT = 3;
const BODY_WEIGHT_PER_WORD = 1;
const BODY_WORD_CAP = 3;
const RECIPIENT_WEIGHT_PER_PHRASE = 2;
const RECIPIENT_PHRASE_CAP = 2;
const SIGNATURE_LINES_WEIGHT = 2;
const SEAL_WEIGHT = 2;
/** Below this a purpose is a mention, not an identity. */
const MIN_PURPOSE_SCORE = 3;
/** A purpose has to beat the runner-up by this much, or the page stays general. */
const MIN_LEAD = 2;

const distinctMatches = (pattern: RegExp, text: string): string[] => {
  const found = new Set<string>();
  const global = new RegExp(pattern.source, pattern.flags.includes('g') ? pattern.flags : `${pattern.flags}g`);
  let match: RegExpExecArray | null;
  while ((match = global.exec(text)) !== null) {
    found.add(match[0].toLowerCase());
    if (match.index === global.lastIndex) global.lastIndex += 1;
  }
  return [...found];
};

/**
 * Infer the document's job from evidence, not from a single keyword.
 *
 * Every purpose accumulates a score: title hits weigh most, body words less, and a certificate
 * is reinforced by its furniture (signature rules, a seal) and its phrasing ("is proudly
 * presented to"). The winner has to clear a floor, lead the runner-up, *and be corroborated* —
 * two different words for the same purpose, or, for a certificate, its furniture or phrasing —
 * so "Award-winning coffee" on a café poster (one word) does not turn the poster into a
 * certificate and strip it of every layout but three formal ones.
 */
export function classifyPagePurpose(page: Page): PagePurpose {
  const text = page.elements
    .filter((element): element is TextElement => element.type === 'text')
    .map((element) => element.text || '')
    .join(' ');
  const title = page.name || '';

  const scores: Record<PagePurpose, number> = {
    certificate: 0,
    'formal-document': 0,
    'event-poster': 0,
    editorial: 0,
    product: 0,
    general: 0,
  };
  const corroborated = new Set<PagePurpose>();

  (Object.keys(PURPOSE_LANGUAGE) as Array<Exclude<PagePurpose, 'general'>>).forEach((purpose) => {
    const pattern = PURPOSE_LANGUAGE[purpose];
    const titleWords = distinctMatches(pattern, title);
    const allWords = distinctMatches(pattern, `${title} ${text}`);
    if (allWords.length >= 2 || titleWords.some((word) => STRONG_TITLE_WORDS.test(word))) corroborated.add(purpose);
    scores[purpose] += titleWords.length * TITLE_WEIGHT;
    scores[purpose] += Math.min(BODY_WORD_CAP, allWords.length - titleWords.length) * BODY_WEIGHT_PER_WORD;
  });

  const lines = page.elements.filter((element) => element.type === 'line').length;
  const hasSeal = page.elements.some(
    (element) =>
      element.type === 'image' && (element.isSticker || /seal|logo|emblem|signature/i.test(element.name || ''))
  );
  const recipientPhrases = distinctMatches(RECIPIENT_LANGUAGE, text).length;
  if (lines >= 2) scores.certificate += SIGNATURE_LINES_WEIGHT;
  if (hasSeal) scores.certificate += SEAL_WEIGHT;
  scores.certificate += Math.min(RECIPIENT_PHRASE_CAP, recipientPhrases) * RECIPIENT_WEIGHT_PER_PHRASE;
  if (lines >= 2 || hasSeal || recipientPhrases > 0) corroborated.add('certificate');

  const ranked = (Object.entries(scores) as Array<[PagePurpose, number]>).sort((a, b) => b[1] - a[1]);
  const [best, bestScore] = ranked[0];
  const runnerUp = ranked[1]?.[1] ?? 0;
  if (best === 'general' || bestScore < MIN_PURPOSE_SCORE || bestScore - runnerUp < MIN_LEAD || !corroborated.has(best)) {
    return 'general';
  }
  return best;
}

/** Which layout profile the scorer should judge this purpose by. */
export function layoutProfileFor(purpose: PagePurpose): LayoutProfile {
  if (purpose === 'certificate') return 'certificate';
  if (purpose === 'formal-document') return 'document';
  return 'poster';
}

/* ── what the page needs ─────────────────────────────────────────────────────────────────────── */

export type PageVerdict = 'redesign' | 'refine' | 'leave-alone';

export interface PageDiagnosis {
  purpose: PagePurpose;
  verdict: PageVerdict;
  /** The page's own score, judged by its purpose's rules. */
  score: LayoutScore;
  /** One line: the verdict itself, for the banner. */
  headline: string;
  /** Why — the specific evidence behind the verdict. */
  reason: string;
}

/** Grade A and nothing flagged: there is nothing here a suggestion would improve. */
export const LEAVE_ALONE_AT = 85;
/** Below a B the bones are not holding; nudging boxes will not rescue it. */
export const REDESIGN_BELOW = 72;

/**
 * The amount a suggestion has to beat the current page by before it is worth the user's click
 * when the page only needs a tidy-up. A point or two is noise in a 0–100 score; four is a
 * metric visibly moving.
 */
export const REFINEMENT_UPLIFT = 4;

const plural = (count: number, one: string, many = `${one}s`) => `${count} ${count === 1 ? one : many}`;

/**
 * Decide whether this page needs a complete redesign, a refinement, or to be left alone.
 *
 * Order of evidence, strongest first: a page with nothing on it needs building; a page with
 * text overlapping or falling off the trim needs a new structure, whatever its total; a page
 * below a B is not rescued by nudging; a page with flagged issues but sound bones needs tightening;
 * an A with nothing flagged should be left alone — and the panel says so rather than filling
 * the shelf with alternatives that would score lower than what is already there.
 */
export function diagnosePage(page: Page): PageDiagnosis {
  const purpose = classifyPagePurpose(page);
  const score = scoreLayout(page, layoutProfileFor(purpose));
  const visible = page.elements.filter((element) => element.visible !== false);

  if (visible.length === 0) {
    return {
      purpose,
      verdict: 'redesign',
      score,
      headline: 'This page is empty',
      reason: 'Nothing to refine yet — start from one of the structures below and make it yours.',
    };
  }

  const bad = score.issues.find((issue) => issue.severity === 'bad');
  if (bad) {
    return {
      purpose,
      verdict: 'redesign',
      score,
      headline: bad.label,
      reason: `${bad.detail} A new structure is the quickest way past it.`,
    };
  }

  if (score.total < REDESIGN_BELOW) {
    return {
      purpose,
      verdict: 'redesign',
      score,
      headline: 'This page needs a rethink',
      reason: `${score.total}/100 — ${score.issues[0]?.label?.toLowerCase() || 'the bones are not holding'}. A different structure will do more than nudging boxes.`,
    };
  }

  const warns = score.issues.filter((issue) => issue.severity === 'warn');
  if (score.total < LEAVE_ALONE_AT || warns.length > 0) {
    return {
      purpose,
      verdict: 'refine',
      score,
      headline: 'Nearly there — tighten, don’t rebuild',
      reason: warns.length > 0
        ? `${plural(warns.length, 'thing')} to fix (${warns.map((issue) => issue.label.toLowerCase()).join(', ')}); your layout is worth keeping.`
        : `${score.total}/100 — sound, but a little short of an A. Small moves, not a new page.`,
    };
  }

  return {
    purpose,
    verdict: 'leave-alone',
    score,
    headline: 'Already working — leave it',
    reason: `${score.total}/100, nothing to fix. The alternatives below would be a different direction, not a better page.`,
  };
}

/* ── what each purpose may be offered ─────────────────────────────────────────────────────────── */

/**
 * A document's purpose is an eligibility rule, not a styling preference.
 *
 * `null` means anything goes. A set lists every id that may be offered — recipes from
 * `generateDesignRecommendations` plus the `composition-*` recompositions. An empty set means no
 * recipe suits the document: a memo keeps its information architecture, and the only honest
 * suggestion is the user's own page, tightened. A certificate's set is its three formal
 * treatments and nothing else; `check:design-ideas` holds that set equal to what the generator
 * builds for a certificate, so the two files cannot drift apart unnoticed.
 */
export const ELIGIBLE_LAYOUTS: Partial<Record<PagePurpose, Set<string> | null>> = {
  general: null,
  'formal-document': new Set(),
  certificate: new Set(['certificate-classic', 'certificate-modern', 'certificate-heritage']),
  'event-poster': new Set(['wave-hero', 'playful', 'swiss-grid', 'photo-collage', 'hero-overlay']),
  editorial: new Set(['split-left', 'split-right', 'swiss-grid', 'photo-collage', 'hero-overlay']),
  product: new Set(['bento', 'split-left', 'split-right', 'swiss-grid', 'hero-overlay', 'dark']),
};

/** The id "Your page, tightened" is ranked under. */
export const TIDY_ID = 'document-tidy';

/**
 * True when a suggestion of this id may be offered for a page of this purpose.
 *
 * The user's own page, tightened, is always eligible: it never changes what the document is.
 * That rule lives here rather than in the ranking's ordering, so a caller asking "may this be
 * offered?" gets the same answer the shelf gives.
 */
export function isEligible(purpose: PagePurpose, id: string): boolean {
  if (id === TIDY_ID) return true;
  const allowed = ELIGIBLE_LAYOUTS[purpose];
  return !allowed || allowed.has(id);
}

/**
 * True for a purpose that allows nothing but the user's own page, tightened (a memo, a form).
 * This is the only case where an empty shelf can honestly say "nothing else suits this
 * document" — for every other purpose, suitable layouts exist and an empty shelf means they
 * were not *better*, which is a different thing to tell the user.
 */
export function onlyTidyIsEligible(purpose: PagePurpose): boolean {
  const allowed = ELIGIBLE_LAYOUTS[purpose];
  return allowed instanceof Set && allowed.size === 0;
}

