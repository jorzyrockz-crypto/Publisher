import { composePrompt } from './aiPromptBuilder';
export type AIEngineMode = 'hybrid' | 'cloud' | 'procedural';
/**
 * Which generator answers a Cloud request.
 *
 * `puter` is the default and needs no key — Puter.js brokers several image models behind one free call, with a
 * single browser sign-in. `gemini` is the bring-your-own-key path. The old `flux` / `flux-schnell` / `turbo`
 * values pointed at Pollinations, whose free tier now demands a key and pollen credits, so they are gone; a
 * settings blob saved by an older build may still carry one, and `normaliseCloudModel` maps it to `puter`
 * rather than leaving a dead id in the select.
 */
export type AICloudModel = 'puter' | 'gemini';
export type AICreationType = 'photo' | 'clipart' | 'logo' | 'backdrop';

export const AI_CLOUD_MODELS: { id: AICloudModel; label: string; description: string }[] = [
  {
    id: 'puter',
    label: 'Puter Free AI (No API Key)',
    description: 'Free via Puter · One-time browser sign-in, no API key needed.',
  },
  {
    id: 'gemini',
    label: 'Gemini (BYOK)',
    description: 'Paste a Google AI Studio key. Requires billing-enabled image quota.',
  },
];

/** Any id this build no longer offers, mapped to the one that replaced it. */
export function normaliseCloudModel(value: unknown): AICloudModel {
  return value === 'gemini' ? 'gemini' : 'puter';
}

export const AI_CREATION_TYPES: {
  id: AICreationType;
  label: string;
  suffix: string;
}[] = [
  { id: 'photo', label: 'Photo / Scene', suffix: 'cinematic lighting, sharp focus, high resolution composition' },
  {
    id: 'clipart',
    label: 'Clipart / Sticker',
    suffix: 'isolated centered character or object on solid pure white background, clean bold outlines, die-cut sticker ready, no shadow',
  },
  {
    id: 'logo',
    label: 'Logo / Emblem',
    suffix: 'clean minimalist vector emblem logo centered on pure white background, flat balanced geometry, crisp edges',
  },
  {
    id: 'backdrop',
    label: 'Poster Backdrop',
    suffix: 'seamless full-bleed background wallpaper, balanced negative space for typography',
  },
];

export const CATEGORIZED_PROMPT_PRESETS: Record<AICreationType, string[]> = {
  photo: [
    'Smiling college graduate holding diploma, warm sunlight, studio portrait',
    'Cute golden retriever puppy wearing a tiny graduation cap, studio photo',
    'Modern creative office desk flatlay with laptop, notebook, and succulent plant',
    'Happy diverse students celebrating graduation confetti outdoors',
  ],
  clipart: [
    'Cute astronaut cat floating in space with tiny planets, clean vector sticker',
    'Playful wise owl wearing graduation cap and holding a gold medal',
    'Potted monstera and succulent plant, clean flat vector illustration',
    'Celebration birthday cake with sparkler candle, cute flat sticker',
  ],
  logo: [
    'Minimalist golden laurel wreath academy shield emblem on white background',
    'Modern geometric blue and teal mountain wave badge icon',
    'Botanical coffee shop cup emblem with olive leaf accents',
    'Tech summit spark emblem, bold navy and indigo vector mark',
  ],
  backdrop: [
    'Minimalist emerald and gold abstract geometric editorial waves',
    'Soft pastel watercolor floral border texture on ivory cotton paper',
    'Neon cyber dark futuristic light grid horizon',
    'Warm sunset desert dunes minimalist editorial poster backdrop',
  ],
};

export function enhancePromptText(
  rawPrompt: string,
  creationType: AICreationType,
  style: AIArtStyle
): string {
  const base = rawPrompt.trim() || 'Modern creative subject';
  const styleEntry = AI_ART_STYLES.find((s) => s.id === style);
  const typeEntry = AI_CREATION_TYPES.find((t) => t.id === creationType);
  const extras = [typeEntry?.suffix, styleEntry?.promptSuffix]
    .filter(Boolean)
    .filter((s) => !base.toLowerCase().includes(s!.slice(0, 12).toLowerCase()));
  return extras.length > 0 ? `${base}, ${extras.join(', ')}` : base;
}

/**
 * What a picture looks like, named for the people who use this app.
 *
 * The previous set was written for a designer's mood board — "Neon Cyber Glow", "Magazine Editorial" — and there
 * is no school document in which either is the right answer. Each one is a look a teacher, a school office and a
 * book publisher actually ask for by name, and each carries a `promptSuffix` so a cloud model responds to it rather
 * than receiving a mood it has never heard of.
 *
 * The second half is the classroom set: not moods but *artefacts* — the worksheet, the textbook diagram, the
 * chalkboard notice, the diorama. A teacher looking for a photocopiable handout is not browsing watercolours, which
 * is why the picker groups them and why `needsCloud` is marked honestly on the ones the offline renderer cannot draw.
 *
 * Every entry's `sample` is a path under the public root, and `check:ai-studio` walks this table and fails if any of
 * them is missing from `public/`. A preview is the only thing a teacher judges a Look by before spending a
 * generation on it, so a broken one is a broken promise, not a cosmetic flaw.
 */
export type AIArtStyle =
  | 'bold-vector'
  | 'paper-cut'
  | 'watercolour-wash'
  | 'cartoon-cute'
  | 'classic-crest'
  | 'office-clean'
  | 'painted-poster'
  | 'photo-real'
  /* the classroom set */
  | 'worksheet-line-art'
  | 'textbook-diagram'
  | '3d-clay'
  | 'storybook-gouache'
  | 'chalkboard-art'
  | 'isometric-scene'
  | 'crayon-pencil'
  | 'felt-craft';

export type ProceduralMotif =
  | 'aurora-mesh'
  | 'liquid-waves'
  | 'bauhaus-geo'
  | 'cyber-grid'
  | 'bokeh-glow'
  | 'liquid-marble'
  | 'topo-contours'
  | 'low-poly-3d'
  | 'halftone-pop'
  | 'mandala-radial'
  | 'editorial-portrait';

export type PaletteMode = 'auto' | 'custom';

export type AIAspectRatio = '1:1' | '4:3' | '3:4' | '16:9';

export interface AspectRatioSpec {
  id: AIAspectRatio;
  label: string;
  width: number;
  height: number;
  insertWidth: number;
  insertHeight: number;
}

export const ASPECT_RATIOS: AspectRatioSpec[] = [
  { id: '1:1', label: 'Square (1:1)', width: 768, height: 768, insertWidth: 280, insertHeight: 280 },
  { id: '4:3', label: 'Landscape (4:3)', width: 800, height: 600, insertWidth: 340, insertHeight: 255 },
  { id: '3:4', label: 'Portrait (3:4)', width: 600, height: 800, insertWidth: 255, insertHeight: 340 },
  { id: '16:9', label: 'Widescreen (16:9)', width: 960, height: 540, insertWidth: 384, insertHeight: 216 },
];

export interface AIArtStyleSpec {
  id: AIArtStyle;
  label: string;
  /** One line, shown under the tile in the Look picker: who this look is for. */
  bestFor: string;
  /** Appended to the prompt. This is what makes the choice mean something to a cloud model. */
  promptSuffix: string;
  /**
   * The tile's picture, relative to the public root. Shown in the picker, so it is a gallery of outcomes rather than
   * a list of adjectives.
   *
   * Drawings made for this purpose live in `assets/ai-looks/` at `viewBox="0 0 240 120"` — exactly 2:1, like the tile,
   * so nothing is ever cropped. A handful of Looks borrow a shipped kit thumbnail instead, because that kit already
   * *is* the look; those get `sampleFit: 'contain'` so the subject sits whole in the frame.
   */
  sample: string;
  /**
   * How the sample sits in the tile.
   *
   * `cover` fills the tile and crops whatever does not fit, which is right for a scene drawn at the tile's own shape:
   * there is nothing to crop. `contain` fits the whole sample inside the tile with the surface showing around it, and
   * it is what an isolated subject needs — a sticker, an emblem, a wreath. The bug this exists to prevent is the one
   * `cover` caused on a 147 × 160 owl in a wide box: it centred the crop and took the top of the head off.
   */
  sampleFit?: 'cover' | 'contain';
  /** The offline renderer cannot draw this; say so in the picker instead of faking it. */
  needsCloud?: boolean;
}

