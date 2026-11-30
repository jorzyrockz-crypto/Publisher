import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { AlertTriangle, Check, Info, X } from 'lucide-react';

/**
 * The app's own dialogs, instead of the browser's.
 *
 * `window.alert` and `window.confirm` were doing real work in this app — "close this dialog and lose two
 * hundred pasted names?", "sheets are still rendering", "allow pop-ups" — and they were the only part of the
 * interface that was not the interface: a grey system sheet, the origin's domain as its heading, centre-stage
 * over artwork. They cannot be styled, they ignore `prefers-reduced-motion`, they are announced without
 * context, and on the deployed GitHub Pages site the heading reads `jorzyrockz-crypto.github.io says`, which
 * is the least reassuring sentence in the product.
 *
 * So this module owns three things and nothing else:
 *
 *   · **a dialog** — one question, one answer, two buttons at most. It is deliberately smaller than a modal
 *     system: no forms, no lists, no nesting. If a caller needs more than a sentence and a choice, that is a
 *     panel, not a notification.
 *   · **a notice** — one sentence and one `OK`, for things that are not choices ("allow pop-ups", "sheets are
 *     still rendering"). Separating this from the dialog is what stops every message growing a Cancel button
 *     that means nothing.
 *   · **focus discipline** — focus moves to the safe action (Cancel, or `OK` on a notice), the card is
 *     `role="alertdialog"` with the message as its description, Escape cancels and Enter accepts, and focus
 *     returns to whatever was focused when it opened. That last one is the thing browser dialogs get for free
 *     and hand-rolled ones almost always forget.
 *
 * The API is promise-shaped because the call sites were `if (!window.confirm(...)) return;`, and a promise
 * keeps that shape: `if (!(await notify.confirm({...}))) return;`. A provider at the root mounts the card; the
 * exported `notify` is a module-level handle so a component can call it without threading a prop through —
 * which matters because two of the callers are deep in async export code.
 */

export type NotifyTone = 'question' | 'error' | 'info';

export interface NotifyRequest {
  tone?: NotifyTone;
  title: string;
  /** The body. One or two sentences: this is a notification, not a document. */
  message?: string;
  /** Defaults to `OK`, or `Cancel`/`Delete` when the tone is a question. */
  confirmLabel?: string;
  cancelLabel?: string;
  /** A destructive question reads in the error tone and puts focus on Cancel, never on the destructive act. */
  destructive?: boolean;
}

interface QueuedNotice extends NotifyRequest {
  id: number;
  resolve: (accepted: boolean) => void;
}

interface ToastState {
  id: number;
  title: string;
  message?: string;
  tone: 'info' | 'error';
  durationMs: number;
}

interface NotifyApi {
  /** A question with two answers. Resolves `true` for the confirm button, `false` for cancel or Escape. */
  confirm: (request: NotifyRequest) => Promise<boolean>;
  /** A single acknowledgement. Resolves when dismissed; never rejects. */
  notice: (request: NotifyRequest) => Promise<void>;
  /**
   * A confirmation that was not asked for and does not need an answer.
   *
   * The distinction from `notice` is the whole point. `notice` is a card that *waits* — it takes the top layer,
   * moves focus, and requires an OK, which is right when something was refused and the reader has to know why.
   * `toast` is a receipt: it appears where the action happened, does not move focus, cannot be tabbed to, and
   * leaves on its own. Using the first for the second is how an app grows a "Saved. [OK]" dialog, and it also
   * meant a confirmation raised from inside a full-screen modal rendered at `z-[300]` over the thing it was
   * confirming — a card covering the page you had just changed.
   */
  toast: (title: string, options?: ToastOptions) => void;
  error: (title: string, message?: string) => Promise<void>;
}

export interface ToastOptions {
  message?: string;
  /** `info` for a receipt, `error` for a failure that needs no answer. Defaults to `info`. */
  tone?: 'info' | 'error';
  /** Milliseconds on screen. Defaults to 3200 — long enough to read a sentence, short enough to stay a receipt. */
  durationMs?: number;
}

/* ── the handle ─────────────────────────────────────────────────────────────────────── */

const listeners = new Set<(notice: QueuedNotice) => void>();
let nextId = 1;
let toastsShown = 0;

/**
 * Hand a request to whichever provider is mounted.
 *
 * With no provider — a unit test, a check script, a build that rendered nothing — a question resolves `true`
 * rather than hanging forever: a missing dialog must not turn "print this" into a promise that never settles.
 */
const push = (request: NotifyRequest, fallback: boolean): Promise<boolean> =>
  new Promise((resolve) => {
    if (!listeners.size) {
      resolve(fallback);
      return;
    }
    const notice: QueuedNotice = { ...request, id: nextId, resolve };
    nextId += 1;
    for (const listener of listeners) listener(notice);
  });

