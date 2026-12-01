/**
 * What this machine can afford.
 *
 * The editor was built on a desktop, and it shows: floating bars that blur the page behind them, drop
 * shadows on every card, a paper that is 1000 × 1400 CSS px at 100 % and therefore millions of pixels for
 * the compositor to blend. On a workstation none of that is measurable. On the tablets this is used on —
 * a school's 2-in-1, a Chromebook, a five-year-old iPad — the same page is the difference between the
 * paper following your finger and lagging behind it.
 *
 * So the shell asks the device what it can afford, once, and turns down the two things that cost the
 * most for the least: **backdrop blur** (every blurred bar re-reads and re-blurs whatever is behind it,
 * every frame it moves) and **the paint of pages you are not looking at** (`pageFidelity.ts`).
 *
 * The signal is deliberately blunt. There is no benchmark here and no timer: a device that is having a
 * bad day should not be re-profiled mid-edit, and a device that is fast should not be made slow because a
 * measurement went the wrong way. It reads two hints the platform already publishes —
 *
 *   · `navigator.hardwareConcurrency` — cores. ≤ 4 is a low-end tablet or a thin laptop.
 *   · `navigator.deviceMemory` — GB of RAM, floored by the platform. ≤ 4 is the same class.
 *   · `(pointer: coarse)` — a touch-first screen, which also means a touch-first GPU.
 *
 * …and lets a saved preference win, because the person holding the tablet knows more than the hint does.
 *
 * The result is written to the root as `data-sp-perf="lite|full"`, so CSS can read it. A custom property
 * would not do: this has to switch `backdrop-filter` off in rules the utilities own, and an attribute
 * selector is the one thing that reliably outranks a Tailwind utility without `!important` everywhere.
 */

export type PerformanceProfile = 'lite' | 'full';
export type PerformancePreference = 'auto' | 'lite' | 'full';

export const PERF_PROFILE_KEY = 'studiopress.perfProfile';
export const PERF_PROFILE_ATTR = 'data-sp-perf';

/** Cores at or below this read as a low-end device. Four is the floor Chrome reports on a phone. */
export const LITE_CORES = 4;
/** RAM at or below this (GB, floored) reads the same. */
export const LITE_MEMORY_GB = 4;

export interface DeviceHints {
  cores?: number;
  memoryGb?: number;
  coarsePointer?: boolean;
}

/**
 * The profile the hardware suggests, ignoring any preference.
 *
 * Written as a pure function of hints so it can be checked without a browser — and so the thresholds
 * are one table rather than a condition scattered through a component.
 */
export function detectPerformanceProfile(hints: DeviceHints): PerformanceProfile {
  const { cores, memoryGb, coarsePointer } = hints;
  // No hints at all is not evidence of a slow machine: this is where Node and a locked-down browser
  // land, and guessing "lite" there would turn the effect off for everybody it could not measure.
  if (cores === undefined && memoryGb === undefined) return 'full';
  if (cores !== undefined && cores > 0 && cores <= LITE_CORES && coarsePointer) return 'lite';
  if (memoryGb !== undefined && memoryGb > 0 && memoryGb <= LITE_MEMORY_GB && coarsePointer) return 'lite';
  // A very small core count is a small device even behind a mouse — a two-core netbook docked to a
  // monitor is still a two-core netbook.
  if (cores !== undefined && cores > 0 && cores <= 2) return 'lite';
  return 'full';
}

/** What the browser will tell us. `deviceMemory` is Chromium-only; the rest is everywhere. */
export function readDeviceHints(): DeviceHints {
  if (typeof window === 'undefined') return {};
  const nav = window.navigator as Navigator & { deviceMemory?: number };
  return {
    cores: typeof nav.hardwareConcurrency === 'number' ? nav.hardwareConcurrency : undefined,
    memoryGb: typeof nav.deviceMemory === 'number' ? nav.deviceMemory : undefined,
    coarsePointer: typeof window.matchMedia === 'function' ? window.matchMedia('(pointer: coarse)').matches : undefined,
  };
}

export function readPerformancePreference(): PerformancePreference {
  try {
    const raw = localStorage.getItem(PERF_PROFILE_KEY);
    return raw === 'lite' || raw === 'full' ? raw : 'auto';
  } catch {
    return 'auto';
  }
}

export function writePerformancePreference(preference: PerformancePreference): void {
  try {
    if (preference === 'auto') localStorage.removeItem(PERF_PROFILE_KEY);
    else localStorage.setItem(PERF_PROFILE_KEY, preference);
  } catch {
    // Private mode, quota: the session keeps the profile it resolved, it just forgets on reload.
  }
}

/** The profile in effect: the preference when there is one, otherwise what the hardware suggests. */
export function resolvePerformanceProfile(
  preference: PerformancePreference,
  hints: DeviceHints
): PerformanceProfile {
  if (preference === 'lite' || preference === 'full') return preference;
  return detectPerformanceProfile(hints);
}

/** Stamps the profile on the root element so CSS can act on it. Idempotent. */
export function applyPerformanceProfile(profile: PerformanceProfile): void {
  if (typeof document === 'undefined') return;
  document.documentElement.setAttribute(PERF_PROFILE_ATTR, profile);
}

/**
 * Run once, before React paints, so the first frame is already the right one.
 *
 * A profile applied from an effect is applied *after* the shell has rendered its blurred bars, which is
 * exactly one frame of the cost this exists to avoid — and on a slow device, one frame is visible.
 */
export function initPerformanceProfile(): PerformanceProfile {
  const profile = resolvePerformanceProfile(readPerformancePreference(), readDeviceHints());
  applyPerformanceProfile(profile);
  return profile;
}