export const AI_ART_STYLES: AIArtStyleSpec[] = [
  /* ── illustration ──────────────────────────────────────────────────────────────────── */
  {
    id: 'bold-vector',
    label: 'Bold Vector',
    bestFor: 'word walls, handouts, charts',
    promptSuffix: 'clean flat vector, heavy shapes, strong contrast, print-safe edges, no gradients',
    sample: 'assets/ai-looks/bold-vector.svg',
    sampleFit: 'cover',
  },
  {
    id: 'paper-cut',
    label: 'Paper Cut',
    bestFor: 'K-3, story kits, layered scenes',
    promptSuffix: 'layered paper cut-out shapes, soft drop shadows, storybook depth, matte texture',
    sample: 'assets/ai-looks/paper-cut.svg',
    sampleFit: 'cover',
  },
  {
    id: 'watercolour-wash',
    label: 'Watercolour Wash',
    bestFor: 'reading corners, calm backdrops',
    promptSuffix: 'soft watercolour on cotton paper, gentle blooms, airy washes, visible paper grain',
    sample: 'asset-packs/storybook-reading-v1/thumbs/bg-cozy-reading-nook.webp',
    // A backdrop at 119 × 160 in a wide tile: `contain` would leave paper either side, so this one keeps `cover` and
    // loses the top and bottom of a scene that has nothing at its top and bottom but wall.
    sampleFit: 'cover',
  },
  {
    id: 'cartoon-cute',
    label: 'Cartoon Cute',
    bestFor: 'stickers, mascots, kid-facing art',
    promptSuffix: 'rounded cartoon character, thick friendly outlines, bright flat colours, cheerful expression',
    sample: 'asset-packs/storybook-reading-v1/thumbs/sticker-reading-owl.webp',
    // 147 × 160 in a 2:1 box is a 5× crop. `cover` put the owl's face in the top third of a band and sliced it off.
    sampleFit: 'contain',
  },
  {
    id: 'classic-crest',
    label: 'Classic Crest',
    bestFor: 'certificates, seals, medals',
    promptSuffix: 'heraldic symmetrical composition, fine metallic linework, laurel and ribbon motifs, formal',
    sample: 'asset-packs/storybook-reading-v1/thumbs/sticker-gold-laurel.webp',
    // A wreath is a wide, hollow subject: the crop cut both the top and the bottom of the laurel. Whole or nothing.
    sampleFit: 'contain',
  },
  {
    id: 'office-clean',
    label: 'Office Clean',
    bestFor: 'memos, forms, headers',
    promptSuffix: 'flat corporate illustration, geometric shapes, restrained palette, generous whitespace',
    sample: 'assets/certificates/thumbs/cert-bg-modern-blue-geo.webp',
    // 400 × 300, so a wide tile crops the height rather than the width — and this background is symmetric, so a
    // centred crop of it is still a correct specimen of itself.
    sampleFit: 'cover',
  },
  {
    id: 'painted-poster',
    label: 'Painted Poster',
    bestFor: 'events, fiesta, stage backdrops',
    promptSuffix: 'richly painted backdrop, bunting and celebration detail, warm festive lighting, painterly depth',
    sample: 'asset-packs/storybook-reading-v1/thumbs/bg-fiesta-stage.webp',
    sampleFit: 'cover',
  },
  {
    id: 'photo-real',
    label: 'Photo Real',
    bestFor: 'graduation, family day, real people',
    promptSuffix: 'real photograph, natural light, sharp focus, true-to-life colour, 50mm lens',
    sample: 'assets/ai-looks/photo-real.svg',
    sampleFit: 'cover',
    needsCloud: true,
  },

  /* ── classroom & teaching visual aids ─────────────────────────────────────────────── */
  {
    id: 'worksheet-line-art',
    label: 'Worksheet Line Art',
    bestFor: 'photocopying, coloring sheets, handouts',
    promptSuffix:
      'clean black and white line art, bold even outlines, pure white background, no shading, coloring book style, print-ready',
    sample: 'assets/ai-looks/worksheet-line-art.svg',
    sampleFit: 'cover',
  },
  {
    id: 'textbook-diagram',
    label: 'Textbook Diagram',
    bestFor: 'science, math, health charts',
    promptSuffix:
      'clean educational textbook illustration, clear silhouette, soft flat shading, high legibility, isolated on pure white background, no text',
    sample: 'assets/ai-looks/textbook-diagram.svg',
    sampleFit: 'cover',
  },
  {
    id: '3d-clay',
    label: '3D Clay / Toy',
    bestFor: 'flashcards, K-3 visual aids',
    promptSuffix:
      'cute soft 3D claymation illustration, rounded matte plasticine texture, studio lighting, bright friendly colors, clean simple background',
    // The What's New banner is a 3D clay render, which is what it always was: it was doing duty as the photo-real
    // preview, where it was a lie. Here it is a specimen of the thing it is actually made of.
    sample: 'whats-new/features-clay.webp',
    sampleFit: 'cover',
    needsCloud: true,
  },
  {
    id: 'storybook-gouache',
    label: 'Storybook Gouache',
    bestFor: 'big books, reading corners, folklore',
    promptSuffix:
      'warm children picture book illustration, soft gouache brush texture, cozy lighting, charming hand-painted detail',
    sample: 'asset-packs/storybook-reading-v1/thumbs/bg-sunny-hilltop.webp',
    sampleFit: 'cover',
  },
  {
    id: 'chalkboard-art',
    label: 'Chalkboard Art',
    bestFor: 'bulletin headers, banners, class rules',
    promptSuffix:
      'white and pastel chalk drawing on dark matte slate blackboard, hand-drawn school sketch style, crisp legible lines',
    sample: 'assets/ai-looks/chalkboard-art.svg',
    sampleFit: 'cover',
  },
  {
    id: 'isometric-scene',
    label: 'Isometric Scene',
    bestFor: 'community helpers, water cycle, dioramas',
    promptSuffix:
      'clean isometric 3D vector illustration, miniature diorama view, bright educational colors, crisp edges, balanced composition',
    sample: 'assets/ai-looks/isometric-scene.svg',
    sampleFit: 'cover',
    needsCloud: true,
  },
  {
    id: 'crayon-pencil',
    label: 'Crayon & Pencil',
    bestFor: 'kinder posters, early-grade charts',
    promptSuffix:
      'charming hand-drawn colored pencil and wax crayon illustration on cream drawing paper, playful classroom art style',
    sample: 'assets/ai-looks/crayon-pencil.svg',
    sampleFit: 'cover',
  },
  {
    id: 'felt-craft',
    label: 'Felt & Craft',
    bestFor: 'bulletin board cutouts, tactile decor',
    promptSuffix:
      'cute layered felt craft collage, stitched fabric texture, soft shadows, handmade classroom bulletin board style',
    sample: 'assets/ai-looks/felt-craft.svg',
    sampleFit: 'cover',
    needsCloud: true,
  },
];

/**
 * The two shelves the picker draws, in order.
 *
 * Sixteen tiles in one grid put the worksheet looks below the fold behind eight illustration moods, and a teacher
 * who came for a handout is not browsing moods. This is a grouping of the same table, not a second source of truth.
 */
export const AI_ART_STYLE_SHELVES: { id: AIArtStyleShelf; label: string; hint: string }[] = [
  { id: 'illustration', label: 'Illustration', hint: 'How the picture is drawn' },
  {
    id: 'classroom',
    label: 'Classroom & visual aids',
    hint: 'What a teacher is making — a sheet, a diagram, a sign, a model',
  },
];

