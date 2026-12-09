import React, { useRef, useState } from 'react';
import { AlertCircle, Check, FileUp, Loader2 } from 'lucide-react';
import { usePublisher } from '../../context/PublisherContext';
import {
  IMPORT_ACCEPT,
  buildImportedPage,
  importKindOf,
  readImportFile,
  type ImportedPage,
} from '../../utils/importSvgPdf';
import { sourceForImport } from '../../utils/importPub';

type Status =
  | { kind: 'idle' }
  | { kind: 'busy'; label: string }
  | { kind: 'done'; label: string }
  | { kind: 'error'; label: string };

/**
 * Import SVG, PDF or .pub — the button, the state and the words.
 *
 * The parsing lives in `utils/importSvgPdf`; this is the part that has to be honest with a person while it works,
 * which for a PDF is not instant: a ten-page Publisher file at 144 dpi is a couple of seconds of rendering, and a
 * spinner with no words looks like a hang. So the label counts pages as they arrive.
 *
 * Three things it deliberately does:
 *
 *   · **One atomic write.** Everything the file becomes goes through `importPages`, which is one history entry — an
 *     import that took forty undos to reverse would be worse than no import.
 *   · **Editable text is a choice, not a surprise.** A PDF arrives as a picture by default-with-text, because the
 *     picture is what makes complex layouts survive; the toggle is there for people who want the words alone.
 *   · **Errors are sentences.** A password-protected PDF says so and says what to do about it, rather than
 *     "InvalidPDFException".
 *
 * A `.pub` is the one file that needs a second step. Publisher's format cannot be read directly, so it is converted to
 * PDF by a service the operator configures and then handed to the same PDF importer — same pages, same editable-text
 * toggle, same single undo. With no service configured the button still opens, still lists `.pub`, and says in one
 * sentence what is missing and what to do instead; a file picker that silently refuses a file the menu offers is the
 * behaviour this avoids.
 *
 * `variant` is the same control in two places: a full row in File ▸ Open (where somebody goes looking for it) and a
 * compact pill in the Insert command palette's result.
 */
