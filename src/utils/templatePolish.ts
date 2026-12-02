import type {
  DocumentProject,
  Page,
  PublisherElement,
  ShapeElement,
  TextElement,
} from "../types/publisher";
import type { TemplateCategory } from "../constants/templates";
import { coveredArea, textBackdrop } from "./layoutScore";
import { contrastRatio, relativeLuminance } from "./documentPalette";
import {
  artworkFor,
  heroArtworkFor,
  isTypeOnlyCategory,
} from "../constants/generatedArtwork";
import { composeEditorial } from "./editorialComposition";
import { scoreElements } from "./layoutScore";

/**
 * The design pass every template goes through.
 *
 * The shipped templates were drawn by hand, one at a time, and they show it in the same four
 * places over and over: gaps that are 13px instead of 16, boxes that stop 9px short of the
 * margin, text that was never checked against what is behind it, and pages with no photograph on
 * them at all. Fixing 292 layouts by hand is not the job — a rule set that fixes those four
 * things is, and it keeps working for templates added later.
 *
 * Rules, in the order they run:
 *   1. artwork   — image slots get real artwork; visual categories get a hero behind the type
 *   2. margins   — things that stop just short of a margin snap to it
 *   3. grid      — remaining edges land on an 8px step
 *   4. rhythm    — vertical gaps between stacked blocks become multiples of 8
 *   5. contrast  — text is pushed until it passes AA against its own backdrop
 *   6. density   — a page that is over-full loses weight from its decorative shapes
 *
 * Every rule is conservative on purpose: nothing moves more than 24px, nothing changes order,
 * and a rule that cannot help leaves the element exactly where it was.
 */

export interface PolishStats {
  artwork: number;
  heroes: number;
  snappedToMargins: number;
  snappedToGrid: number;
  rhythm: number;
  contrast: number;
  lightened: number;
  /** Pages where the tidied layout won. */
  tidied: number;
  /** Pages where the editorial composition won. */
  composed: number;
  /** Pages left exactly as authored, because nothing improved on them. */
  keptOriginal: number;
}

const emptyStats = (): PolishStats => ({
  artwork: 0,
  heroes: 0,
  snappedToMargins: 0,
  snappedToGrid: 0,
  rhythm: 0,
  contrast: 0,
  lightened: 0,
  tidied: 0,
  composed: 0,
  keptOriginal: 0,
});

export const TEMPLATE_POLISH_STATS: PolishStats = emptyStats();

/** 8px is the step; 24px is how far a thing may move to find it. */
const STEP = 8;
const SNAP_LIMIT = 24;

const hexToRgb = (hex: string): [number, number, number] | null => {
  const clean = hex.replace("#", "").trim();
  if (clean.length !== 3 && clean.length !== 6) return null;
  const full =
    clean.length === 3
      ? clean
          .split("")
          .map((c) => c + c)
          .join("")
      : clean;
  const value = Number.parseInt(full, 16);
  if (!Number.isFinite(value)) return null;
  return [(value >> 16) & 255, (value >> 8) & 255, value & 255];
};

const rgbToHex = (rgb: [number, number, number]) =>
  `#${rgb
    .map((v) =>
      Math.round(Math.min(255, Math.max(0, v)))
        .toString(16)
        .padStart(2, "0"),
    )
    .join("")}`;

/** Moves `color` toward `target` by `amount` (0..1). */
export function mixHex(color: string, target: string, amount: number): string {
  const a = hexToRgb(color);
  const b = hexToRgb(target);
  if (!a || !b) return color;
  return rgbToHex([
    a[0] + (b[0] - a[0]) * amount,
    a[1] + (b[1] - a[1]) * amount,
    a[2] + (b[2] - a[2]) * amount,
  ]);
}

const isBackgroundShape = (el: PublisherElement, page: Page) =>
  (el.type === "shape" || el.type === "image") &&
  el.width * el.height >= page.width * page.height * 0.85;