/** Which shelf a Look sits on. Derived from the id, so the two can never disagree. */
export type AIArtStyleShelf = 'illustration' | 'classroom';

/**
 * The classroom ids, in one place.
 *
 * The shelf is a property of *which half of the table* a Look is in, and the table is ordered — so this list and the
 * order above are the same fact written once. `check:ai-studio` asserts they agree.
 */
export const CLASSROOM_ART_STYLES: readonly AIArtStyle[] = [
  'worksheet-line-art',
  'textbook-diagram',
  '3d-clay',
  'storybook-gouache',
  'chalkboard-art',
  'isometric-scene',
  'crayon-pencil',
  'felt-craft',
];

export const artStyleShelf = (id: AIArtStyle): AIArtStyleShelf =>
  CLASSROOM_ART_STYLES.includes(id) ? 'classroom' : 'illustration';

export const artStylesOnShelf = (shelf: AIArtStyleShelf): AIArtStyleSpec[] =>
  AI_ART_STYLES.filter((style) => artStyleShelf(style.id) === shelf);

export const PROCEDURAL_MOTIFS: { id: ProceduralMotif; label: string }[] = [
  { id: 'aurora-mesh', label: 'Aurora Mesh' },
  { id: 'liquid-waves', label: 'Liquid Waves' },
  { id: 'bauhaus-geo', label: 'Bauhaus Geo' },
  { id: 'cyber-grid', label: 'Cyber Grid' },
  { id: 'bokeh-glow', label: 'Bokeh Glow' },
  { id: 'liquid-marble', label: 'Liquid Marble' },
  { id: 'topo-contours', label: 'Topo Contours' },
  { id: 'low-poly-3d', label: 'Low-Poly 3D' },
  { id: 'halftone-pop', label: 'Halftone Pop' },
  { id: 'mandala-radial', label: 'Mandala' },
  { id: 'editorial-portrait', label: 'Portrait Art' },
];

export const PROMPT_PRESETS: string[] = [
  'Smiling college graduate holding diploma, warm sunlight, studio portrait',
  'Cute golden retriever puppy wearing a tiny graduation cap, clean studio',
  'Modern office desk flatlay with laptop, coffee mug, and succulent plant',
  'Watercolor botanical wreath with olive branches and gold stars on white',
  'Minimalist emerald and gold abstract geometric poster backdrop',
];

export interface GeneratedImageResult {
  dataUrl: string;
  originalDataUrl?: string;
  bgRemoved?: boolean;
  /**
   * Where the image came from. `imported` is an image the teacher made in their own AI (Gemini, ChatGPT, …) and
   * pasted or dropped in — it is not generated here, so nothing may claim it was.
   */
  source: 'cloud' | 'procedural' | 'imported';
  modelLabel?: string;
  width: number;
  height: number;
  seed: number;
  prompt: string;
  fallbackNotice?: string;
}

