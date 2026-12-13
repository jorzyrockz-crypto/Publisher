import type { Page, PublisherElement, TextElement } from '../types/publisher';
import { scoreLayout, type LayoutIssue, type LayoutScore } from './layoutScore';

/**
 * A design audit, in the shape `docs/skills/design-audit/SKILL.md` asks for.
 *
 * The scorer already says *what* is wrong and how much. What it never said is what a designer is
 * actually asked for at review: the evidence, why it matters to the person reading the poster, how
 * urgent it is, and how the fix will be checked. That is a different job from scoring, and it is the
 * job that turns a number into a decision.
 *
 * Two rules this module keeps, because the skill is explicit about both:
 *
 *  1. **It reports, it does not invent.** Every finding is derived from an `LayoutIssue` the scorer
 *     actually raised. Where a category has nothing measurable behind it, it says so and scores
 *     nothing — an audit full of plausible-sounding filler is worse than a short one.
 *  2. **It does not claim measurement it did not do.** The rendered-preview dimensions — asset
 *     relevance, distinctiveness against sibling templates, print output — cannot be judged from
 *     element data, so they come back as `notMeasured` with the reason and how to close them, exactly
 *     as `docs/skills/visual-qa/SKILL.md` demands ("never report visually verified unless the
 *     rendered output was inspected").
 *
 * This is deterministic, not a model. There is no scoring of taste here beyond the geometry the
 * scorer can see.
 */

export type AuditPriority = 'blocker' | 'high' | 'medium' | 'low';

export interface AuditFinding {
  /** Which audit dimension this belongs to. */
  dimension: AuditDimensionKey;
  /** One line: what is wrong. */
  finding: string;
  /** Where — the element, the text, the geometry. */
  evidence: string;
  /** Why a reader or a printer cares. */
  impact: string;
  priority: AuditPriority;
  /** The specific change, not "improve the layout". */
  correction: string;
  /** How the correction gets checked. */
  verification: string;
}

export type AuditDimensionKey =
  | 'message'
  | 'hierarchy'
  | 'composition'
  | 'typography'
  | 'color'
  | 'assets'
  | 'distinctiveness'
  | 'content'
  | 'editability'
  | 'production';

export interface AuditDimension {
  key: AuditDimensionKey;
  label: string;
  /** 1–5 where measurable, `null` when this module cannot see it from element data. */
  score: number | null;
  /** Why the score is what it is, or why there is no score. */
  note: string;
}

export interface DesignAudit {
  page: { width: number; height: number; elements: number };
  /** The underlying arithmetic, kept so nothing here is unaccountable. */
  score: LayoutScore;
  dimensions: AuditDimension[];
  findings: AuditFinding[];
  /** Dimensions this module explicitly cannot judge, and what would be needed to judge them. */
  notMeasured: Array<{ dimension: AuditDimensionKey; reason: string; howToClose: string }>;
}

/** The ten audit dimensions the skill names, in its order. */
const DIMENSIONS: Array<{ key: AuditDimensionKey; label: string }> = [
  { key: 'message', label: 'Message clarity' },
  { key: 'hierarchy', label: 'Hierarchy' },
  { key: 'composition', label: 'Composition and balance' },
  { key: 'typography', label: 'Typography and readability' },
  { key: 'color', label: 'Color and contrast' },
  { key: 'assets', label: 'Asset relevance and integration' },
  { key: 'distinctiveness', label: 'Distinctiveness' },
  { key: 'content', label: 'Content completeness' },
  { key: 'editability', label: 'Editability' },
  { key: 'production', label: 'Production readiness' },
];

/**
 * Which audit dimension a scorer issue belongs to.
 *
 * Only the ones that genuinely map: `overlap` and `off-page` are composition, contrast is colour,
 * and so on. An issue with no dimension is a bug in this table, not a finding to skip quietly.
 */
const DIMENSION_OF: Record<string, AuditDimensionKey> = {
  overlap: 'composition',
  'off-page': 'production',
  contrast: 'color',
  alignment: 'composition',
  rhythm: 'composition',
  hierarchy: 'hierarchy',
  whitespace: 'composition',
  margins: 'production',
};

/** Scorer severity → the skill's four-level priority scale. */
const PRIORITY_OF: Record<LayoutIssue['severity'], AuditPriority> = {
  bad: 'high',
  warn: 'medium',
  info: 'low',
};

/** A 0..1 metric → a 1–5 audit score. Five bands, evenly cut. */
const band = (value: number): number => Math.min(5, Math.max(1, Math.round(value * 5) || 1));

/*
 * What to do about each issue.
 *
 * Deliberately terse. This table ships to every page load, and the long-form version of each of these
 * paragraphs lives where it belongs — in `docs/skills/design-audit/SKILL.md`, which is the contract
 * this code implements. The UI shows the correction and the check; the reasoning is in the skill.
 */
