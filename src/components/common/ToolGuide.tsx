import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Check, X } from 'lucide-react';
import { isGuideDismissed, rememberGuideDismissed, setGuideOpen } from '../../utils/toolGuides';

/**
 * The first-run guide for a modal tool — a banner, three bullets, one button.
 *
 * It renders as an overlay *inside* the tool, not as a card in front of it. Opening Collage Maker should put you
 * in the collage workspace; a guide that held the tool hostage until it was dismissed would make the first visit
 * slower than every visit after it. The overlay sits on top of a workspace that is already loaded and waiting.
 *
 * The three colours and sizes are the ones `check:modals` already holds every modal to: `#5c4bb8` for the
 * primary action, `#efeafd` for the quiet one, `#e5e9ee` hairlines, `text-[10.5px]` for labels. A guide in its
 * own visual language would have read as a different application wearing this one's frame.
 *
 * Sizing avoids `vh` on purpose: inside the 125 % shell `html` is zoomed and `#root` is `100vw / 1.25`, but `vh`
 * still measures the window, so a `max-h-[90vh]` card overhangs the bottom by the scale factor. `max-h-full`
 * measures the modal's own box, which is what the card actually has to fit inside.
 */

export interface ToolGuide {
  /** Stable id — also the storage key suffix and the check's name for the guide. */
  id: string;
  title: string;
  /** One line: what the tool is for. Not a second heading. */
  purpose: string;
  /** A file under `public/`, written as a `./`-relative path. */
  image: string;
  imageAlt: string;
  /**
   * `contain` for a picture that would be cropped by the banner frame, `cover` for one that fills it. The clay
   * renders are square, so they are contained against a tinted field; a wide banner would be covered.
   */
  imageFit?: 'contain' | 'cover';
  /**
   * The field behind the banner, sampled from the art itself.
   *
   * A grey field was the obvious choice and the wrong one: the two clay renders already sit on a warm cream
   * (#f5f2e9 and #eae5d9), so on neutrals they showed up as a small square floating in a letterbox. Match the
   * field to the art and `contain` stops looking like a compromise — the picture's own background runs edge to
   * edge and the subject simply sits in it. The certificate is a transparent SVG, so it gets a warm paper field
   * near the one its own front sheet uses.
   */
  imageBg?: string;
  /** Exactly three, in the order a teacher does them. */
  bullets: string[];
  /** The label on the primary button — the first action, not "OK". */
  action: string;
}

interface ToolGuideOverlayProps extends ToolGuide {
  /** Called when the guide closes, so the parent can move focus into the tool. */
  onDismiss: () => void;
  /**
   * `remember` is the "don't show this again" checkbox. It is reported rather than written here so the overlay
   * stays presentational: `GuideGate` owns the storage, and a card that wrote its own key would need the id
   * twice and could drift.
   */
  onForgetPermanently: () => void;
}

/**
 * Presentational only: it always renders. Whether the guide *should* show is `GuideGate`'s decision, which keeps
 * the storage read in one place and makes the card trivial to render in a check.
 */
