/**
 * Backdrop Studio's renderer — the procedural engine, on its own.
 *
 * This was `generateProceduralArtwork` inside `aiImageGenerator.ts`, where it was one of three engines behind a
 * prompt box. It moved out for one reason: a page backdrop is a different job from a picture. A picture is asked
 * "what should this be?", framed in one of four fixed ratios and dropped on the page as a sticker. A backdrop is
 * asked "what does the page look like behind its text?", and the answer is the page's own pixels — 794 × 1123 for
 * A4, 1123 × 794 landscape, whatever letter happens to be. Rendering a 768² square and covering it into a portrait
 * sheet throws away 46 % of the height the motif was drawn for.
 *
 * So everything here takes `{ width, height }` and never assumes a ratio. The only other difference from the old
 * engine is the motif list: those eleven were *picture* subjects (a bokeh field, a low-poly object, a Matisse face).
 * These eleven are *grounds* — paper, gradients, ruled lines — chosen so that type can sit on top of them.
 *
 * Zero dependencies: no React, no app state, no CSS tokens. It draws to a canvas you hand it, which is what lets the
 * modal export it, preview it, and the gate measure it without a browser.
 *
 *   · `renderBackdropToCanvas(canvas, config)` — live preview, at whatever the canvas is sized to.
 *   · `renderBackdropDataUrl(config)`         — the export, at the page's exact pixels.
 *
 * Both run the same `paint()` so a preview and its export can never disagree.
 */

/* ── shared curve and noise ──────────────────────────────────────────────────────────── */

/**
 * FNV-1a. Small, fast, and — the reason it is here rather than `Math.random()` — stable across runs, so the same
 * seed redraws the same backdrop after a reload. That is what makes Shuffle a *choice* rather than a lottery.
 */