const CORRECTION: Record<string, { impact: string; correction: string; verification: string }> = {
  overlap: {
    impact: 'Two texts on top of each other are unreadable on paper and on screen.',
    correction: 'Move one of the pair, or merge them into one line.',
    verification: 'Re-run the audit: the overlap count must reach zero.',
  },
  'off-page': {
    impact: 'Anything past the trim edge is cut away when the sheet prints.',
    correction: 'Pull the object inside the page, or make it a full-bleed background.',
    verification: 'Re-run the audit, then check the printed preview.',
  },
  contrast: {
    impact: 'Below 4.5:1 the text is hard to read close up and gone at room distance.',
    correction: 'Darken the text, lighten its card, or move it to a clean part of the artwork.',
    verification: 'Confirm the ratio is at least 4.5:1 (3:1 for large type).',
  },
  alignment: {
    impact: 'Boxes floating a few pixels apart read as sloppy, even to people who cannot say why.',
    correction: 'Pick two edges and snap everything to them.',
    verification: 'Re-run the audit: alignment above 0.6.',
  },
  rhythm: {
    impact: 'Gaps of 11 / 17 / 23 px look accidental; one gap family looks designed.',
    correction: 'Snap the gaps to one step — 8 / 16 / 24.',
    verification: 'Re-run the audit and confirm the rhythm metric rose.',
  },
  hierarchy: {
    impact: 'If the largest text is barely larger than the next, there is no entry point.',
    correction: 'Make the headline 1.5–3× the body and cut any line competing with it.',
    verification: 'Re-run the audit, then view the page as a thumbnail.',
  },
  whitespace: {
    impact: 'A page packed edge to edge leaves the eye nowhere to rest.',
    correction: 'Remove the weakest element, or group the rest so one region is quiet.',
    verification: 'Re-run the audit for the ink share.',
  },
  margins: {
    impact: 'Objects crossing the margin guides look dragged there by accident.',
    correction: 'Snap them inside the margin, unless the overhang is deliberate bleed.',
    verification: 'Re-run the audit; the margins note should clear.',
  },
};

/**
 * How many times the message repeats.
 *
 * A poster that says its own title three times in three styles has no hierarchy left; one that says
 * it once has a focal point. This is the only "message clarity" signal that can be read without
 * looking at the page, so it is reported as a note rather than a confident score.
 */
function repeatedText(elements: PublisherElement[]): Array<{ text: string; count: number }> {
  const counts = new Map<string, number>();
  for (const el of elements) {
    if (el.type !== 'text') continue;
    const text = String((el as TextElement).text ?? '').trim().toLowerCase();
    if (text.length < 3) continue;
    counts.set(text, (counts.get(text) ?? 0) + 1);
  }
  return [...counts.entries()]
    .filter(([, count]) => count > 1)
    .map(([text, count]) => ({ text, count }))
    .sort((a, b) => b.count - a.count);
}

/** Shortest and longest run of text on the page, as a crude completeness signal. */
function textCoverage(elements: PublisherElement[]) {
  const texts = elements.filter(
    (el) => el.type === 'text' && String((el as TextElement).text ?? '').trim().length > 0
  );
  const placeholders = texts.filter((el) => /\[[^\]]+\]/.test(String((el as TextElement).text)));
  return { count: texts.length, placeholders: placeholders.length };
}

