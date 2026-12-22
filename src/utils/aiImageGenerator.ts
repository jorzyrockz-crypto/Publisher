import { composePrompt, type AIStrength } from './aiPromptBuilder';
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
export type AICloudModel = 'puter' | 'aihorde' | 'gemini';
export type AICreationType = 'photo' | 'clipart' | 'logo' | 'backdrop';

export const AI_CLOUD_MODELS: { id: AICloudModel; label: string; description: string }[] = [
  {
    id: 'puter',
    label: 'Puter Free AI (No API Key)',
    description: 'Free via Puter · One-time browser sign-in, no API key needed (falls back to AI Horde).',
  },
  {
    id: 'aihorde',
    label: 'AI Horde Free (No API Key)',
    description: 'Anonymous crowdsourced GPUs · No sign-in or API key needed (slower queue).',
  },
  {
    id: 'gemini',
    label: 'Gemini (BYOK)',
    description: 'Paste a Google AI Studio key. Requires billing-enabled image quota.',
  },
];

/** Any id this build no longer offers, mapped to the one that replaced it. */
export function normaliseCloudModel(value: unknown): AICloudModel {
  if (value === 'gemini' || value === 'aihorde') return value;
  return 'puter';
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

/**
 * The procedural motifs used to be declared here. They are Backdrop Studio's now — `BackdropMotif` in
 * `./backdropEngine` — because the two lists answer different questions. Those eleven were picture subjects (a bokeh
 * field, a low-poly object, a Matisse portrait); these are page grounds. Nothing in this file draws any more.
 */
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
    styleStrength?: AIStrength;
    useDocumentColours?: boolean;
    colourHints?: string[];
    referenceStyle?: boolean;
    /** Reference picture for engines that read one. Puter's text-to-image path does not. */
    referenceImage?: string;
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
    styleStrength: options.styleStrength,
    useDocumentColours: options.useDocumentColours,
    colourHints: options.colourHints,
    referenceStyle: options.referenceStyle,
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

/**
 * Read an image src (data URL or same-origin/blob URL) into the inline part Gemini expects.
 * A reference the engine cannot read throws, so the studio reports it instead of quietly
 * sending a prompt that asks to match a picture the model never received.
 */
async function referenceImagePart(
  src?: string
): Promise<{ mimeType: string; data: string } | null> {
  if (!src) return null;
  let dataUrl = src;
  if (!src.startsWith('data:')) {
    try {
      const res = await fetch(src);
      if (!res.ok) throw new Error('REFERENCE_UNREADABLE');
      const blob = await res.blob();
      dataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result || ''));
        reader.onerror = () => reject(new Error('REFERENCE_UNREADABLE'));
        reader.readAsDataURL(blob);
      });
    } catch {
      throw new Error('REFERENCE_UNREADABLE');
    }
  }
  const match = /^data:(image\/[\w.+-]+);base64,(.+)$/.exec(dataUrl);
  if (!match) throw new Error('REFERENCE_UNREADABLE');
  return { mimeType: match[1], data: match[2] };
}

export async function generateGeminiAIImage(
  prompt: string,
  options: {
    ratio: AspectRatioSpec;
    style: AIArtStyle;
    seed: number;
    creationType?: AICreationType;
    negativePrompt?: string;
    styleStrength?: AIStrength;
    useDocumentColours?: boolean;
    colourHints?: string[];
    referenceStyle?: boolean;
    referenceImage?: string;
  },
  apiKey: string
): Promise<GeneratedImageResult> {
  const fullPrompt = composePrompt({
    prompt,
    creationType: options.creationType || 'photo',
    style: options.style,
    ratio: options.ratio,
    negativePrompt: options.negativePrompt,
    styleStrength: options.styleStrength,
    useDocumentColours: options.useDocumentColours,
    colourHints: options.colourHints,
    referenceStyle: options.referenceStyle,
  }).text;

  const modelsToTry = ['gemini-2.5-flash-image', 'gemini-3.1-flash-image'];
  let lastError = 'Gemini image generation failed';
  // Gemini is the one engine here that reads a reference picture, so it receives the image itself as an
  // inline part — not only the prompt clause that asks for its treatment.
  const referencePart = await referenceImagePart(options.referenceImage);
  const promptParts = referencePart
    ? [{ inlineData: referencePart }, { text: fullPrompt }]
    : [{ text: fullPrompt }];

  for (const model of modelsToTry) {
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(
        apiKey.trim()
      )}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ parts: promptParts }],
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

/* ------------------------------------------------------------------ */
/* AI Horde — anonymous crowdsourced fallback (no API key, no sign-in) */
/* ------------------------------------------------------------------ */