/** Distance to the nearest margin edge, if it is worth closing. */
function marginSnap(value: number, edges: number[]): number | null {
  let bestDistance = Number.POSITIVE_INFINITY;
  let bestTarget: number | null = null;
  edges.forEach((edge) => {
    const distance = Math.abs(edge - value);
    if (distance > 0 && distance <= SNAP_LIMIT && distance < bestDistance) {
      bestDistance = distance;
      bestTarget = edge;
    }
  });
  return bestTarget;
}

const snapToStep = (value: number) => Math.round(value / STEP) * STEP;

/** 1. Image slots get artwork; visual pages get a hero behind the type. */
export function placeArtwork(
  page: Page,
  category: TemplateCategory,
  stats: PolishStats,
  hint = "",
): PublisherElement[] {
  const isPortrait = page.height >= page.width;
  const elements = page.elements.map((el) => {
    if (el.type !== "image") return el;
    // Narrow to ImageElement so image-only metadata stays correctly typed.
    const image = el;
    // A logo slot is deliberately empty (see ImageElement.slotKind): it is filled by a person, with
    // the crest of the school that is handing the certificate out. Stock art there is the one thing
    // every user would have to undo first.
    if (image.slotKind === "logo") return el;
    // Inline SVG is a valid, fully authored image source (many built-in illustrations use it).
    // Replace only genuinely empty or explicitly tagged placeholder slots; never mistake an SVG
    // illustration for a blank frame and silently swap the template designer's artwork.
    const looksPlaceholder = !image.src || image.isPlaceholder === true;
    if (!looksPlaceholder) return el;
    const art = artworkFor(
      category,
      el.width >= el.height ? "landscape" : "portrait",
      `${hint} ${page.name}`,
    );
    if (!art) return el;
    stats.artwork += 1;
    return { ...image, src: art.src, name: art.name } as PublisherElement;
  });

  // Certificates and formal reports should not acquire a full-page stock photograph
  // merely because their page has few elements. Their hierarchy, seals, borders, and
  // whitespace are the composition; keep any explicitly authored image slots above.
  if (
    isTypeOnlyCategory(category) ||
    category === "Certificate" ||
    category === "Narrative Report"
  ) return elements;

  // Any picture at all counts, full bleed included: a template that already ships its own
  // photograph must not get a second one stacked on top of it (with a veil over both).
  const alreadyHasPhoto = elements.some(
    (el) => el.type === "image" && (el as PublisherElement & { src?: string }).src,
  );
  const hero = heroArtworkFor(category, isPortrait, `${hint} ${page.name}`);
  // A hero only goes in where the page is visibly bare of imagery: adding one behind a busy
  // page would hide the design it was meant to improve.
  const lowCoverage = elements.length <= 12;
  if (alreadyHasPhoto || !hero || !lowCoverage) return elements;

  const heroElement = {
    id: `tpl-art-${page.id}`,
    type: "image",
    name: hero.name,
    src: hero.src,
    x: 0,
    y: 0,
    width: page.width,
    height: page.height,
    rotation: 0,
    zIndex: 0,
    opacity: hero.tone === "light" ? 0.9 : 1,
    imageFit: "cover",
    imageScale: 1,
    imageRotation: 0,
    flipH: false,
    flipV: false,
    panX: 0,
    panY: 0,
    locked: true,
  } as unknown as PublisherElement;

  // A veil in the page's own colour, so the photograph reads as a tinted panel and the type keeps
  // the contrast it was designed with. A hero without a veil puts body copy straight onto texture,
  // which is the fastest way to make a page unreadable. On a dark page the veil stays light-handed:
  // white type on a dark photograph is readable already, and dimming it to nothing loses the art.
  const darkPage = relativeLuminance(page.backgroundColor || "#ffffff") < 0.4;
  const veil = {
    id: `tpl-veil-${page.id}`,
    type: "shape",
    name: "Hero veil",
    shapeType: "rectangle",
    x: 0,
    y: 0,
    width: page.width,
    height: page.height,
    rotation: 0,
    zIndex: 1,
    fillColor: page.backgroundColor || "#ffffff",
    // Enough tint to lift type off the photograph, not enough to hide it: a hero at 85% of the page
    // colour read as a solid panel with an image ghosting behind it. Light pages keep slightly more
    // because dark ink over a mid-tone photo is the fragile case; a dark page's white type is
    // readable already.
    opacity: darkPage ? 0.25 : 0.3,
    // The shape is a fill, not an outline. Without this the renderer subtracts an absent stroke
    // width from the rect and the veil paints as `NaN`.
    strokeWidth: 0,
    locked: true,
  } as unknown as PublisherElement;

  // Everything else has to sit above it — shifted by the same amount, so the stacking order the
  // template was authored with is preserved. Collapsing everything to one level destroys the ties
  // that decide whether a heading sits on its colour bar or behind it.
  const lifted = elements.map((el) => ({
    ...el,
    zIndex: el.zIndex + 2,
  }));
  stats.heroes += 1;
  return [heroElement, veil, ...lifted];
}