export const ImportFileButton: React.FC<{ variant?: 'row' | 'compact' }> = ({ variant = 'row' }) => {
  const { importPages, activePage } = usePublisher();
  const inputRef = useRef<HTMLInputElement>(null);
  const [status, setStatus] = useState<Status>({ kind: 'idle' });
  const [extractText, setExtractText] = useState(true);

  const run = async (file: File | undefined) => {
    if (!file) return;
    const kind = importKindOf(file);
    if (!kind) {
      setStatus({ kind: 'error', label: `${file.name} is not an SVG, a PDF or a .pub file.` });
      return;
    }

    /*
     * A `.pub` is converted first, and the conversion is the part that can fail for reasons the person can fix:
     * no converter configured, a converter that is down, a file Publisher itself would refuse. Each of those is
     * reported as its own sentence and nothing is written to the document, so "one atomic undo step" stays true —
     * there is nothing to undo until there is something to import.
     *
     * The decision itself lives in `sourceForImport`, so it can be checked without a browser; what stays here is the
     * part that is about being a button — saying what is happening while it happens.
     */
    let source = file;
    let converting = false;
    if (kind === 'pub') setStatus({ kind: 'busy', label: 'Converting .pub file…' });
    try {
      const resolved = await sourceForImport(file);
      source = resolved.source;
      converting = resolved.converted;
    } catch (error) {
      setStatus({
        kind: 'error',
        label: error instanceof Error ? error.message : 'That file could not be imported.',
      });
      if (inputRef.current) inputRef.current.value = '';
      return;
    }

    const readKind = kind === 'pub' ? 'pdf' : kind;
    setStatus({
      kind: 'busy',
      label: converting ? 'Reading the converted PDF…' : readKind === 'pdf' ? 'Reading the PDF…' : 'Reading the SVG…',
    });
    try {
      const pages: ImportedPage[] = await readImportFile(
        source,
        { width: activePage.width, height: activePage.height },
        { extractText, scale: 2 }
      );

      if (pages.length === 0) {
        setStatus({ kind: 'error', label: 'That file has no pages to import.' });
        return;
      }

      const prepared = pages.map((sheet, index) =>
        buildImportedPage(sheet, activePage, sheet.name ?? `Page ${index + 1}`, index)
      );

      // A converted .pub behaves exactly as the PDF it became: its own pages, never merged onto the current one.
      const written = importPages(prepared, { intoCurrentPage: readKind === 'svg' });
      const layers = prepared.slice(0, written).reduce((sum, page) => sum + page.elements.length, 0);
      if (written === 0) {
        setStatus({ kind: 'error', label: 'This document is full — no page was added. Delete a page and try again.' });
      } else {
        setStatus({
          kind: 'done',
          label:
            readKind === 'svg'
              ? `Imported ${layers} layer${layers === 1 ? '' : 's'} onto this page.`
              : written === 1
                ? `Imported page 1 as ${layers} layer${layers === 1 ? '' : 's'}.`
                : `Imported ${written} pages as ${layers} layers.`,
        });
      }
    } catch (error) {
      setStatus({
        kind: 'error',
        label: error instanceof Error ? error.message : 'That file could not be imported.',
      });
    } finally {
      if (inputRef.current) inputRef.current.value = '';
      window.setTimeout(() => setStatus((current) => (current.kind === 'done' ? { kind: 'idle' } : current)), 6000);
    }
  };

  const busy = status.kind === 'busy';

  return (
    <div className={variant === 'row' ? 'space-y-2' : ''}>
      <input
        ref={inputRef}
        type="file"
        accept={IMPORT_ACCEPT}
        className="hidden"
        onChange={(event) => void run(event.target.files?.[0])}
      />
      <div className="flex items-center gap-2 flex-wrap">
        <button
          type="button"
          disabled={busy}
          onClick={() => inputRef.current?.click()}
          title="Import an SVG drawing, a PDF, or a Publisher .pub file as editable layers"
          className={
            variant === 'row'
              ? 'flex items-center gap-2 px-3.5 py-2 rounded-xl border border-accent-line bg-surface text-xs font-semibold text-ink-secondary hover:border-accent hover:text-accent-ink transition-colors cursor-pointer disabled:opacity-60'
              : 'flex items-center gap-1.5 px-2.5 py-1.5 rounded-[8px] text-[11.5px] font-semibold text-ink-secondary hover:bg-accent-soft-hover hover:text-accent-ink transition-colors cursor-pointer disabled:opacity-60'
          }
        >
          {busy ? <Loader2 size={14} className="animate-spin" /> : <FileUp size={14} />}
          <span>Import SVG, PDF or .pub</span>
        </button>

        <label className="flex items-center gap-1.5 text-[11px] text-ink-placeholder cursor-pointer select-none">
          <input
            type="checkbox"
            checked={extractText}
            onChange={(event) => setExtractText(event.target.checked)}
            className="w-3.5 h-3.5 accent-accent"
          />
          Editable text
        </label>
      </div>

      {status.kind !== 'idle' && (
        <p
          role={status.kind === 'error' ? 'alert' : 'status'}
          aria-live="polite"
          className={`flex items-start gap-1.5 text-[11px] leading-snug ${
            status.kind === 'error' ? 'text-[#b42318]' : status.kind === 'done' ? 'text-[#0f7b4f]' : 'text-[#6a7682]'
          }`}
        >
          {status.kind === 'error' ? (
            <AlertCircle size={12} className="mt-0.5 flex-shrink-0" />
          ) : status.kind === 'done' ? (
            <Check size={12} className="mt-0.5 flex-shrink-0" />
          ) : (
            <Loader2 size={12} className="mt-0.5 flex-shrink-0 animate-spin" />
          )}
          <span>{status.label}</span>
        </p>
      )}

      {variant === 'row' && (
        <p className="text-[10.5px] text-ink-faint leading-snug">
          An SVG becomes shapes, text and pictures you can edit. A PDF becomes a crisp page picture with editable text
          over it; multi-page files arrive as pages of their own. A Publisher .pub is converted to PDF first, so it
          arrives the same way. Either way, one Undo takes the whole import back.
        </p>
      )}
    </div>
  );
};