function hashString(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function createRng(seed: number): () => number {
  let s = seed || 1337;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

interface Palette {
  bg1: string;
  bg2: string;
  accents: string[];
}

const KEYWORD_PALETTES: { keywords: string[]; palette: Palette }[] = [
  {
    keywords: ['neon', 'cyber', 'futur', 'tech', 'synth', 'hologram', 'dark', 'night'],
    palette: {
      bg1: '#090d16',
      bg2: '#1e1b4b',
      accents: ['#06b6d4', '#ec4899', '#8b5cf6', '#22d3ee'],
    },
  },
  {
    keywords: ['sunset', 'warm', 'sun', 'fire', 'autumn', 'summer', 'coral', 'orange'],
    palette: {
      bg1: '#450a0a',
      bg2: '#9a3412',
      accents: ['#f43f5e', '#f97316', '#facc15', '#fb7185'],
    },
  },
  {
    keywords: ['ocean', 'sea', 'water', 'sky', 'blue', 'ice', 'winter', 'arctic'],
    palette: {
      bg1: '#082f49',
      bg2: '#0f172a',
      accents: ['#0284c7', '#38bdf8', '#2dd4bf', '#bae6fd'],
    },
  },
  {
    keywords: ['emerald', 'green', 'forest', 'nature', 'botanical', 'leaf', 'eco'],
    palette: {
      bg1: '#022c22',
      bg2: '#064e3b',
      accents: ['#10b981', '#34d399', '#fbbf24', '#a7f3d0'],
    },
  },
  {
    keywords: ['gold', 'luxury', 'vip', 'royal', 'marble', 'elegant', 'rose'],
    palette: {
      bg1: '#18181b',
      bg2: '#27272a',
      accents: ['#f59e0b', '#fde047', '#fda4af', '#e4e4e7'],
    },
  },
  {
    keywords: ['pastel', 'coffee', 'minimal', 'cream', 'soft', 'clean', 'paper'],
    palette: {
      bg1: '#faf5ff',
      bg2: '#fff7ed',
      accents: ['#f472b6', '#60a5fa', '#34d399', '#fbbf24'],
    },
  },
];

function resolvePalette(prompt: string, seed: number): Palette {
  const lower = prompt.toLowerCase();
  const match = KEYWORD_PALETTES.find((entry) =>
    entry.keywords.some((kw) => lower.includes(kw))
  );
  if (match) return match.palette;

  const fallbackIndex = hashString(prompt + seed) % KEYWORD_PALETTES.length;
  return KEYWORD_PALETTES[fallbackIndex].palette;
}

/**
 * Instant 100% offline generative artwork renderer using HTML5 Canvas 2D.
 * Produces deterministic, print-ready high-resolution PNG Data URLs.
 */
export function generateProceduralArtwork(
  prompt: string,
  options: {
    ratio: AspectRatioSpec;
    motif: ProceduralMotif;
    style: AIArtStyle;
    seed: number;
    complexity?: number;
    grain?: number;
    hdPrint?: boolean;
    customPalette?: { bg1: string; bg2: string; accent1: string; accent2: string };
  }
): GeneratedImageResult {
  const {
    ratio,
    motif,
    style,
    seed,
    complexity = 5,
    grain = 18,
    hdPrint = false,
    customPalette,
  } = options;
  const effectiveSeed = hashString(`${prompt}|${motif}|${style}|${seed}`);
  const rng = createRng(effectiveSeed);
  const palette: Palette = customPalette
    ? {
        bg1: customPalette.bg1,
        bg2: customPalette.bg2,
        accents: [customPalette.accent1, customPalette.accent2, customPalette.accent1, customPalette.accent2],
      }
    : resolvePalette(prompt, seed);

  const scaleFactor = hdPrint ? 2 : 1;
  const w = ratio.width * scaleFactor;
  const h = ratio.height * scaleFactor;

  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');

  if (!ctx) {
    return {
      dataUrl: '',
      source: 'procedural',
      width: w,
      height: h,
      seed,
      prompt,
    };
  }

  // Base gradient backdrop
  const angle = rng() * Math.PI * 2;
  const bgGrad = ctx.createLinearGradient(
    w / 2 - Math.cos(angle) * w * 0.6,
    h / 2 - Math.sin(angle) * h * 0.6,
    w / 2 + Math.cos(angle) * w * 0.6,
    h / 2 + Math.sin(angle) * h * 0.6
  );
  bgGrad.addColorStop(0, palette.bg1);
  bgGrad.addColorStop(1, palette.bg2);
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, w, h);

  if (motif === 'aurora-mesh' || motif === 'bokeh-glow') {
    const blobCount = motif === 'bokeh-glow' ? 16 : 8;
    ctx.save();
    ctx.globalCompositeOperation = 'screen';
    for (let i = 0; i < blobCount; i++) {
      const cx = rng() * w;
      const cy = rng() * h;
      const maxR = motif === 'bokeh-glow' ? 60 + rng() * 190 : 180 + rng() * 340;
      const color = palette.accents[i % palette.accents.length];
      const grad = ctx.createRadialGradient(cx, cy, maxR * 0.05, cx, cy, maxR);
      grad.addColorStop(0, `${color}${motif === 'bokeh-glow' ? '77' : 'cc'}`);
      grad.addColorStop(0.55, `${color}44`);
      grad.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(cx, cy, maxR, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  if (motif === 'liquid-waves') {
    const waveLayers = 6;
    for (let layer = 0; layer < waveLayers; layer++) {
      const color = palette.accents[layer % palette.accents.length];
      const baseY = h * (0.28 + layer * 0.12);
      const amp = 35 + rng() * 55;
      const phase = rng() * Math.PI * 2;
      const freq = 1.5 + rng() * 2;

      ctx.save();
      ctx.globalAlpha = 0.28 + (layer / waveLayers) * 0.45;
      const waveGrad = ctx.createLinearGradient(0, baseY - amp, w, h);
      waveGrad.addColorStop(0, color);
      waveGrad.addColorStop(1, palette.accents[(layer + 1) % palette.accents.length]);
      ctx.fillStyle = waveGrad;

      ctx.beginPath();
      ctx.moveTo(0, h);
      ctx.lineTo(0, baseY);
      const steps = 64;
      for (let s = 0; s <= steps; s++) {
        const px = (s / steps) * w;
        const py =
          baseY +
          Math.sin((s / steps) * Math.PI * 2 * freq + phase) * amp +
          Math.cos((s / steps) * Math.PI * freq - phase) * (amp * 0.35);
        ctx.lineTo(px, py);
      }
      ctx.lineTo(w, h);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
  }

  if (motif === 'bauhaus-geo') {
    const count = 14;
    for (let i = 0; i < count; i++) {
      const cx = rng() * w;
      const cy = rng() * h;
      const size = 60 + rng() * 210;
      const color = palette.accents[i % palette.accents.length];
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(rng() * Math.PI);
      ctx.globalAlpha = 0.35 + rng() * 0.5;
      ctx.fillStyle = color;

      const kind = i % 3;
      if (kind === 0) {
        ctx.beginPath();
        ctx.arc(0, 0, size / 2, 0, Math.PI * (rng() > 0.4 ? 2 : 1));
        ctx.fill();
      } else if (kind === 1) {
        ctx.fillRect(-size / 2, -size / 3, size, size * 0.66);
      } else {
        ctx.beginPath();
        ctx.moveTo(0, -size / 2);
        ctx.lineTo(size / 2, size / 2);
        ctx.lineTo(-size / 2, size / 2);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();
    }
  }

  if (motif === 'cyber-grid') {
    const horizonY = h * 0.52;
    // Glowing synthwave sun
    const sunR = Math.min(w, h) * 0.24;
    const sunGrad = ctx.createLinearGradient(w / 2, horizonY - sunR, w / 2, horizonY + sunR * 0.3);
    sunGrad.addColorStop(0, palette.accents[2] || '#fde047');
    sunGrad.addColorStop(0.6, palette.accents[1] || '#ec4899');
    sunGrad.addColorStop(1, 'rgba(236,72,153,0)');
    ctx.fillStyle = sunGrad;
    ctx.beginPath();
    ctx.arc(w / 2, horizonY - sunR * 0.1, sunR, 0, Math.PI * 2);
    ctx.fill();

    // Horizon perspective lines
    ctx.save();
    ctx.strokeStyle = palette.accents[0] || '#22d3ee';
    ctx.lineWidth = 1.5;
    ctx.globalAlpha = 0.55;

    for (let i = -12; i <= 12; i++) {
      ctx.beginPath();
      ctx.moveTo(w / 2 + i * 26, horizonY);
      ctx.lineTo(w / 2 + i * 165, h);
      ctx.stroke();
    }
    for (let row = 1; row <= 12; row++) {
      const t = Math.pow(row / 12, 1.7);
      const y = horizonY + t * (h - horizonY);
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
      ctx.stroke();
    }
    ctx.restore();
  }

  if (motif === 'liquid-marble') {
    const ribbons = 8 + complexity * 2;
    for (let i = 0; i < ribbons; i++) {
      const color = palette.accents[i % palette.accents.length];
      ctx.save();
      ctx.globalAlpha = 0.22 + rng() * 0.35;
      ctx.strokeStyle = color;
      ctx.lineWidth = (18 + rng() * 55) * scaleFactor;
      ctx.lineCap = 'round';
      ctx.beginPath();
      let x = -w * 0.1;
      let y = rng() * h;
      ctx.moveTo(x, y);
      const segs = 6;
      for (let s = 1; s <= segs; s++) {
        const nx = (s / segs) * w * 1.2 - w * 0.1;
        const ny = y + (rng() - 0.5) * h * 0.55;
        const cx = (x + nx) / 2;
        const cy = y + (rng() - 0.5) * h * 0.4;
        ctx.quadraticCurveTo(cx, cy, nx, ny);
        x = nx;
        y = ny;
      }
      ctx.stroke();
      ctx.restore();
    }
  }

  if (motif === 'topo-contours') {
    const rings = 10 + complexity * 2;
    const cx = w * (0.3 + rng() * 0.4);
    const cy = h * (0.3 + rng() * 0.4);
    ctx.save();
    ctx.lineWidth = 1.6 * scaleFactor;
    for (let r = 1; r <= rings; r++) {
      const baseR = (r / rings) * Math.max(w, h) * 0.85;
      ctx.strokeStyle = palette.accents[r % palette.accents.length];
      ctx.globalAlpha = 0.3 + (r / rings) * 0.45;
      ctx.beginPath();
      const pts = 72;
      for (let p = 0; p <= pts; p++) {
        const a = (p / pts) * Math.PI * 2;
        const wobble =
          Math.sin(a * 3 + r * 0.35) * 18 * scaleFactor +
          Math.cos(a * 5 - r * 0.2) * 10 * scaleFactor;
        const px = cx + Math.cos(a) * (baseR + wobble);
        const py = cy + Math.sin(a) * (baseR * 0.78 + wobble);
        if (p === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.stroke();
    }
    ctx.restore();
  }

  if (motif === 'low-poly-3d') {
    const cols = Math.max(4, 4 + Math.round(complexity * 0.8));
    const rows = Math.max(4, 4 + Math.round(complexity * 0.8));
    const cellW = w / cols;
    const cellH = h / rows;
    const grid: { x: number; y: number }[][] = [];
    for (let r = 0; r <= rows; r++) {
      const rowPts: { x: number; y: number }[] = [];
      for (let c = 0; c <= cols; c++) {
        const jx = c === 0 || c === cols ? 0 : (rng() - 0.5) * cellW * 0.72;
        const jy = r === 0 || r === rows ? 0 : (rng() - 0.5) * cellH * 0.72;
        rowPts.push({ x: c * cellW + jx, y: r * cellH + jy });
      }
      grid.push(rowPts);
    }
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const p1 = grid[r][c];
        const p2 = grid[r][c + 1];
        const p3 = grid[r + 1][c];
        const p4 = grid[r + 1][c + 1];
        const tris = [
          [p1, p2, p4],
          [p1, p4, p3],
        ];
        tris.forEach((tri, idx) => {
          ctx.save();
          ctx.fillStyle = palette.accents[(r + c + idx) % palette.accents.length];
          ctx.globalAlpha = 0.25 + rng() * 0.55;
          ctx.beginPath();
          ctx.moveTo(tri[0].x, tri[0].y);
          ctx.lineTo(tri[1].x, tri[1].y);
          ctx.lineTo(tri[2].x, tri[2].y);
          ctx.closePath();
          ctx.fill();
          ctx.strokeStyle = 'rgba(255,255,255,0.12)';
          ctx.lineWidth = 1 * scaleFactor;
          ctx.stroke();
          ctx.restore();
        });
      }
    }
  }

  if (motif === 'halftone-pop') {
    const spacing = Math.max(14, (36 - complexity * 2)) * scaleFactor;
    ctx.save();
    for (let y = spacing / 2; y < h; y += spacing) {
      for (let x = spacing / 2; x < w; x += spacing) {
        const t = (x / w + y / h) * 0.5;
        const r = spacing * (0.12 + t * 0.36);
        ctx.fillStyle = palette.accents[Math.floor(t * palette.accents.length) % palette.accents.length];
        ctx.globalAlpha = 0.65;
        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
  }

  if (motif === 'mandala-radial') {
    const petals = 8 + complexity * 2;
    const rings = 4 + Math.floor(complexity / 2);
    const cx = w / 2;
    const cy = h / 2;
    const maxR = Math.min(w, h) * 0.44;
    ctx.save();
    ctx.translate(cx, cy);
    for (let ring = rings; ring >= 1; ring--) {
      const r = (ring / rings) * maxR;
      const color = palette.accents[ring % palette.accents.length];
      ctx.fillStyle = color;
      ctx.strokeStyle = 'rgba(255,255,255,0.35)';
      ctx.lineWidth = 1.5 * scaleFactor;
      ctx.globalAlpha = 0.35 + (ring / rings) * 0.45;
      for (let p = 0; p < petals; p++) {
        ctx.save();
        ctx.rotate((p / petals) * Math.PI * 2 + ring * 0.15);
        ctx.beginPath();
        ctx.ellipse(r * 0.55, 0, r * 0.45, r * 0.18, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }
    }
    ctx.restore();
  }

  if (motif === 'editorial-portrait') {
    const cx = w / 2;
    const cy = h * 0.48;
    const unit = Math.min(w, h) * 0.32;
    ctx.save();
    // Editorial backdrop halo
    ctx.fillStyle = palette.accents[0];
    ctx.globalAlpha = 0.35;
    ctx.beginPath();
    ctx.arc(cx - unit * 0.2, cy - unit * 0.15, unit * 1.05, 0, Math.PI * 2);
    ctx.fill();

    // Stylized geometric bust / shoulders
    ctx.fillStyle = palette.accents[1] || '#f59e0b';
    ctx.globalAlpha = 0.88;
    ctx.beginPath();
    ctx.ellipse(cx, cy + unit * 0.95, unit * 0.95, unit * 0.65, 0, Math.PI, 0);
    ctx.fill();

    // Head silhouette
    ctx.fillStyle = palette.accents[2] || '#fde047';
    ctx.globalAlpha = 0.92;
    ctx.beginPath();
    ctx.ellipse(cx, cy - unit * 0.15, unit * 0.44, unit * 0.56, 0, 0, Math.PI * 2);
    ctx.fill();

    // Continuous Matisse-style one-line facial contour
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 4 * scaleFactor;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.globalAlpha = 0.95;
    ctx.beginPath();
    ctx.moveTo(cx - unit * 0.22, cy - unit * 0.32);
    ctx.quadraticCurveTo(cx - unit * 0.05, cy - unit * 0.38, cx, cy - unit * 0.28);
    ctx.lineTo(cx - unit * 0.04, cy - unit * 0.02);
    ctx.quadraticCurveTo(cx + unit * 0.06, cy + unit * 0.04, cx + unit * 0.02, cy + unit * 0.08);
    ctx.moveTo(cx + unit * 0.14, cy - unit * 0.28);
    ctx.arc(cx + unit * 0.16, cy - unit * 0.28, unit * 0.03, 0, Math.PI * 2);
    ctx.moveTo(cx - unit * 0.1, cy + unit * 0.18);
    ctx.quadraticCurveTo(cx, cy + unit * 0.25, cx + unit * 0.12, cy + unit * 0.18);
    ctx.stroke();
    ctx.restore();
  }

  // Optional film grain texture
  if (grain > 0) {
    const imgData = ctx.getImageData(0, 0, w, h);
    const data = imgData.data;
    const strength = (grain / 100) * 28;
    for (let i = 0; i < data.length; i += 4) {
      const noise = (rng() - 0.5) * strength;
      data[i] = Math.min(255, Math.max(0, data[i] + noise));
      data[i + 1] = Math.min(255, Math.max(0, data[i + 1] + noise));
      data[i + 2] = Math.min(255, Math.max(0, data[i + 2] + noise));
    }
    ctx.putImageData(imgData, 0, 0);
  }

  // Subtle editorial highlight vignette / sheen
  const sheen = ctx.createRadialGradient(w * 0.35, h * 0.25, 20, w * 0.5, h * 0.5, Math.max(w, h) * 0.75);
  sheen.addColorStop(0, 'rgba(255,255,255,0.14)');
  sheen.addColorStop(1, 'rgba(0,0,0,0.22)');
  ctx.fillStyle = sheen;
  ctx.fillRect(0, 0, w, h);

  return {
    dataUrl: canvas.toDataURL('image/png'),
    source: 'procedural',
    modelLabel: 'Procedural Studio Art',
    width: w,
    height: h,
    seed,
    prompt,
  };
}

/**
 * Centre-crop any image to an exact aspect ratio.
 *
 * Both providers hand back an image at whatever size the model prefers — Puter's is not necessarily square — so
 * cropping to the ratio the user picked happens here, in one place, for both.
 */
function cropImageToRatio(dataUrl: string, targetW: number, targetH: number): Promise<string> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      const srcW = img.naturalWidth || img.width;
      const srcH = img.naturalHeight || img.height;
      if (srcW === targetW && srcH === targetH) {
        resolve(dataUrl);
        return;
      }
      const targetRatio = targetW / targetH;
      const srcRatio = srcW / srcH;
      let sX = 0;
      let sY = 0;
      let sW = srcW;
      let sH = srcH;
      if (srcRatio > targetRatio) {
        sW = srcH * targetRatio;
        sX = (srcW - sW) / 2;
      } else {
        sH = srcW / targetRatio;
        sY = (srcH - sH) / 2;
      }

      const canvas = document.createElement('canvas');
      canvas.width = targetW;
      canvas.height = targetH;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        resolve(dataUrl);
        return;
      }
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(img, sX, sY, sW, sH, 0, 0, targetW, targetH);
      resolve(canvas.toDataURL('image/png'));
    };
    img.onerror = () => resolve(dataUrl);
    img.src = dataUrl;
  });
}

/* ------------------------------------------------------------------ */
/* Puter.js — the keyless image provider                               */
/* ------------------------------------------------------------------ */

/**
 * The subset of Puter's client API this app touches.
 *
 * Declared by hand rather than pulling `@heyputer/puter.js` in as a dependency: the SDK is only used when
 * somebody asks for a cloud image, so it must not sit in the entry bundle, and a hand-written declaration keeps
 * the shape relied on here explicit. `puter.ai.txt2img` returns an `HTMLImageElement` whose `src` points at
 * Puter's CDN rather than a data URL — converting it is `puterImageToDataUrl`'s job.
 */
interface PuterClient {
  auth?: {
    isSignedIn?: () => boolean;
    signIn?: () => Promise<unknown>;
    signOut?: () => void;
    getUser?: () => Promise<{ username?: string } | undefined>;
  };
  ai?: {
    /**
     * Text-to-image. `options.model` is optional: the bare call uses Puter's default model, which is the
     * documented free path. Specific ids are best-effort and fall back to the bare call.
     */
    txt2img?: (prompt: string, options?: { model?: string }) => Promise<unknown>;
  };
}

/** The window Puter.js installs itself on, plus the caches this module keeps there. */
type PuterWindow = Window &
  typeof globalThis & {
    puter?: PuterClient;
    /** The in-flight (or settled) script load, so two clicks cannot inject the tag twice. */
    __puterJsLoad?: Promise<PuterClient>;
    /** The in-flight sign-in, so a second image in a batch cannot open a second popup. */
    __puterSignIn?: Promise<PuterClient>;
  };

/** Where the client lives. */
const PUTER_SCRIPT_URL = 'https://js.puter.com/v2/';
/** How long the CDN may take before the loader gives up and the caller falls back. */
const PUTER_SCRIPT_TIMEOUT_MS = 15_000;
/** Generation is a round trip through a model queue; a minute is generous but bounded. */
const PUTER_GENERATION_TIMEOUT_MS = 60_000;
/** A quality-leaning model id, tried first. Best-effort: Puter's catalogue changes without notice. */
const PUTER_MODEL_PRESET = 'gpt-image-1-mini';
/** A speed-leaning id, tried last. */
const PUTER_MODEL_FAST = 'flux';
/** Longest edge on any generated image that gets inserted. Keeps a project save out of the storage ceiling. */
export const MAX_IMAGE_EDGE = 1600;

const puterWindow = (): PuterWindow | null =>
  typeof window === 'undefined' ? null : (window as PuterWindow);

/**
 * Lazy-load `https://js.puter.com/v2/` exactly once.
 *
 * The promise is cached on `window` rather than in a module variable on purpose: this module can be re-evaluated
 * (a dev-server hot update, two lazy chunks that both reach it), and a module-level cache would then inject a
 * second `<script>` and hand back a promise resolved against a stale global. `window` is the one place that
 * survives that.
 *
 * Rejects rather than hanging: if the CDN is blocked, offline, or slow past the timeout, the caller must be able
 * to fall through to procedural art instead of waiting forever.
 */
export function loadPuter(): Promise<PuterClient> {
  const win = puterWindow();
  if (!win) return Promise.reject(new Error('OFFLINE'));
  if (win.puter) return Promise.resolve(win.puter);
  if (win.__puterJsLoad) return win.__puterJsLoad;

  win.__puterJsLoad = new Promise<PuterClient>((resolve, reject) => {
    let settled = false;

    const fail = (message: string) => {
      if (settled) return;
      settled = true;
      // Drop the cache so a later attempt can retry instead of replaying the failure for the whole session.
      win.__puterJsLoad = undefined;
      reject(new Error(message));
    };

    const done = () => {
      if (settled) return;
      if (!win.puter) {
        fail('PUTER_UNAVAILABLE');
        return;
      }
      settled = true;
      resolve(win.puter);
    };

    const timer = window.setTimeout(() => fail('PUTER_TIMEOUT'), PUTER_SCRIPT_TIMEOUT_MS);

    /**
     * Watch one script tag.
     *
     * A tag that has already settled is never reused: its `load`/`error` event has fired and will not fire
     * again, so attaching to it would hang until the timeout. That matters for the retry path — a blocked CDN
     * leaves its tag behind, and the retry must start a fresh one rather than wait out a second 15 s.
     */
    const attach = (script: HTMLScriptElement) => {
      script.dataset.puterJsSettled = 'false';
      script.addEventListener('load', () => {
        window.clearTimeout(timer);
        script.dataset.puterJsSettled = 'true';
        done();
      });
      script.addEventListener('error', () => {
        window.clearTimeout(timer);
        script.dataset.puterJsSettled = 'true';
        // Remove the corpse so the next attempt is unambiguously a new load.
        script.remove();
        fail('PUTER_UNAVAILABLE');
      });
    };

    const inject = () => {
      const script = document.createElement('script');
      script.src = PUTER_SCRIPT_URL;
      script.async = true;
      script.dataset.puterJs = 'true';
      attach(script);
      document.head.appendChild(script);
    };

    const existing = document.querySelector<HTMLScriptElement>('script[data-puter-js]');
    if (existing && existing.dataset.puterJsSettled !== 'true') {
      // Another part of the app (or a previous mount) is still loading it: join that one load.
      attach(existing);
      return;
    }
    if (existing) existing.remove();
    inject();
  });

  return win.__puterJsLoad;
}

/**
 * Load Puter and make sure the browser is signed in — once per batch.
 *
 * Sign-in is the expensive, visible part of the free tier: it opens a popup. A two-image batch calls
 * `generateCloudAIImage` twice in parallel, so without a shared promise both would see "not signed in" and open
 * two popups. The in-flight promise lives on `window` and is cleared once it settles, so the second call joins
 * the first rather than starting its own.
 *
 * Throws the two codes the UI is written against:
 *   · `OFFLINE`        — `navigator.onLine` is false, before any network work is attempted.
 *   · `AUTH_CANCELLED` — the popup was dismissed, or the SDK still reports the user as signed out afterwards.
 */
export function ensurePuterReady(): Promise<PuterClient> {
  const win = puterWindow();
  if (!win) return Promise.reject(new Error('OFFLINE'));
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    return Promise.reject(new Error('OFFLINE'));
  }
  if (win.__puterSignIn) return win.__puterSignIn;

  const ready = (async () => {
    const puter = await loadPuter();
    const auth = puter.auth;
    // SDK versions differ on whether `auth` exists up front. With no auth surface at all, generation is
    // attempted anyway: Puter may accept an anonymous call, and refusing would break a working path.
    if (!auth || typeof auth.isSignedIn !== 'function') return puter;
    if (auth.isSignedIn()) return puter;

    if (typeof auth.signIn === 'function') {
      try {
        await auth.signIn();
      } catch {
        throw new Error('AUTH_CANCELLED');
      }
    }
    // `isSignedIn` can still report false after a dismissed popup, depending on the SDK version.
    if (!auth.isSignedIn()) throw new Error('AUTH_CANCELLED');
    return puter;
  })();

  win.__puterSignIn = ready;
  // Cleared on settle either way: a failure must be retryable, and a success does not need to be re-asked.
  void ready
    .catch(() => undefined)
    .finally(() => {
      win.__puterSignIn = undefined;
    });

  return ready;
}

const isImageElement = (value: unknown): value is HTMLImageElement =>
  typeof value === 'object' &&
  value !== null &&
  'src' in (value as Record<string, unknown>) &&
  'naturalWidth' in (value as Record<string, unknown>);

/**
 * Turn whatever Puter handed back into a loaded `HTMLImageElement`.
 *
 * The documented return is an `HTMLImageElement`, but it may not have finished loading when the promise settles,
 * and some SDK versions wrap it (`{ image }`) or hand back a bare URL. All three are normalised here, and
 * `crossOrigin` is requested explicitly so the CDN's CORS origin is used and the canvas stays untainted — a
 * tainted canvas throws on `toDataURL` and would take the whole generation down with it.
 */
async function resolvePuterImage(result: unknown, signal?: AbortSignal): Promise<HTMLImageElement> {
  if (signal?.aborted) throw new Error('Generation cancelled');

  const wrapped = (result as { image?: unknown } | null)?.image;
  const candidate = isImageElement(result) ? result : isImageElement(wrapped) ? wrapped : null;
  const src = candidate?.src || (typeof result === 'string' ? result : '');

  if (candidate && candidate.complete && (candidate.naturalWidth || candidate.width) > 0) return candidate;
  if (!src) throw new Error('PUTER_EMPTY_RESPONSE');

  return new Promise<HTMLImageElement>((resolve, reject) => {
    const img = candidate ?? new Image();
    const cleanup = () => {
      img.onload = null;
      img.onerror = null;
      signal?.removeEventListener('abort', onAbort);
    };
    const onAbort = () => {
      cleanup();
      reject(new Error('Generation cancelled'));
    };
    if (signal) signal.addEventListener('abort', onAbort, { once: true });
    img.onload = () => {
      cleanup();
      resolve(img);
    };
    img.onerror = () => {
      cleanup();
      reject(new Error('PUTER_IMAGE_LOAD_FAILED'));
    };
    if (!src.startsWith('data:')) img.crossOrigin = 'anonymous';
    img.src = src;
  });
}

/**
 * Draw an image onto a canvas, capped at `maxPx` on its longest side.
 *
 * The cap is what keeps an inserted image from bloating a project save: Puter can hand back 2048 px art, and a
 * page here is measured in CSS pixels, so anything past 1600 is bytes nobody can see. The longest side is what
 * scales, so the aspect ratio survives.
 */
function drawCapped(img: HTMLImageElement, maxPx: number): HTMLCanvasElement {
  const sourceW = img.naturalWidth || img.width;
  const sourceH = img.naturalHeight || img.height;
  const scale = Math.min(1, maxPx / Math.max(1, Math.max(sourceW, sourceH)));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(sourceW * scale));
  canvas.height = Math.max(1, Math.round(sourceH * scale));
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas context unavailable');
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
  return canvas;
}

/**
 * Encode a canvas for insertion.
 *
 * WebP at 0.9 for anything opaque — a photo compresses to roughly a third of the PNG it would otherwise be, and
 * loses nothing a printer can resolve. PNG only when transparency has to survive: a background-removed cut-out or
 * a sticker. Falls back to JPEG if the engine refuses the WebP encode (`toDataURL` silently returns PNG then).
 */
function canvasToDataUrl(canvas: HTMLCanvasElement, needsAlpha: boolean, quality = 0.9): string {
  if (needsAlpha) return canvas.toDataURL('image/png');
  const webp = canvas.toDataURL('image/webp', quality);
  if (webp.startsWith('data:image/webp')) return webp;
  return canvas.toDataURL('image/jpeg', quality);
}

/**
 * Does this canvas actually use its alpha channel?
 *
 * A pasted screenshot and a pasted die-cut sticker look identical in a `<img>`, but only the sticker must stay
 * PNG — an opaque one would cost roughly three times the bytes for nothing. Reading the alpha channel is the
 * only way to tell them apart, and it is cheap enough at the 1600 px cap this runs at.
 */
function canvasHasAlpha(canvas: HTMLCanvasElement): boolean {
  const ctx = canvas.getContext('2d');
  if (!ctx) return false;
  const { data } = ctx.getImageData(0, 0, canvas.width, canvas.height);
  // Fully opaque is 255; the tolerance absorbs the softer edge an anti-aliased cut-out leaves behind.
  for (let i = 3; i < data.length; i += 4) {
    if (data[i] < 250) return true;
  }
  return false;
}

/**
 * Re-encode an opaque data URL as WebP at 0.9, capped at `MAX_IMAGE_EDGE`.
 *
 * This is what keeps a project save small. Images live in the project as data URLs, so a 2048 px PNG costs
 * megabytes of `localStorage` and the save fails quietly when the quota runs out.
 *
 * Failure is not fatal: if the engine cannot decode or encode, the original is returned unchanged. A slightly
 * heavier project is a far better outcome than a lost generation.
 */
async function compressOpaqueImage(dataUrl: string): Promise<string> {
  // SVG and GIF have their own storage trade-offs; leave them alone.
  if (!/^data:image\/(png|jpe?g|webp);/i.test(dataUrl)) return dataUrl;
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('decode failed'));
      el.src = dataUrl;
    });
    const longest = Math.max(img.naturalWidth || img.width, img.naturalHeight || img.height);
    // Already small and already WebP: re-encoding would only lose a generation of quality.
    if (longest > 0 && longest <= MAX_IMAGE_EDGE && /^data:image\/webp;/.test(dataUrl)) return dataUrl;
    return canvasToDataUrl(drawCapped(img, MAX_IMAGE_EDGE), false);
  } catch {
    return dataUrl;
  }
}