export const ToolGuideOverlay: React.FC<ToolGuideOverlayProps> = ({
  id,
  title,
  purpose,
  image,
  imageAlt,
  imageFit = 'contain',
  imageBg = '#f4f6f9',
  bullets,
  action,
  onDismiss,
  onForgetPermanently,
}) => {
  const [dontShow, setDontShow] = useState(false);

  const close = () => {
    if (dontShow) onForgetPermanently();
    onDismiss();
  };

  /*
   * Escape closes the guide — and only the guide.
   *
   * This has to be a capture-phase listener on `window`: a handler on the card only sees a key while focus is
   * inside it, and the pointer the reader just used may have been anywhere. `TarpapelModal` closes itself from
   * the same place.
   *
   * Claiming the phase is not enough on its own. Two capture listeners on the same node run in registration
   * order, and the tool's is the older one when the guide is raised mid-session with the "?" — Escape then closed
   * the tool as well. So the guide raises `setGuideOpen` while it is up, and every tool that closes itself on
   * Escape stands down while that claim is held (see `isAGuideOpen`). This listener still stops propagation so
   * that a tool which forgets to check cannot act on the same key.
   *
   * The listener is registered once and reads the latest `close` through a ref, so a tick made after it was
   * attached is still honoured.
   */
  const closeRef = useRef(close);
  // Assigned after commit rather than during render: a ref write while rendering is the one thing React asks you
  // not to do, and the keydown listener can only fire between commits anyway.
  useEffect(() => {
    closeRef.current = close;
  });
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      /*
       * Notifications sit above this card: `NotifyProvider` renders its scrim and alert dialog at `z-[300]`,
       * against the guide's `z-[140]`. A question it is waiting on therefore owns Escape, and swallowing the key
       * here left the confirm card on screen with nothing able to answer it — the tool then refused to close and
       * every later step in the sequence had the wrong card in front of it.
       */
      if (document.querySelector('[role="alertdialog"]')) return;
      event.preventDefault();
      event.stopImmediatePropagation();
      closeRef.current();
    };
    window.addEventListener('keydown', onKey, true);
    setGuideOpen(true);
    return () => {
      window.removeEventListener('keydown', onKey, true);
      setGuideOpen(false);
    };
  }, []);

  /*
   * Portalled to `document.body` rather than positioned inside the modal.
   *
   * `position: absolute` looked tidy and was wrong: every one of these modals blurs its backdrop, and a
   * `backdrop-filter` ancestor becomes the containing block for absolutely *and* fixed-positioned descendants. The
   * card was therefore laid out against the modal's blurred overlay instead of its white card — which is how it
   * ended up a narrow column in the corner with the canvas drawing over it. A portal escapes every containing block
   * and every stacking context, so the guide sits above whatever tool opened it.
   *
   * `z-[140]` clears the highest modal in the app (`z-[120]` on Tarpapel and Merge & Print).
   */
  return createPortal(
    <div
      className="fixed inset-0 z-[140] flex items-center justify-center bg-slate-900/35 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby={`tool-guide-${id}`}
      // Clicking the scrim dismisses, exactly like the ✕ — a guide should never trap the pointer. All three exits
      // run through `close()` so that a tick on the checkbox is honoured whichever way the card is dismissed;
      // dismissing with the box empty remembers nothing.
      onClick={close}
    >
      <div
        className="w-full max-w-md max-h-full overflow-y-auto rounded-2xl border border-[#e5e9ee] bg-white shadow-[0_18px_50px_rgba(21,35,45,0.16)]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Banner. The clay renders are square and already carry their own cream background, so they are
            contained — never `cover`d to a letterbox, which threw away half of the picture — on a field sampled
            from that background. The colour is an inline style because it comes from data: a `bg-[${...}]` class
            would never be generated. */}
        <div
          className="relative border-b border-[#eef1f5] h-36 overflow-hidden flex items-center justify-center"
          style={{ backgroundColor: imageBg }}
        >
          <img
            src={image}
            alt={imageAlt}
            className={`h-full w-full ${
              imageFit === 'cover' ? 'object-cover' : 'object-contain p-2'
            }`}
            loading="lazy"
          />
          <button
            type="button"
            onClick={close}
            className="absolute top-2.5 right-2.5 w-7 h-7 rounded-lg bg-white/80 border border-[#e5e9ee] text-[#8a94a0] hover:text-[#3d4854] hover:bg-white flex items-center justify-center cursor-pointer"
            aria-label="Close the guide"
          >
            <X size={14} />
          </button>
        </div>

        <div className="p-5 space-y-3">
          <div className="space-y-1">
            <h3 id={`tool-guide-${id}`} className="text-[15px] font-bold text-[#161a22] leading-tight">
              {title}
            </h3>
            <p className="text-[11.5px] leading-snug text-[#7b8794]">{purpose}</p>
          </div>

          <ul className="space-y-2">
            {bullets.map((bullet) => (
              <li key={bullet} className="flex items-start gap-2">
                <Check size={13} className="mt-0.5 shrink-0 text-[#5c4bb8]" />
                <span className="text-[11.5px] leading-snug text-[#3d4854]">{bullet}</span>
              </li>
            ))}
          </ul>

          {/*
            Stacked, not a single row. Side by side the label (~120 px) and the button (~113 px) needed 245 px of
            the ~208 px a 320 px phone leaves inside `p-5`, so the two collided at the narrowest size the app
            supports. On its own line the checkbox has room, and the button gets the full width — which is where
            the eye is going anyway.
          */}
          <div className="space-y-2.5 border-t border-[#eef1f5] pt-3.5">
            <label className="flex items-center gap-1.5 text-[10.5px] text-[#7b8794] cursor-pointer select-none">
              <input
                type="checkbox"
                checked={dontShow}
                onChange={(e) => setDontShow(e.target.checked)}
                className="accent-[#5c4bb8] rounded"
              />
              <span>Don&rsquo;t show this again</span>
            </label>

            <button
              type="button"
              onClick={close}
              autoFocus
              className="w-full px-3.5 py-2 rounded-xl bg-[#5c4bb8] hover:bg-[#4b3d9c] text-white text-[11.5px] font-bold shadow-sm cursor-pointer"
            >
              {action}
            </button>
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
};