/** 2 + 3. Essential text is clamped to the configured safe area; other content keeps intentional bleed. */
function alignToGrid(
  page: Page,
  elements: PublisherElement[],
  stats: PolishStats,
  enforceTextSafeArea = false,
): PublisherElement[] {
  const m = page.margins;
  const rightEdge = page.width - m.right;
  const bottomEdge = page.height - m.bottom;

  return elements.map((el) => {
    if (el.type === "text" && enforceTextSafeArea) {
      const next = { ...el };
      const safeWidth = Math.max(1, rightEdge - m.left);
      const safeHeight = Math.max(1, bottomEdge - m.top);
      const width = Math.min(next.width, safeWidth);
      const height = Math.min(next.height, safeHeight);
      const x = Math.min(Math.max(next.x, m.left), rightEdge - width);
      const y = Math.min(Math.max(next.y, m.top), bottomEdge - height);
      if (width !== next.width || height !== next.height) {
        const scale = Math.min(width / next.width, height / next.height);
        next.fontSize = Math.max(8, Math.floor(next.fontSize * scale));
        next.width = width;
        next.height = height;
      }
      if (x !== next.x || y !== next.y || width !== el.width || height !== el.height) {
        stats.snappedToMargins += 1;
      }
      next.x = x;
      next.y = y;
      return next;
    }

    // Authored image geometry is deliberate art direction. Keep photos, illustrations, and
    // logo slots exactly where the template designer placed them; only text and ordinary
    // unlocked furniture participate in margin/grid snapping.
    if (el.type === "image" || isBackgroundShape(el, page) || el.locked === true) return el;
    const next = { ...el };

    const xTarget =
      marginSnap(next.x, [m.left]) ??
      marginSnap(next.x + next.width, [rightEdge]);
    if (xTarget !== null) {
      next.x = xTarget === m.left ? m.left : rightEdge - next.width;
      stats.snappedToMargins += 1;
    } else {
      const snapped = snapToStep(next.x);
      if (Math.abs(snapped - next.x) > 0 && Math.abs(snapped - next.x) <= 4) {
        next.x = snapped;
        stats.snappedToGrid += 1;
      }
    }

    const yTarget =
      marginSnap(next.y, [m.top]) ??
      marginSnap(next.y + next.height, [bottomEdge]);
    if (yTarget !== null) {
      next.y = yTarget === m.top ? m.top : bottomEdge - next.height;
      stats.snappedToMargins += 1;
    } else {
      const snapped = snapToStep(next.y);
      if (Math.abs(snapped - next.y) > 0 && Math.abs(snapped - next.y) <= 4) {
        next.y = snapped;
        stats.snappedToGrid += 1;
      }
    }

    return next;
  });
}

