import React, { Suspense, lazy, useRef, useState } from 'react';
import { ArrowRight, Sparkles, X } from 'lucide-react';
import { CURRENT_RELEASE_LABEL } from '../../constants/currentRelease';
import { markReleaseSeen } from '../../utils/whatsNew';

// The notes are a card full of icons and paragraphs. Home is the first thing the app paints, so it must not
// carry that copy: the panel arrives on the click that asks for it, exactly as it does for the status-bar
// chip. `check:perf` holds the budget, and this banner is the reason the rule is written down.
const WhatsNewPanel = lazy(() =>
  import('../statusbar/WhatsNewPanel').then((module) => ({ default: module.WhatsNewPanel }))
);

/**
 * The release, as a banner at the top of Home.
 *
 * Home opens on `What will you design today?` and then a grid. What it never said was that the app had
 * changed — the notes lived behind a 26 px chip in the status bar, which is the right place for a note you
 * might want and the wrong place for the one thing a returning teacher should see first. So the release gets
 * the hero: its own clay banner, in colour, with the best line from the notes and a way through.
 *
 * The picture is not a second render. It is the release's own group banner — the one the carousel already
 * carries — so there is one asset and one alt text per release rather than a hand-made illustration that
 * drifts out of date the first time the notes are rewritten. No new bytes ship.
 *
 * Two behaviours are inherited rather than re-invented:
 *
 *   · the same `WhatsNewPanel` the chip opens, lazily, so next/back, the dots and the arrow keys behave
 *     identically in both places;
 *   · the same seen-state (`studiopress.seenRelease`), so reading it here clears the dot in the status bar and
 *     vice versa. One gesture, one key, no second flag to fall out of step.
 *
 * Dismissing is local and lasts for the session: `sessionStorage`, not `localStorage`, because "not right
 * now" is not "never again" — and with no close button the banner would have no way back.
 */
const SQUASH_KEY = 'studiopress.homeReleaseDismissed';

/** Session-scoped, and every failure mode resolves to "still show it": a banner is not worth a crash. */
const readSquashed = (): boolean => {
  try {
    return sessionStorage.getItem(SQUASH_KEY) === CURRENT_RELEASE_LABEL;
  } catch {
    return false;
  }
};

const writeSquashed = (): void => {
  try {
    sessionStorage.setItem(SQUASH_KEY, CURRENT_RELEASE_LABEL);
  } catch {
    // Private mode: the banner returns on the next load rather than the click failing.
  }
};

export const HomeWhatsNewBanner: React.FC = () => {
  const [squashed, setSquashed] = useState(readSquashed);
  const [open, setOpen] = useState(false);
  // The notes hang from the button row, and they are portalled rather than nested (see WhatsNewPanel).
  const triggerRef = useRef<HTMLDivElement>(null);

  if (squashed) return null;

  return (
    <section
      aria-label={`What's new in ${CURRENT_RELEASE_LABEL}`}
      // No `overflow-hidden` here, deliberately. The notes are a popover and they hang *below* this card;
      // clipping the card to its own rounded corners clipped the panel to the height of the banner, which is
      // exactly the bug `popoverTokens` warns about. The radius is carried by the two full-bleed layers
      // instead, so the art still has rounded corners and the popover is free to leave the box.
      className="home-release relative isolate rounded-[var(--radius-feature)] border"
    >
      {/* The banner fills its own frame. `object-cover` crops the clay render to a shorter hero rather than
          letterboxing it. This is the current release's own banner — the same file the notes' first slide
          carries — so the hero adds no second illustration, and the one asset cannot drift out of date
          separately from the notes. */}
      <img
        src="./whats-new/community-characters-banner.webp"
        alt=""
        aria-hidden="true"
        loading="lazy"
        decoding="async"
        className="absolute inset-0 -z-10 h-full w-full rounded-[var(--radius-feature)] object-cover object-center"
      />

      {/* The scrim is why the headline stays legible over a photograph: a wash of the page's own violet,
          strongest at the words and gone by the artwork. */}
      <div
        aria-hidden="true"
        className="home-release-scrim absolute inset-0 -z-10 rounded-[var(--radius-feature)]"
      />

      <div className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between sm:gap-5 sm:p-5">
        <div className="min-w-0 max-w-[52ch]">
          <p className="flex flex-wrap items-center gap-1.5 text-2xs font-bold uppercase tracking-[0.1em] text-accent-ink">
            <Sparkles size={11} aria-hidden="true" />
            What&apos;s new
            <span className="font-semibold normal-case tracking-normal text-ink-muted">
              · {CURRENT_RELEASE_LABEL}
            </span>
          </p>
          <h2 className="mt-1 text-lead font-bold leading-snug tracking-[-0.01em] text-ink sm:text-[15px]">
            Bring families and local partners into school designs
          </h2>
          <p className="mt-0.5 text-meta leading-snug text-ink-body">
            New text-free Parents &amp; Community character stickers join the student, teacher, and classroom
            action packs for school flyers, posters, and programs.
          </p>
        </div>

        <div ref={triggerRef} className="relative flex flex-shrink-0 items-center gap-1.5">
          <button
            type="button"
            onClick={() => {
              // Opening *is* reading it, exactly as the chip does it.
              markReleaseSeen();
              setOpen((value) => !value);
            }}
            aria-expanded={open}
            aria-haspopup="dialog"
            className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-full bg-accent px-3.5 text-meta font-bold text-white shadow-sm transition-colors hover:bg-accent-hover"
          >
            See what&apos;s new
            <ArrowRight size={12} aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={() => {
              writeSquashed();
              setSquashed(true);
            }}
            title="Hide until next time"
            aria-label="Hide the release banner until next time"
            className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full border border-line bg-surface/80 text-ink-muted backdrop-blur-sm transition-colors hover:bg-surface hover:text-ink"
          >
            <X size={13} aria-hidden="true" />
          </button>

          {/* The notes anchor to this row rather than to a chip, and open downward because the banner is the
              first thing on the page and there is no room above it. They are portalled to `document.body`, so
              nothing here can clip or stack above them. */}
          {open && (
            <Suspense fallback={null}>
              <WhatsNewPanel onClose={() => setOpen(false)} drop="down" anchorRef={triggerRef} />
            </Suspense>
          )}
        </div>
      </div>
    </section>
  );
};