export function hashString(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i += 1) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/** mulberry32. Deterministic, and good enough for art direction rather than cryptography. */
export function createRng(seed: number): () => number {
  let s = seed || 1337;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/* ── cached tileable noise pattern (fast grain, no getImageData readback) ────────────── */

let cachedGrainCanvas: HTMLCanvasElement | null = null;
function getGrainTileCanvas(): HTMLCanvasElement | null {
  if (typeof document === 'undefined') return null;
  if (cachedGrainCanvas) return cachedGrainCanvas;
  const size = 128;
  const tile = document.createElement('canvas');
  tile.width = size;
  tile.height = size;
  const tctx = tile.getContext('2d');
  if (!tctx) return null;
  const img = tctx.createImageData(size, size);
  const d = img.data;
  const tileRng = createRng(918273);
  for (let i = 0; i < d.length; i += 4) {
    const v = Math.round(128 + (tileRng() - 0.5) * 210);
    const clamped = Math.max(0, Math.min(255, v));
    d[i] = clamped;
    d[i + 1] = clamped;
    d[i + 2] = clamped;
    d[i + 3] = 255;
  }
  tctx.putImageData(img, 0, 0);
  cachedGrainCanvas = tile;
  return tile;
}

/* ── motifs ──────────────────────────────────────────────────────────────────────────── */

export type BackdropMotif =
  /* Gradients — no edges, no subjects, just light. */
  | 'aurora-mesh'
  | 'pastel-wash'
  | 'radial-spotlight'
  /* Paper & Surfaces — these carry a material, and their grain matters more than their colour. */
  | 'certificate-parchment'
  | 'watercolour-paper'
  | 'chalkboard-slate'
  | 'subtle-linen'
  /* Patterns — a rule the eye can follow, which is what makes them read as a template. */
  | 'geometric-grid'
  | 'polka-confetti'
  | 'notebook-ruled'
  | 'corner-ornament-wash'
  | 'dot-grid'
  | 'graph-paper'
  | 'diploma-guilloche'
  | 'craft-corkboard'
  | 'bulletin-border';

export type BackdropMotifGroup = 'Gradients' | 'Paper & Surfaces' | 'Patterns';

export interface BackdropMotifSpec {
  id: BackdropMotif;
  label: string;
  group: BackdropMotifGroup;
  /** One line under the chip: what kind of page this ground is for. */
  useFor: string;
}

export const BACKDROP_MOTIFS: BackdropMotifSpec[] = [
  {
    id: 'aurora-mesh',
    label: 'Aurora Mesh',
    group: 'Gradients',
    useFor: 'Soft colour behind a big heading',
  },
  {
    id: 'pastel-wash',
    label: 'Pastel Wash',
    group: 'Gradients',
    useFor: 'Handouts and reading sheets',
  },
  {
    id: 'radial-spotlight',
    label: 'Radial Spotlight',
    group: 'Gradients',
    useFor: 'Centring one name or one title',
  },
  {
    id: 'certificate-parchment',
    label: 'Parchment',
    group: 'Paper & Surfaces',
    useFor: 'Certificates and awards',
  },
  {
    id: 'watercolour-paper',
    label: 'Watercolour Paper',
    group: 'Paper & Surfaces',
    useFor: 'Invitations, thank-you cards',
  },
  {
    id: 'chalkboard-slate',
    label: 'Chalkboard Slate',
    group: 'Paper & Surfaces',
    useFor: 'Anything written in white chalk or cream ink',
  },
  {
    id: 'subtle-linen',
    label: 'Subtle Linen',
    group: 'Paper & Surfaces',
    useFor: 'Programmes and menu cards',
  },
  {
    id: 'geometric-grid',
    label: 'Geometric Grid',
    group: 'Patterns',
    useFor: 'Tables and tally sheets',
  },
  {
    id: 'polka-confetti',
    label: 'Polka Confetti',
    group: 'Patterns',
    useFor: 'Bingo cards, name tags, parties',
  },
  {
    id: 'notebook-ruled',
    label: 'Notebook Ruled',
    group: 'Patterns',
    useFor: 'Worksheets and writing frames',
  },
  {
    id: 'corner-ornament-wash',
    label: 'Corner Ornament',
    group: 'Patterns',
    useFor: 'Frames a page without touching the middle',
  },
  {
    id: 'dot-grid',
    label: 'Dot Grid',
    group: 'Patterns',
    useFor: 'Planners, checklists, and bullet sheets',
  },
  {
    id: 'graph-paper',
    label: 'Graph Paper',
    group: 'Patterns',
    useFor: 'Math, science, and engineering handouts',
  },
  {
    id: 'diploma-guilloche',
    label: 'Diploma Guilloché',
    group: 'Patterns',
    useFor: 'Formal certificates and citations',
  },
  {
    id: 'craft-corkboard',
    label: 'Craft Corkboard',
    group: 'Paper & Surfaces',
    useFor: 'Bulletin boards and pin-up collages',
  },
  {
    id: 'bulletin-border',
    label: 'Bulletin Border',
    group: 'Patterns',
    useFor: 'Classroom displays and posters',
  },
];

export const BACKDROP_MOTIF_GROUPS: BackdropMotifGroup[] = ['Gradients', 'Paper & Surfaces', 'Patterns'];

export const motifSpec = (id: BackdropMotif): BackdropMotifSpec =>
  BACKDROP_MOTIFS.find((m) => m.id === id) ?? BACKDROP_MOTIFS[0];

/* ── palettes ────────────────────────────────────────────────────────────────────────── */

export interface BackdropPalette {
  bg1: string;
  bg2: string;
  accent1: string;
  accent2: string;
}

export interface BackdropPalettePreset {
  id: string;
  label: string;
  /** What a teacher would recognise this as, so the swatch is not just four dots. */
  useFor: string;
  palette: BackdropPalette;
}

/**
 * Six seated palettes and two more. Every one is drawn from a school's actual stationery cupboard rather than from a
 * colour wheel: certificate cream, DepEd navy, chalkboard slate. The names are the point — "Fiesta Warm" is a
 * decision a teacher can make in a second, `#7a1f2b` is not.
 */
export const BACKDROP_PALETTES: BackdropPalettePreset[] = [
  {
    id: 'certificate-cream-gold',
    label: 'Certificate Cream & Gold',
    useFor: 'Awards, certificates, testimonials',
    palette: { bg1: '#fdf8ec', bg2: '#f3e6c9', accent1: '#c8a24a', accent2: '#e8d49a' },
  },
  {
    id: 'deped-navy-gold',
    label: 'DepEd Navy & Gold',
    useFor: 'Official forms and programme covers',
    palette: { bg1: '#0f2138', bg2: '#1c3556', accent1: '#e0b44a', accent2: '#7fa8d4' },
  },
  {
    id: 'warm-classroom',
    label: 'Warm Classroom',
    useFor: 'Handouts and parent letters',
    palette: { bg1: '#fdf2e3', bg2: '#f8dcc0', accent1: '#e08a4f', accent2: '#f6c98a' },
  },
  {
    id: 'chalkboard-slate',
    label: 'Chalkboard Slate',
    useFor: 'Menu boards, chalk-style headings',
    palette: { bg1: '#20302b', bg2: '#16221e', accent1: '#dfe8dc', accent2: '#7fa895' },
  },
  {
    id: 'fresh-mint',
    label: 'Fresh Mint',
    useFor: 'Reading lists and science sheets',
    palette: { bg1: '#f2fbf6', bg2: '#d9f2e6', accent1: '#3f9e7c', accent2: '#9ad9c2' },
  },
  {
    id: 'clean-office',
    label: 'Clean Office',
    useFor: 'Lesson plans and memos',
    palette: { bg1: '#ffffff', bg2: '#eef1f5', accent1: '#5c4bb8', accent2: '#b8c0cc' },
  },
  {
    id: 'fiesta-warm',
    label: 'Fiesta Warm',
    useFor: 'Programmes, invitations, celebrations',
    palette: { bg1: '#fff6ef', bg2: '#ffe0cc', accent1: '#c2410c', accent2: '#f59e0b' },
  },
  {
    id: 'soft-lavender',
    label: 'Soft Lavender',
    useFor: 'Certificates for younger pupils',
    palette: { bg1: '#f9f6ff', bg2: '#ece4fb', accent1: '#7c5cc4', accent2: '#c5b3ea' },
  },
];

export const DEFAULT_PALETTE = BACKDROP_PALETTES[0];

/* ── config ──────────────────────────────────────────────────────────────────────────── */

export type SafeZoneMode = 'none' | 'soft-light' | 'soft-dark';

export interface BackdropConfig {
  /** The page's own pixels. Nothing here assumes a ratio. */
  width: number;
  height: number;
  motif: BackdropMotif;
  palette: BackdropPalette;
  seed: number;
  /** 1–10. How much of the motif to draw: more ribbons, smaller dots, denser lines. */
  complexity?: number;
  /** 0–100. Paper grain. */
  grain?: number;
  /** 0–100. How strongly the safe-zone wash is laid down. */
  safeZone?: SafeZoneMode;
  safeZoneStrength?: number;
  /** Render at 2× for print. Capped at `BACKDROP_MAX_SIDE` so a tabloid sheet cannot allocate a 2 GB bitmap. */
  hdPrint?: boolean;
  /** Draw subtle corner trim marks on export (helpful for cutting printed sheets). */
  trimMarks?: boolean;
}

/** No generated backdrop may exceed this on either side — 2 × a tabloid's 1632 px, with headroom. */
export const BACKDROP_MAX_SIDE = 2400;

/** Alias kept so callers reading the old names still compile against something meaningful. */
export type ProceduralMotif = BackdropMotif;

/**
 * The one place page pixels become render pixels.
 *
 * `hdPrint` doubles, then the result is clamped so the *longest* side lands at `BACKDROP_MAX_SIDE` at most. Scaling
 * both axes by the same factor is what keeps the aspect ratio — clamping one axis alone would stretch the motif.
 */
export function resolveBackdropSize(config: Pick<BackdropConfig, 'width' | 'height' | 'hdPrint'>): {
  width: number;
  height: number;
  scale: number;
} {
  const baseW = Math.max(1, Math.round(config.width));
  const baseH = Math.max(1, Math.round(config.height));
  const wanted = config.hdPrint ? 2 : 1;
  const longest = Math.max(baseW, baseH) * wanted;
  const scale = longest > BACKDROP_MAX_SIDE ? BACKDROP_MAX_SIDE / Math.max(baseW, baseH) : wanted;
  return {
    width: Math.max(1, Math.round(baseW * scale)),
    height: Math.max(1, Math.round(baseH * scale)),
    scale,
  };
}

/* ── colour helpers (local, so this file needs nothing else) ─────────────────────────── */

/** `#rrggbb` + alpha → `rgba()`. Canvas gradients take either, but only this form can blend against a hex. */
function withAlpha(hex: string, alpha: number): string {
  const clean = hex.replace('#', '');
  const full = clean.length === 3 ? clean.split('').map((c) => c + c).join('') : clean;
  const r = parseInt(full.slice(0, 2), 16) || 0;
  const g = parseInt(full.slice(2, 4), 16) || 0;
  const b = parseInt(full.slice(4, 6), 16) || 0;
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

/* ── the painter ─────────────────────────────────────────────────────────────────────── */

/**
 * Draw one backdrop onto a 2D context of exactly `w × h`.
 *
 * Split from the canvas plumbing so the preview and the export cannot drift: both call this. The motif functions
 * are written in terms of `w`/`h`, never a constant, which is the whole reason the square-crop problem goes away.
 */
export function paintBackdrop(ctx: CanvasRenderingContext2D, config: BackdropConfig, w: number, h: number): void {
  const {
    motif,
    palette,
    seed,
    complexity = 5,
    grain = 18,
    safeZone = 'none',
    safeZoneStrength = 55,
  } = config;

  const rng = createRng(hashString(`${motif}|${seed}|${palette.bg1}|${palette.accent1}`));
  /** Everything is scaled to the *short* side, so a wide banner and a tall poster get the same visual density. */
  const unit = Math.min(w, h);
  const scaleFactor = config.hdPrint ? Math.max(1, Math.round(w / Math.max(1, config.width))) : 1;

  ctx.clearRect(0, 0, w, h);

  /* Ground first — every motif paints over this rather than setting its own background. */
  const groundAngle = rng() * Math.PI * 2;
  const ground = ctx.createLinearGradient(
    w / 2 - Math.cos(groundAngle) * w * 0.6,
    h / 2 - Math.sin(groundAngle) * h * 0.6,
    w / 2 + Math.cos(groundAngle) * w * 0.6,
    h / 2 + Math.sin(groundAngle) * h * 0.6
  );
  ground.addColorStop(0, palette.bg1);
  ground.addColorStop(1, palette.bg2);
  ctx.fillStyle = ground;
  ctx.fillRect(0, 0, w, h);

  switch (motif) {
    /* ── Gradients ─────────────────────────────────────────────────────────────────── */
    case 'aurora-mesh': {
      ctx.save();
      ctx.globalCompositeOperation = 'screen';
      const blobs = 5 + Math.round(complexity * 0.6);
      for (let i = 0; i < blobs; i += 1) {
        const cx = rng() * w;
        const cy = rng() * h;
        const radius = unit * (0.28 + rng() * 0.42);
        const colour = i % 2 === 0 ? palette.accent1 : palette.accent2;
        const grad = ctx.createRadialGradient(cx, cy, radius * 0.04, cx, cy, radius);
        grad.addColorStop(0, withAlpha(colour, 0.5));
        grad.addColorStop(0.55, withAlpha(colour, 0.16));
        grad.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(cx, cy, radius, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
      break;
    }
    case 'pastel-wash': {
      /* Wide, low-alpha bands. Deliberately the calmest motif in the set — a ground you can read on. */
      const bands = 3 + Math.round(complexity * 0.3);
      for (let i = 0; i < bands; i += 1) {
        const y = (h / bands) * i + rng() * (h / bands) * 0.4;
        const thickness = (h / bands) * (0.7 + rng() * 0.6);
        const colour = i % 2 === 0 ? palette.accent2 : palette.accent1;
        const band = ctx.createLinearGradient(0, y, w, y + thickness);
        band.addColorStop(0, withAlpha(colour, 0.06));
        band.addColorStop(0.5, withAlpha(colour, 0.2));
        band.addColorStop(1, withAlpha(colour, 0.06));
        ctx.fillStyle = band;
        ctx.fillRect(0, y - thickness / 2, w, thickness);
      }
      break;
    }
    case 'radial-spotlight': {
      const cx = w * 0.5;
      const cy = h * 0.42;
      const glow = ctx.createRadialGradient(cx, cy, unit * 0.02, cx, cy, Math.max(w, h) * 0.78);
      glow.addColorStop(0, withAlpha('#ffffff', 0.34));
      glow.addColorStop(0.35, withAlpha(palette.accent2, 0.18));
      glow.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = glow;
      ctx.fillRect(0, 0, w, h);
      /* A soft ring so the middle is *held* rather than merely brighter. */
      ctx.save();
      ctx.strokeStyle = withAlpha(palette.accent1, 0.14);
      ctx.lineWidth = Math.max(1, unit * 0.006 * scaleFactor);
      ctx.beginPath();
      ctx.arc(cx, cy, unit * 0.42, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
      break;
    }

    /* ── Paper & Surfaces ──────────────────────────────────────────────────────────── */
    case 'certificate-parchment': {
      /* Aged edges: a vignette in the paper's own darker tone, plus a double rule inset like a certificate border. */
      const edge = ctx.createRadialGradient(w / 2, h / 2, unit * 0.2, w / 2, h / 2, Math.max(w, h) * 0.85);
      edge.addColorStop(0, 'rgba(0,0,0,0)');
      edge.addColorStop(1, withAlpha(palette.accent1, 0.2));
      ctx.fillStyle = edge;
      ctx.fillRect(0, 0, w, h);

      ctx.save();
      const inset = unit * 0.045;
      ctx.strokeStyle = withAlpha(palette.accent1, 0.55);
      ctx.lineWidth = Math.max(1, unit * 0.004 * scaleFactor);
      ctx.strokeRect(inset, inset, w - inset * 2, h - inset * 2);
      ctx.lineWidth = Math.max(1, unit * 0.0018 * scaleFactor);
      ctx.strokeRect(inset * 1.45, inset * 1.45, w - inset * 2.9, h - inset * 2.9);
      /* Corner ticks, the way a printed certificate is trimmed. */
      const tick = unit * 0.03;
      ctx.lineWidth = Math.max(1, unit * 0.003 * scaleFactor);
      for (const [cx, cy, dx, dy] of [
        [inset * 1.45, inset * 1.45, 1, 1],
        [w - inset * 1.45, inset * 1.45, -1, 1],
        [inset * 1.45, h - inset * 1.45, 1, -1],
        [w - inset * 1.45, h - inset * 1.45, -1, -1],
      ]) {
        ctx.beginPath();
        ctx.moveTo(cx + dx * tick, cy);
        ctx.lineTo(cx, cy);
        ctx.lineTo(cx, cy + dy * tick);
        ctx.stroke();
      }
      ctx.restore();
      break;
    }
    case 'watercolour-paper': {
      /* Overlapping blooms at heavy blur-equivalent alpha — pigment on wet paper, not a gradient. */
      ctx.save();
      const blooms = 6 + Math.round(complexity * 0.7);
      for (let i = 0; i < blooms; i += 1) {
        const cx = rng() * w;
        const cy = rng() * h;
        const radius = unit * (0.12 + rng() * 0.26);
        const colour = i % 3 === 0 ? palette.accent1 : palette.accent2;
        for (let ring = 3; ring >= 1; ring -= 1) {
          const grad = ctx.createRadialGradient(cx, cy, radius * 0.1 * ring, cx, cy, radius * (0.6 + ring * 0.2));
          grad.addColorStop(0, withAlpha(colour, 0.05 + ring * 0.02));
          grad.addColorStop(1, 'rgba(0,0,0,0)');
          ctx.fillStyle = grad;
          ctx.beginPath();
          ctx.arc(cx, cy, radius * (0.6 + ring * 0.2), 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.restore();
      break;
    }
    case 'chalkboard-slate': {
      /* A slate is not a flat fill: it has eraser ghosts. Broad low-alpha arcs, then a chalk-dust scatter. */
      ctx.save();
      ctx.globalCompositeOperation = 'screen';
      for (let i = 0; i < 5 + Math.round(complexity * 0.4); i += 1) {
        const cx = rng() * w;
        const cy = rng() * h;
        const radius = unit * (0.3 + rng() * 0.5);
        const grad = ctx.createRadialGradient(cx, cy, radius * 0.2, cx, cy, radius);
        grad.addColorStop(0, withAlpha(palette.accent2, 0.1));
        grad.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, w, h);
      }
      ctx.restore();
      break;
    }
    case 'subtle-linen': {
      /* A woven texture: two families of near-invisible lines, alternating, plus a soft diagonal sheen. */
      ctx.save();
      const step = Math.max(6, unit * 0.011);
      ctx.lineWidth = Math.max(0.6, step * 0.14);
      for (let x = 0; x < w; x += step) {
        ctx.strokeStyle = withAlpha(palette.accent2, x % (step * 2) < step ? 0.12 : 0.07);
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, h);
        ctx.stroke();
      }
      for (let y = 0; y < h; y += step) {
        ctx.strokeStyle = withAlpha(palette.accent1, y % (step * 2) < step ? 0.08 : 0.05);
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(w, y);
        ctx.stroke();
      }
      const sheen = ctx.createLinearGradient(0, 0, w, h);
      sheen.addColorStop(0, 'rgba(255,255,255,0.1)');
      sheen.addColorStop(0.5, 'rgba(255,255,255,0)');
      sheen.addColorStop(1, withAlpha(palette.bg2, 0.16));
      ctx.fillStyle = sheen;
      ctx.fillRect(0, 0, w, h);
      ctx.restore();
      break;
    }

    /* ── Patterns ──────────────────────────────────────────────────────────────────── */
    case 'geometric-grid': {
      ctx.save();
      const cell = Math.max(18, (unit / (5 + complexity)) * 1.1);
      ctx.strokeStyle = withAlpha(palette.accent1, 0.16);
      ctx.lineWidth = Math.max(0.75, unit * 0.0016 * scaleFactor);
      for (let x = cell * 0.5; x < w; x += cell) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, h);
        ctx.stroke();
      }
      for (let y = cell * 0.5; y < h; y += cell) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(w, y);
        ctx.stroke();
      }
      /* Every fifth rule heavier — that is what makes a grid read as ruled rather than as graph paper noise. */
      ctx.strokeStyle = withAlpha(palette.accent1, 0.24);
      ctx.lineWidth = Math.max(1, unit * 0.0028 * scaleFactor);
      for (let x = cell * 0.5, i = 0; x < w; x += cell, i += 1) {
        if (i % 5 !== 0) continue;
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, h);
        ctx.stroke();
      }
      for (let y = cell * 0.5, i = 0; y < h; y += cell, i += 1) {
        if (i % 5 !== 0) continue;
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(w, y);
        ctx.stroke();
      }
      ctx.restore();
      break;
    }
    case 'polka-confetti': {
      const count = 24 + Math.round(complexity * 12);
      for (let i = 0; i < count; i += 1) {
        const x = rng() * w;
        const y = rng() * h;
        const r = unit * (0.006 + rng() * 0.016);
        const colour = i % 3 === 0 ? palette.accent1 : palette.accent2;
        ctx.fillStyle = withAlpha(colour, 0.22 + rng() * 0.18);
        ctx.beginPath();
        if (i % 4 === 0) {
          /* Every fourth dot is a diamond, so the pattern is confetti rather than wallpaper. */
          ctx.moveTo(x, y - r);
          ctx.lineTo(x + r, y);
          ctx.lineTo(x, y + r);
          ctx.lineTo(x - r, y);
          ctx.closePath();
        } else {
          ctx.arc(x, y, r, 0, Math.PI * 2);
        }
        ctx.fill();
      }
      break;
    }
    case 'notebook-ruled': {
      ctx.save();
      const lineGap = Math.max(20, unit * 0.055);
      ctx.strokeStyle = withAlpha(palette.accent2, 0.35);
      ctx.lineWidth = Math.max(0.75, unit * 0.0014 * scaleFactor);
      for (let y = lineGap; y < h; y += lineGap) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(w, y);
        ctx.stroke();
      }
      /* The margin rule, in the accent, a sixth of the way in — the detail that says "exercise book". */
      const marginX = w * 0.16;
      ctx.strokeStyle = withAlpha(palette.accent1, 0.35);
      ctx.lineWidth = Math.max(1, unit * 0.0022 * scaleFactor);
      ctx.beginPath();
      ctx.moveTo(marginX, 0);
      ctx.lineTo(marginX, h);
      ctx.stroke();
      ctx.restore();
      break;
    }
    case 'corner-ornament-wash': {
      /* Four corner fans. The middle is left completely alone — this motif is a frame, not a field. */
      ctx.save();
      const reach = unit * (0.28 + complexity * 0.012);
      for (const [cx, cy, a0] of [
        [0, 0, 0],
        [w, 0, Math.PI / 2],
        [w, h, Math.PI],
        [0, h, -Math.PI / 2],
      ]) {
        for (let ring = 0; ring < 5; ring += 1) {
          const radius = reach * (0.28 + ring * 0.18);
          const grad = ctx.createRadialGradient(cx, cy, radius * 0.2, cx, cy, radius);
          grad.addColorStop(0, withAlpha(ring % 2 === 0 ? palette.accent1 : palette.accent2, 0.22 - ring * 0.03));
          grad.addColorStop(1, 'rgba(0,0,0,0)');
          ctx.fillStyle = grad;
          ctx.beginPath();
          ctx.moveTo(cx, cy);
          ctx.arc(cx, cy, radius, a0, a0 + Math.PI / 2);
          ctx.closePath();
          ctx.fill();
        }
      }
      ctx.restore();
      break;
    }

    case 'dot-grid': {
      ctx.save();
      const step = Math.max(14, unit / (18 + complexity * 1.4));
      const r = Math.max(1.1, step * 0.085);
      ctx.fillStyle = withAlpha(palette.accent1, 0.28);
      for (let y = step * 0.5; y < h; y += step) {
        for (let x = step * 0.5; x < w; x += step) {
          ctx.beginPath();
          ctx.arc(x, y, r, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.restore();
      break;
    }

    case 'graph-paper': {
      ctx.save();
      const minor = Math.max(12, unit / (22 + complexity * 1.8));
      const major = minor * 5;
      ctx.lineWidth = Math.max(0.75, unit * 0.0011);
      ctx.strokeStyle = withAlpha(palette.accent1, 0.14);
      ctx.beginPath();
      for (let x = 0; x <= w; x += minor) {
        ctx.moveTo(x, 0);
        ctx.lineTo(x, h);
      }
      for (let y = 0; y <= h; y += minor) {
        ctx.moveTo(0, y);
        ctx.lineTo(w, y);
      }
      ctx.stroke();

      ctx.lineWidth = Math.max(1.1, unit * 0.0018);
      ctx.strokeStyle = withAlpha(palette.accent1, 0.28);
      ctx.beginPath();
      for (let x = 0; x <= w; x += major) {
        ctx.moveTo(x, 0);
        ctx.lineTo(x, h);
      }
      for (let y = 0; y <= h; y += major) {
        ctx.moveTo(0, y);
        ctx.lineTo(w, y);
      }
      ctx.stroke();
      ctx.restore();
      break;
    }

    case 'diploma-guilloche': {
      ctx.save();
      const padX = w * 0.055;
      const padY = h * 0.055;
      const innerW = w - padX * 2;
      const innerH = h - padY * 2;
      const waves = Math.round(14 + complexity * 2);
      const amp = Math.max(5, unit * 0.011);
      ctx.strokeStyle = withAlpha(palette.accent1, 0.22);
      ctx.lineWidth = Math.max(1, unit * 0.0016);
      ctx.strokeRect(padX, padY, innerW, innerH);
      ctx.strokeStyle = withAlpha(palette.accent2, 0.26);
      ctx.strokeRect(padX + amp * 1.4, padY + amp * 1.4, innerW - amp * 2.8, innerH - amp * 2.8);

      // Subtle interwoven sine border curves
      ctx.strokeStyle = withAlpha(palette.accent1, 0.16);
      ctx.lineWidth = Math.max(0.9, unit * 0.0012);
      const steps = 160;
      for (let strand = 0; strand < 2; strand += 1) {
        const phase = strand * Math.PI;
        ctx.beginPath();
        for (let i = 0; i <= steps; i += 1) {
          const t = i / steps;
          const x = padX + t * innerW;
          const offset = Math.sin(t * Math.PI * waves + phase) * amp * 0.55;
          if (i === 0) ctx.moveTo(x, padY + offset);
          else ctx.lineTo(x, padY + offset);
        }
        for (let i = 0; i <= steps; i += 1) {
          const t = i / steps;
          const x = padX + t * innerW;
          const offset = Math.sin(t * Math.PI * waves + phase) * amp * 0.55;
          if (i === 0) ctx.moveTo(x, h - padY + offset);
          else ctx.lineTo(x, h - padY + offset);
        }
        ctx.stroke();
      }
      ctx.restore();
      break;
    }

    case 'craft-corkboard': {
      ctx.save();
      const specks = Math.round(650 + complexity * 240);
      for (let i = 0; i < specks; i += 1) {
        const x = rng() * w;
        const y = rng() * h;
        const rw = 2 + rng() * (unit * 0.014);
        const rh = 1.5 + rng() * (unit * 0.01);
        const tone = rng() > 0.5 ? palette.accent1 : palette.accent2;
        ctx.fillStyle = withAlpha(tone, 0.07 + rng() * 0.14);
        ctx.beginPath();
        ctx.ellipse(x, y, rw, rh, rng() * Math.PI, 0, Math.PI * 2);
        ctx.fill();
      }
      // Subtle frame edge
      const frame = Math.max(10, unit * 0.022);
      ctx.strokeStyle = withAlpha(palette.accent1, 0.3);
      ctx.lineWidth = frame;
      ctx.strokeRect(frame * 0.5, frame * 0.5, w - frame, h - frame);
      ctx.restore();
      break;
    }

    case 'bulletin-border': {
      ctx.save();
      const band = Math.max(16, unit * 0.036);
      const seg = Math.max(20, unit / (14 + complexity));
      // Alternating scalloped/pill border tiles around all four edges
      for (let x = 0; x < w; x += seg) {
        const isEven = Math.floor(x / seg) % 2 === 0;
        ctx.fillStyle = withAlpha(isEven ? palette.accent1 : palette.accent2, 0.34);
        ctx.fillRect(x, 0, seg - 1, band * 0.65);
        ctx.fillRect(x, h - band * 0.65, seg - 1, band * 0.65);
      }
      for (let y = band * 0.65; y < h - band * 0.65; y += seg) {
        const isEven = Math.floor(y / seg) % 2 === 0;
        ctx.fillStyle = withAlpha(isEven ? palette.accent2 : palette.accent1, 0.34);
        ctx.fillRect(0, y, band * 0.65, seg - 1);
        ctx.fillRect(w - band * 0.65, y, band * 0.65, seg - 1);
      }
      ctx.strokeStyle = withAlpha(palette.accent1, 0.45);
      ctx.lineWidth = Math.max(1.2, unit * 0.0022);
      ctx.strokeRect(band, band, w - band * 2, h - band * 2);
      ctx.restore();
      break;
    }
  }

  /* Paper grain. Uses a cached 128×128 tileable noise pattern + overlay blend so neither live drags nor HD 2× exports
     pay for a full-canvas GPU->CPU getImageData readback. */
  if (grain > 0) {
    const tile = getGrainTileCanvas();
    const pattern = tile && typeof ctx.createPattern === 'function' ? ctx.createPattern(tile, 'repeat') : null;
    if (pattern) {
      ctx.save();
      ctx.globalCompositeOperation = 'overlay';
      ctx.globalAlpha = Math.max(0, Math.min(1, (grain / 100) * 0.24));
      ctx.fillStyle = pattern;
      ctx.fillRect(0, 0, w, h);
      ctx.restore();
    } else if (typeof ctx.getImageData === 'function' && typeof ctx.putImageData === 'function') {
      const strength = (grain / 100) * 26;
      const imageData = ctx.getImageData(0, 0, w, h);
      const data = imageData.data;
      for (let i = 0; i < data.length; i += 4) {
        const noise = (rng() - 0.5) * strength;
        data[i] = Math.min(255, Math.max(0, data[i] + noise));
        data[i + 1] = Math.min(255, Math.max(0, data[i + 1] + noise));
        data[i + 2] = Math.min(255, Math.max(0, data[i + 2] + noise));
      }
      ctx.putImageData(imageData, 0, 0);
    }
  }

  /* The safe zone. Last, so it sits over the grain — text legibility outranks texture. */
  if (safeZone !== 'none') {
    const strength = Math.max(0, Math.min(100, safeZoneStrength)) / 100;
    const cx = w / 2;
    const cy = h / 2;
    const wash = ctx.createRadialGradient(cx, cy, unit * 0.06, cx, cy, Math.max(w, h) * 0.62);
    const ink = safeZone === 'soft-light' ? '#ffffff' : '#101820';
    wash.addColorStop(0, withAlpha(ink, 0.42 * strength));
    wash.addColorStop(0.55, withAlpha(ink, 0.16 * strength));
    wash.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = wash;
    ctx.fillRect(0, 0, w, h);
  }

  /* A whisper of vignette, so the page has an edge. Kept below the threshold that would show as a band on print. */
  const vignette = ctx.createRadialGradient(w * 0.5, h * 0.45, unit * 0.2, w * 0.5, h * 0.5, Math.max(w, h) * 0.8);
  vignette.addColorStop(0, 'rgba(0,0,0,0)');
  vignette.addColorStop(1, 'rgba(0,0,0,0.14)');
  ctx.fillStyle = vignette;
  ctx.fillRect(0, 0, w, h);

  /* Optional subtle corner trim/bleed marks for physical print cutting. */
  if (config.trimMarks) {
    const inset = Math.max(10, Math.round(unit * 0.022));
    const len = Math.max(12, Math.round(unit * 0.032));
    ctx.save();
    ctx.strokeStyle = 'rgba(15, 23, 42, 0.45)';
    ctx.lineWidth = Math.max(1, unit * 0.0016);
    ctx.beginPath();
    // Top-left
    ctx.moveTo(inset, inset + len);
    ctx.lineTo(inset, inset);
    ctx.lineTo(inset + len, inset);
    // Top-right
    ctx.moveTo(w - inset - len, inset);
    ctx.lineTo(w - inset, inset);
    ctx.lineTo(w - inset, inset + len);
    // Bottom-left
    ctx.moveTo(inset, h - inset - len);
    ctx.lineTo(inset, h - inset);
    ctx.lineTo(inset + len, h - inset);
    // Bottom-right
    ctx.moveTo(w - inset - len, h - inset);
    ctx.lineTo(w - inset, h - inset);
    ctx.lineTo(w - inset, h - inset - len);
    ctx.stroke();
    ctx.restore();
  }
}

/* ── the two public render entry points ──────────────────────────────────────────────── */

/**
 * Draw into a live canvas for the preview.
 *
 * It resizes the element to the render size, so the caller only has to size the *box* it is displayed in. Returns
 * the size actually used, which is what a caller shows in a "768 × 1088" readout.
 */
export function renderBackdropToCanvas(
  canvas: HTMLCanvasElement,
  config: BackdropConfig
): { width: number; height: number } {
  const size = resolveBackdropSize(config);
  canvas.width = size.width;
  canvas.height = size.height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return size;
  paintBackdrop(ctx, config, size.width, size.height);
  return size;
}

/**
 * The export. WebP where the browser encodes it, PNG where it does not — the same order of preference the studio's
 * insert path already uses, so a backdrop and a picture are stored the same way.
 *
 * `quality` is deliberately below the studio's 0.9: a backdrop is a smooth field, and 0.82 is invisible on paper
 * while costing roughly half the bytes of a PNG at tabloid size.
 */
export function renderBackdropDataUrl(config: BackdropConfig, quality = 0.82): string {
  const size = resolveBackdropSize(config);
  const canvas = document.createElement('canvas');
  canvas.width = size.width;
  canvas.height = size.height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';
  paintBackdrop(ctx, config, size.width, size.height);
  const webp = canvas.toDataURL('image/webp', quality);
  if (webp.startsWith('data:image/webp')) return webp;
  return canvas.toDataURL('image/png');
}

/**
 * The live preview: the same painter at the page's aspect, small enough to render inside a frame.
 *
 * Three deliberate differences from `renderBackdropDataUrl`, each because this runs on every slider tick:
 *
 *   · **640 px long side, not page size.** A tabloid page is 1056 × 1632 and its grain pass alone is ~80 ms. The
 *     preview is displayed across a page that is usually zoomed to fit, so 640 is already more pixels than the
 *     screen will show; the encoder then throws most of them away anyway.
 *   · **WebP at 0.85, PNG only as a fallback.** The same order of preference the export uses, because the fallback
 *     is not theoretical — it is what older Safari does.
 *   · **Injected canvas factory.** `document.createElement('canvas')` is a browser assumption, and the gate that
 *     holds this function to its rules (`check:backdrop-studio`) runs in Node. The default is the browser path; a
 *     test passes `createCanvas` from `@napi-rs/canvas` and drives the real painter rather than a stub.
 *
 * `hdPrint` is dropped: the preview is never the print render, and honouring it here would quadruple the cost of
 * dragging a slider to produce an image the reader then has to look past.
 */
export const LIVE_PREVIEW_LONG_SIDE = 640;

export function resolveLivePreviewSize(pageWidth: number, pageHeight: number): { width: number; height: number } {
  const baseW = Math.max(1, Math.round(pageWidth));
  const baseH = Math.max(1, Math.round(pageHeight));
  const longest = Math.max(baseW, baseH);
  const scale = LIVE_PREVIEW_LONG_SIDE / longest;
  return {
    width: Math.max(1, Math.round(baseW * scale)),
    height: Math.max(1, Math.round(baseH * scale)),
  };
}

/**
 * Render the draft into a canvas — no encoding.
 *
 * The first version of this returned a `toDataURL('image/webp')` and measured **35 ms a frame** at preview size, of
 * which the paint was 7 ms. The encoder was 22 ms and the base64 was the rest; encoded into a string, a drag could
 * never hold 60 fps no matter how cheap the drawing got.
 *
 * So the canvas is handed over as-is and drawn straight onto the page. There is nothing to encode and nothing to
 * decode: the page layer takes a canvas element exactly as it would take an `<img>`. The trade is ownership — a
 * canvas cannot be reused across frames while the page is still displaying it, so every frame allocates a fresh one
 * (measured at well under a millisecond; the browser reclaims them).
 *
 * A `createCanvas` factory is injectable so the gate can drive the real painter from Node, where `document` does not
 * exist and `@napi-rs/canvas` does.
 */
export function renderBackdropPreviewCanvas(
  config: BackdropConfig,
  createCanvas: (width: number, height: number) => HTMLCanvasElement = (width, height) => {
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    return canvas;
  }
): HTMLCanvasElement | null {
  const { width, height } = resolveLivePreviewSize(config.width, config.height);
  const canvas = createCanvas(width, height);
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  paintBackdrop(ctx, { ...config, width, height, hdPrint: false }, width, height);
  return canvas;
}

/**
 * The same render, encoded — kept for callers that genuinely need a URL and cannot hold a canvas.
 *
 * Nothing in the live-preview path uses it any more; the studio's own canvas preview paints directly and the page
 * overlay takes the canvas. It exists because "give me a data URL of a small backdrop" is a reasonable thing to ask
 * for, and because a fallback that is never exercised is a fallback that has rotted by the time it is needed.
 */
export function renderBackdropPreviewDataUrl(
  config: BackdropConfig,
  quality = 0.85,
  createCanvas?: (width: number, height: number) => HTMLCanvasElement
): string {
  const canvas = renderBackdropPreviewCanvas(config, createCanvas);
  if (!canvas) return '';
  const webp = canvas.toDataURL('image/webp', quality);
  if (webp.startsWith('data:image/webp')) return webp;
  return canvas.toDataURL('image/png');
}

/* ── the studio's own defaults ───────────────────────────────────────────────────────── */

/** What a first open should show: a certificate cream parchment, because that is the most common job. */
export function defaultBackdropConfig(width: number, height: number): BackdropConfig {
  return {
    width,
    height,
    motif: 'certificate-parchment',
    palette: DEFAULT_PALETTE.palette,
    seed: 4281,
    complexity: 5,
    grain: 24,
    safeZone: 'soft-light',
    safeZoneStrength: 40,
    hdPrint: false,
  };
}
