import type { Page, PublisherElement } from '../types/publisher';
import {
  AIDesignAdvice,
  DesignRecommendation,
  generateDesignRecommendations,
} from './designRecommendations';
import { composeDesignForTarget } from './designBlueprints';
import {
  LayoutScore,
  LayoutProfile,
  NEAR_MISS_TOLERANCE,
  SharedEdgeLine,
  describeScore,
  edgesOf,
  scoreElements,
  sharedEdgeLines,
} from './layoutScore';
import {
  FeedbackState,
  affinityDelta,
  getFeedback,
  hasEnoughEvidence,
} from './designFeedback';
import {
  REFINEMENT_UPLIFT,
  diagnosePage,
  isEligible,
  layoutProfileFor,
} from './designIntent';

/**
 * Suggestions, ranked — and the reason each one is where it is.
 *
 * The panel used to show whatever the generators happened to emit. Now every candidate has to
 * earn its place four ways before the user sees it:
 *
 *   eligible   it suits the document's purpose (no playful poster for a memo) — `designIntent`
 *   safe       it keeps every element and every word, and adds no overlap or off-page object
 *   worth it   it beats the current page by enough, given what the page needs — the verdict
 *   ranked     `layoutScore`, nudged by how often the user has kept that kind of suggestion
 *
 * A page that already works is told so, instead of being handed alternatives that score lower
 * than it does.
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
  /** Points this layout scores above (or below) the page the user has now. */
  uplift: number;
  /** The key the feedback loop learns under (see `sourceKey`). */
  learnKey: string;
  /** The one line that says why this is here: what it does for this page, or what to fix. */
  rationale: string;
  /** True when this candidate was surfaced to keep exploring a source. */
  exploring: boolean;
  /** True when the page was judged good enough to keep, and this is a different direction, not a better page. */
  alternative: boolean;
}

/** How many directions to show a page that has been told it is already working. */
export const ALTERNATIVES_WHEN_GOOD = 3;

export interface RankOptions {
  limit?: number;
  feedback?: FeedbackState;
  /**
   * Show every safe, eligible suggestion regardless of whether it beats the page. The panel
   * offers this as "show alternatives anyway" on a page that has been told to leave it alone —
   * a different direction is a legitimate want, it is just not an *improvement*.
   */
  showAll?: boolean;
}

const clone = <T,>(value: T): T => JSON.parse(JSON.stringify(value)) as T;

function withElements(page: Page, elements: PublisherElement[]): Page {
  return { ...page, elements };
}

/**
 * Anything that covers most of the page, runs its full height, or hugs the trim as a wide strip
 * is furniture: a background, a side panel, a top or bottom band. It must not decide where a
 * stack of content ends — a bottom band would send the stack off the page. Wider than
 * `isPageBackground` in `layoutScore` on purpose: that one asks "is this ink?" and lets a band
 * count; this one asks "is this a thing to stack under?" and a band never is.
 */
function isFurniture(el: PublisherElement, page: Page): boolean {
  if (el.type !== 'shape' && el.type !== 'image') return false;
  if (el.width * el.height >= page.width * page.height * 0.6) return true;
  if (el.height >= page.height * 0.76) return true;
  const hugsTrim = el.y <= 2 || el.y + el.height >= page.height - 2;
  return hugsTrim && el.width >= page.width * 0.6 && el.height <= page.height * 0.35;
}

/**
 * The one rule every builder is held to: nothing the user has may go missing. Anything a
 * composition did not place is stacked under what it did place, in its original order, so the
 * preview is honest about what applying it gives — and the scorer can reject the result if the
 * stack runs off the page. This is the same promise the recipe builders keep through
 * `withExtras`; before it, "Editorial Reframe" silently deleted a certificate's citation and
 * both signatures.
 */