/**
 * Puter image → self-contained data URL, capped, cropped to the chosen ratio and encoded.
 *
 * A data URL rather than Puter's CDN URL is deliberate: the project save stores `src` verbatim, and the PNG and
 * PDF exporters draw it on a canvas, which a remote image would either taint (throws) or blank out once offline.
 */
async function puterImageToDataUrl(
  img: HTMLImageElement,
  targetW: number,
  targetH: number
): Promise<string> {
  const capped = drawCapped(img, MAX_IMAGE_EDGE);
  const dataUrl = canvasToDataUrl(capped, false);
  const sourceW = capped.width;
  const sourceH = capped.height;
  const sameRatio = Math.abs(sourceW / Math.max(1, sourceH) - targetW / targetH) < 0.002;
  if (sameRatio) return dataUrl;
  // Reuse the one crop implementation so a Puter image is framed exactly like a Gemini one.
  return cropImageToRatio(dataUrl, targetW, targetH);
}

/** Quality for an imported image: high enough that a print does not show the compression, low enough to save. */
const IMPORT_QUALITY = 0.92;

/**
 * Turn a pasted, dropped or browsed file into a data URL ready for the canvas.
 *
 * This exists so "Your Own AI" produces the same thing the generators do: one self-contained `dataUrl` that the
 * project save, the PNG exporter and the PDF exporter can all use without a network. A blob URL or a FileReader
 * string would be either revocable or un-capped, and an un-capped 4000 px screenshot is what makes a save fail.
 *
 * Caps the longest side at `MAX_IMAGE_EDGE`. Transparency is detected rather than assumed: a transparent image
 * stays PNG (that alpha is what makes a die-cut sticker), everything else becomes WebP at 0.92 — the same shape
 * of decision `canvasToDataUrl` makes for generated art, just measured instead of declared.
 *
 * Rejects with `NOT_AN_IMAGE` for a file the browser cannot decode, so the caller can say something useful.
 */
