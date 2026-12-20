/**
 * Which release this build is.
 *
 * The one string the status bar needs before anybody opens the notes: the chip's tooltip names the label,
 * and the dot is derived from the stored release id, so `hasUnseenRelease()` has to know the current id
 * without pulling in the copy. `npm run check:whatsnew` holds the two in step — `whatsNewRelease.ts`'s
 * `CURRENT_RELEASE` must carry the same id and label as this file.
 *
 * Bumping the id is what makes the dot appear. The id doubles as the `localStorage` key written when
 * somebody presses `Got it`, so a release that keeps the old id is a release everyone who has already read
 * the notes will never be shown. A same-month patch gets a numeric suffix (`2026.12.1`) rather than taking
 * December's original id and silently hiding its notes from people who read them.
 */
export const CURRENT_RELEASE_ID = '2026.12.18';
export const CURRENT_RELEASE_LABEL = 'December 2026 · School Clubs & Digital Citizenship';
