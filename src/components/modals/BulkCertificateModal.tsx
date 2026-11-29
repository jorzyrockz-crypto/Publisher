import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  ChevronLeft,
  ChevronRight,
  ClipboardPaste,
  FileDown,
  FileSpreadsheet,
  Layers,
  Plus,
  Printer,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { usePublisher } from '../../context/PublisherContext';
import type { Page, TextElement } from '../../types/publisher';
import { inferFontRole } from '../../utils/fontCustomization';
import { renderPageModelToCanvas } from '../../utils/canvasRenderer';
import { resolveMasterElementsForPdf } from '../../utils/pdfExport';

/**
 * Bulk Certificates — one design, many names.
 *
 * Two steps, and both are visual. The first version of this dialog was a form: three tabs, a list of rows, and
 * a preview made of grey boxes labelled "Certificate". It worked, but it asked people to trust that the thing
 * on the right would become the thing on the left. This version shows the certificate itself from the first
 * second — the real page, drawn by the same renderer the exporter uses — and the flow follows from what you can
 * see: **point at a text box to make it a field, fill the table that appears, then choose how it lands on paper.**
 *
 * The rules, in the order they matter:
 *
 *   1. **The preview is the artwork, not a diagram.** `renderPageModelToCanvas` draws the active page with the
 *      current row's values merged in, so "Awarded to Juan" is on screen before anything is exported. Click
 *      targets are laid over the real text boxes at their real positions.
 *   2. **Fields come from the page.** A `TextElement` becomes a column by being clicked; removing the field
 *      removes the column. There is no separate mapping screen because the page *is* the mapping screen.
 *   3. **One sheet, drawn once.** The preview and the PDF both come out of `composeSheet()`: same grid, same
 *      gap, same cut lines, same tile placement. The preview cannot disagree with the printout because it is
 *      the same function with a different resolution.
 *   4. **Memory stays flat.** Tiles are rendered one at a time onto a reused sheet canvas, with the frame
 *      yielded between them so the progress bar moves and Cancel stays live. A 200-name run must not build
 *      200 canvases.
 *
 * The studio's own language: a 58 px header with a tinted icon tile, `#5c4bb8` for the primary action,
 * `#efeafd` for the secondary, `#e5e9ee` hairlines, `text-[10.5px]` labels. The same frame as Tarpapel and
 * Collage, because the modal has to feel like it belongs beside them.
 */

/* ── model ─────────────────────────────────────────────────────────────────────────────── */

type Row = { id: string; values: string[]; selected: boolean };
type Preset = 1 | 2 | 4 | 8;
type PaperName = 'Letter' | 'A4' | 'Folio';
type OrientationName = 'auto' | 'portrait' | 'landscape';

/** A field is a text box on the page that a column will fill. */
type SelectedField = { id: string; elementId: string; label: string; sampleText: string };

/**
 * One pattern, used to find placeholders and to fill them.
 *
 * `[^}\s](?:[^}]*[^}\s])?` starts and ends on a non-space character, so `{{ name }}` yields `name`. The
 * obvious `[^}]+` is greedy, swallows the padding, and produces the key `"name "` — which never matches a
 * column, so the name prints blank. Detecting and substituting share this constant on purpose.
 */
const PLACEHOLDER = /{{\s*([^}\s](?:[^}]*[^}\s])?)\s*}}/g;

const DEMO_NAMES = ['Juan Dela Cruz', 'Maria Santos', 'Pedro Reyes'];

const PRESETS: { value: Preset; label: string; name: string; hint: string }[] = [
  { value: 1, label: '1-Up', name: 'Full', hint: 'One certificate per sheet — for framing or a single award.' },
  { value: 2, label: '2-Up', name: 'Half-Sheet', hint: 'Two per sheet — one cut across the middle.' },
  { value: 4, label: '4-Up', name: 'Quarter', hint: 'Four per sheet — the usual class set.' },
  { value: 8, label: '8-Up', name: 'Mini', hint: 'Eight per sheet — wallet-sized, three cuts.' },
];

const PAPERS: { value: PaperName; label: string; size: string; inches: [number, number] }[] = [
  { value: 'Letter', label: 'Letter', size: '8.5 × 11″', inches: [8.5, 11] },
  { value: 'A4', label: 'A4', size: '8.27 × 11.69″', inches: [8.27, 11.69] },
  { value: 'Folio', label: 'Folio / Long', size: '8.5 × 13″', inches: [8.5, 13] },
];

const MARGINS: { value: number; label: string }[] = [
  { value: 0, label: 'None' },
  { value: 12, label: 'Tight' },
  { value: 18, label: 'Normal' },
  { value: 28, label: 'Wide' },
];

/**
 * How a preset divides a sheet. The single source of truth for columns and rows: the preview, the sheet
 * compositor and the PDF all read these numbers, so there is no second derivation to drift.
 */
const imposition = (preset: Preset, portrait: boolean) => {
  const cols = preset === 1 ? 1 : preset === 2 ? (portrait ? 1 : 2) : preset === 4 ? 2 : portrait ? 2 : 4;
  return { cols, rows: preset / cols };
};

/**
 * Auto orientation, per the brief: 2-Up and 8-Up stack portrait, 1-Up and 4-Up lay out landscape. Manual
 * override always wins; this only decides the default.
 */
const autoPortrait = (preset: Preset) => preset === 2 || preset === 8;