/**
 * Transient toasts have their own listener set and their own queue-less path: a receipt does not wait for the one
 * before it, and a second Apply while the first toast is still up should simply replace it rather than stack two
 * cards saying nearly the same thing.
 */
const toastListeners = new Set<(toast: ToastState) => void>();

export const notify: NotifyApi = {
  confirm: (request) => push(request, true),
  toast: (title, options) => {
    for (const listener of toastListeners) {
      listener({
        title,
        message: options?.message,
        tone: options?.tone ?? 'info',
        durationMs: options?.durationMs ?? 3200,
        id: (toastsShown += 1),
      });
    }
  },
  notice: async (request) => {
    await push({ ...request, tone: request.tone ?? 'info' }, true);
  },
  error: async (title, message) => {
    await push({ tone: 'error', title, message }, true);
  },
};

/* ── the provider ──────────────────────────────────────────────────────────────────── */

interface NotifyContextValue {
  confirm: NotifyApi['confirm'];
  notice: NotifyApi['notice'];
  toast: NotifyApi['toast'];
}

const NotifyContext = createContext<NotifyContextValue>({
  confirm: notify.confirm,
  notice: notify.notice,
  toast: notify.toast,
});

/** `useNotify()` inside a component; the module-level `notify` everywhere else. Both hit the same card. */
export const useNotify = (): NotifyContextValue => useContext(NotifyContext);

const TONE_ICON = {
  question: <Info size={14} aria-hidden="true" />,
  error: <AlertTriangle size={14} aria-hidden="true" />,
  info: <Check size={14} aria-hidden="true" />,
} as const;

const TONE_CHIP = {
  question: 'bg-accent-soft text-accent-ink',
  error: 'bg-[#fdecea] text-[#9c3d2e]',
  info: 'bg-accent-soft text-accent-ink',
} as const;

