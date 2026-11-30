import type { Page, PublisherElement } from '../types/publisher';
import {
  AIDesignAdvice,
  DesignRecommendation,
  generateDesignRecommendations,
  buildPrestigeFrameLayout,
} from './designRecommendations';
import { classifyPagePurpose } from './designIntent';
import { composeDesignForTarget } from './designBlueprints';
import { LayoutScore, describeScore, scoreElements } from './layoutScore';
import {
  FeedbackState,
  affinityDelta,
  getFeedback,
  hasEnoughEvidence,
} from './designFeedback';

/**
 * Suggestions, ranked — and the reason each one is where it is.
 *
 * The panel used to show whatever the generators happened to emit. Now every candidate is
 * scored by `layoutScore`, nudged by how often the user has chosen that kind of suggestion,
 * and sorted. A source that has never been tried gets a small exploration bonus, so the ranking
 * keeps learning instead of collapsing onto its first favourite.
 */

export type CandidateSource = 'blueprint' | 'advice' | 'document';

/**
 * What the learning is about: the specific family, not "all blueprints". Dismissing Editorial
 * Split should make *that* layout less likely, not punish every suggestion in the panel.
 */
export const sourceKey = (source: CandidateSource, id: string) =>
  source === 'blueprint' ? `blueprint:${id}` : source;

export interface DesignCandidate {
  id: string;
  title: string;
  subtitle: string;
  badge: string;
  category: 'layouts' | 'color-dark' | 'photo';
  source: CandidateSource;
  page: Page;
  score: LayoutScore;
  /** Score after affinity and exploration — what the list is sorted by. */
  rank: number;
  /** The key the feedback loop learns under (see `sourceKey`). */
  learnKey: string;
  /** The one line that says why this is here: what is good, or what to fix. */
  rationale: string;
  /** True when this candidate was surfaced to keep exploring a source. */
  exploring: boolean;
}

const clone = <T,>(value: T): T => JSON.parse(JSON.stringify(value)) as T;

function withElements(page: Page, elements: PublisherElement[]): Page {
  return { ...page, elements };
}

/** Same content, deliberately re-composed in named styles rather than merely recoloured. */
function composeVariants(page: Page): Array<{ id: string; title: string; subtitle: string; page: Page }> {
  // A certificate is a formal artifact, not a blank canvas for generic poster recipes.
  if (classifyPagePurpose(page) === 'certificate') return [];
  const styles = [
    { id: 'composition-editorial', style: 'editorial' as const, title: 'Editorial Reframe', subtitle: 'A clear left-aligned hierarchy with measured supporting copy' },
    { id: 'composition-centered', style: 'centered' as const, title: 'Centered Showcase', subtitle: 'A balanced, centered composition with a stronger focal point' },
  ];
  const targets: Array<{ id: string; title: string; subtitle: string; page: Page }> = [];

  styles.forEach((variant) => {
    const elements = composeDesignForTarget(
      clone(page.elements),
      page.width,
      page.height,
      page.width,
      page.height,
      page.margins,
      false,
      variant.style
    );
    const changed = elements.some((el, index) => {
      const original = page.elements[index];
      return !original || el.x !== original.x || el.y !== original.y || el.width !== original.width || el.height !== original.height || (el.type === 'text' && original.type === 'text' && (el.fontSize !== original.fontSize || el.textAlign !== original.textAlign));
    });
    if (elements.length > 0 && changed) {
      targets.push({ ...variant, page: withElements(page, elements) });
    }
  });

  return targets;
}

/**
 * A layout built out of the user's *own* page, at its best: everything snapped to the margin
 * and to common edges, which is what people mean when they say a suggestion "feels designed".
 */
function documentVariant(page: Page): Page | null {
  const margin = page.margins;
  const elements = page.elements.map((el) => {
    if (el.visible === false) return el;
    const next = { ...el };
    const leftGap = Math.abs(el.x - margin.left);
    const rightGap = Math.abs(page.width - margin.right - (el.x + el.width));
    const topGap = Math.abs(el.y - margin.top);
    const bottomGap = Math.abs(page.height - margin.bottom - (el.y + el.height));

    // Only pull something to an edge when it is already nearly there — this tidies a layout
    // rather than rearranging it.
    if (leftGap > 0 && leftGap <= 24) next.x = margin.left;
    else if (rightGap > 0 && rightGap <= 24) next.x = page.width - margin.right - el.width;
    if (topGap > 0 && topGap <= 24) next.y = margin.top;
    else if (bottomGap > 0 && bottomGap <= 24) next.y = page.height - margin.bottom - el.height;
    return next;
  });

  const changed = elements.some((el, i) => el.x !== page.elements[i].x || el.y !== page.elements[i].y);
  return changed ? withElements(page, elements) : null;
}

function toCandidate(
  rec: DesignRecommendation,
  source: CandidateSource,
  feedback: FeedbackState,
  exploring: boolean
): DesignCandidate {
  const score = scoreElements(rec.previewPage.elements || [], rec.previewPage);
  const rationale = describeScore(score);
  const key = sourceKey(source, rec.id);
  const rank = Math.round(score.total + affinityDelta(key, feedback)) / 1;

  return {
    id: rec.id,
    title: rec.title,
    subtitle: rec.subtitle,
    badge: rec.badge,
    category: rec.category,
    source,
    page: rec.previewPage,
    score,
    rank,
    learnKey: key,
    rationale,
    exploring,
  };
}

