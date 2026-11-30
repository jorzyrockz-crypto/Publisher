import React, { useEffect, useRef, useState } from 'react';
import { usePublisher } from '../../context/PublisherContext';
import {
  companionProviders,
  copyTextToClipboard,
  normaliseCompanionUrl,
  openCompanionWindow,
} from '../../utils/aiCompanion';
import { embedBlockedReason } from '../../utils/aiEmbed';
import { imageFileFromClipboard } from '../../utils/aiImageGenerator';
import { composePrompt } from '../../utils/aiPromptBuilder';
import {
  Ban,
  Check,
  Clipboard,
  MousePointerClick,
  PanelRight,
  Upload,
} from 'lucide-react';

/**
 * An assistant, docked as a real app tab.
 *
 * This is the "1/3 of the app" version of Your Own AI: the tab strip is the app's own chrome, so the assistant
 * sits beside the document tabs rather than over them. The column is split in two — the assistant on the left, the
 * same prompt/paste column on the right — so the picture comes back next to the thing that made it.
 *
 * Framing is the one thing this cannot fix. ChatGPT, Gemini, Bing and Ideogram all answer with `X-Frame-Options`
 * or a CSP `frame-ancestors` that excludes every other origin, and the browser refuses to paint the frame. So a
 * blocked provider gets the reason and a working button instead of an empty rectangle; a provider that permits
 * framing — a school's own deployment, a tool built in-house — loads here for real.
 */