const AI_HORDE_API_BASE = 'https://aihorde.net/api/v2';
const AI_HORDE_ANON_KEY = '0000000000';
const AI_HORDE_TIMEOUT_MS = 90_000;
const AI_HORDE_POLL_MS = 3_000;

function roundTo64(n: number, min = 256, max = 768): number {
  const clamped = Math.max(min, Math.min(max, n));
  return Math.round(clamped / 64) * 64;
}

function hordeSizeForRatio(ratio: AspectRatioSpec): { width: number; height: number } {
  const aspect = ratio.width / Math.max(1, ratio.height);
  if (aspect >= 1.25) return { width: 768, height: roundTo64(768 / aspect, 384, 768) };
  if (aspect <= 0.8) return { width: roundTo64(768 * aspect, 384, 768), height: 768 };
  return { width: 512, height: 512 };
}

function waitWithSignal(ms: number, signal: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal.aborted) {
      reject(new Error('ABORTED'));
      return;
    }
    const timer = window.setTimeout(() => {
      signal.removeEventListener('abort', onAbort);
      resolve();
    }, ms);
    const onAbort = () => {
      window.clearTimeout(timer);
      reject(new Error('ABORTED'));
    };
    signal.addEventListener('abort', onAbort, { once: true });
  });
}

async function fetchHordeImageAsDataUrl(src: string, signal: AbortSignal): Promise<string> {
  if (src.startsWith('data:')) return src;
  const res = await fetch(src, { signal });
  if (!res.ok) throw new Error(`AI Horde image fetch failed (HTTP ${res.status})`);
  const blob = await res.blob();
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Failed to decode AI Horde image'));
    reader.readAsDataURL(blob);
  });
}

export async function generateAIHordeImage(
  prompt: string,
  options: {
    ratio: AspectRatioSpec;
    style: AIArtStyle;
    creationType?: AICreationType;
    negativePrompt?: string;
    seed: number;
    signal?: AbortSignal;
    fallbackNotice?: string;
    styleStrength?: AIStrength;
    useDocumentColours?: boolean;
    colourHints?: string[];
    referenceStyle?: boolean;
    /** Not read by AI Horde: its text-to-image path has no image input. */
    referenceImage?: string;
  }
): Promise<GeneratedImageResult> {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) throw new Error('OFFLINE');

  const fullPrompt = composePrompt({
    prompt,
    creationType: options.creationType || 'photo',
    style: options.style,
    ratio: options.ratio,
    negativePrompt: options.negativePrompt,
    styleStrength: options.styleStrength,
    useDocumentColours: options.useDocumentColours,
    colourHints: options.colourHints,
    referenceStyle: options.referenceStyle,
  }).text;

  const controller = new AbortController();
  const timeoutId = window.setTimeout(() => controller.abort(), AI_HORDE_TIMEOUT_MS);
  const onUserAbort = () => controller.abort();
  if (options.signal) {
    if (options.signal.aborted) {
      window.clearTimeout(timeoutId);
      throw new Error('Generation cancelled');
    }
    options.signal.addEventListener('abort', onUserAbort, { once: true });
  }

  try {
    const { width, height } = hordeSizeForRatio(options.ratio);
    const startRes = await fetch(`${AI_HORDE_API_BASE}/generate/async`, {
      method: 'POST',
      signal: controller.signal,
      headers: {
        'Content-Type': 'application/json',
        apikey: AI_HORDE_ANON_KEY,
        'Client-Agent': 'PublisherStudio:1.0:browser',
      },
      body: JSON.stringify({
        prompt: fullPrompt,
        nsfw: false,
        censor_nsfw: true,
        r2: true,
        params: {
          width,
          height,
          steps: 20,
          cfg_scale: 7,
          sampler_name: 'k_euler_a',
          n: 1,
          seed: String(Math.abs(Math.floor(options.seed || 0))),
        },
      }),
    });

    if (!startRes.ok) {
      let msg = `AI Horde HTTP ${startRes.status}`;
      try {
        const err = (await startRes.json()) as { message?: string };
        if (err?.message) msg = err.message;
      } catch {
        // ignore JSON parse errors
      }
      throw new Error(msg);
    }

    const startData = (await startRes.json()) as { id?: string };
    const jobId = startData.id;
    if (!jobId) throw new Error('AI Horde did not return a job ID.');

    // Poll until the crowdsourced worker finishes or times out.
    while (true) {
      if (controller.signal.aborted) {
        throw new Error(options.signal?.aborted ? 'Generation cancelled' : 'AI Horde queue timed out');
      }
      try {
        await waitWithSignal(AI_HORDE_POLL_MS, controller.signal);
      } catch {
        throw new Error(options.signal?.aborted ? 'Generation cancelled' : 'AI Horde queue timed out');
      }

      const checkRes = await fetch(`${AI_HORDE_API_BASE}/generate/check/${encodeURIComponent(jobId)}`, {
        signal: controller.signal,
      });
      if (!checkRes.ok) continue;
      const check = (await checkRes.json()) as { done?: boolean; faulted?: boolean; is_possible?: boolean };
      if (check.faulted) throw new Error('AI Horde worker encountered an error.');
      if (check.is_possible === false) {
        throw new Error('No AI Horde volunteer worker is currently available for this request.');
      }
      if (check.done) break;
    }

    const statusRes = await fetch(`${AI_HORDE_API_BASE}/generate/status/${encodeURIComponent(jobId)}`, {
      signal: controller.signal,
    });
    if (!statusRes.ok) throw new Error(`AI Horde status HTTP ${statusRes.status}`);
    const status = (await statusRes.json()) as {
      generations?: Array<{ img?: string; model?: string; censored?: boolean }>;
    };
    const gen = status.generations?.[0];
    if (!gen?.img) throw new Error('AI Horde returned no image.');
    if (gen.censored) throw new Error('AI Horde filtered this prompt. Try a different description.');

    const rawSrc =
      gen.img.startsWith('http') || gen.img.startsWith('data:')
        ? gen.img
        : `data:image/webp;base64,${gen.img}`;
    const rawDataUrl = await fetchHordeImageAsDataUrl(rawSrc, controller.signal);
    const cropped = await cropImageToRatio(rawDataUrl, options.ratio.width, options.ratio.height);
    const finalDataUrl = await compressOpaqueImage(cropped);

    return {
      dataUrl: finalDataUrl,
      source: 'cloud',
      modelLabel: gen.model ? `AI Horde (${gen.model})` : 'AI Horde (Free)',
      width: options.ratio.width,
      height: options.ratio.height,
      seed: options.seed,
      prompt,
      fallbackNotice: options.fallbackNotice,
    };
  } finally {
    window.clearTimeout(timeoutId);
    if (options.signal) options.signal.removeEventListener('abort', onUserAbort);
  }
}