/** 4. Gaps in a vertical stack become multiples of the step, biggest offenders first. */
function normaliseRhythm(
  page: Page,
  elements: PublisherElement[],
  stats: PolishStats,
): PublisherElement[] {
  const content = elements
    .filter((el) => !isBackgroundShape(el, page) && el.type !== "image")
    .sort((a, b) => a.y - b.y);

  const result = [...elements];

  for (let i = 1; i < content.length; i += 1) {
    const above = content[i - 1];
    const below = content[i];
    // Only pairs that share a column are a stack.
    const overlapsX =
      below.x < above.x + above.width && below.x + below.width > above.x;
    if (!overlapsX) continue;

    const gap = below.y - (above.y + above.height);
    if (gap < 2 || gap > 160) continue;
    const target = Math.max(STEP, snapToStep(gap));
    const delta = target - gap;
    if (delta === 0 || Math.abs(delta) > 8) continue;

    const index = result.findIndex((el) => el.id === below.id);
    if (index === -1) continue;
    const moved = { ...result[index], y: result[index].y + delta };
    if (moved.y + moved.height > page.height - page.margins.bottom + 1)
      continue;
    result[index] = moved;
    stats.rhythm += 1;

    // Keep the stack intact: everything below this block moves with it.
    for (let j = i + 1; j < content.length; j += 1) {
      const followIndex = result.findIndex((el) => el.id === content[j].id);
      if (followIndex === -1) continue;
      const follower = result[followIndex];
      if (
        follower.y + follower.height + delta >
        page.height - page.margins.bottom + 1
      )
        break;
      result[followIndex] = { ...follower, y: follower.y + delta };
    }
  }

  return result;
}

/** 5. Text is pushed toward the ink that reads on its backdrop until it passes AA. */
function fixContrast(
  page: Page,
  elements: PublisherElement[],
  stats: PolishStats,
): PublisherElement[] {
  return elements.map((el) => {
    if (el.type !== "text") return el;
    const text = el as TextElement;
    if (!text.color || text.color === "transparent") return text;
    if (text.highlightColor && text.highlightColor !== "transparent")
      return text;

    const backdrop = textBackdrop(
      text,
      elements,
      page.backgroundColor || "#ffffff",
    );
    if (!backdrop) return text; // photograph or gradient — cannot judge, so do not touch

    let ratio = contrastRatio(text.color, backdrop);
    if (ratio >= 4.5) return text;

    // Which way is "away"? Compare against white and black and take the shorter walk.
    const towardWhite = contrastRatio("#f8fafc", backdrop);
    const target = towardWhite >= 4.5 ? "#f8fafc" : "#111827";

    for (let step = 1; step <= 10; step += 1) {
      const candidate = mixHex(text.color, target, step / 10);
      ratio = contrastRatio(candidate, backdrop);
      if (ratio >= 4.5) {
        stats.contrast += 1;
        if (target === "#f8fafc") stats.lightened += 1;
        return { ...text, color: candidate };
      }
    }

    // Even fully mixed it does not pass: take the best we reached.
    stats.contrast += 1;
    return { ...text, color: target };
  });
}

/** 6. A page that is too full loses weight from its decoration, not its content. */
function relieveDensity(
  page: Page,
  elements: PublisherElement[],
  stats: PolishStats,
): PublisherElement[] {
  const pageArea = Math.max(1, page.width * page.height);
  const initialCoverage = coveredArea(elements, page.width, page.height) / pageArea;
  if (initialCoverage <= 0.78) return elements;

  // Shrink the biggest decorations (shapes, not text or pictures) a little, keeping their
  // centres, until actual covered area is back inside the comfortable band. Overlapping layers
  // are not counted twice, and a fully covered decoration is left alone if shrinking it reveals
  // no additional whitespace. Locked furniture remains untouched.
  let working = elements;
  let covered = coveredArea(working, page.width, page.height);
  const decorations = elements
    .filter(
      (el): el is ShapeElement =>
        el.type === "shape" && !isBackgroundShape(el, page) && el.locked !== true,
    )
    .sort((a, b) => b.width * b.height - a.width * a.height);

  for (const decoration of decorations.slice(0, 3)) {
    if (covered / pageArea <= 0.72) break;
    const w = Math.max(1, Math.round(decoration.width * 0.88));
    const h = Math.max(1, Math.round(decoration.height * 0.88));
    const cx = decoration.x + decoration.width / 2;
    const cy = decoration.y + decoration.height / 2;
    const candidate = working.map((el) =>
      el.id === decoration.id
        ? {
            ...el,
            width: w,
            height: h,
            x: Math.round(cx - w / 2),
            y: Math.round(cy - h / 2),
          }
        : el,
    );
    const nextCovered = coveredArea(candidate, page.width, page.height);
    if (nextCovered >= covered) continue;
    working = candidate;
    covered = nextCovered;
    stats.lightened += 1;
  }
  return working;
}