export async function fileToGeneratedImage(
  file: File
): Promise<{ dataUrl: string; width: number; height: number }> {
  if (!file.type.startsWith('image/')) throw new Error('NOT_AN_IMAGE');

  // `createImageBitmap` decodes without adding the blob to the document, but it is not universal; `Image` with an
  // object URL is the fallback, and the URL is revoked either way so a big paste is not retained twice.
  let img: HTMLImageElement;
  const objectUrl = URL.createObjectURL(file);
  try {
    img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('NOT_AN_IMAGE'));
      el.src = objectUrl;
    });
  } finally {
    // Revoking immediately is safe: the element has already decoded by the time the promise settles.
    URL.revokeObjectURL(objectUrl);
  }

  const canvas = drawCapped(img, MAX_IMAGE_EDGE);
  const needsAlpha = canvasHasAlpha(canvas);
  return {
    dataUrl: canvasToDataUrl(canvas, needsAlpha, IMPORT_QUALITY),
    width: canvas.width,
    height: canvas.height,
  };
}

/**
 * Read the first image out of a paste event, or `null` when the paste carried no image.
 *
 * `clipboardData.items` is the only cross-browser way to see a copied *image* as opposed to copied text, and a
 * paste from a chat window frequently carries both (a caption plus the picture). Taking the first image entry and
 * ignoring text is what lets the same Ctrl+V that pastes text into an input still paste an image next to it.
 */