/**
 * The studio's engine entry point. Cloud only, now.
 *
 * This function used to hold three engines, and the third one — procedural art — was the odd one out: it answered a
 * different question ("what does the page look like behind its text?") and it was the only one that could not fail.
 * It now lives in `backdropEngine.ts` and is reached through **Backdrop Studio**, its own tool, at the page's exact
 * pixels rather than at one of four fixed ratios.
 *
 * What is left here is the pair that needs the network, and the honest reporting of what went wrong: a fallback that
 * silently substituted local art is exactly how "free cloud AI" used to degrade into offline art behind a spinner.
 * When neither cloud path answers, this throws, and the modal offers the way to Backdrop Studio instead.
 */
export async function generateHybridAIImage(
  prompt: string,
  options: {
    /** `hybrid` and `cloud` are the only modes this function serves; `procedural` is Backdrop Studio's. */
    mode: AIEngineMode;
    cloudModel?: AICloudModel;
    creationType?: AICreationType;
    negativePrompt?: string;
    ratio: AspectRatioSpec;
    style: AIArtStyle;
    seed: number;
    geminiApiKey?: string;
    signal?: AbortSignal;
    styleStrength?: AIStrength;
    useDocumentColours?: boolean;
    colourHints?: string[];
    referenceStyle?: boolean;
    /** A reference picture for engines that read one (Gemini). */
    referenceImage?: string;
  }
): Promise<GeneratedImageResult> {
  if (options.mode === 'procedural') {
    /*
     * A caller that still asks for the old third mode gets a route rather than a silent substitution. The modal no
     * longer offers this switch, so reaching here means someone kept an old call site alive — and the right answer
     * for them is the tool that now owns the job.
     */
    throw new Error('OFFLINE_ART_MOVED');
  }

  // Explicit AI Horde selection (true zero-key anonymous queue)
  if (options.cloudModel === 'aihorde') {
    return generateAIHordeImage(prompt, options);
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
      // Hybrid falls through to the keyless providers below.
    }
  }

  try {
    return await generateCloudAIImage(prompt, options);
  } catch (puterErr) {
    const msg = puterErr instanceof Error ? puterErr.message : '';
    if (msg === 'Generation cancelled' || msg === 'OFFLINE' || options.signal?.aborted) {
      throw puterErr;
    }
    return generateAIHordeImage(prompt, {
      ...options,
      fallbackNotice: 'Puter was unavailable — generated using AI Horde (free anonymous queue).',
    });
  }
}