function anchorDropped(page: Page, placed: PublisherElement[], source: PublisherElement[]): PublisherElement[] {
  const placedIds = new Set(placed.map((el) => el.id));
  const dropped = source.filter((el) => !placedIds.has(el.id));
  if (dropped.length === 0) return placed;

  const m = page.margins;
  const stacked = placed.filter((el) => !isFurniture(el, page));
  const texts = stacked.filter((el) => el.type === 'text');
  const left = texts.length ? Math.min(...texts.map((el) => el.x)) : m.left;
  const right = Math.max(left + 80, page.width - m.right);
  let cursor = (stacked.length ? Math.max(...stacked.map((el) => el.y + el.height)) : m.top) + 16;

  const anchored = dropped.map((el) => {
    const next = { ...clone(el), x: left, y: cursor, width: Math.min(el.width, right - left) };
    cursor += next.height + 12;
    return next;
  });
  return [...placed, ...anchored];
}

interface ComposedVariant {
  id: string;
  title: string;
  subtitle: string;
  why: string;
  page: Page;
}

/** Same content, deliberately re-composed in named styles rather than merely recoloured. */
function composeVariants(page: Page): ComposedVariant[] {
  const styles = [
    { id: 'composition-editorial', style: 'editorial' as const, title: 'Editorial Reframe', subtitle: 'A clear left-aligned hierarchy with measured supporting copy' },
    { id: 'composition-centered', style: 'centered' as const, title: 'Centered Showcase', subtitle: 'A balanced, centered composition with a stronger focal point' },
  ];
  const targets: ComposedVariant[] = [];

  styles.forEach((variant) => {
    const composed = composeDesignForTarget(
      clone(page.elements),
      page.width,
      page.height,
      page.width,
      page.height,
      page.margins,
      false,
      variant.style
    );
    if (composed.length === 0) return;
    const elements = anchorDropped(page, composed, page.elements);
    const originalById = new Map(page.elements.map((el) => [el.id, el]));
    const changed = elements.some((el) => {
      const original = originalById.get(el.id);
      if (!original) return true;
      return el.x !== original.x || el.y !== original.y || el.width !== original.width || el.height !== original.height || (el.type === 'text' && original.type === 'text' && (el.fontSize !== original.fontSize || el.textAlign !== original.textAlign));
    });
    if (changed) {
      targets.push({
        ...variant,
        why: 'Your own words and pictures, re-stacked in one clear hierarchy.',
        page: withElements(page, elements),
      });
    }
  });

  return targets;
}

/**
 * How far a box may travel to join a line its neighbours already share — the scorer's near-miss
 * distance, so the two cannot drift apart: a box the score calls "almost on it" is a box the
 * tidy-up puts on it, and nothing further away is moved.
 */
const SNAP_TO_LINE_TOLERANCE = NEAR_MISS_TOLERANCE;

type Move = { dx: number; dy: number };

/**
 * A layout built out of the user's *own* page, at its best, in three passes that each re-measure
 * the one before:
 *
 *   1. collapse  boxes on near-miss lines (two "columns" 3px apart) onto one line — the one
 *                 nearest the margin — because almost-aligned is the thing the eye catches first
 *   2. margin    pull anything within 24px of a margin onto it; this tidies, it does not rearrange
 *   3. join      put anything within 6px of a line its neighbours share onto that line
 *
 * Collapsing comes first on purpose: a cluster at 69–74 is 21–26px from the margin, and snapping
 * to the margin alone takes the three boxes inside 24 and leaves two behind — three columns
 * where there was one.
 */