export function imageFileFromClipboard(data: DataTransfer | null): File | null {
  if (!data) return null;
  // `files` is populated by some browsers and `items` by others; both are checked, cheapest first.
  for (const file of Array.from(data.files ?? [])) {
    if (file.type.startsWith('image/')) return file;
  }
  for (const item of Array.from(data.items ?? [])) {
    if (item.kind === 'file' && item.type.startsWith('image/')) {
      const file = item.getAsFile();
      if (file) return file;
    }
  }
  return null;
}

/**
 * The data URL a generated image should be inserted as, with the type that keeps it small.
 *
 * A background-removed cut-out must stay PNG (it is the alpha that makes it die-cut); everything else becomes
 * WebP. Called from the modal's insert paths so a sticker keeps its transparency and a photo does not ship as a
 * multi-megabyte PNG.
 */
export async function prepareImageForInsert(dataUrl: string, needsAlpha: boolean): Promise<string> {
  if (needsAlpha) return dataUrl;
  return compressOpaqueImage(dataUrl);
}

/**
 * Generate a free AI image through Puter.js and return it as a local data URL.
 *
 * Why Puter: it is the only free image provider left that needs no key. Pollinations now answers 401/402 for
 * anonymous calls and wants pollen credits, so every generation there degraded to a procedural fallback — the
 * "free cloud AI" was, in practice, offline art with a spinner in front of it. Puter brokers several models
 * behind one call and asks the browser to sign in once.
 *
 * The data URL (rather than Puter's CDN URL) is what makes the result usable: the project save stores `src`
 * verbatim, and the PNG/PDF exporters draw it on a canvas, which a remote image would either taint or blank out
 * once offline.
 */