export function rankDesignCandidates(
  page: Page,
  advice?: AIDesignAdvice | null,
  options?: { limit?: number; feedback?: FeedbackState }
): DesignCandidate[] {
  const limit = options?.limit ?? 6;
  const feedback = options?.feedback ?? getFeedback();

  const purpose = classifyPagePurpose(page);
  let recommendations = generateDesignRecommendations(page, advice);

  // A document's purpose is an eligibility rule, not a styling preference. A memo should
  // never become a playful poster just because that recipe happens to score well geometrically.
  // When no purpose-appropriate redesign exists, the panel should prefer a quiet tidy (or no
  // suggestion) over filling the shelf with attractive but wrong transformations.
  const eligibleLayouts: Partial<Record<typeof purpose, Set<string>>> = {
    'formal-document': new Set(),
    'event-poster': new Set([
      'wave-hero', 'playful', 'swiss-grid', 'photo-collage', 'hero-overlay',
    ]),
    editorial: new Set([
      'split-left', 'split-right', 'swiss-grid', 'photo-collage', 'hero-overlay',
    ]),
    product: new Set([
      'bento', 'split-left', 'split-right', 'swiss-grid', 'hero-overlay', 'dark',
    ]),
  };
  const allowed = eligibleLayouts[purpose];
  if (allowed) {
    recommendations = recommendations.filter((rec) =>
      rec.id === 'ai-custom-vibe'
        ? allowed.has(advice?.preferredLayout || '')
        : allowed.has(rec.id)
    );
  }

  if (purpose === 'certificate') {
    // Keep the certificate's information architecture intact. Offer only certificate-native
    // treatments; never surface playful, bento, hero, collage or editorial poster recipes.
    const certificatePalettes = [
      {
        id: 'certificate-classic',
        title: 'Classic Academic',
        subtitle: 'Navy ink, warm paper and a restrained gold accent',
        palette: { bg: '#fdfbf7', text: '#1e293b', muted: '#475569', primary: '#1e3a8a', accent: '#b8873b', headingFont: 'Playfair Display', bodyFont: 'Plus Jakarta Sans' },
      },
      {
        id: 'certificate-modern',
        title: 'Modern Formal',
        subtitle: 'Clean white space, charcoal type and a fine blue rule',
        palette: { bg: '#ffffff', text: '#172033', muted: '#475569', primary: '#243b53', accent: '#4f7cac', headingFont: 'Montserrat', bodyFont: 'Plus Jakarta Sans' },
      },
      {
        id: 'certificate-heritage',
        title: 'Heritage Prestige',
        subtitle: 'Ivory paper, deep forest ink and muted antique gold',
        palette: { bg: '#fbf8f0', text: '#26352d', muted: '#58665c', primary: '#29483b', accent: '#ad8745', headingFont: 'Playfair Display', bodyFont: 'Plus Jakarta Sans' },
      },
    ];
    recommendations = certificatePalettes.map((variant) => ({
      id: variant.id,
      title: variant.title,
      subtitle: variant.subtitle,
      category: 'color-dark' as const,
      badge: 'Certificate',
      previewPage: buildPrestigeFrameLayout(page, variant.palette),
    }));
  }

  // These are structural alternatives built from the user's own elements, not palette clones.
  // Surface them beside the named recipes so Design Ideas can offer more than the fixed presets.
  const composedVariants = composeVariants(page).map((variant): DesignRecommendation => ({
    id: variant.id,
    title: variant.title,
    subtitle: variant.subtitle,
    category: 'layouts',
    badge: 'Recompose',
    previewPage: variant.page,
  }));

  // The advice and the user's own tidy-up enter the same ranking as the blueprints: a suggestion
  // is a suggestion, and the score decides. The advice already arrives as its own recipe (`ai-custom-vibe`), built from the prompt's
  // layout and palette, so it needs no second card here — a duplicate would eat a shelf slot.
  const candidates: DesignCandidate[] = [...recommendations, ...composedVariants].map((rec) => {
    const isAdvice = rec.id === 'ai-custom-vibe';
    const labelled =
      isAdvice && advice ? { ...rec, title: `${advice.vibeTitle} · custom` } : rec;
    return toCandidate(labelled, isAdvice ? 'advice' : 'blueprint', feedback, false);
  });

  // Composed layouts are subject to the same purpose gate as named recipes. Otherwise
  // an editorial/centred reframe could sneak back in after the recipe filter above.
  if (allowed) {
    for (let index = candidates.length - 1; index >= 0; index -= 1) {
      if (!allowed.has(candidates[index].id)) candidates.splice(index, 1);
    }
  }

  const tidy = documentVariant(page);
  if (tidy) {
    candidates.push(
      toCandidate(
        {
          id: 'document-tidy',
          title: 'Your page, tightened',
          subtitle: 'Your own layout, snapped to the margins',
          category: 'layouts',
          badge: 'Yours',
          previewPage: tidy,
        },
        'document',
        feedback,
        false
      )
    );
  }

  // Keep exploring, but only once there is something learned to explore away from: nudge the
  // best candidate whose family has never been judged. Early on everything is new, and a badge
  // on all of it means nothing.
  const unexplored = candidates.filter((c) => !feedback[c.learnKey]);
  const bestOverall = candidates.reduce((best, c) => (c.score.total > best.score.total ? c : best), candidates[0]);
  if (hasEnoughEvidence(feedback) && unexplored.length > 0) {
    const pick = unexplored.sort((a, b) => b.score.total - a.score.total)[0];
    // Only explore a genuine contender: promoting a weak layout to "because we were curious"
    // would waste the shelf space that a good suggestion deserves.
    if (pick && pick.score.total >= bestOverall.score.total - 12) {
      pick.exploring = true;
      pick.rank = Math.round(pick.rank + 12);
    }
  }

  candidates.sort((a, b) => b.rank - a.rank);
  return candidates.slice(0, limit);
}

/** The extra suggestions beyond what the generators already emit, for tests and previews. */
export function candidateVariants(page: Page): Page[] {
  return composeVariants(page).map((variant) => variant.page);
}