/**
 * Decides whether the guide shows, and drops it in over the tool's own workspace.
 *
 * The first open of a tool is the only open that gets a guide, unless the reader ticks "don't show this again" —
 * in which case it is the last. That asymmetry is deliberate: an unticked checkbox means "not this time", not
 * "never", so a teacher who closes the card to get at the canvas has not lost it. The "?" in the tool's header
 * raises `reopenSignal` to bring it back, which is what stops the checkbox being a one-way door.
 *
 * Visibility is derived during render rather than in an effect. An effect that reads "is it dismissed?" and then
 * calls `setVisible` is a second render for a question the first render already had enough information to answer,
 * and it is the pattern the memoisation and purity rules in this codebase keep flagging. Comparing the incoming
 * props with the previous render's — React's own "adjust state when props change" — does the same job in one pass.
 */
export const GuideGate: React.FC<{
  guide: ToolGuide;
  /** The tool is open. The guide shows on the first open unless it has been switched off. */
  open: boolean;
  /** Bumped by the header's "?", which reopens the guide even after it was switched off. */
  reopenSignal?: number;
  onClose?: () => void;
}> = ({ guide, open, reopenSignal = 0, onClose }) => {
  const [visible, setVisible] = useState(false);
  /*
   * Seeded `false`, not `open`, so that mounting already-open counts as a transition. A tool mounted straight into
   * its open state — Merge & Print is mounted with `initialStep` and can be opened by an event before the first
   * render — would otherwise compare `open` with itself, find no change, and never show the guide at all.
   */
  const [wasOpen, setWasOpen] = useState(false);
  const [lastSignal, setLastSignal] = useState(reopenSignal);

  if (open !== wasOpen) {
    setWasOpen(open);
    // Opening asks the store; closing puts the card away so the next open starts from the stored answer.
    setVisible(open && !isGuideDismissed(guide.id));
  }

  if (reopenSignal !== lastSignal) {
    setLastSignal(reopenSignal);
    // An explicit request to see the guide outranks "don't show this again" — that is the point of the "?".
    if (reopenSignal > 0) setVisible(true);
  }

  if (!visible) return null;

  return (
    <ToolGuideOverlay
      {...guide}
      onDismiss={() => {
        setVisible(false);
        onClose?.();
      }}
      onForgetPermanently={() => rememberGuideDismissed(guide.id)}
    />
  );
};