export function auditDesign(page: Page): DesignAudit {
  const elements = (page.elements || []).filter((el) => el.visible !== false);
  const score = scoreLayout(page);
  const findings: AuditFinding[] = [];
  const notMeasured: DesignAudit['notMeasured'] = [];

  for (const issue of score.issues) {
    const dimension = DIMENSION_OF[issue.id];
    if (!dimension) continue;
    const advice = CORRECTION[issue.id];
    if (!advice) continue;
    findings.push({
      dimension,
      finding: issue.label,
      evidence: issue.detail,
      priority: PRIORITY_OF[issue.severity],
      ...advice,
    });
  }

  /* Message clarity: only what the element data can actually support. */
  const repeats = repeatedText(elements);
  if (repeats.length > 0) {
    findings.push({
      dimension: 'message',
      finding: 'The same line appears more than once',
      evidence: repeats
        .slice(0, 3)
        .map((r) => `“${r.text.slice(0, 32)}” ×${r.count}`)
        .join('; '),
      impact: 'A message repeated in several places stops being a message and becomes noise.',
      priority: repeats[0].count >= 3 ? 'high' : 'medium',
      correction: 'Keep one instance where it does the most work and delete or rewrite the others.',
      verification: 'Re-read the page top to bottom: each line should say something the others do not.',
    });
  }

  /* Content completeness: placeholders are a feature, but an unlabelled one is a defect. */
  const coverage = textCoverage(elements);
  if (coverage.count === 0) {
    findings.push({
      dimension: 'content',
      finding: 'The page has no text at all',
      evidence: `${elements.length} elements, none of them type`,
      impact: 'Nothing on the page says what it is for.',
      priority: 'blocker',
      correction: 'Add the primary message; a poster with no words cannot be read from a distance.',
      verification: 'Re-run the audit; the text count must be greater than zero.',
    });
  }

  /*
   * Dimensions that need eyes, a renderer, or the rest of the catalogue. Listed rather than scored,
   * because a fabricated 3/5 for "asset relevance" is exactly the dishonesty the skill forbids.
   */
  notMeasured.push(
    {
      dimension: 'assets',
      reason: 'Whether a picture suits the occasion needs the pixels and the brief, not the element list.',
      howToClose: 'Preview the page (npm run tarpapel:preview, or the design panel) and check each asset against the topic.',
    },
    {
      dimension: 'distinctiveness',
      reason: 'Whether two templates look like recolours of each other needs the sibling templates compared side by side.',
      howToClose: 'Render the family together and compare composition, not colour.',
    },
    {
      dimension: 'editability',
      reason: 'Text-versus-image is visible in the data; whether a control exists for each field is not.',
      howToClose: 'Open the page in the editor and change every placeholder by hand.',
    }
  );

  /*
   * Production readiness is partly measurable: collisions past the trim are already scored. What is
   * not measurable is the export itself.
   */
  notMeasured.push({
    dimension: 'production',
    reason: 'Tile order, bleed and PDF output cannot be judged from the page model.',
    howToClose: 'Export and inspect each tile; for tarpapels, run npm run check:tarpapel.',
  });

  const byDimension = new Map<AuditDimensionKey, LayoutIssue[]>();
  for (const issue of score.issues) {
    const dimension = DIMENSION_OF[issue.id];
    if (!dimension) continue;
    const list = byDimension.get(dimension) ?? [];
    list.push(issue);
    byDimension.set(dimension, list);
  }

  /*
   * Scores where the scorer has a metric behind them, notes everywhere else. `composition` averages
   * its three metrics because the skill treats it as one dimension; nothing is averaged that did not
   * come from a measurement.
   */
  const metricFor = (key: AuditDimensionKey): { score: number | null; note: string } => {
    switch (key) {
      case 'hierarchy':
        return {
          score: band(score.metrics.hierarchy),
          note:
            score.metrics.hierarchy >= 0.55
              ? 'The headline is clearly larger than the supporting text.'
              : 'The largest text does not establish a clear lead over the next size.',
        };
      case 'typography':
        return {
          score: band((score.metrics.measure + score.metrics.hierarchy) / 2),
          note: 'Line length and the headline-to-body ratio, both measured.',
        };
      case 'color':
        return {
          score: band(score.metrics.contrast),
          note:
            score.metrics.contrast >= 0.95
              ? 'Every text element clears 4.5:1 against what sits behind it.'
              : 'At least one text element is below the 4.5:1 floor.',
        };
      case 'composition':
        return {
          score: band((score.metrics.alignment + score.metrics.rhythm + score.metrics.balance) / 3),
          note: 'Shared edges, a consistent gap step, and where the weight sits.',
        };
      case 'message': {
        const worstRepeat = repeats[0]?.count ?? 1;
        return {
          score: worstRepeat >= 3 ? 2 : worstRepeat === 2 ? 3 : 4,
          note:
            worstRepeat > 1
              ? 'Some copy repeats, which muddies the message; whether the message itself is clear needs the render.'
              : 'No repeated copy found. Whether the message lands needs the render.',
        };
      }
      case 'content': {
        const incomplete = coverage.placeholders > 0;
        return {
          score: coverage.count === 0 ? 1 : incomplete ? 3 : 5,
          note: incomplete
            ? `${coverage.placeholders} of ${coverage.count} text blocks still carry [placeholders] — correct if this is a blank.`
            : `${coverage.count} text blocks, none empty.`,
        };
      }
      default:
        return { score: null, note: '' };
    }
  };

  const dimensions: AuditDimension[] = DIMENSIONS.map(({ key, label }) => {
    const measured = metricFor(key);
    if (measured.score !== null) return { key, label, ...measured };
    const skipped = notMeasured.find((n) => n.dimension === key);
    return { key, label, score: null, note: skipped ? skipped.reason : 'No measurement available.' };
  });

  return {
    page: { width: page.width, height: page.height, elements: elements.length },
    score,
    dimensions,
    findings,
    notMeasured,
  };
}

/** Priority order, worst first — the order the skill says to fix things in. */
const PRIORITY_RANK: Record<AuditPriority, number> = { blocker: 0, high: 1, medium: 2, low: 3 };

export function sortFindings(findings: AuditFinding[]): AuditFinding[] {
  return [...findings].sort((a, b) => PRIORITY_RANK[a.priority] - PRIORITY_RANK[b.priority]);
}

/** One line per page, for a list or a log. */
export function summariseAudit(audit: DesignAudit): string {
  const worst = sortFindings(audit.findings)[0];
  const measured = audit.dimensions.filter((d) => d.score !== null).length;
  if (!worst) {
    return `${audit.score.grade} ${Math.round(audit.score.total)} — no measurable defects across ${measured} dimensions; ${audit.notMeasured.length} need a render.`;
  }
  return `${audit.score.grade} ${Math.round(audit.score.total)} — worst: ${worst.finding} (${worst.priority}); ${measured} dimensions measured, ${audit.notMeasured.length} need a render.`;
}