export const NotifyProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [current, setCurrent] = useState<QueuedNotice | null>(null);
  const [toast, setToast] = useState<ToastState | null>(null);
  const queueRef = useRef<QueuedNotice[]>([]);
  const confirmRef = useRef<HTMLButtonElement>(null);
  const cancelRef = useRef<HTMLButtonElement>(null);
  const restoreRef = useRef<HTMLElement | null>(null);

  /*
   * A toast is owned by the provider rather than by the caller, because the caller is usually about to unmount —
   * the studio's Apply stays put, but its hand-off to another tool does not, and a receipt whose component died
   * should still be readable. One at a time: a second toast replaces the first rather than stacking two cards
   * saying nearly the same thing.
   */
  useEffect(() => {
    const listener = (next: ToastState) => setToast(next);
    toastListeners.add(listener);
    return () => {
      toastListeners.delete(listener);
    };
  }, []);

  useEffect(() => {
    if (!toast) return undefined;
    const timer = window.setTimeout(() => setToast((live) => (live?.id === toast.id ? null : live)), toast.durationMs);
    return () => window.clearTimeout(timer);
  }, [toast]);

  // One card at a time, in the order asked. Two exports failing at once should not draw two dialogs on top of
  // each other; the second waits its turn.
  useEffect(() => {
    const listener = (notice: QueuedNotice) => {
      if (!restoreRef.current) restoreRef.current = document.activeElement as HTMLElement | null;
      setCurrent((live) => {
        if (live) {
          queueRef.current.push(notice);
          return live;
        }
        return notice;
      });
    };
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  }, []);

  const settle = useCallback((accepted: boolean) => {
    setCurrent((live) => {
      live?.resolve(accepted);
      const next = queueRef.current.shift() ?? null;
      return next;
    });
  }, []);

  // Focus the safe answer. A destructive question must not put the destructive button under the Enter key.
  useEffect(() => {
    if (!current) return;
    const target = current.destructive || current.tone === 'question' ? cancelRef.current : confirmRef.current;
    target?.focus();
  }, [current]);

  // Give focus back where it came from — the browser dialog did this for free, and losing it is how a dialog
  // "closes" and leaves the keyboard on the document body.
  const restoreFocus = useCallback(() => {
    const previous = restoreRef.current;
    restoreRef.current = null;
    previous?.focus?.();
  }, []);

  const isNotice = current ? current.tone === 'error' || current.tone === 'info' : false;

  useEffect(() => {
    if (!current) {
      restoreFocus();
      return;
    }
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        // Escape cancels a question and acknowledges a notice; it never agrees to a destructive act.
        settle(false);
      } else if (event.key === 'Enter') {
        const tag = (event.target as HTMLElement | null)?.tagName;
        if (tag === 'BUTTON') return; // the focused button's own click handles it
        event.preventDefault();
        settle(isNotice ? true : !current.destructive);
      }
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [current, isNotice, settle]);

  const value = useMemo<NotifyContextValue>(
    () => ({
      confirm: notify.confirm,
      notice: notify.notice,
      toast: notify.toast,
    }),
    []
  );

  const tone = current?.tone ?? 'info';
  const titleId = 'sp-notify-title';
  const bodyId = 'sp-notify-body';

  return (
    <NotifyContext.Provider value={value}>
      {children}
      {/*
        The toast layer. Above the notification card (`z-[300]`) because a receipt can be raised from inside one —
        "printed 4 sheets" after a dialog was answered — and below nothing else in particular: it is the topmost
        surface, like the card, but it does not take the pointer.

        `pointer-events-none` on the wrapper and `auto` on the card is what makes it a receipt rather than an
        interruption: the page underneath stays usable while it is up, which is the whole reason Apply leaves the
        studio open. It is `aria-live="polite"`, not a dialog, so it is announced without stealing focus.

        No scrim. A scrim is how the card says "answer me"; a receipt that dimmed the page for three seconds would
        be the same mistake in a smaller box.
      */}
      <div
        aria-live="polite"
        aria-atomic="true"
        className="pointer-events-none fixed inset-x-0 bottom-6 z-[320] flex justify-center px-4"
      >
        {toast && (
          <div
            key={toast.id}
            data-notify-toast
            className="sp-notify-toast pointer-events-auto flex items-center gap-2 rounded-full border border-line bg-surface py-1.5 pl-2 pr-3 shadow-elevated"
          >
            <span
              className={`flex h-5 w-5 flex-shrink-0 items-center justify-center rounded-full ${
                toast.tone === 'error' ? 'bg-[#fdecea] text-[#9c3d2e]' : 'bg-accent-soft text-accent-ink'
              }`}
              aria-hidden="true"
            >
              {toast.tone === 'error' ? <AlertTriangle size={11} /> : <Check size={11} />}
            </span>
            <span className="min-w-0 text-meta font-semibold text-ink">
              {toast.title}
              {toast.message && <span className="ml-1.5 font-normal text-ink-muted">{toast.message}</span>}
            </span>
          </div>
        )}
      </div>
      {current && (
        // Above every dialog it might be asking about. The bulk modal's overlay is `z-[120]`, so a question
        // raised from inside it sat *behind* the dialog and the app looked frozen — the card it was waiting
        // for was under the thing it was covering. The notification is always the topmost surface.
        <div className="fixed inset-0 z-[300] flex items-center justify-center p-4">
          {/* A scrim, not a backdrop: this is a notification arriving over the work, so the page behind keeps
              its colour and just loses a little light. Clicking it dismisses a notice and cancels a question —
              the same answer Escape gives, which is the safe one. */}
          <div
            aria-hidden="true"
            className="sp-notify-scrim absolute inset-0"
            onClick={() => settle(false)}
          />
          <div
            role="alertdialog"
            aria-modal="true"
            aria-labelledby={titleId}
            aria-describedby={current.message ? bodyId : undefined}
            className="sp-notify-card relative w-full max-w-[400px] rounded-[14px] border border-line bg-surface p-4 shadow-elevated"
          >
            <div className="flex gap-3">
              <span
                className={`flex h-7 w-7 flex-shrink-0 items-center justify-center rounded-[9px] ${TONE_CHIP[tone]}`}
              >
                {TONE_ICON[tone]}
              </span>
              <div className="min-w-0 flex-1">
                <p id={titleId} className="text-lead font-bold leading-snug text-ink">
                  {current.title}
                </p>
                {current.message && (
                  <p id={bodyId} className="mt-1 text-body leading-relaxed text-ink-body">
                    {current.message}
                  </p>
                )}
              </div>
              {!isNotice && (
                <button
                  type="button"
                  onClick={() => settle(false)}
                  aria-label="Close"
                  className="-mr-1 -mt-1 flex h-6 w-6 flex-shrink-0 cursor-pointer items-center justify-center rounded-[6px] text-ink-muted transition-colors hover:bg-surface-sunken hover:text-ink"
                >
                  <X size={12} aria-hidden="true" />
                </button>
              )}
            </div>

            <div className="mt-4 flex justify-end gap-1.5">
              {!isNotice && (
                <button
                  ref={cancelRef}
                  type="button"
                  onClick={() => settle(false)}
                  className="h-8 cursor-pointer rounded-[8px] border border-line px-3 text-meta font-bold text-ink-body transition-colors hover:bg-surface-sunken"
                >
                  {current.cancelLabel ?? 'Cancel'}
                </button>
              )}
              <button
                ref={confirmRef}
                type="button"
                onClick={() => settle(true)}
                className={`h-8 cursor-pointer rounded-[8px] px-3.5 text-meta font-bold text-white shadow-sm transition-colors ${
                  current.destructive
                    ? 'bg-[#b4402e] hover:bg-[#9c3d2e]'
                    : 'bg-accent hover:bg-accent-hover'
                }`}
              >
                {current.confirmLabel ?? (isNotice ? 'OK' : 'Continue')}
              </button>
            </div>
          </div>
        </div>
      )}
    </NotifyContext.Provider>
  );
};
