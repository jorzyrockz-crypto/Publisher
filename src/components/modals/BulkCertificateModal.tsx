import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  FileDown,
  FileSpreadsheet,
  Layers,
  Upload,
  X,
} from 'lucide-react';
import { usePublisher } from '../../context/PublisherContext';
import type { Page, TextElement } from '../../types/publisher';
import { renderPageModelToCanvas } from '../../utils/canvasRenderer';
import { resolveMasterElementsForPdf } from '../../utils/pdfExport';

/**
 * Bulk Certificates — one design, many names.
 *
 * This is the same three-step job the first version did, rebuilt in the shell's own language so it reads as
 * part of the studio rather than a dialog dropped into it. The reference points were `TarpapelModal` and
 * `CollageModal`, and the rules taken from them are the same ones every surface here follows:
 *
 *   · **A 58 px header with a tinted icon tile**, a title in `#161a22`, a quiet line of explanation under it,
 *     and a live summary chip that answers "how much am I about to print" before you press anything.
 *   · **A rail and a stage**, not one scrolling column. The rail holds the decisions (whose names, which
 *     column, how many per sheet); the stage shows the result. On a narrow window the stage follows the rail.
 *   · **A footer that never moves**, with the sheet count on the left and Back / Next / Export on the right,
 *     primary in `#5c4bb8`, secondary in `#efeafd`, ghost for cancel — the exact button ladder Tarpapel uses.
 *   · **`#e5e9ee` hairlines, `rounded-xl`, `text-[10.5px]` labels**, `#efeafd`/`#5c4bb8` for "chosen".
 *
 * Three things changed beyond the paint, because the paint exposed them:
 *
 *   1. **The step rail is a real progress path**, not three tabs. You can jump back, and forward only once a
 *      step has something to carry; a step that cannot proceed says why instead of greying out silently.
 *   2. **The sheet preview is the actual imposition** — the same `colsN`/`rowsN` arithmetic the PDF export
 *      uses, drawn once and used twice, so what you see cannot disagree with what prints. The first version
 *      had a preview that guessed from the preset and an exporter that computed from the preset and paper:
 *      two sources of truth for the one thing a teacher will notice on paper.
 *   3. **Recipients are rows you can fix.** Import, then edit, trim, re-case, or drop a row, with the count
 *      that will print kept in the header the whole time.
 *
 * Placeholder detection and substitution share one pattern (`PLACEHOLDER`) — they used to differ by a greedy
 * capture, which silently blanked `{{ name }}` while `{{name}}` worked.
 */

/* ── model ─────────────────────────────────────────────────────────────────────────────── */

type Row = { id: string; values: string[]; selected: boolean };
type Preset = 1 | 2 | 4 | 8;
type PaperName = 'Letter' | 'A4' | 'Folio';
type OrientationName = 'auto' | 'portrait' | 'landscape';

/**
 * One pattern, used to find placeholders and to fill them.
 *
 * `[^}\s](?:[^}]*[^}\s])?` is the whole trick: it starts and ends on a non-space character, so `{{ name }}`
 * yields `name`. The obvious `[^}]+` is greedy, swallows the padding, and produces the key `"name "` — which
 * the mapping UI never writes, so the lookup misses and the name prints blank.
 */
const PLACEHOLDER = /{{\s*([^}\s](?:[^}]*[^}\s])?)\s*}}/g;

const PRESETS: { value: Preset; label: string; hint: string }[] = [
  { value: 1, label: '1-up', hint: 'Full page — one certificate per sheet' },
  { value: 2, label: '2-up', hint: 'Half sheets — stack cut, two cuts' },
  { value: 4, label: '4-up', hint: 'Quarter sheets — the usual class set' },
  { value: 8, label: '8-up', hint: 'Mini — wallet-sized, four cuts' },
];

const PAPERS: { value: PaperName; label: string; inches: [number, number] }[] = [
  { value: 'Letter', label: 'Letter', inches: [8.5, 11] },
  { value: 'A4', label: 'A4', inches: [8.27, 11.69] },
  { value: 'Folio', label: 'Folio', inches: [8.5, 13] },
];

const MARGINS: { value: number; label: string }[] = [
  { value: 0, label: 'None' },
  { value: 12, label: '12' },
  { value: 18, label: '18' },
  { value: 24, label: '24' },
];

/**
 * How a preset divides a sheet. Shared by the preview and the exporter, which is the point: the preview used
 * to draw its own grid while the exporter derived rows and columns separately.
 */
const imposition = (preset: Preset, portrait: boolean) => {
  const cols = preset === 1 ? 1 : preset === 2 ? (portrait ? 1 : 2) : preset === 4 ? 2 : portrait ? 2 : 4;
  return { cols, rows: preset / cols };
};