export function polishPage(page: Page, category: TemplateCategory, hint = ''): Page {
  let elements = placeArtwork(page, category, TEMPLATE_POLISH_STATS, hint);
  // Certificate-specific furniture and fixed-format forms retain their authored geometry.
  if (category !== 'Certificate' && category !== 'Champs Reading') {
    elements = alignToGrid(page, elements, TEMPLATE_POLISH_STATS);
    elements = normaliseRhythm(page, elements, TEMPLATE_POLISH_STATS);
  }
  elements = fixContrast(page, elements, TEMPLATE_POLISH_STATS);
  if (category !== 'Certificate' && category !== 'Champs Reading') {
    elements = relieveDensity(page, elements, TEMPLATE_POLISH_STATS);
  }
  const tidied: Page = { ...page, elements };

  // Three candidates, best one wins. A composition is only eligible when it preserves
  // every authored text element verbatim. Otherwise an attractive redesign could silently
  // discard editable event details, names, dates or legal copy from the source template.
  const composed = composeEditorial(page, category, hint);
  const sourceText = page.elements.filter((el): el is TextElement => el.type === 'text');
  const composedPreservesCopy =
    !!composed &&
    sourceText.every((source) =>
      composed.elements.some(
        (candidate) =>
          candidate.type === 'text' &&
          candidate.id === source.id &&
          (candidate as TextElement).text === source.text,
      ),
    );
  const safeComposed = composedPreservesCopy ? composed : null;
  const candidates: Page[] = safeComposed ? [page, tidied, safeComposed] : [page, tidied];
  // A page carrying artwork wins a near-tie. A template with a photograph behind its type reads
  // as designed where the same template on flat colour reads as unfinished, so when two candidates
  // score within a point of each other the one with the picture is the better template.
  const rank = (candidate: Page) =>
    scoreElements(candidate.elements, candidate).total +
    (candidate.elements.some(
      (el) => el.type === "image" && el.width * el.height > candidate.width * candidate.height * 0.5,
    )
      ? 0.9
      : 0);
  const best = candidates.reduce((winner, candidate) => (rank(candidate) > rank(winner) ? candidate : winner));

  if (best === tidied) TEMPLATE_POLISH_STATS.tidied += 1;
  else if (best === safeComposed) TEMPLATE_POLISH_STATS.composed += 1;
  else TEMPLATE_POLISH_STATS.keptOriginal += 1;

  return best;
}

/** Every word on the page, used to pick artwork the copy actually suits. */
function hintFor(project: DocumentProject): string {
  const words = project.pages.flatMap((page) =>
    page.elements.flatMap((el) =>
      el.type === "text" ? [String((el as TextElement).text || "")] : [],
    ),
  );
  return `${project.name} ${words.join(" ")}`.toLowerCase();
}

export function polishProject(
  project: DocumentProject,
  category: TemplateCategory,
): DocumentProject {
  const hint = hintFor(project);
  return {
    ...project,
    pages: project.pages.map((page) => {
      const polished = polishPage(page, category, hint);
      // Apply strict safe-area rules to the template catalogue only. Certificate-specific
      // furniture and fixed-format forms retain their authored geometry.
      return category === "Champs Reading" || category === "Certificate"
        ? polished
        : {
            ...polished,
            elements: alignToGrid(
              polished,
              polished.elements,
              TEMPLATE_POLISH_STATS,
              true,
            ),
          };
    }),
  };
}