export async function generateCloudAIImage(
  prompt: string,
  options: {
    ratio: AspectRatioSpec;
    style: AIArtStyle;
    cloudModel?: AICloudModel;
    creationType?: AICreationType;
    negativePrompt?: string;
    seed: number;
    signal?: AbortSignal;
  }
): Promise<GeneratedImageResult> {
  // Assembled by the shared composer, so the string "Your Own AI" copies is exactly what is sent here — minus the
  // aspect-ratio clause, which the canvas crop and the model options already handle.
  const fullPrompt = composePrompt({
    prompt,
    creationType: options.creationType || 'photo',
    style: options.style,
    ratio: options.ratio,
    negativePrompt: options.negativePrompt,
  }).text;

  if (typeof navigator !== 'undefined' && navigator.onLine === false) throw new Error('OFFLINE');

  const puter = await ensurePuterReady();
  const txt2img = puter.ai?.txt2img;
  if (!txt2img) throw new Error('PUTER_UNAVAILABLE');

  const timeoutController = new AbortController();
  const timeoutId = window.setTimeout(() => timeoutController.abort(), PUTER_GENERATION_TIMEOUT_MS);
  const onUserAbort = () => timeoutController.abort();
  if (options.signal) {
    if (options.signal.aborted) {
      window.clearTimeout(timeoutId);
      throw new Error('Generation cancelled');
    }
    options.signal.addEventListener('abort', onUserAbort, { once: true });
  }

  // Try the requested preset, then the bare default, then whatever the SDK considers its fast model. A specific
  // model id is best-effort — Puter's catalogue moves — so the bare call is always in the list.
  const attempts: (string | undefined)[] =
    options.cloudModel === 'gemini' ? [undefined] : [PUTER_MODEL_PRESET, undefined, PUTER_MODEL_FAST];

  let lastErr: Error = new Error('PUTER_UNAVAILABLE');
  try {
    for (const model of attempts) {
      if (timeoutController.signal.aborted) {
        throw new Error(options.signal?.aborted ? 'Generation cancelled' : 'Request timed out');
      }
      try {
        const result = model ? await txt2img(fullPrompt, { model }) : await txt2img(fullPrompt);
        if (timeoutController.signal.aborted) {
          throw new Error(options.signal?.aborted ? 'Generation cancelled' : 'Request timed out');
        }
        const img = await resolvePuterImage(result, timeoutController.signal);
        const dataUrl = await puterImageToDataUrl(img, options.ratio.width, options.ratio.height);

        return {
          dataUrl,
          source: 'cloud',
          modelLabel: model ? `Puter AI (${model})` : 'Puter Free AI',
          width: options.ratio.width,
          height: options.ratio.height,
          seed: options.seed,
          prompt,
        };
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Network error';
        // A cancellation or a timeout is final: retrying would ignore the user's own click.
        if (
          message === 'Generation cancelled' ||
          message === 'OFFLINE' ||
          message === 'AUTH_CANCELLED' ||
          message === 'Request timed out'
        ) {
          throw err;
        }
        lastErr = err instanceof Error ? err : new Error('Network error');
      }
    }
    throw lastErr;
  } finally {
    window.clearTimeout(timeoutId);
    options.signal?.removeEventListener('abort', onUserAbort);
  }
}

export async function generateGeminiAIImage(
  prompt: string,
  options: {
    ratio: AspectRatioSpec;
    style: AIArtStyle;
    seed: number;
  },
  apiKey: string
): Promise<GeneratedImageResult> {
  const styleEntry = AI_ART_STYLES.find((s) => s.id === options.style);
  const fullPrompt = styleEntry
    ? `${prompt.trim()}, ${styleEntry.promptSuffix}`
    : prompt.trim();

  const modelsToTry = ['gemini-2.5-flash-image', 'gemini-3.1-flash-image'];
  let lastError = 'Gemini image generation failed';

  for (const model of modelsToTry) {
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(
        apiKey.trim()
      )}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ parts: [{ text: fullPrompt }] }],
          generationConfig: { responseModalities: ['TEXT', 'IMAGE'] },
        }),
      }
    );

    if (!res.ok) {
      try {
        const errJson = await res.json();
        const msg = errJson?.error?.message || '';
        if (msg.includes('limit: 0') || msg.includes('Quota exceeded') || res.status === 429) {
          lastError =
            'This Google AI Studio key has no image-generation quota (it needs a billing-enabled project). Switch to Puter Free AI for keyless generation.';
        } else {
          lastError = msg || `Gemini HTTP ${res.status}`;
        }
      } catch {
        lastError = `Gemini HTTP ${res.status}`;
      }
      if (res.status === 404) continue;
      throw new Error(lastError);
    }

    const data = await res.json();
    const parts = data?.candidates?.[0]?.content?.parts || [];
    const imgPart = parts.find(
      (p: { inlineData?: { mimeType?: string; data?: string } }) => p.inlineData?.data
    );
    if (!imgPart?.inlineData?.data) {
      lastError = 'Gemini returned text without an image. Try a more descriptive image prompt.';
      continue;
    }
    const mime = imgPart.inlineData.mimeType || 'image/png';
    const rawDataUrl = `data:${mime};base64,${imgPart.inlineData.data}`;
    const cropped =
      options.ratio.id !== '1:1'
        ? await cropImageToRatio(rawDataUrl, options.ratio.width, options.ratio.height)
        : rawDataUrl;
    // Gemini answers with a PNG at whatever size it likes; re-encode so a project save stays small.
    const finalDataUrl = await compressOpaqueImage(cropped);

    return {
      dataUrl: finalDataUrl,
      source: 'cloud',
      modelLabel: `Gemini (${model})`,
      width: options.ratio.width,
      height: options.ratio.height,
      seed: options.seed,
      prompt,
    };
  }

  throw new Error(lastError);
}

export async function generateHybridAIImage(
  prompt: string,
  options: {
    mode: AIEngineMode;
    cloudModel?: AICloudModel;
    creationType?: AICreationType;
    negativePrompt?: string;
    ratio: AspectRatioSpec;
    style: AIArtStyle;
    motif: ProceduralMotif;
    seed: number;
    complexity?: number;
    grain?: number;
    hdPrint?: boolean;
    customPalette?: { bg1: string; bg2: string; accent1: string; accent2: string };
    geminiApiKey?: string;
    signal?: AbortSignal;
  }
): Promise<GeneratedImageResult> {
  if (options.mode === 'procedural') {
    return generateProceduralArtwork(prompt, options);
  }

  // Only use Gemini when explicitly chosen as the cloud model
  if (options.cloudModel === 'gemini') {
    if (!options.geminiApiKey?.trim()) {
      throw new Error('Please paste your Google AI Studio API Key to use Gemini image generation.');
    }
    try {
      return await generateGeminiAIImage(prompt, options, options.geminiApiKey);
    } catch (geminiErr) {
      if (options.mode === 'cloud') {
        throw geminiErr;
      }
      // If in hybrid mode, fall through to the keyless provider or procedural
    }
  }

  try {
    return await generateCloudAIImage(prompt, options);
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Network error';
    if (options.mode === 'cloud') {
      throw err;
    }

    // Hybrid automatic fallback to Instant Procedural Artwork
    const procedural = generateProceduralArtwork(prompt, options);
    // Hybrid's promise is that it never dead-ends, so every cloud failure lands here as procedural art. The
    // notice says which kind of failure it was, because "could not be reached" is wrong for a cancelled sign-in.
    const reason =
      message === 'OFFLINE'
        ? 'You were offline — generated an Instant Procedural Artwork instead.'
        : message === 'AUTH_CANCELLED'
          ? 'Puter sign-in was cancelled — generated an Instant Procedural Artwork instead.'
          : message === 'PUTER_TIMEOUT' || message === 'PUTER_UNAVAILABLE'
            ? 'Puter could not be reached — generated an Instant Procedural Artwork instead.'
            : 'Cloud AI could not be reached — generated an Instant Procedural Artwork instead.';

    return {
      ...procedural,
      fallbackNotice: reason,
    };
  }
}