/** One recipient list, from lines, tabs or commas. Shared with nothing else on purpose: this is the parser. */
const parseRecipients = (raw: string): string[][] =>
  raw
    .trim()
    .split(/\r?\n/)
    .filter(Boolean)
    .map((line) =>
      line.includes('\t')
        ? line.split('\t')
        : line.includes(',')
          ? line.split(/,(?=(?:[^"]*"[^"]*")*[^"]*$)/).map((v) => v.replace(/^"|"$/g, ''))
          : [line]
    );

const titleCase = (value: string) => value.toLowerCase().replace(/\b\w/g, (char) => char.toUpperCase());

/* ── house tokens ──────────────────────────────────────────────────────────────────────── */

const FIELD =
  'w-full h-8 px-2 rounded-lg border border-[#dfe4ea] bg-white text-[11.5px] text-[#202833] focus:outline-none focus:border-[#8b7ce0] focus:ring-2 focus:ring-[#5c4bb8]/15';
const LABEL = 'block text-[9.5px] font-bold uppercase tracking-[0.06em] text-[#7b8794] mb-1';
const CARD = 'rounded-xl border border-[#e5e9ee] bg-[#fbfcfd] p-3';

/**
 * One rail decision. A label, the control, and a line saying what it means — the studio's pattern for a
 * setting whose consequence is not obvious from its name.
 */
const Field: React.FC<{ label: string; hint?: string; children: React.ReactNode }> = ({
  label,
  hint,
  children,
}) => (
  <div className="space-y-1">
    <span className={LABEL}>{label}</span>
    {children}
    {hint && <p className="text-[10px] leading-snug text-[#9aa4b0]">{hint}</p>}
  </div>
);

/** A choice chip. Chosen is `#efeafd` on `#5c4bb8` — the same "this one" the drawer uses. */
const chip = (active: boolean) =>
  `h-7 rounded-lg border text-[10.5px] font-bold transition cursor-pointer ${
    active
      ? 'bg-[#efeafd] border-[#d3c9f9] text-[#5c4bb8]'
      : 'bg-white border-[#dfe4ea] text-[#5b6673] hover:bg-[#f6f8fb]'
  }`;

/* ── the modal ─────────────────────────────────────────────────────────────────────────── */

export const BulkCertificateModal: React.FC = () => {
  const { project, activePage, setProject } = usePublisher();

  const [open, setOpen] = useState(false);
  const [step, setStep] = useState(0);
  const [raw, setRaw] = useState('Juan Dela Cruz\nMaria Santos\nPedro Reyes');
  const [rows, setRows] = useState<Row[]>([
    { id: '0', values: ['Juan Dela Cruz'], selected: true },
    { id: '1', values: ['Maria Santos'], selected: true },
    { id: '2', values: ['Pedro Reyes'], selected: true },
  ]);
  const [mapping, setMapping] = useState<Record<string, string>>({});
  const [preset, setPreset] = useState<Preset>(2);
  const [paper, setPaper] = useState<PaperName>('Letter');
  const [orientation, setOrientation] = useState<OrientationName>('auto');
  const [margin, setMargin] = useState(18);
  const [cutLines, setCutLines] = useState(true);
  const [autoFit, setAutoFit] = useState(true);
  const [unique, setUnique] = useState(true);
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState(0);
  const cancelRef = useRef(false);
  const fileRef = useRef<HTMLInputElement>(null);

  /** Placeholders on the template page, and the text boxes that could take a column directly. */
  const template = useMemo(() => {
    const text = activePage.elements.filter((e): e is TextElement => e.type === 'text' && !e.locked);
    const tags = Array.from(
      new Set(text.flatMap((el) => Array.from(el.text.matchAll(PLACEHOLDER)).map((m) => m[1])))
    );
    return { text, tags };
  }, [activePage]);

  /** Auto-map on open: a field called "name" or "recipient" is almost always column one. */
  const autoMap = useCallback(() => {
    const initial: Record<string, string> = {};
    template.tags.forEach((tag) => {
      if (/name|recipient/i.test(tag)) initial[tag] = 'Column 1';
    });
    template.text.forEach((el) => {
      if (/script|name|recipient/i.test(el.fontRole || '') || /{{\s*(name|recipient)/i.test(el.text)) {
        initial[el.id] = 'Column 1';
      }
    });
    // Fill in what is unmapped; never overwrite a choice the user made by hand. Pasting more names re-runs
    // this, and losing a column mapping because someone fixed a typo would be its own small betrayal.
    setMapping((previous) => {
      const next = { ...previous };
      for (const [key, column] of Object.entries(initial)) if (!next[key]) next[key] = column;
      return next;
    });
  }, [template]);

  useEffect(() => {
    const show = () => {
      autoMap();
      setOpen(true);
      setStep(0);
    };
    window.addEventListener('publisher:open-bulk-certificates', show);
    return () => window.removeEventListener('publisher:open-bulk-certificates', show);
  }, [autoMap]);

  /* ── recipients → rows ──────────────────────────────────────────────────────────────── */

  const ingest = (value: string) => {
    setRaw(value);
    const parsed = parseRecipients(value);
    setRows(parsed.map((values, i) => ({ id: String(i), values, selected: true })));
    autoMap();
  };

  const columns = Math.max(1, ...rows.map((row) => row.values.length));
  const active = rows.filter((row) => row.selected);

  /* ── rendering a row into a page ────────────────────────────────────────────────────── */

  const makePage = (row: Row, index: number): Page => {
    const resolve = (value: string, fallbackColumn = -1) =>
      value.replace(PLACEHOLDER, (_match, key: string) => {
        const mapped = mapping[key] || (fallbackColumn >= 0 ? `Column ${fallbackColumn + 1}` : '');
        const column = Number(String(mapped).replace('Column ', '')) - 1;
        return row.values[column] || '';
      });

    const elements = activePage.elements.map((element) => {
      if (element.type !== 'text' || element.locked) return { ...element };
      const target = mapping[element.id];
      if (target) {
        const column = Number(target.replace('Column ', '')) - 1;
        return {
          ...element,
          text: element.text.match(PLACEHOLDER) ? resolve(element.text, column) : row.values[column] || '',
          autoFit: autoFit ? ('shrink' as const) : element.autoFit,
        };
      }
      return { ...element, text: resolve(element.text), autoFit: autoFit ? ('shrink' as const) : element.autoFit };
    });

    return { ...activePage, id: `bulk-cert-${Date.now()}-${index}`, name: `Certificate ${index + 1}`, elements };
  };

  /* ── imposed sheet geometry, one source ────────────────────────────────────────────── */

  // Auto: 1-up and 2-up read upright; 4-up and 8-up fold better landscape, which is how the cuts fall.
  const portrait = orientation === 'auto' ? preset === 1 || preset === 2 : orientation === 'portrait';
  const { cols, rows: rowsPerSheet } = imposition(preset, portrait);
  const sheets = unique ? Math.max(1, Math.ceil(active.length / preset)) : 1;

  /* ── actions ───────────────────────────────────────────────────────────────────────── */

  const createPages = () => {
    if (!active.length) return;
    const pages = active.map((row, i) => makePage(row, i));
    setProject({ ...project, pages: [...project.pages, ...pages], activePageIndex: project.pages.length });
    setOpen(false);
  };

  const exportSheets = async () => {
    if (!active.length) return;
    setBusy(true);
    setProgress(0);
    cancelRef.current = false;
    try {
      const { jsPDF } = await import('jspdf');
      const sheetIn = PAPERS.find((p) => p.value === paper)?.inches ?? [8.5, 11];
      const sheetWIn = portrait ? sheetIn[0] : sheetIn[1];
      const sheetHIn = portrait ? sheetIn[1] : sheetIn[0];
      const ptW = sheetWIn * 72;
      const ptH = sheetHIn * 72;
      const total = unique ? active.length : preset;
      const gap = margin;

      const sheet = document.createElement('canvas');
      sheet.width = Math.round(sheetWIn * 96);
      sheet.height = Math.round(sheetHIn * 96);
      const ctx = sheet.getContext('2d');
      if (!ctx) throw new Error('Could not prepare the sheet canvas.');

      const pdf = new jsPDF({ orientation: portrait ? 'p' : 'l', unit: 'pt', format: [ptW, ptH] });
      const tileW = (sheet.width - gap * (cols + 1)) / cols;
      const tileH = (sheet.height - gap * (rowsPerSheet + 1)) / rowsPerSheet;

      for (let i = 0; i < total; i += 1) {
        if (cancelRef.current) break;
        const page = makePage(active[unique ? i : 0], i);
        const master = resolveMasterElementsForPdf(project, page);
        const tile = await renderPageModelToCanvas(page, 1, false, master);
        const slot = i % preset;

        if (slot === 0) {
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(0, 0, sheet.width, sheet.height);
        }

        const col = slot % cols;
        const rowIndex = Math.floor(slot / cols);
        const scale = Math.min(tileW / tile.width, tileH / tile.height);
        const w = tile.width * scale;
        const h = tile.height * scale;
        const x = gap + col * (tileW + gap) + (tileW - w) / 2;
        const y = gap + rowIndex * (tileH + gap) + (tileH - h) / 2;
        ctx.drawImage(tile, x, y, w, h);

        if (cutLines && preset > 1) {
          ctx.save();
          ctx.strokeStyle = '#9ca3af';
          ctx.setLineDash([6, 5]);
          ctx.lineWidth = 1;
          ctx.strokeRect(gap + col * (tileW + gap), gap + rowIndex * (tileH + gap), tileW, tileH);
          ctx.restore();
        }

        if (slot === preset - 1 || i === total - 1) {
          if (i >= preset) pdf.addPage([ptW, ptH], portrait ? 'p' : 'l');
          pdf.addImage(sheet.toDataURL('image/jpeg', 0.94), 'JPEG', 0, 0, ptW, ptH);
        }

        setProgress(Math.round(((i + 1) / total) * 100));
        // Yield to the frame so the progress bar moves and Cancel is live during a long run.
        await new Promise((resolve) => setTimeout(resolve, 0));
      }

      if (!cancelRef.current) pdf.save(`${project.name || 'Certificates'}-${preset}up.pdf`);
    } catch (error) {
      console.error(error);
      window.alert(error instanceof Error ? error.message : 'PDF export failed.');
    } finally {
      setBusy(false);
    }
  };

  if (!open) return null;

  /* ── derived display ───────────────────────────────────────────────────────────────── */

  const STEP_NAMES = ['Recipients', 'Match fields', 'Print'] as const;
  const mappedCount = Object.values(mapping).filter(Boolean).length;
  const canAdvance = step === 0 ? active.length > 0 : true;
  const summary = active.length
    ? `${active.length} ${active.length === 1 ? 'certificate' : 'certificates'} · ${sheets} ${sheets === 1 ? 'sheet' : 'sheets'}`
    : 'no recipients yet';

  /* ── the shell ─────────────────────────────────────────────────────────────────────── */

  return (
    <div
      className="fixed inset-0 z-[120] flex items-center justify-center bg-slate-900/45 p-4 backdrop-blur-sm"
      onClick={() => setOpen(false)}
    >
      <div
        className="flex h-[88vh] max-h-[820px] w-full max-w-6xl flex-col overflow-hidden rounded-2xl border border-[#e5e9ee] bg-white shadow-2xl"
        onClick={(event) => event.stopPropagation()}
      >
        {/* ── header ─────────────────────────────────────────────────────────────────── */}
        <div className="flex h-[58px] shrink-0 items-center gap-3 border-b border-[#eef1f5] px-5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#efeafd] text-[#5c4bb8]">
            <FileSpreadsheet size={17} />
          </div>
          <div className="min-w-0">
            <h2 className="text-[13.5px] font-bold leading-tight text-[#161a22]">Bulk Certificates</h2>
            <p className="truncate text-[10.5px] leading-tight text-[#7b8794]">
              One design, a list of names, and sheets that are ready to cut.
            </p>
          </div>
          <div className="flex-1" />
          <div className="hidden items-center gap-1.5 rounded-full border border-[#e6ebf1] bg-[#f4f6f9] px-2.5 py-1 text-[10.5px] font-bold text-[#3d4854] sm:flex">
            <span className="text-[#5c4bb8]">{active.length}</span> names
            <span className="text-[#c3ccd6]">·</span>
            {sheets} {sheets === 1 ? 'sheet' : 'sheets'}
            <span className="text-[#c3ccd6]">·</span>
            {preset}-up
          </div>
          <button
            type="button"
            onClick={() => setOpen(false)}
            className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-[#8a94a0] hover:bg-[#f4f6f9]"
            aria-label="Close"
          >
            <X size={16} />
          </button>
        </div>

        {/* ── progress ───────────────────────────────────────────────────────────────── */}
        <div className="flex shrink-0 items-center gap-1 border-b border-[#eef1f5] px-5 py-2">
          {STEP_NAMES.map((name, index) => {
            const done = index < step;
            const current = index === step;
            return (
              <React.Fragment key={name}>
                <button
                  type="button"
                  onClick={() => {
                    // Back is free; forward only once the step being left has something to carry.
                    if (index < step || (index === step + 1 && canAdvance)) setStep(index);
                  }}
                  disabled={index > step + 1 || (index === step + 1 && !canAdvance)}
                  className={`flex items-center gap-1.5 rounded-lg px-2 py-1 text-[11px] font-bold transition ${
                    current
                      ? 'bg-[#efeafd] text-[#5c4bb8]'
                      : done
                        ? 'text-[#4a5661] hover:bg-[#f6f8fb]'
                        : 'text-[#a8b2bd]'
                  } disabled:cursor-not-allowed disabled:opacity-60`}
                  aria-current={current ? 'step' : undefined}
                >
                  <span
                    className={`flex h-4 w-4 items-center justify-center rounded-full text-[9px] ${
                      current
                        ? 'bg-[#5c4bb8] text-white'
                        : done
                          ? 'bg-[#d3c9f9] text-[#4a3f9e]'
                          : 'bg-[#eef1f5] text-[#9aa4b0]'
                    }`}
                  >
                    {done ? <Check size={9} /> : index + 1}
                  </span>
                  {name}
                </button>
                {index < STEP_NAMES.length - 1 && <div className="h-px w-4 bg-[#e5e9ee]" />}
              </React.Fragment>
            );
          })}
          <div className="flex-1" />
          <p className="hidden text-[10px] text-[#9aa4b0] md:block">
            Template: <span className="font-semibold text-[#5b6673]">{activePage.name}</span>
          </p>
        </div>

        {/* ── rail + stage ───────────────────────────────────────────────────────────── */}
        <div className="flex min-h-0 flex-1 flex-col md:flex-row">
          {/* rail */}
          <div className="flex w-full shrink-0 flex-col border-b border-[#eef1f5] md:w-[340px] md:border-b-0 md:border-r">
            <div className="min-h-0 flex-1 space-y-3.5 overflow-y-auto p-4">
              {step === 0 && (
                <>
                  <Field
                    label="Recipient list"
                    hint="One name per line, or paste straight from Excel or Sheets — tabs and quoted commas both work."
                  >
                    <textarea
                      value={raw}
                      onChange={(event) => ingest(event.target.value)}
                      onBlur={() => ingest(raw)}
                      rows={6}
                      placeholder={'Juan Dela Cruz\nMaria Santos\nPedro Reyes'}
                      className={`${FIELD} h-auto resize-y py-2 font-mono leading-relaxed`}
                    />
                  </Field>
                  <div className="flex gap-1.5">
                    <button
                      type="button"
                      onClick={() => ingest(raw)}
                      className="inline-flex h-8 flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-lg bg-[#efeafd] px-3 text-[11px] font-bold text-[#4a3f9e] hover:bg-[#e5ddfb]"
                    >
                      <Check size={12} /> Use this list
                    </button>
                    <button
                      type="button"
                      onClick={() => fileRef.current?.click()}
                      className="inline-flex h-8 cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-[#dfe4ea] px-3 text-[11px] font-bold text-[#5b6673] hover:bg-[#f6f8fb]"
                    >
                      <Upload size={12} /> CSV
                    </button>
                    <input
                      ref={fileRef}
                      type="file"
                      accept=".csv,text/csv"
                      hidden
                      onChange={(event) => {
                        const file = event.target.files?.[0];
                        if (file) file.text().then(ingest);
                      }}
                    />
                  </div>
                  <div className="grid grid-cols-3 gap-1">
                    <button
                      type="button"
                      onClick={() =>
                        setRows((old) => old.map((row) => ({ ...row, values: row.values.map((v) => v.trim()) })))
                      }
                      className={chip(false)}
                    >
                      Trim
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setRows((old) => old.map((row) => ({ ...row, values: row.values.map(titleCase) })))
                      }
                      className={chip(false)}
                    >
                      Title case
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setRows((old) => old.map((row) => ({ ...row, values: row.values.map((v) => v.toUpperCase()) })))
                      }
                      className={chip(false)}
                    >
                      CAPS
                    </button>
                  </div>
                  <Field label={`Rows · ${rows.length}`} hint="Untick anything that should not print.">
                    <div className="max-h-[38vh] overflow-y-auto rounded-lg border border-[#e5e9ee] bg-white">
                      {rows.length === 0 && (
                        <p className="p-3 text-[10.5px] text-[#9aa4b0]">Paste a list to see the rows.</p>
                      )}
                      {rows.map((row, rowIndex) => (
                        <div
                          key={row.id}
                          className="flex items-center gap-1.5 border-b border-[#eef1f5] px-1.5 py-1 last:border-b-0"
                        >
                          <input
                            type="checkbox"
                            checked={row.selected}
                            onChange={(event) =>
                              setRows((old) =>
                                old.map((r) => (r.id === row.id ? { ...r, selected: event.target.checked } : r))
                              )
                            }
                            aria-label={`Include row ${rowIndex + 1}`}
                            className="h-3 w-3 accent-[#5c4bb8]"
                          />
                          <span className="w-4 shrink-0 text-[9.5px] tabular-nums text-[#a8b2bd]">
                            {rowIndex + 1}
                          </span>
                          {Array.from({ length: columns }, (_, columnIndex) => (
                            <input
                              key={columnIndex}
                              value={row.values[columnIndex] || ''}
                              onChange={(event) => {
                                const value = event.target.value;
                                setRows((old) =>
                                  old.map((r) =>
                                    r.id === row.id
                                      ? { ...r, values: r.values.map((v, i) => (i === columnIndex ? value : v)) }
                                      : r
                                  )
                                );
                              }}
                              aria-label={`Row ${rowIndex + 1}, column ${columnIndex + 1}`}
                              className="h-6 min-w-0 flex-1 rounded border border-transparent px-1 text-[11px] text-[#202833] hover:border-[#e5e9ee] focus:border-[#8b7ce0] focus:outline-none"
                            />
                          ))}
                        </div>
                      ))}
                    </div>
                  </Field>
                </>
              )}

              {step === 1 && (
                <>
                  <div className={CARD}>
                    <p className="text-[10.5px] leading-relaxed text-[#5b6673]">
                      {template.tags.length === 0 && template.text.length === 0 ? (
                        <>No text on this page yet. Add a name box, or use {'{{name}}'} anywhere in a text box.</>
                      ) : (
                        <>
                          Bold fields carry a {'{{placeholder}}'}; the rest are plain text boxes you can point at a
                          column. Unmapped placeholders print empty.
                        </>
                      )}
                    </p>
                  </div>

                  {template.tags.length > 0 && (
                    <Field label={`Placeholders · ${template.tags.length}`}>
                      <div className="space-y-1">
                        {template.tags.map((tag) => (
                          <label
                            key={tag}
                            className="flex items-center justify-between gap-2 rounded-lg border border-[#e5e9ee] bg-white px-2 py-1.5"
                          >
                            <span className="truncate font-mono text-[10.5px] text-[#5c4bb8]">
                              {'{{'}
                              {tag}
                              {'}}'}
                            </span>
                            <select
                              value={mapping[tag] || ''}
                              onChange={(event) =>
                                setMapping((old) => ({ ...old, [tag]: event.target.value }))
                              }
                              aria-label={`Column for ${tag}`}
                              className="h-6 max-w-[104px] rounded border border-[#dfe4ea] bg-white px-1 text-[10.5px] font-semibold text-[#4a5661]"
                            >
                              <option value="">Unmapped</option>
                              {Array.from({ length: columns }, (_, i) => (
                                <option key={i} value={`Column ${i + 1}`}>
                                  Column {i + 1}
                                </option>
                              ))}
                            </select>
                          </label>
                        ))}
                      </div>
                    </Field>
                  )}

                  <Field label={`Text boxes · ${template.text.length}`} hint="Leave on placeholders only if the box has none.">
                    <div className="space-y-1">
                      {template.text.map((element) => (
                        <label
                          key={element.id}
                          className="block rounded-lg border border-[#e5e9ee] bg-white px-2 py-1.5"
                        >
                          <span className="block truncate text-[10px] text-[#9aa4b0]">{element.text}</span>
                          <select
                            value={mapping[element.id] || ''}
                            onChange={(event) =>
                              setMapping((old) => ({ ...old, [element.id]: event.target.value }))
                            }
                            aria-label={`Column for ${element.name || element.text.slice(0, 20)}`}
                            className="mt-1 h-6 w-full rounded border border-[#dfe4ea] bg-white px-1 text-[10.5px] font-semibold text-[#4a5661]"
                          >
                            <option value="">Placeholders only</option>
                            {Array.from({ length: columns }, (_, i) => (
                              <option key={i} value={`Column ${i + 1}`}>
                                Column {i + 1}
                              </option>
                            ))}
                          </select>
                        </label>
                      ))}
                    </div>
                  </Field>
                </>
              )}

              {step === 2 && (
                <>
                  <Field label="Per sheet">
                    <div className="grid grid-cols-4 gap-1">
                      {PRESETS.map((option) => (
                        <button
                          key={option.value}
                          type="button"
                          onClick={() => setPreset(option.value)}
                          className={chip(preset === option.value)}
                          aria-pressed={preset === option.value}
                          title={option.hint}
                        >
                          {option.label}
                        </button>
                      ))}
                    </div>
                  </Field>

                  <Field label="Paper">
                    <div className="grid grid-cols-3 gap-1">
                      {PAPERS.map((option) => (
                        <button
                          key={option.value}
                          type="button"
                          onClick={() => setPaper(option.value)}
                          className={chip(paper === option.value)}
                          aria-pressed={paper === option.value}
                        >
                          {option.label}
                        </button>
                      ))}
                    </div>
                  </Field>

                  <Field label="Orientation">
                    <div className="grid grid-cols-3 gap-1">
                      {(['auto', 'portrait', 'landscape'] as const).map((option) => (
                        <button
                          key={option}
                          type="button"
                          onClick={() => setOrientation(option)}
                          className={`${chip(orientation === option)} capitalize`}
                          aria-pressed={orientation === option}
                        >
                          {option === 'auto' ? 'Auto' : option === 'portrait' ? 'Portrait' : 'Landscape'}
                        </button>
                      ))}
                    </div>
                  </Field>

                  <Field label="Gap between certificates" hint="Also the sheet margin — where the cuts go.">
                    <div className="grid grid-cols-4 gap-1">
                      {MARGINS.map((option) => (
                        <button
                          key={option.value}
                          type="button"
                          onClick={() => setMargin(option.value)}
                          className={chip(margin === option.value)}
                          aria-pressed={margin === option.value}
                        >
                          {option.label}
                        </button>
                      ))}
                    </div>
                  </Field>

                  <div className="space-y-1.5">
                    {[
                      {
                        checked: unique,
                        set: setUnique,
                        label: 'One certificate per recipient',
                        hint: 'Off: the first recipient fills every slot — a template sheet to photocopy.',
                      },
                      { checked: cutLines, set: setCutLines, label: 'Dashed cut lines' },
                      { checked: autoFit, set: setAutoFit, label: 'Shrink long names to fit' },
                    ].map((option) => (
                      <label
                        key={option.label}
                        className="flex cursor-pointer items-start gap-2 rounded-lg border border-[#e5e9ee] bg-white px-2 py-1.5"
                      >
                        <input
                          type="checkbox"
                          checked={option.checked}
                          onChange={(event) => option.set(event.target.checked)}
                          className="mt-0.5 h-3 w-3 accent-[#5c4bb8]"
                        />
                        <span>
                          <span className="block text-[11px] font-semibold text-[#3d4854]">{option.label}</span>
                          {option.hint && (
                            <span className="block text-[10px] leading-snug text-[#9aa4b0]">{option.hint}</span>
                          )}
                        </span>
                      </label>
                    ))}
                  </div>
                </>
              )}
            </div>
          </div>

          {/* stage */}
          <div className="flex min-h-0 flex-1 flex-col bg-[#f7f9fb]">
            <div className="flex items-center gap-2 border-b border-[#eef1f5] px-4 py-2">
              <span className="text-[9.5px] font-bold uppercase tracking-[0.08em] text-[#9aa4b0]">
                {step === 2 ? `Sheet 1 · ${preset}-up ${portrait ? 'portrait' : 'landscape'}` : 'Preview'}
              </span>
              <div className="flex-1" />
              {step === 0 && active[0] && (
                <span className="truncate text-[10.5px] text-[#7b8794]">
                  First card: <span className="font-semibold text-[#3d4854]">{active[0].values.filter(Boolean).join(' ')}</span>
                </span>
              )}
              {step === 2 && (
                <span className="text-[10.5px] text-[#7b8794]">
                  {active.length} → {sheets} {sheets === 1 ? 'sheet' : 'sheets'}
                </span>
              )}
            </div>

            <div className="min-h-0 flex-1 overflow-auto p-5">
              {/* One sheet, drawn from the same cols × rows the exporter uses. */}
              <div className="mx-auto max-w-[520px]">
                <div
                  className="rounded-lg border border-[#dfe4ea] bg-white p-1 shadow-[0_2px_10px_rgba(21,35,45,0.07)]"
                  style={{ aspectRatio: portrait ? '8.5 / 11' : '11 / 8.5' }}
                >
                  <div
                    className="grid h-full w-full gap-1"
                    style={{
                      gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))`,
                      gridTemplateRows: `repeat(${rowsPerSheet}, minmax(0, 1fr))`,
                    }}
                  >
                    {Array.from({ length: preset }, (_, slot) => {
                      // In "unique" mode slot N is recipient N on the first sheet; otherwise every slot repeats one.
                      const row = unique ? active[slot] : active[0];
                      const label = row?.values.filter(Boolean).join(' ');
                      return (
                        <div
                          key={slot}
                          className="flex flex-col items-center justify-center gap-1 overflow-hidden rounded border border-dashed border-[#d3c9f9] bg-[#faf9ff] px-1 text-center"
                        >
                          {step === 0 || step === 1 ? (
                            <>
                              <span className="text-[8px] font-bold uppercase tracking-[0.08em] text-[#b0a8cf]">
                                Certificate
                              </span>
                              <span className="w-full truncate text-[10.5px] font-bold text-[#4a3f9e]">
                                {label || `Slot ${slot + 1}`}
                              </span>
                            </>
                          ) : (
                            <>
                              <span className="w-full truncate text-[9px] font-bold text-[#4a3f9e]">
                                {label || `Slot ${slot + 1}`}
                              </span>
                              <span className="text-[7.5px] uppercase tracking-[0.06em] text-[#b0a8cf]">
                                {paper} {preset}-up
                              </span>
                            </>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>

                <div className="mt-2.5 flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-[10px] text-[#8a94a0]">
                  <span>{paper}</span>
                  <span className="text-[#c3ccd6]">·</span>
                  <span>{portrait ? 'Portrait' : 'Landscape'}</span>
                  <span className="text-[#c3ccd6]">·</span>
                  <span>{margin === 0 ? 'no gap' : `${margin}px gap`}</span>
                  <span className="text-[#c3ccd6]">·</span>
                  <span>{cutLines && preset > 1 ? 'cut lines on' : 'no cut lines'}</span>
                  {autoFit && (
                    <>
                      <span className="text-[#c3ccd6]">·</span>
                      <span>auto-fit on</span>
                    </>
                  )}
                </div>
              </div>

              {step === 0 && rows.length > 1 && (
                <div className="mx-auto mt-4 max-w-[520px]">
                  <div className="mb-1.5 flex items-center justify-between">
                    <span className="text-[9.5px] font-bold uppercase tracking-[0.08em] text-[#9aa4b0]">
                      First few
                    </span>
                    <span className="text-[10px] text-[#9aa4b0]">{active.length} to print</span>
                  </div>
                  <div className="flex flex-wrap gap-1">
                    {active.slice(0, 8).map((row, i) => (
                      <span
                        key={row.id}
                        className="max-w-[168px] truncate rounded-md border border-[#e5e9ee] bg-white px-1.5 py-0.5 text-[10px] text-[#5b6673]"
                      >
                        {i + 1}. {row.values.filter(Boolean).join(' · ')}
                      </span>
                    ))}
                    {active.length > 8 && (
                      <span className="rounded-md px-1.5 py-0.5 text-[10px] font-semibold text-[#8a94a0]">
                        +{active.length - 8} more
                      </span>
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* ── footer ─────────────────────────────────────────────────────────────────── */}
        <div className="flex h-[58px] shrink-0 items-center justify-between gap-3 border-t border-[#eef1f5] bg-white px-5">
          <p className="min-w-0 truncate text-[10.5px] text-[#8a94a0]">
            {busy ? (
              <span className="text-[#5c4bb8]">Building {progress}%…</span>
            ) : canAdvance ? (
              <>
                {summary} · {mappedCount} {mappedCount === 1 ? 'field' : 'fields'} matched
              </>
            ) : (
              <span className="text-[#b45309]">Add at least one recipient to continue.</span>
            )}
          </p>
          <div className="flex shrink-0 items-center gap-2">
            {busy && (
              <button
                type="button"
                onClick={() => {
                  cancelRef.current = true;
                }}
                className="h-8 cursor-pointer rounded-lg px-3 text-[11.5px] font-bold text-[#b42318] hover:bg-[#fff1f2]"
              >
                Cancel
              </button>
            )}
            {step > 0 && (
              <button
                type="button"
                onClick={() => setStep((s) => Math.max(0, s - 1))}
                className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-lg px-3 text-[11.5px] font-bold text-[#5b6673] hover:bg-[#f4f6f9]"
              >
                <ArrowLeft size={12} /> Back
              </button>
            )}
            {step < 2 ? (
              <button
                type="button"
                onClick={() => setStep((s) => Math.min(2, s + 1))}
                disabled={!canAdvance}
                className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-lg bg-[#5c4bb8] px-4 text-[11.5px] font-bold text-white shadow-sm hover:bg-[#4c3d9e] disabled:cursor-not-allowed disabled:opacity-50"
              >
                Next <ArrowRight size={12} />
              </button>
            ) : (
              <>
                <button
                  type="button"
                  onClick={createPages}
                  disabled={!active.length || busy}
                  className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-lg bg-[#efeafd] px-3 text-[11.5px] font-bold text-[#4a3f9e] hover:bg-[#e5ddfb] disabled:cursor-not-allowed disabled:opacity-50"
                  title="Add one editable page per recipient to this project"
                >
                  <Layers size={12} /> Add as pages
                </button>
                <button
                  type="button"
                  onClick={exportSheets}
                  disabled={!active.length || busy}
                  className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-lg bg-[#5c4bb8] px-4 text-[11.5px] font-bold text-white shadow-sm hover:bg-[#4c3d9e] disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <FileDown size={12} /> {busy ? 'Exporting…' : 'Export PDF'}
                </button>
              </>
            )}
          </div>
        </div>

        {busy && (
          <div className="flex h-1 shrink-0 items-center bg-[#eef1f5]">
            <div className="h-full bg-[#5c4bb8] transition-all" style={{ width: `${progress}%` }} />
          </div>
        )}
      </div>
    </div>
  );
};