/** One block of pasted text — lines, with tabs preferred over commas. Quotes are stripped. */
const parseBlock = (raw: string): string[][] =>
  raw
    .replace(/\r/g, '')
    .replace(/\n$/, '')
    .split('\n')
    .map((line) =>
      line.includes('\t')
        ? line.split('\t')
        : line.includes(',')
          ? line.split(/,(?=(?:[^"]*"[^"]*")*[^"]*$)/).map((value) => value.replace(/^"|"$/g, '').trim())
          : [line]
    );

const titleCase = (value: string) => value.toLowerCase().replace(/\b\w/g, (char) => char.toUpperCase());

/** The words on a text box, with any `{{tag}}` reduced to the tag itself — for labels and tooltips. */
const readable = (element: TextElement) =>
  element.text
    .replace(PLACEHOLDER, (_match, key: string) => key)
    .replace(/\s+/g, ' ')
    .trim();

/** What job this box looks like it does, so the column header reads "Name" instead of "Field 3". */
const labelFor = (element: TextElement, fallbackIndex: number): string => {
  const words = `${element.name || ''} ${readable(element)}`;
  const rules: [RegExp, string][] = [
    [/name|awardee|recipient|student|pupil|learner/i, 'Name'],
    [/award|citation|honou?r|achievement|excellence|merit|outstanding|title/i, 'Award'],
    [/section|grade|class|level|strand/i, 'Section'],
    [/date|school year|s\.?y\.?\s/i, 'Date'],
    [/school|institution|division|district/i, 'School'],
    [/adviser|teacher|principal|signatory|signature/i, 'Signatory'],
    [/certificate|recognition|diploma/i, 'Title'],
  ];
  for (const [pattern, label] of rules) if (pattern.test(words)) return label;
  return `Field ${fallbackIndex + 1}`;
};

/** A first value worth showing before anyone has typed: the box's own words, minus the braces. */
const sampleFor = (element: TextElement) => readable(element) || 'Sample';

/* ── house tokens ──────────────────────────────────────────────────────────────────────── */

const FIELD =
  'w-full h-8 px-2 rounded-lg border border-[#dfe4ea] bg-white text-[11.5px] text-[#202833] focus:outline-none focus:border-[#8b7ce0] focus:ring-2 focus:ring-[#5c4bb8]/15';
const LABEL = 'block text-[9.5px] font-bold uppercase tracking-[0.06em] text-[#7b8794] mb-1';
const CARD = 'rounded-xl border border-[#e5e9ee] bg-white p-3';

/** Chosen is `#efeafd` on `#5c4bb8` — the same "this one" the drawer uses. */
const chip = (active: boolean) =>
  `h-7 rounded-lg border text-[10.5px] font-bold transition cursor-pointer ${
    active
      ? 'bg-[#efeafd] border-[#d3c9f9] text-[#5c4bb8]'
      : 'bg-white border-[#dfe4ea] text-[#5b6673] hover:bg-[#f6f8fb]'
  }`;

/** One labelled decision, with a line saying what it means. */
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

/* ── the modal ─────────────────────────────────────────────────────────────────────────── */

export const BulkCertificateModal: React.FC = () => {
  const { project, activePage, setProject } = usePublisher();

  const [open, setOpen] = useState(false);
  const [step, setStep] = useState(0);

  /* fields and data */
  const [fields, setFields] = useState<SelectedField[]>([]);
  const [rows, setRows] = useState<Row[]>([]);
  const [activeRow, setActiveRow] = useState(0);
  const nextRowId = useRef(0);

  /* paste panel */
  const [pasteOpen, setPasteOpen] = useState(false);
  const [pasteText, setPasteText] = useState('');

  /* print settings */
  const [preset, setPreset] = useState<Preset>(2);
  const [paper, setPaper] = useState<PaperName>('Letter');
  const [orientation, setOrientation] = useState<OrientationName>('auto');
  const [margin, setMargin] = useState(18);
  const [cutLines, setCutLines] = useState(true);
  const [autoFit, setAutoFit] = useState(true);
  const [unique, setUnique] = useState(true);

  /* rendering */
  const [pageUrl, setPageUrl] = useState<string | null>(null);
  const [sheetUrl, setSheetUrl] = useState<string | null>(null);
  /** The key of the last preview that finished. Busy is derived from it, so no effect has to set state. */
  const [renderedKey, setRenderedKey] = useState<string | null>(null);
  const [sheetIndex, setSheetIndex] = useState(0);
  const [stage, setStage] = useState({ w: 0, h: 0 });
  const stageRef = useRef<HTMLDivElement>(null);

  /* export */
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState(0);
  const [job, setJob] = useState<'pdf' | 'print' | null>(null);
  const cancelRef = useRef(false);
  const fileRef = useRef<HTMLInputElement>(null);

  /** Every text box on the page that can take data. Locked ones are furniture. */
  const textBoxes = useMemo(
    () => activePage.elements.filter((element): element is TextElement => element.type === 'text' && !element.locked),
    [activePage]
  );

  /* ── opening ───────────────────────────────────────────────────────────────────────── */

  /**
   * The smart default: the certificate's name box is almost always a script face at display size. Selecting it
   * on open means a one-field merge works without understanding fields at all — paste a list, press Next.
   */
  const defaultField = useCallback((): TextElement | undefined => {
    const scripty = textBoxes.find((element) => inferFontRole(element) === 'script');
    const named = textBoxes.find(
      (element) => /{{\s*(name|recipient|awardee)/i.test(element.text) || /name|recipient/i.test(element.name || '')
    );
    return scripty ?? named ?? textBoxes[0];
  }, [textBoxes]);

  const resetRows = useCallback((fieldCount: number) => {
    nextRowId.current = 0;
    setRows(
      DEMO_NAMES.map((name) => {
        nextRowId.current += 1;
        const values = Array.from({ length: fieldCount }, (_, column) => (column === 0 ? name : ''));
        return { id: `r${nextRowId.current}`, values, selected: true };
      })
    );
    setActiveRow(0);
  }, []);

  useEffect(() => {
    const show = () => {
      const first = defaultField();
      const initial: SelectedField[] = first
        ? [{ id: first.id, elementId: first.id, label: labelFor(first, 0), sampleText: sampleFor(first) }]
        : [];
      setFields(initial);
      resetRows(initial.length);
      setStep(0);
      setSheetIndex(0);
      setProgress(0);
      setJob(null);
      setPasteOpen(false);
      setPasteText('');
      setOpen(true);
    };
    window.addEventListener('publisher:open-bulk-certificates', show);
    return () => window.removeEventListener('publisher:open-bulk-certificates', show);
  }, [defaultField, resetRows]);

  /* ── fields ↔ columns ──────────────────────────────────────────────────────────────── */

  const addField = (element: TextElement) => {
    setFields((old) =>
      old.some((field) => field.elementId === element.id)
        ? old
        : [
            ...old,
            {
              id: element.id,
              elementId: element.id,
              label: labelFor(element, old.length),
              sampleText: sampleFor(element),
            },
          ]
    );
    setRows((old) => old.map((row) => ({ ...row, values: [...row.values, ''] })));
  };

  const removeField = (index: number) => {
    setFields((old) => old.filter((_, i) => i !== index));
    setRows((old) => old.map((row) => ({ ...row, values: row.values.filter((_, i) => i !== index) })));
  };

  /** A click on the artwork: on the page already, so take it off; otherwise put it on the end. */
  const toggleField = (element: TextElement) => {
    const at = fields.findIndex((field) => field.elementId === element.id);
    if (at >= 0) removeField(at);
    else addField(element);
  };

  const patchCell = (rowId: string, column: number, value: string) =>
    setRows((old) =>
      old.map((row) =>
        row.id === rowId
          ? { ...row, values: row.values.map((cell, i) => (i === column ? value : cell)) }
          : row
      )
    );

  const addRow = () => {
    nextRowId.current += 1;
    setRows((old) => [
      ...old,
      { id: `r${nextRowId.current}`, values: Array.from({ length: fields.length }, () => ''), selected: true },
    ]);
  };

  const dropRow = (rowId: string) => {
    setRows((old) => old.filter((row) => row.id !== rowId));
    setActiveRow(0);
  };

  const formatAll = (transform: (value: string) => string) =>
    setRows((old) => old.map((row) => ({ ...row, values: row.values.map(transform) })));

  /** A paste onto any cell fills outward from there — the Excel/Sheets behaviour people expect. */
  const pasteAtCell = (event: React.ClipboardEvent<HTMLInputElement>, rowIndex: number, column: number) => {
    const block = parseBlock(event.clipboardData.getData('text'));
    const spansBlocks = block.length > 1 || (block[0]?.length ?? 0) > 1;
    if (!spansBlocks) return; // a single value is just a normal paste
    event.preventDefault();
    setRows((old) =>
      old.map((row, i) => {
        const line = block[i - rowIndex];
        if (!line) return row;
        const values = [...row.values];
        line.forEach((cell, offset) => {
          const target = column + offset;
          if (target < fields.length) values[target] = cell;
        });
        return { ...row, values };
      })
    );
  };

  /** "Paste List / Excel": a block with no header, one line per recipient. */
  const applyPaste = () => {
    const block = parseBlock(pasteText).filter((line) => line.some((value) => value.trim()));
    if (!block.length) {
      setPasteOpen(false);
      return;
    }
    nextRowId.current = 0;
    setRows(
      block.map((line) => {
        nextRowId.current += 1;
        return {
          id: `r${nextRowId.current}`,
          values: Array.from({ length: fields.length }, (_, column) => line[column] ?? ''),
          selected: true,
        };
      })
    );
    setActiveRow(0);
    setPasteText('');
    setPasteOpen(false);
  };

  const importFile = async (file: File | undefined) => {
    if (!file) return;
    const text = await file.text();
    setPasteText(text);
    setPasteOpen(true);
  };

  /* ── the page for one row ──────────────────────────────────────────────────────────── */

  /**
   * Merge a row into the real page.
   *
   * A selected box takes its column's value: the whole box if it is plain text, or just the `{{tags}}` inside
   * it if it carries any. An unselected box keeps its own words, but its placeholders are cleared — printing
   * `{{name}}` by accident is worse than printing nothing.
   *
   * `row === null` means "Template": the page comes back exactly as authored, braces and all. Showing the tag
   * names instead would read like content that is about to print.
   */
  const buildPage = useCallback(
    (row: Row | null): Page => {
      if (!row) return activePage;
      const columnOf = new Map(fields.map((field, index) => [field.elementId, index]));
      const elements = activePage.elements.map((element) => {
        if (element.type !== 'text' || element.locked) return { ...element };
        const column = columnOf.get(element.id);
        if (column === undefined) return { ...element, text: element.text.replace(PLACEHOLDER, '') };

        const value = row.values[column] ?? '';
        const text = element.text.match(PLACEHOLDER)
          ? element.text.replace(PLACEHOLDER, () => value)
          : value;
        return { ...element, text, autoFit: autoFit ? ('shrink' as const) : element.autoFit };
      });
      return { ...activePage, id: `bulk-${activePage.id}`, elements };
    },
    [activePage, fields, autoFit]
  );

  /* ── the sheet ─────────────────────────────────────────────────────────────────────── */

  const portrait = orientation === 'auto' ? autoPortrait(preset) : orientation === 'portrait';
  const { cols, rows: rowsPerSheet } = imposition(preset, portrait);
  const active = rows.filter((row) => row.selected);
  const sheets = unique ? Math.max(1, Math.ceil(active.length / preset)) : 1;
  const paperInches = useMemo<[number, number]>(
    () => PAPERS.find((option) => option.value === paper)?.inches ?? [8.5, 11],
    [paper]
  );

  /**
   * One sheet of paper, composed.
   *
   * Used twice: once for the preview at 96 dpi, once per page of the PDF at 200 dpi. Same grid, same gap, same
   * cut lines, same centring — only the resolution differs. That is what makes "what you see is what prints"
   * a fact rather than a hope.
   */
  const composeSheet = useCallback(
    async (index: number, dpi = 96): Promise<HTMLCanvasElement> => {
      const [widthIn, heightIn] = portrait ? [paperInches[0], paperInches[1]] : [paperInches[1], paperInches[0]];
      const sheet = document.createElement('canvas');
      sheet.width = Math.round(widthIn * dpi);
      sheet.height = Math.round(heightIn * dpi);
      const ctx = sheet.getContext('2d');
      if (!ctx) throw new Error('Could not prepare the sheet canvas.');

      const gap = Math.round((margin / 96) * dpi);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, sheet.width, sheet.height);

      const tileW = (sheet.width - gap * (cols + 1)) / cols;
      const tileH = (sheet.height - gap * (rowsPerSheet + 1)) / rowsPerSheet;

      for (let slot = 0; slot < preset; slot += 1) {
        if (cancelRef.current) break;
        const recipient = unique ? index * preset + slot : 0;
        const row = active[recipient];
        // An empty slot stays white: a half-filled last sheet should not print ghost cards.
        if (!row) continue;

        const page = buildPage(row);
        const master = resolveMasterElementsForPdf(project, page);
        // Tiles are rendered a touch above the sheet's own dpi so a name is never soft on paper.
        const scale = Math.max(1, Math.min(2.5, (tileW * 1.6) / Math.max(1, activePage.width)));
        const tile = await renderPageModelToCanvas(page, scale, false, master);

        const col = slot % cols;
        const rowIndex = Math.floor(slot / cols);
        const scaleToFit = Math.min(tileW / tile.width, tileH / tile.height);
        const w = tile.width * scaleToFit;
        const h = tile.height * scaleToFit;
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
      }

      return sheet;
    },
    [active, activePage.width, buildPage, cols, cutLines, margin, paperInches, portrait, preset, project, rowsPerSheet, unique]
  );

  /* ── live preview ──────────────────────────────────────────────────────────────────── */

  const renderKey = `${step}|${activeRow}|${sheetIndex}|${preset}|${paper}|${portrait}|${margin}|${cutLines}|${unique}|${autoFit}|${active.length}|${fields.length}|${rows.map((row) => row.values.join('\u0001')).join('\u0002')}`;

  /** The sheet actually shown, clamped — a setting change can drop the count under the current index. */
  const visibleSheet = Math.min(Math.max(0, sheetIndex), Math.max(0, sheets - 1));
  const previewBusy = renderedKey !== renderKey;

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    const run = async () => {
      if (step === 0) {
        const row = activeRow >= 0 ? rows[activeRow] ?? null : null;
        const page = buildPage(row);
        const master = resolveMasterElementsForPdf(project, page);
        const scale = Math.max(0.5, Math.min(2, 1100 / Math.max(1, activePage.width)));
        const canvas = await renderPageModelToCanvas(page, scale, false, master);
        if (!cancelled) setPageUrl(canvas.toDataURL('image/jpeg', 0.92));
      } else {
        const canvas = await composeSheet(sheetIndex);
        if (!cancelled) setSheetUrl(canvas.toDataURL('image/jpeg', 0.92));
      }
    };
    run()
      .catch(() => {
        if (cancelled) return;
        if (step === 0) setPageUrl(null);
        else setSheetUrl(null);
      })
      .finally(() => {
        if (!cancelled) setRenderedKey(renderKey);
      });
    return () => {
      cancelled = true;
    };
    // `renderKey` already folds in every input the two branches read.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, renderKey]);

  /* ── measuring the stage ───────────────────────────────────────────────────────────── */

  useEffect(() => {
    const element = stageRef.current;
    if (!element || !open) return;
    const measure = () => setStage({ w: element.clientWidth, h: element.clientHeight });
    measure();
    if (typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => observer.disconnect();
  }, [open, step]);

  /* ── validation ────────────────────────────────────────────────────────────────────── */

  const filledRows = active.filter((row) => row.values.slice(0, fields.length).every((value) => value.trim()));
  const emptyCell = active.find((row) => row.values.slice(0, fields.length).some((value) => !value.trim()));
  const ready = fields.length > 0 && active.length > 0 && !emptyCell;

  const hint = !fields.length
    ? 'Click a text box on the certificate to make it a field.'
    : !active.length
      ? 'Every row is unticked — at least one has to print.'
      : emptyCell
        ? `Row ${active.indexOf(emptyCell) + 1} has an empty cell.`
        : `${filledRows.length} ${filledRows.length === 1 ? 'certificate' : 'certificates'} ready · ${sheets} ${sheets === 1 ? 'sheet' : 'sheets'} of ${preset}-up`;

  /* ── exports ───────────────────────────────────────────────────────────────────────── */

  const guard = () => {
    if (!ready) {
      window.alert(hint);
      return false;
    }
    cancelRef.current = false;
    setBusy(true);
    setProgress(0);
    return true;
  };

  const exportPdf = async () => {
    if (!guard()) return;
    setJob('pdf');
    try {
      const { jsPDF } = await import('jspdf');
      const [widthIn, heightIn] = portrait ? [paperInches[0], paperInches[1]] : [paperInches[1], paperInches[0]];
      const pdf = new jsPDF({ orientation: portrait ? 'p' : 'l', unit: 'pt', format: [widthIn * 72, heightIn * 72] });

      for (let index = 0; index < sheets; index += 1) {
        if (cancelRef.current) break;
        const canvas = await composeSheet(index, 200);
        if (index > 0) pdf.addPage([widthIn * 72, heightIn * 72], portrait ? 'p' : 'l');
        pdf.addImage(canvas.toDataURL('image/jpeg', 0.94), 'JPEG', 0, 0, widthIn * 72, heightIn * 72);
        setProgress(Math.round(((index + 1) / sheets) * 100));
        // Yield to the frame so the bar moves and Cancel stays live between sheets.
        await new Promise((resolve) => setTimeout(resolve, 0));
      }

      if (!cancelRef.current) pdf.save(`${project.name || 'Certificates'}-${preset}up.pdf`);
    } catch (error) {
      console.error(error);
      window.alert(error instanceof Error ? error.message : 'PDF export failed.');
    } finally {
      setBusy(false);
      setJob(null);
    }
  };

  /**
   * Print: build every sheet first, then open one window with them. Building before opening matters — a
   * pop-up opened up front sits blank while twenty sheets render, and some browsers block it outright.
   */
  const printSheets = async () => {
    if (!guard()) return;
    setJob('print');
    try {
      const images: string[] = [];
      for (let index = 0; index < sheets; index += 1) {
        if (cancelRef.current) break;
        const canvas = await composeSheet(index, 200);
        images.push(canvas.toDataURL('image/jpeg', 0.95));
        setProgress(Math.round(((index + 1) / sheets) * 100));
        await new Promise((resolve) => setTimeout(resolve, 0));
      }
      if (cancelRef.current || !images.length) return;

      const [widthIn, heightIn] = portrait ? [paperInches[0], paperInches[1]] : [paperInches[1], paperInches[0]];
      const win = window.open('', '_blank');
      if (!win) {
        window.alert('Allow pop-ups for this site to print.');
        return;
      }
      win.document.write(`<!doctype html><html><head><meta charset="utf-8" /><title>${
        project.name || 'Certificates'
      }</title><style>
        @page { size: ${widthIn}in ${heightIn}in; margin: 0; }
        html, body { margin: 0; padding: 0; background: #fff; }
        img { display: block; width: 100%; height: 100vh; object-fit: contain; page-break-after: always; break-after: page; }
        img:last-child { page-break-after: auto; break-after: auto; }
      </style></head><body>${images.map((src) => `<img src="${src}" alt="" />`).join('')}</body></html>`);
      win.document.close();
      win.focus();
      // Let the images decode before the dialog opens, or the first sheet prints empty.
      win.setTimeout(() => win.print(), 400);
    } catch (error) {
      console.error(error);
      window.alert(error instanceof Error ? error.message : 'Printing failed.');
    } finally {
      setBusy(false);
      setJob(null);
    }
  };

  const addAsPages = () => {
    if (!active.length) return;
    const pages = active.map((row, index) => ({
      ...buildPage(row),
      id: `bulk-cert-${Date.now()}-${index}`,
      name: `Certificate ${index + 1}`,
    }));
    setProject({ ...project, pages: [...project.pages, ...pages], activePageIndex: project.pages.length });
    setOpen(false);
  };

  if (!open) return null;

  /* ── geometry for the preview overlay ──────────────────────────────────────────────── */

  const aspect = activePage.width / Math.max(1, activePage.height);
  const fitW = Math.max(0, stage.w - 24);
  const fitH = Math.max(0, stage.h - 24);
  const previewW = fitW && fitH ? Math.min(fitW, fitH * aspect) : 320;
  const scale = previewW / Math.max(1, activePage.width);
  const previewH = previewW * aspect;

  const currentRow = activeRow >= 0 ? rows[activeRow] : undefined;
  const fieldIndex = new Map(fields.map((field, index) => [field.elementId, index]));

  /* ── the shell ─────────────────────────────────────────────────────────────────────── */

  return (
    <div
      className="fixed inset-0 z-[120] flex items-center justify-center bg-slate-900/45 p-4 backdrop-blur-sm"
      onClick={() => setOpen(false)}
    >
      <div
        className="flex h-[90vh] max-h-[860px] w-full max-w-[1180px] flex-col overflow-hidden rounded-2xl border border-[#e5e9ee] bg-white shadow-2xl"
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
              Click the parts of your certificate that change, then fill in the names.
            </p>
          </div>

          {/* steps */}
          <div className="ml-4 hidden items-center gap-1 md:flex">
            {['Fields & Data', 'Print & PDF'].map((name, index) => {
              const current = index === step;
              const done = index < step;
              return (
                <React.Fragment key={name}>
                  <button
                    type="button"
                    onClick={() => {
                      if (index === 0) setStep(0);
                      else if (ready) setStep(1);
                    }}
                    disabled={index === 1 && !ready}
                    aria-current={current ? 'step' : undefined}
                    className={`flex items-center gap-1.5 rounded-lg px-2 py-1 text-[11px] font-bold transition ${
                      current ? 'bg-[#efeafd] text-[#5c4bb8]' : done ? 'text-[#4a5661] hover:bg-[#f6f8fb]' : 'text-[#a8b2bd]'
                    } disabled:cursor-not-allowed disabled:opacity-60`}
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
                  {index === 0 && <div className="h-px w-4 bg-[#e5e9ee]" />}
                </React.Fragment>
              );
            })}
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

        {/* ── body ───────────────────────────────────────────────────────────────────── */}
        <div className="flex min-h-0 flex-1 flex-col md:flex-row">
          {step === 0 ? (
            <>
              {/* ── left: the real certificate ─────────────────────────────────────── */}
              <div className="flex min-h-0 flex-col border-b border-[#eef1f5] bg-[#f7f9fb] md:basis-[55%] md:border-b-0 md:border-r">
                <div className="flex shrink-0 items-center gap-2 border-b border-[#eef1f5] px-4 py-2">
                  <span className="text-[9.5px] font-bold uppercase tracking-[0.08em] text-[#9aa4b0]">
                    {activePage.name}
                  </span>
                  <div className="flex-1" />
                  <span className="rounded-full bg-[#efeafd] px-2 py-0.5 text-[9.5px] font-bold text-[#5c4bb8]">
                    {fields.length} {fields.length === 1 ? 'field' : 'fields'}
                  </span>
                </div>

                <div ref={stageRef} className="flex min-h-0 flex-1 items-center justify-center overflow-hidden p-3">
                  <div
                    className="relative shrink-0 rounded-[3px] bg-white shadow-[0_3px_14px_rgba(21,35,45,0.14)]"
                    style={{ width: previewW, height: previewH }}
                  >
                    {pageUrl ? (
                      <img
                        src={pageUrl}
                        alt={`${activePage.name} preview`}
                        className="absolute inset-0 h-full w-full select-none"
                        draggable={false}
                      />
                    ) : (
                      <div className="absolute inset-0 flex items-center justify-center text-[10px] text-[#b0b8c1]">
                        Rendering…
                      </div>
                    )}

                    {/* click targets, at the real boxes and the real rotation */}
                    {textBoxes.map((element) => {
                      const index = fieldIndex.get(element.id);
                      const on = index !== undefined;
                      return (
                        <button
                          key={element.id}
                          type="button"
                          onClick={() => toggleField(element)}
                          title={on ? `${index + 1}. ${readable(element)} — click to remove` : 'Click to add as dynamic field'}
                          aria-pressed={on}
                          aria-label={on ? `Remove field: ${readable(element) || 'text'}` : `Add field: ${readable(element) || 'text'}`}
                          className={`group absolute cursor-pointer rounded-[2px] ring-2 transition ${
                            on
                              ? 'bg-[#5c4bb8]/8 ring-[#5c4bb8]'
                              : 'ring-transparent hover:bg-[#5c4bb8]/10 hover:ring-[#8b7ce0]'
                          }`}
                          style={{
                            left: element.x * scale,
                            top: element.y * scale,
                            width: Math.max(6, element.width * scale),
                            height: Math.max(6, element.height * scale),
                            transform: element.rotation ? `rotate(${element.rotation}deg)` : undefined,
                          }}
                        >
                          {on && (
                            <span className="absolute -left-1.5 -top-1.5 flex h-4 w-4 items-center justify-center rounded-full bg-[#5c4bb8] text-[9px] font-bold text-white shadow-sm">
                              {index + 1}
                            </span>
                          )}
                          {!on && (
                            <span className="pointer-events-none absolute -top-6 left-0 hidden whitespace-nowrap rounded bg-[#161a22] px-1.5 py-0.5 text-[9px] font-medium text-white group-hover:block">
                              Click to add as dynamic field
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* row stepper — the live data preview */}
                <div className="flex shrink-0 items-center gap-2 border-t border-[#eef1f5] bg-white px-3 py-2">
                  <button
                    type="button"
                    onClick={() => setActiveRow(-1)}
                    aria-pressed={activeRow === -1}
                    className={`h-7 shrink-0 rounded-lg px-2 text-[10.5px] font-bold transition ${
                      activeRow === -1 ? 'bg-[#efeafd] text-[#5c4bb8]' : 'text-[#5b6673] hover:bg-[#f4f6f9]'
                    }`}
                  >
                    Template
                  </button>
                  <div className="flex flex-1 items-center justify-center gap-1">
                    <button
                      type="button"
                      onClick={() => setActiveRow((index) => Math.max(-1, index - 1))}
                      disabled={activeRow <= -1}
                      aria-label="Previous row"
                      className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-lg text-[#5b6673] hover:bg-[#f4f6f9] disabled:opacity-40"
                    >
                      <ChevronLeft size={13} />
                    </button>
                    <span className="min-w-[92px] text-center text-[10.5px] font-bold text-[#3d4854]">
                      {activeRow < 0 ? 'Previewing: Template' : `Row ${activeRow + 1} / ${rows.length}`}
                    </span>
                    <button
                      type="button"
                      onClick={() => setActiveRow((index) => Math.min(rows.length - 1, index + 1))}
                      disabled={activeRow >= rows.length - 1}
                      aria-label="Next row"
                      className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-lg text-[#5b6673] hover:bg-[#f4f6f9] disabled:opacity-40"
                    >
                      <ChevronRight size={13} />
                    </button>
                  </div>
                  <span className="shrink-0 text-[9.5px] text-[#a8b2bd]">
                    {currentRow ? currentRow.values.filter(Boolean).join(' · ').slice(0, 22) : 'as designed'}
                  </span>
                </div>
              </div>

              {/* ── right: the data table ──────────────────────────────────────────── */}
              <div className="flex min-h-0 flex-col md:basis-[45%]">
                <div className="flex shrink-0 items-center gap-2 border-b border-[#eef1f5] px-4 py-2">
                  <span className="text-[9.5px] font-bold uppercase tracking-[0.08em] text-[#9aa4b0]">
                    Data · {fields.length} {fields.length === 1 ? 'column' : 'columns'}
                  </span>
                  <div className="flex-1" />
                  <button
                    type="button"
                    onClick={() => setPasteOpen((open) => !open)}
                    className="inline-flex h-7 cursor-pointer items-center gap-1 rounded-lg bg-[#efeafd] px-2 text-[10.5px] font-bold text-[#4a3f9e] hover:bg-[#e5ddfb]"
                  >
                    <ClipboardPaste size={11} /> Paste List / Excel
                  </button>
                  <button
                    type="button"
                    onClick={() => fileRef.current?.click()}
                    className="inline-flex h-7 cursor-pointer items-center gap-1 rounded-lg border border-[#dfe4ea] px-2 text-[10.5px] font-bold text-[#5b6673] hover:bg-[#f6f8fb]"
                  >
                    <Upload size={11} /> CSV
                  </button>
                  <input
                    ref={fileRef}
                    type="file"
                    accept=".csv,.txt,text/csv"
                    hidden
                    onChange={(event) => {
                      void importFile(event.target.files?.[0]);
                      event.target.value = '';
                    }}
                  />
                </div>

                <div className="min-h-0 flex-1 space-y-2.5 overflow-y-auto p-3">
                  {pasteOpen && (
                    <div className={CARD}>
                      <Field
                        label="Paste from Excel, Sheets or SF1"
                        hint="One row per recipient. Tab-separated columns fill column by column; a plain list fills the first field."
                      >
                        <textarea
                          value={pasteText}
                          onChange={(event) => setPasteText(event.target.value)}
                          rows={4}
                          placeholder={'Juan Dela Cruz\tWith Honors\nMaria Santos\tPerfect Attendance'}
                          className={`${FIELD} h-auto resize-y py-1.5 font-mono leading-relaxed`}
                        />
                      </Field>
                      <div className="mt-2 flex gap-1.5">
                        <button
                          type="button"
                          onClick={applyPaste}
                          className="inline-flex h-7 flex-1 cursor-pointer items-center justify-center gap-1 rounded-lg bg-[#5c4bb8] px-2 text-[10.5px] font-bold text-white hover:bg-[#4c3d9e]"
                        >
                          <Check size={11} /> Use pasted list
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setPasteOpen(false);
                            setPasteText('');
                          }}
                          className="h-7 cursor-pointer rounded-lg px-2 text-[10.5px] font-bold text-[#5b6673] hover:bg-[#f4f6f9]"
                        >
                          Cancel
                        </button>
                      </div>
                    </div>
                  )}

                  {fields.length === 0 ? (
                    <div className="rounded-xl border border-dashed border-[#d3c9f9] bg-[#faf9ff] p-6 text-center">
                      <p className="text-[11.5px] font-bold text-[#4a3f9e]">No fields yet</p>
                      <p className="mx-auto mt-1 max-w-[240px] text-[10.5px] leading-relaxed text-[#7b8794]">
                        Click the name on the certificate to your left, or any other text that changes from one
                        recipient to the next.
                      </p>
                    </div>
                  ) : (
                    <>
                      {/* field chips, numbered to match the badges on the artwork */}
                      <div className="flex flex-wrap gap-1">
                        {fields.map((field, index) => (
                          <span
                            key={field.id}
                            className="inline-flex items-center gap-1 rounded-full border border-[#d3c9f9] bg-[#efeafd] py-0.5 pl-1 pr-1.5 text-[10px] font-bold text-[#4a3f9e]"
                          >
                            <span className="flex h-4 w-4 items-center justify-center rounded-full bg-[#5c4bb8] text-[8.5px] text-white">
                              {index + 1}
                            </span>
                            {field.label}
                            <button
                              type="button"
                              onClick={() => removeField(index)}
                              aria-label={`Remove field ${field.label}`}
                              className="cursor-pointer rounded-full p-0.5 text-[#8b7ce0] hover:bg-[#e5ddfb]"
                            >
                              <X size={9} />
                            </button>
                          </span>
                        ))}
                      </div>

                      <div className="overflow-hidden rounded-lg border border-[#e5e9ee]">
                        <table className="w-full border-collapse">
                          <thead>
                            <tr className="bg-[#f7f9fb]">
                              <th className="w-7 px-1 py-1" />
                              <th className="w-5" />
                              {fields.map((field) => (
                                <th
                                  key={field.id}
                                  className="truncate px-1 py-1 text-left text-[9.5px] font-bold uppercase tracking-[0.05em] text-[#7b8794]"
                                >
                                  {field.label}
                                </th>
                              ))}
                              <th className="w-6" />
                            </tr>
                          </thead>
                          <tbody>
                            {rows.map((row, rowIndex) => (
                              <tr
                                key={row.id}
                                onClick={() => setActiveRow(rowIndex)}
                                className={`border-t border-[#eef1f5] ${
                                  activeRow === rowIndex ? 'bg-[#f6f3ff]' : 'bg-white'
                                } ${row.selected ? '' : 'opacity-45'}`}
                              >
                                <td className="px-1 text-center">
                                  <input
                                    type="checkbox"
                                    checked={row.selected}
                                    onChange={(event) =>
                                      setRows((old) =>
                                        old.map((entry) =>
                                          entry.id === row.id ? { ...entry, selected: event.target.checked } : entry
                                        )
                                      )
                                    }
                                    aria-label={`Include row ${rowIndex + 1}`}
                                    className="h-3 w-3 accent-[#5c4bb8]"
                                  />
                                </td>
                                <td className="text-center text-[9px] tabular-nums text-[#a8b2bd]">{rowIndex + 1}</td>
                                {fields.map((field, column) => (
                                  <td key={field.id} className="p-0.5">
                                    <input
                                      value={row.values[column] ?? ''}
                                      onChange={(event) => patchCell(row.id, column, event.target.value)}
                                      onPaste={(event) => pasteAtCell(event, rowIndex, column)}
                                      aria-label={`Row ${rowIndex + 1}, ${field.label}`}
                                      placeholder={field.sampleText}
                                      className={`h-6 w-full min-w-0 rounded border px-1 text-[11px] text-[#202833] focus:outline-none ${
                                        (row.values[column] ?? '').trim()
                                          ? 'border-transparent hover:border-[#e5e9ee] focus:border-[#8b7ce0]'
                                          : 'border-[#f3c9c9] bg-[#fffafa] focus:border-[#8b7ce0]'
                                      }`}
                                    />
                                  </td>
                                ))}
                                <td className="text-center">
                                  <button
                                    type="button"
                                    onClick={() => dropRow(row.id)}
                                    aria-label={`Delete row ${rowIndex + 1}`}
                                    className="cursor-pointer rounded p-0.5 text-[#c3ccd6] hover:bg-[#fff1f2] hover:text-[#b42318]"
                                  >
                                    <Trash2 size={10} />
                                  </button>
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>

                      <div className="flex flex-wrap items-center gap-1">
                        <button
                          type="button"
                          onClick={addRow}
                          className="inline-flex h-7 cursor-pointer items-center gap-1 rounded-lg border border-[#dfe4ea] px-2 text-[10.5px] font-bold text-[#5b6673] hover:bg-[#f6f8fb]"
                        >
                          <Plus size={11} /> Add Row
                        </button>
                        <div className="flex-1" />
                        {[
                          { label: 'Trim', apply: (value: string) => value.trim() },
                          { label: 'Title case', apply: titleCase },
                          { label: 'CAPS', apply: (value: string) => value.toUpperCase() },
                        ].map((action) => (
                          <button
                            key={action.label}
                            type="button"
                            onClick={() => formatAll(action.apply)}
                            className={chip(false)}
                            title={`${action.label} — applies to every cell`}
                          >
                            <span className="px-2">{action.label}</span>
                          </button>
                        ))}
                      </div>
                    </>
                  )}
                </div>

                {/* validation */}
                <div className="shrink-0 border-t border-[#eef1f5] px-3 py-2">
                  <p className={`text-[10px] leading-snug ${ready ? 'text-[#7b8794]' : 'text-[#b45309]'}`}>
                    {ready ? hint : `Wait: ${hint}`}
                  </p>
                </div>
              </div>
            </>
          ) : (
            <>
              {/* ── left: print settings ───────────────────────────────────────────── */}
              <div className="flex min-h-0 flex-col border-b border-[#eef1f5] md:basis-[34%] md:border-b-0 md:border-r">
                <div className="min-h-0 flex-1 space-y-3 overflow-y-auto p-4">
                  <Field label="Certificates per sheet">
                    <div className="grid grid-cols-2 gap-1">
                      {PRESETS.map((option) => (
                        <button
                          key={option.value}
                          type="button"
                          onClick={() => setPreset(option.value)}
                          aria-pressed={preset === option.value}
                          title={option.hint}
                          className={`flex h-11 cursor-pointer flex-col items-start justify-center rounded-lg border px-2 text-left transition ${
                            preset === option.value
                              ? 'border-[#d3c9f9] bg-[#efeafd]'
                              : 'border-[#dfe4ea] bg-white hover:bg-[#f6f8fb]'
                          }`}
                        >
                          <span
                            className={`text-[11px] font-bold ${
                              preset === option.value ? 'text-[#5c4bb8]' : 'text-[#3d4854]'
                            }`}
                          >
                            {option.label}
                          </span>
                          <span
                            className={`text-[9.5px] ${
                              preset === option.value ? 'text-[#8b7ce0]' : 'text-[#9aa4b0]'
                            }`}
                          >
                            {option.name}
                          </span>
                        </button>
                      ))}
                    </div>
                  </Field>

                  <Field label="Paper size">
                    <div className="space-y-1">
                      {PAPERS.map((option) => (
                        <button
                          key={option.value}
                          type="button"
                          onClick={() => setPaper(option.value)}
                          aria-pressed={paper === option.value}
                          className={`flex h-7 w-full cursor-pointer items-center justify-between rounded-lg border px-2 text-[10.5px] font-bold transition ${
                            paper === option.value
                              ? 'border-[#d3c9f9] bg-[#efeafd] text-[#5c4bb8]'
                              : 'border-[#dfe4ea] bg-white text-[#5b6673] hover:bg-[#f6f8fb]'
                          }`}
                        >
                          <span>{option.label}</span>
                          <span className="font-medium text-[#9aa4b0]">{option.size}</span>
                        </button>
                      ))}
                    </div>
                  </Field>

                  <Field
                    label="Orientation"
                    hint={`Auto picks ${autoPortrait(preset) ? 'portrait' : 'landscape'} for ${preset}-up.`}
                  >
                    <div className="grid grid-cols-3 gap-1">
                      {(['auto', 'portrait', 'landscape'] as const).map((option) => (
                        <button
                          key={option}
                          type="button"
                          onClick={() => setOrientation(option)}
                          aria-pressed={orientation === option}
                          className={`${chip(orientation === option)} capitalize`}
                        >
                          {option}
                        </button>
                      ))}
                    </div>
                  </Field>

                  <Field label="Gap & margin" hint="Where the cuts fall. Also the sheet's own margin.">
                    <div className="grid grid-cols-4 gap-1">
                      {MARGINS.map((option) => (
                        <button
                          key={option.value}
                          type="button"
                          onClick={() => setMargin(option.value)}
                          aria-pressed={margin === option.value}
                          className={chip(margin === option.value)}
                        >
                          {option.label}
                        </button>
                      ))}
                    </div>
                  </Field>

                  <div className="space-y-1.5">
                    <span className={LABEL}>Options</span>
                    {[
                      { checked: cutLines, set: setCutLines, label: 'Dashed cut lines', hint: undefined },
                      { checked: autoFit, set: setAutoFit, label: 'Auto-fit long names', hint: 'Shrinks a name that would overflow its box.' },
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

                  <Field label="Fill mode">
                    <div className="grid grid-cols-2 gap-1">
                      <button
                        type="button"
                        onClick={() => setUnique(true)}
                        aria-pressed={unique}
                        className={chip(unique)}
                        title="Every slot gets a different recipient."
                      >
                        Unique per slot
                      </button>
                      <button
                        type="button"
                        onClick={() => setUnique(false)}
                        aria-pressed={!unique}
                        className={chip(!unique)}
                        title="The first recipient fills every slot — a template sheet to photocopy."
                      >
                        Repeat
                      </button>
                    </div>
                  </Field>

                  <button
                    type="button"
                    onClick={addAsPages}
                    disabled={!ready || busy}
                    className="inline-flex h-8 w-full cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-[#dfe4ea] px-3 text-[11px] font-bold text-[#5b6673] hover:bg-[#f6f8fb] disabled:cursor-not-allowed disabled:opacity-50"
                    title="Add one editable page per recipient to this project"
                  >
                    <Layers size={12} /> Add as pages
                  </button>
                </div>
              </div>

              {/* ── right: the real sheet ──────────────────────────────────────────── */}
              <div className="flex min-h-0 flex-1 flex-col bg-[#f7f9fb]">
                <div className="flex shrink-0 items-center gap-2 border-b border-[#eef1f5] px-4 py-2">
                  <span className="text-[9.5px] font-bold uppercase tracking-[0.08em] text-[#9aa4b0]">
                    Sheet preview
                  </span>
                  <div className="flex-1" />
                  {sheets > 1 ? (
                    <div className="flex items-center gap-0.5">
                      <button
                        type="button"
                        onClick={() => setSheetIndex(Math.max(0, visibleSheet - 1))}
                        disabled={visibleSheet === 0}
                        aria-label="Previous sheet"
                        className="flex h-6 w-6 cursor-pointer items-center justify-center rounded text-[#5b6673] hover:bg-[#f4f6f9] disabled:opacity-40"
                      >
                        <ChevronLeft size={13} />
                      </button>
                      <span className="text-[10.5px] font-bold text-[#3d4854]">
                        Sheet {visibleSheet + 1} / {sheets}
                      </span>
                      <button
                        type="button"
                        onClick={() => setSheetIndex(Math.min(sheets - 1, visibleSheet + 1))}
                        disabled={visibleSheet >= sheets - 1}
                        aria-label="Next sheet"
                        className="flex h-6 w-6 cursor-pointer items-center justify-center rounded text-[#5b6673] hover:bg-[#f4f6f9] disabled:opacity-40"
                      >
                        <ChevronRight size={13} />
                      </button>
                    </div>
                  ) : (
                    <span className="text-[10.5px] font-bold text-[#3d4854]">1 sheet</span>
                  )}
                </div>

                <div className="flex min-h-0 flex-1 flex-col items-center justify-center gap-2 overflow-auto p-4">
                  <div
                    className="relative max-h-full max-w-full shrink-0 rounded-[3px] border border-[#dfe4ea] bg-white shadow-[0_3px_14px_rgba(21,35,45,0.14)]"
                    style={{
                      aspectRatio: portrait ? `${paperInches[0]} / ${paperInches[1]}` : `${paperInches[1]} / ${paperInches[0]}`,
                      width: `min(100%, ${portrait ? '460px' : '680px'})`,
                      maxHeight: '100%',
                    }}
                  >
                    {sheetUrl ? (
                      <img
                        src={sheetUrl}
                        alt={`Sheet ${visibleSheet + 1} of ${sheets}, ${preset}-up`}
                        className="absolute inset-0 h-full w-full select-none"
                        draggable={false}
                      />
                    ) : (
                      <div className="absolute inset-0 flex items-center justify-center text-[10px] text-[#b0b8c1]">
                        Laying out the sheet…
                      </div>
                    )}
                    {previewBusy && sheetUrl && (
                      <div className="absolute right-1.5 top-1.5 rounded-full bg-[#161a22]/70 px-1.5 py-0.5 text-[8.5px] font-bold text-white">
                        updating…
                      </div>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center justify-center gap-x-2.5 gap-y-1 text-[10px] text-[#8a94a0]">
                    <span>{paper}</span>
                    <span className="text-[#c3ccd6]">·</span>
                    <span>{portrait ? 'Portrait' : 'Landscape'}</span>
                    <span className="text-[#c3ccd6]">·</span>
                    <span>{preset}-up · {cols} × {rowsPerSheet}</span>
                    <span className="text-[#c3ccd6]">·</span>
                    <span>{margin === 0 ? 'no gap' : `${margin}px gap`}</span>
                    <span className="text-[#c3ccd6]">·</span>
                    <span>{cutLines && preset > 1 ? 'cut lines on' : 'no cut lines'}</span>
                  </div>
                </div>
              </div>
            </>
          )}
        </div>

        {/* ── footer ─────────────────────────────────────────────────────────────────── */}
        <div className="flex h-[58px] shrink-0 items-center justify-between gap-3 border-t border-[#eef1f5] bg-white px-5">
          <p className="min-w-0 truncate text-[10.5px] text-[#8a94a0]">
            {busy ? (
              <span className="text-[#5c4bb8]">
                {job === 'print' ? 'Preparing sheets' : 'Building PDF'} {progress}%…
              </span>
            ) : step === 0 ? (
              <span className={ready ? '' : 'text-[#b45309]'}>{hint}</span>
            ) : (
              <>
                {active.length} {active.length === 1 ? 'certificate' : 'certificates'} · {sheets}{' '}
                {sheets === 1 ? 'sheet' : 'sheets'} · {preset}-up {portrait ? 'portrait' : 'landscape'}
              </>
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

            {step === 0 ? (
              <button
                type="button"
                onClick={() => setStep(1)}
                disabled={!ready}
                className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-lg bg-[#5c4bb8] px-4 text-[11.5px] font-bold text-white shadow-sm hover:bg-[#4c3d9e] disabled:cursor-not-allowed disabled:opacity-50"
              >
                Next: Print Options <ArrowRight size={12} />
              </button>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => setStep(0)}
                  className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-lg px-3 text-[11.5px] font-bold text-[#5b6673] hover:bg-[#f4f6f9]"
                >
                  <ArrowLeft size={12} /> Back to Fields &amp; Data
                </button>
                <button
                  type="button"
                  onClick={printSheets}
                  disabled={!ready || busy}
                  className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-lg bg-[#efeafd] px-3 text-[11.5px] font-bold text-[#4a3f9e] hover:bg-[#e5ddfb] disabled:cursor-not-allowed disabled:opacity-50"
                  title="Open the print dialog with the finished sheets"
                >
                  <Printer size={12} /> Print
                </button>
                <button
                  type="button"
                  onClick={exportPdf}
                  disabled={!ready || busy}
                  className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-lg bg-[#5c4bb8] px-4 text-[11.5px] font-bold text-white shadow-sm hover:bg-[#4c3d9e] disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <FileDown size={12} /> Save PDF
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
