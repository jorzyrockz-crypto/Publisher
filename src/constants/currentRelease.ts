/**
 * Which release this build is.
 *
 * The one string the status bar needs before anybody opens the notes: the chip's tooltip names the label,
 * and the dot is derived from the stored release id, so `hasUnseenRelease()` has to know the current id
 * without pulling in the copy. `npm run check:whatsnew` holds the two in step — `whatsNewRelease.ts`'s
 * `CURRENT_RELEASE` must carry the same id and label as this file.
 */
export const CURRENT_RELEASE_ID = '2026.11';
export const CURRENT_RELEASE_LABEL = 'November 2026';