export const AssistantTabPanel: React.FC = () => {
  const {
    workspaceTabs,
    activeTabId,
    setWorkspaceTabProvider,
    promptSeed,
    setPromptSeed,
    activePage,
    importImageFile,
  } = usePublisher();

  const tab = workspaceTabs.find((t) => t.id === activeTabId);
  const [providerId, setProviderId] = useState<string>(tab?.assistantProvider || 'chatgpt');
  const [customUrl, setCustomUrl] = useState<string>(() => {
    try {
      return localStorage.getItem('studiopress:custom-ai-url') || '';
    } catch {
      return '';
    }
  });
  const [customSaved, setCustomSaved] = useState(false);
  const [copied, setCopied] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [dragging, setDragging] = useState(false);
  const [importing, setImporting] = useState(false);
  const [blocked, setBlocked] = useState(false);
  const [tick, setTick] = useState(0);
  const fileRef = useRef<HTMLInputElement | null>(null);

  const providers = companionProviders(customUrl);
  const active = providers.find((p) => p.id === providerId) || providers[0];
  const blockedReason = embedBlockedReason(providerId);
  const url =
    providerId === 'custom' ? normaliseCompanionUrl(customUrl) || '' : active.url;

  /**
   * The prompt, composed exactly as the generators and the modal compose it.
   *
   * `promptSeed` is the hand-off from the studio: the modal can send the prompt it holds here, so a teacher who
   * wrote something there does not have to write it twice.
   */
  const composed = composePrompt({
    prompt: promptSeed,
    creationType: 'photo',
    style: 'photorealistic',
    ratio: activePage.width >= activePage.height
      ? { id: '4:3', label: 'Landscape', width: 800, height: 600, insertWidth: 340, insertHeight: 255 }
      : { id: '3:4', label: 'Portrait', width: 600, height: 800, insertWidth: 255, insertHeight: 340 },
  });

  /**
   * The two values the importer reads from props and state, as plain strings.
   *
   * `composed` is rebuilt on every render (it is a pure composition, cheap by design), so depending on it would
   * make the paste listener's refresh run on every render. These are the only two things it actually reads.
   */
  const providerLabel = active.label;
  const composedText = composed.full;

  useEffect(() => {
    // Persist the provider on the tab itself, so re-opening the tab keeps the choice.
    setWorkspaceTabProvider(providerId);
  }, [providerId, setWorkspaceTabProvider]);

  /** Copy the prompt and make sure the assistant is on screen — never a second window when the column can hold it. */
  const handleCopyAndOpen = async () => {
    setError(null);
    if (!url) {
      setError(
        providerId === 'custom'
          ? 'Save an https:// address for your custom AI first.'
          : 'That provider has no address yet.'
      );
      return;
    }
    // The window opens before anything is awaited: awaiting the clipboard can end the click's user activation,
    // and a refused `window.open` is invisible. Copying first is not required — both happen in this gesture.
    const copying = copyTextToClipboard(composed.full);
    if (blockedReason) {
      const opened = openCompanionWindow(url);
      setBlocked(!opened);
    } else {
      setBlocked(false);
      setTick((n) => n + 1);
    }
    void copying.then((ok) => {
      if (ok) {
        setCopied(true);
        window.setTimeout(() => setCopied(false), 1800);
      } else {
        setError('Could not reach the clipboard. Select the prompt and copy it with Ctrl+C.');
      }
    });
  };

  const handleSaveCustom = () => {
    const normalised = normaliseCompanionUrl(customUrl);
    if (!normalised) {
      setError('Enter a full address starting with https:// or http://');
      return;
    }
    setError(null);
    setCustomUrl(normalised);
    try {
      localStorage.setItem('studiopress:custom-ai-url', normalised);
    } catch {
      // Private mode: works this session, will not persist.
    }
    setCustomSaved(true);
    window.setTimeout(() => setCustomSaved(false), 1800);
  };

  /** Read a pasted, dropped or browsed picture and hand it to the app as the newest import. */
  /**
   * Read a pasted, dropped or browsed picture and hand it to the app.
   *
   * The decode and the timestamp live in the context (`importImageFile`), which has one stable identity — so the
   * paste listener below can depend on it and still be attached exactly once. All this does is add the label and
   * the prompt the picture was made for.
   */
  const submitImport = async (file: File) => {
    setImporting(true);
    setError(null);
    const ok = await importImageFile(file, { provider: providerLabel, prompt: composedText });
    setImporting(false);
    if (ok) {
      setNotice('Picture ready — it is waiting in your document to insert.');
      window.setTimeout(() => setNotice(null), 5000);
    } else {
      setError('That file could not be read as an image. Try copying the picture itself, not a link to it.');
    }
  };

  /**
   * The newest importer, for the paste listener to call.
   *
   * The listener is attached once — it must not be rebuilt on each keystroke — so it reads the handler from here
   * rather than closing over a stale one.
   */
  const importRef = useRef<(file: File) => void>(() => undefined);

  /*
   * Keep the ref pointing at the newest importer, so a paste uses the provider and prompt chosen a moment ago.
   *
   * Keyed on the two values the importer actually reads. Unkeyed, this effect would run on every render — and
   * since `submitImport` sets state, every run would cause the render that runs it again.
   */
  useEffect(() => {
    importRef.current = (file: File) => {
      void submitImport(file);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [providerLabel, composedText]);

  /**
   * Ctrl+V, anywhere in the assistant tab.
   *
   * Attached once. A paste carrying no image is left alone, so text still pastes normally into the prompt field
   * and into the embedded page itself; only a clipboard with a picture on it is claimed.
   */
  useEffect(() => {
    const onPaste = (event: ClipboardEvent) => {
      const file = imageFileFromClipboard(event.clipboardData);
      if (!file) return;
      event.preventDefault();
      void importRef.current(file);
    };
    window.addEventListener('paste', onPaste);
    return () => window.removeEventListener('paste', onPaste);
  }, []);

  return (
    <div className="flex flex-1 min-h-0 w-full bg-[#f6f8fa]">
      {/* Assistant side — two thirds of this tab. */}
      <div className="flex flex-col flex-1 min-w-0 min-h-0 border-r border-[#e5e9ee] bg-white">
        <div className="flex items-center gap-1 px-2.5 py-2 border-b border-[#e5e9ee] flex-wrap flex-shrink-0">
          {providers.map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => {
                setProviderId(p.id);
                setBlocked(false);
                setError(null);
              }}
              className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition cursor-pointer ${
                providerId === p.id
                  ? 'bg-[#6e56cf] text-white shadow-xs'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              {p.label}
            </button>
          ))}
          <span className="ml-auto text-[10px] text-slate-400">
            {blockedReason ? 'opens beside the app' : 'loads in this tab'}
          </span>
        </div>

        {providerId === 'custom' && (
          <div className="flex items-center gap-1.5 px-2.5 py-2 border-b border-[#e5e9ee] flex-shrink-0">
            <input
              type="url"
              value={customUrl}
              onChange={(e) => setCustomUrl(e.target.value)}
              onBlur={handleSaveCustom}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  handleSaveCustom();
                }
              }}
              placeholder="https://your-ai.example.com"
              className="flex-1 rounded-lg border border-[#e5e9ee] bg-slate-50 px-2 py-1 text-[11px] outline-none focus:border-[#b3a4f2]"
            />
            <button
              type="button"
              onClick={handleSaveCustom}
              className="px-2 py-1 rounded-lg bg-[#efeafd] border border-[#d3c9f9] text-[#5c4bb8] text-[10px] font-bold cursor-pointer"
            >
              {customSaved ? 'Saved!' : 'Save'}
            </button>
          </div>
        )}

        {blockedReason ? (
          <div className="flex-1 flex items-center justify-center p-6">
            <div className="max-w-md space-y-2.5 text-center">
              <div className="w-11 h-11 rounded-2xl bg-amber-50 border border-amber-200 text-amber-700 flex items-center justify-center mx-auto">
                <Ban size={19} />
              </div>
              <p className="text-sm font-bold text-slate-800">{active.label} cannot be shown inside this app</p>
              <p className="text-[11.5px] leading-relaxed text-slate-600">{blockedReason}</p>
              <p className="text-[11px] leading-relaxed text-slate-500">
                That is the site's own rule — a header it sends, not a setting here or a bug in Publisher. Its
                window opens beside the app, already on the right edge of your screen, with the prompt copied.
              </p>
              <button
                type="button"
                onClick={handleCopyAndOpen}
                className="px-3.5 py-2 rounded-xl bg-[#6e56cf] hover:bg-[#5c4bb8] text-white text-xs font-bold shadow-sm inline-flex items-center gap-2 transition cursor-pointer"
              >
                <PanelRight size={14} />
                <span>{copied ? 'Copied! Opening…' : 'Copy prompt & open beside the app'}</span>
              </button>
              <a
                href={url || '#'}
                target="_blank"
                rel="noreferrer"
                className="block text-[10.5px] text-[#5c4bb8] font-semibold hover:underline"
              >
                or open {active.label} in a new browser tab ↗
              </a>
              {blocked && (
                <p className="text-[10.5px] text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-2 py-1">
                  Your browser blocked the window. Allow pop-ups for this site, or use the link above.
                </p>
              )}
            </div>
          </div>
        ) : url ? (
          <iframe
            key={`${url}#${tick}`}
            src={url}
            title={active.label}
            className="flex-1 w-full border-0 bg-white min-h-[240px]"
            allow="clipboard-read; clipboard-write"
            referrerPolicy="no-referrer"
          />
        ) : (
          <div className="flex-1 flex items-center justify-center p-6 text-center">
            <p className="text-[11.5px] text-slate-500">
              Save an <b>https://</b> address above to load your AI here.
            </p>
          </div>
        )}
      </div>

      {/* Right column — one third. The prompt, the action, and the landing zone for the picture. */}
      <div className="w-1/3 min-w-[240px] flex flex-col min-h-0 overflow-y-auto">
        <div className="p-3 space-y-2.5">
          <div className="rounded-2xl border border-[#e5e9ee] bg-white p-3 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Prompt</span>
              <button
                type="button"
                onClick={() => {
                  void copyTextToClipboard(composed.full).then((ok) => {
                    if (ok) {
                      setCopied(true);
                      window.setTimeout(() => setCopied(false), 1800);
                    }
                  });
                }}
                className="px-2 py-1 rounded-lg bg-[#efeafd] border border-[#d3c9f9] text-[#5c4bb8] text-[10px] font-bold flex items-center gap-1 cursor-pointer"
              >
                {copied ? <Check size={11} /> : <Clipboard size={11} />}
                <span>{copied ? 'Copied!' : 'Copy'}</span>
              </button>
            </div>
            <input
              type="text"
              value={promptSeed}
              onChange={(e) => setPromptSeed(e.target.value)}
              placeholder="What should it draw?"
              className="w-full rounded-lg border border-[#e5e9ee] bg-slate-50 px-2 py-1.5 text-[11px] outline-none focus:border-[#b3a4f2]"
            />
            <p className="max-h-24 overflow-y-auto rounded-lg bg-slate-50 border border-[#e5e9ee] px-2 py-1.5 text-[10.5px] leading-relaxed text-slate-600 select-text">
              {composed.full}
            </p>
          </div>

          <button
            type="button"
            onClick={handleCopyAndOpen}
            className="w-full py-2.5 px-3 rounded-xl bg-[#6e56cf] hover:bg-[#5c4bb8] text-white text-xs font-bold shadow-sm flex items-center justify-center gap-2 transition cursor-pointer"
          >
            <PanelRight size={14} />
            <span>{blockedReason ? 'Copy prompt & open beside the app' : 'Copy prompt & reload'}</span>
          </button>

          <div
            onDragOver={(e) => {
              e.preventDefault();
              setDragging(true);
            }}
            onDragLeave={() => setDragging(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDragging(false);
              const file = Array.from(e.dataTransfer.files || []).find((f) =>
                f.type.startsWith('image/')
              );
              if (file) void submitImport(file);
              else setError('That drop had no image file in it.');
            }}
            className={`rounded-2xl border-2 border-dashed p-3 text-center transition ${
              dragging ? 'border-[#6e56cf] bg-[#efeafd]' : 'border-[#e5e9ee] bg-white'
            }`}
          >
            <div className="w-8 h-8 rounded-xl bg-[#efeafd] text-[#5c4bb8] flex items-center justify-center mx-auto mb-1.5">
              <MousePointerClick size={15} />
            </div>
            <p className="text-[11px] font-bold text-slate-700 leading-snug">
              Paste the picture here (Ctrl+V) or drag it in
            </p>
            <button
              type="button"
              disabled={importing}
              onClick={() => fileRef.current?.click()}
              className="mt-1.5 px-2 py-1 rounded-lg border border-[#e5e9ee] bg-slate-50 hover:bg-slate-100 text-slate-600 text-[10px] font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              <Upload size={10} />
              <span>{importing ? 'Reading…' : 'Browse file'}</span>
            </button>
            <input
              ref={fileRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) void submitImport(file);
                e.target.value = '';
              }}
            />
            {notice && (
              <p className="mt-1.5 text-[10px] font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-lg px-2 py-1">
                {notice}
              </p>
            )}
            {error && (
              <p className="mt-1.5 text-[10px] font-semibold text-rose-700 bg-rose-50 border border-rose-200 rounded-lg px-2 py-1">
                {error}
              </p>
            )}
          </div>

          <p className="text-[10px] leading-snug text-slate-500">
            The picture is handed to your document — switch to a document tab and it is there to insert.
          </p>
        </div>
      </div>
    </div>
  );
};
