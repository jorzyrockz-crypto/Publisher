/**
 * The release identity, and the shape of a release.
 *
 * This module is deliberately light: an id, a label, and the types. The chip in the status bar needs exactly
 * that much at startup — enough to draw a 26 px button, decide whether its dot shows, and write the
 * `localStorage` key. The copy itself is `whatsNewRelease.ts`, which travels in the panel's chunk and only
 * arrives when somebody opens the notes.
 *
 * A release is sliced into groups — New features, Print & export, Improvements, Look & feel, Important fixes —
 * so the panel can show one group at a time with a chevron next/back and an image where one is applicable. A
 * group without an image is fine: the image is optional, the chevrons are not. `items` is the flattened list
 * (groups in order) kept for checks and any consumer that wants the whole release at once.
 *
 * `docs/whats-new-plan.md` is the reasoning. `npm run check:whatsnew` holds the shape: unique ids,
 * newest-first, a title and a detail on every item, and `CURRENT_RELEASE` at the head of history.
 */

export interface WhatsNewItem {
  /** Glyph key, resolved to a real icon by the panel — this file holds data, not JSX. */
  icon: 'layers' | 'fit' | 'zoom' | 'screen' | 'capacity' | 'type' | 'print' | 'brand' | 'palette' | 'corners';
  title: string;
  detail: string;
}

export interface WhatsNewGroup {
  /** Stable key for the carousel (also the slide's React key). */
  id: string;
  /** Shown as the slide heading, e.g. "New features". */
  title: string;
  /**
   * Banner shown above the group's items — roughly 2.4:1, so a 760×317 clay render fills it without a crop.
   * Omit it when no picture is applicable; the panel renders the chevrons and dots either way. Paths are
   * under `public/`, and `check:whatsnew` holds them to existence, alt text, aspect and width.
   */
  image?: string;
  imageAlt?: string;
  items: WhatsNewItem[];
}

export interface WhatsNewRelease {
  /** Also the "seen" key's value: opening the panel stores this string. */
  id: string;
  label: string;
  /** The release sliced per group — what the panel paginates through. */
  groups: WhatsNewGroup[];
  /** Flattened `groups.flatMap(g => g.items)`, kept so checks and simple consumers need no group logic. */
  items: WhatsNewItem[];
}