function documentVariant(page: Page): { page: Page; moved: number } | null {
  const margin = page.margins;
  const applyMoves = (elements: PublisherElement[], moves: Map<string, Move>) =>
    elements.map((el) => {
      const move = moves.get(el.id);
      return move ? { ...el, x: Math.round(el.x + move.dx), y: Math.round(el.y + move.dy) } : el;
    });
  const visibleOf = (elements: PublisherElement[]) => elements.filter((el) => el.visible !== false);
  const addMove = (moves: Map<string, Move>, id: string, axis: 'x' | 'y', delta: number) => {
    const move = moves.get(id) || { dx: 0, dy: 0 };
    if (axis === 'x') move.dx = delta;
    else move.dy = delta;
    moves.set(id, move);
  };

  // 1. Collapse near-miss groups of shared lines onto one line.
  let elements = page.elements.map((el) => (el.visible === false ? el : { ...el }));
  (['x', 'y'] as const).forEach((axis) => {
    const lines = sharedEdgeLines(visibleOf(elements), axis);
    const moves = new Map<string, Move>();
    const groups: SharedEdgeLine[][] = [];
    lines.forEach((line) => {
      const group = groups.find((g) => g.some((other) => Math.abs(other.position - line.position) <= NEAR_MISS_TOLERANCE));
      if (group) group.push(line);
      else groups.push([line]);
    });
    groups.forEach((group) => {
      if (group.length < 2) return;
      const anchor = axis === 'x' ? margin.left : margin.top;
      const reference = group.reduce((best, line) =>
        Math.abs(line.position - anchor) < Math.abs(best.position - anchor) ? line : best
      );
      group.forEach((line) => {
        const delta = reference.position - line.position;
        line.memberIds.forEach((id) => addMove(moves, id, axis, delta));
      });
    });
    elements = applyMoves(elements, moves);
  });

  // 2. Margins.
  elements = elements.map((el) => {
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

  // 3. Join a shared line when within reach of one.
  const visible = visibleOf(elements);
  const joins = new Map<string, Move>();
  (['x', 'y'] as const).forEach((axis) => {
    const lines = sharedEdgeLines(visible, axis);
    if (lines.length === 0) return;
    for (const el of visible) {
      if (lines.some((line) => line.memberIds.has(el.id))) continue;
      let bestDistance = Number.POSITIVE_INFINITY;
      let bestDelta = 0;
      for (const line of lines) {
        for (const edge of edgesOf(el)[axis]) {
          const delta = line.position - edge;
          const distance = Math.abs(delta);
          if (distance <= SNAP_TO_LINE_TOLERANCE && distance < bestDistance) {
            bestDistance = distance;
            bestDelta = delta;
          }
        }
      }
      if (!Number.isFinite(bestDistance)) continue;
      addMove(joins, el.id, axis, bestDelta);
    }
  });
  elements = applyMoves(elements, joins);

  const moved = elements.filter((el, i) => el.x !== page.elements[i].x || el.y !== page.elements[i].y).length;
  return moved > 0 ? { page: withElements(page, elements), moved } : null;
}

/** Every element and every word of the original must still be there. */
export function contentLoss(page: Page, candidate: Page): string[] {
  const ids = new Set(candidate.elements.map((el) => el.id));
  const lost = page.elements.filter((el) => !ids.has(el.id)).map((el) => `${el.id} (${el.type})`);
  const words = new Set(
    candidate.elements.filter((el) => el.type === 'text').map((el) => (el.text || '').trim())
  );
  page.elements.forEach((el) => {
    if (el.type === 'text' && !words.has((el.text || '').trim())) lost.push(`${el.id} (text changed)`);
  });
  return lost;
}

/** A suggestion may not add an overlap or push something off the trim. */
export function introducesHarm(pageScore: LayoutScore, candidateScore: LayoutScore): boolean {
  return (
    candidateScore.collisionCounts.overlaps > pageScore.collisionCounts.overlaps ||
    candidateScore.collisionCounts.offPage > pageScore.collisionCounts.offPage
  );
}

function toCandidate(
  rec: DesignRecommendation,
  source: CandidateSource,
  feedback: FeedbackState,
  profile: LayoutProfile,
  baseline: LayoutScore
): DesignCandidate {
  const score = scoreElements(rec.previewPage.elements || [], rec.previewPage, profile);
  const key = sourceKey(source, rec.id);
  const rank = Math.round(score.total + affinityDelta(key, feedback));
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
    uplift: score.total - baseline.total,
    learnKey: key,
    rationale: rec.why ?? describeScore(score),
    exploring: false,
    alternative: false,
  };
}

export function rankDesignCandidates(
  page: Page,
  advice?: AIDesignAdvice | null,
  options?: RankOptions
): DesignCandidate[] {
  const limit = options?.limit ?? 6;
  const feedback = options?.feedback ?? getFeedback();
  const showAll = options?.showAll ?? false;

  // What the page is and what it needs decide what may be offered at all.
  const diagnosis = diagnosePage(page);
  const { purpose, verdict, score: baseline } = diagnosis;
  const profile = layoutProfileFor(purpose);

  const recommendations = generateDesignRecommendations(page, advice).filter((rec) =>
    rec.id === 'ai-custom-vibe'
      ? isEligible(purpose, advice?.preferredLayout || 'ai-custom-vibe')
      : isEligible(purpose, rec.id)
  );

  // These are structural alternatives built from the user's own elements, not palette clones.
  // They face the same purpose gate as the recipes, or an editorial reframe could sneak back
  // in for a memo after the recipe filter.
  const composedVariants = composeVariants(page).filter((variant) => isEligible(purpose, variant.id));

  // The advice and the user's own tidy-up enter the same ranking as the blueprints: a suggestion
  // is a suggestion, and the score decides. The advice already arrives as its own recipe
  // (`ai-custom-vibe`), built from the prompt's layout and palette, so it needs no second card.
  let candidates: DesignCandidate[] = [
    ...recommendations.map((rec): DesignRecommendation =>
      rec.id === 'ai-custom-vibe' && advice ? { ...rec, title: `${advice.vibeTitle} · custom` } : rec
    ),
    ...composedVariants.map(
      (variant): DesignRecommendation => ({
        id: variant.id,
        title: variant.title,
        subtitle: variant.subtitle,
        why: variant.why,
        category: 'layouts',
        badge: 'Recompose',
        previewPage: variant.page,
      })
    ),
  ].map((rec) => toCandidate(rec, rec.id === 'ai-custom-vibe' ? 'advice' : 'blueprint', feedback, profile, baseline));

  // The user's own page, tightened, is always eligible: it never changes the document's nature.
  const tidy = documentVariant(page);
  if (tidy) {
    candidates.push(
      toCandidate(
        {
          id: 'document-tidy',
          title: 'Your page, tightened',
          subtitle: 'Your own layout, snapped to the margins and to shared edges',
          why: `Your layout, kept — ${tidy.moved} object${tidy.moved === 1 ? '' : 's'} snapped onto the margins and the lines their neighbours share.`,
          category: 'layouts',
          badge: 'Yours',
          previewPage: tidy.page,
        },
        'document',
        feedback,
        profile,
        baseline
      )
    );
  }

  // Safe: nothing lost, nothing broken. This is not a ranking preference; a suggestion that
  // deletes a signature or drops a box off the trim is withdrawn, however well it scores.
  candidates = candidates.filter((candidate) => {
    if (contentLoss(page, candidate.page).length > 0) return false;
    return !introducesHarm(baseline, candidate.score);
  });

  // A tidy that does not move the score has not tightened anything; it is not worth a card.
  candidates = candidates.filter((candidate) => candidate.id !== 'document-tidy' || candidate.uplift > 0);

  // Worth it. The bar is set by what the page needs:
  //   redesign   anything that beats the page (an empty page has no baseline worth comparing to,
  //              so every safe structure is a legitimate start)
  //   refine     a visible margin over the page, so a two-point shuffle never masquerades as a fix
  //   leave-alone   nothing is an improvement; the best three *alternatives* are shown as such
  if (!showAll) {
    const empty = page.elements.every((element) => element.visible === false);
    if (verdict === 'redesign' && !empty) candidates = candidates.filter((candidate) => candidate.uplift > 0);
    if (verdict === 'refine') {
      candidates = candidates.filter((candidate) =>
        candidate.id === 'document-tidy' ? candidate.uplift > 0 : candidate.uplift >= REFINEMENT_UPLIFT
      );
    }
    if (verdict === 'leave-alone') {
      candidates = candidates
        .filter((candidate) => candidate.id !== 'document-tidy')
        .sort((a, b) => b.rank - a.rank)
        .slice(0, ALTERNATIVES_WHEN_GOOD)
        .map((candidate) => ({ ...candidate, alternative: true }));
    }
  }

  // Keep exploring, but only once there is something learned to explore away from: nudge the
  // best candidate whose family has never been judged. Early on everything is new, and a badge
  // on all of it means nothing.
  const unexplored = candidates.filter((c) => !feedback[c.learnKey]);
  const bestOverall = candidates.reduce((best, c) => (c.score.total > best.score.total ? c : best), candidates[0]);
  if (candidates.length > 0 && hasEnoughEvidence(feedback) && unexplored.length > 0) {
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
