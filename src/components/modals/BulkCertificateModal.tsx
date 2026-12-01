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
  Hash,
  Layers,
  Plus,
  Printer,
  Trash2,
  Upload,
  X,
  HelpCircle,
} from 'lucide-react';
import { usePublisher } from '../../context/PublisherContext';
import { notify } from '../common/NotifyProvider';
import type { Page, TextElement } from '../../types/publisher';
import { fitTextToBox } from '../../utils/designBlueprints';
import { GuideGate } from '../common/ToolGuide';
import { TOOL_GUIDES } from '../../constants/toolGuides';
import { renderPageModelToCanvas } from '../../utils/canvasRenderer';
import { resolveMasterElementsForPdf } from '../../utils/pdfExport';
import {
  CUT_LINE_COLOUR,
  CUT_LINE_DASH,
  CUT_LINE_STYLE_LABEL,
  FIT_MODE_LABEL,
  MAX_COPIES,
  MIN_COPIES,
  clampCopies,
  copiesToSheets,
  cutLines,
  defaultCutLineStyle,
  imposeSheetForPage,
  presetGrid,
  presetPortrait,
  sequenceLabels,
  type BulkCutLineStyle,
  type BulkFitMode,
} from '../../utils/bulkCertificateEngine';

/**
 * Merge & Print — one design, many items.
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
type Preset = 1 | 2 | 4 | 8 | 10;
type PaperName = 'Letter' | 'A4' | 'Folio';
type OrientationName = 'auto' | 'portrait' | 'landscape';

/**
 * A field is a text box on the page that a column will fill.
 *
 * The label is the column heading and can be renamed; `sampleText` is what the box says as authored, which is
 * what the pill shows — so "Field 1 · Juan Miguel A. Dela Cruz" always answers "which box is this column?".
 */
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

/**
 * The print configuration, remembered between opens.
 *
 * Every field here was re-chosen from scratch each time the dialog opened: pick A4, 4-up, portrait, Fill, equal
 * cuts, close, reopen — back to Letter, 2-up, Fit. Teachers print the same class set every quarter, so the
 * *configuration* is the reusable part; the names are not, and are deliberately never stored.
 *
 * Validation on read, not on write: `localStorage` is user-editable and survives across releases, so a stored
 * `preset: 3` or a `fitMode: 'stretchy'` must degrade to the default rather than reach the compositor. Each
 * field is checked against its own allowed set.
 */
const BULK_SETTINGS_KEY = 'studiopress.bulkCertificates.settings';

interface BulkPersistedSettings {
  preset: Preset;
  paper: PaperName;
  orientation: OrientationName;
  margin: number;
  fitMode: BulkFitMode;
  cutLineStyle: BulkCutLineStyle;
  autoFit: boolean;
  unique: boolean;
}

const BULK_SETTINGS_DEFAULTS: BulkPersistedSettings = {
  preset: 2,
  paper: 'Letter',
  orientation: 'auto',
  margin: 18,
  fitMode: 'fit',
  cutLineStyle: 'sheet-dividers',
  autoFit: true,
  unique: true,
};

const PRESET_VALUES: Preset[] = [1, 2, 4, 8];
const PAPER_VALUES: PaperName[] = ['Letter', 'A4', 'Folio'];
const ORIENTATION_VALUES: OrientationName[] = ['auto', 'portrait', 'landscape'];
const FIT_MODE_VALUES: BulkFitMode[] = ['fit', 'fill', 'stretch'];
const CUT_STYLE_VALUES: BulkCutLineStyle[] = ['none', 'sheet-dividers', 'card-boxes'];

/**
 * The store, or null.
 *
 * Not a bare `localStorage`: it lives on `window`, which is not the same object as `globalThis` in jsdom, and
 * the reference throws outright in a sandboxed iframe or a browser with storage disabled. Everything below
 * treats null as "no preferences yet" rather than as an error.
 */
function bulkStore(): Storage | null {
  try {
    if (typeof localStorage !== 'undefined' && localStorage) return localStorage;
  } catch {
    /* access itself can throw */
  }
  try {
    const fromWindow = (globalThis as { window?: { localStorage?: Storage } }).window?.localStorage;
    if (fromWindow) return fromWindow;
  } catch {
    /* same */
  }
  return null;
}

/** A stored configuration, or the defaults. Never throws: a broken store is "no preferences yet". */
export function readBulkSettings(): BulkPersistedSettings {
  const store = bulkStore();
  if (!store) return { ...BULK_SETTINGS_DEFAULTS };
  try {
    const raw = store.getItem(BULK_SETTINGS_KEY);
    if (!raw) return { ...BULK_SETTINGS_DEFAULTS };
    const parsed = JSON.parse(raw) as Partial<BulkPersistedSettings> | null;
    if (!parsed || typeof parsed !== 'object') return { ...BULK_SETTINGS_DEFAULTS };
    return {
      preset: PRESET_VALUES.includes(parsed.preset as Preset)
        ? (parsed.preset as Preset)
        : BULK_SETTINGS_DEFAULTS.preset,
      paper: PAPER_VALUES.includes(parsed.paper as PaperName)
        ? (parsed.paper as PaperName)
        : BULK_SETTINGS_DEFAULTS.paper,
      orientation: ORIENTATION_VALUES.includes(parsed.orientation as OrientationName)
        ? (parsed.orientation as OrientationName)
        : BULK_SETTINGS_DEFAULTS.orientation,
      margin:
        typeof parsed.margin === 'number' && Number.isFinite(parsed.margin) && parsed.margin >= 0 && parsed.margin <= 96
          ? parsed.margin
          : BULK_SETTINGS_DEFAULTS.margin,
      fitMode: FIT_MODE_VALUES.includes(parsed.fitMode as BulkFitMode)
        ? (parsed.fitMode as BulkFitMode)
        : BULK_SETTINGS_DEFAULTS.fitMode,
      cutLineStyle: CUT_STYLE_VALUES.includes(parsed.cutLineStyle as BulkCutLineStyle)
        ? (parsed.cutLineStyle as BulkCutLineStyle)
        : BULK_SETTINGS_DEFAULTS.cutLineStyle,
      autoFit: typeof parsed.autoFit === 'boolean' ? parsed.autoFit : BULK_SETTINGS_DEFAULTS.autoFit,
      unique: typeof parsed.unique === 'boolean' ? parsed.unique : BULK_SETTINGS_DEFAULTS.unique,
    };
  } catch {
    return { ...BULK_SETTINGS_DEFAULTS };
  }
}

/** Writes the configuration. A store that throws (private mode, a full quota) is not worth an error dialog. */
export function writeBulkSettings(settings: Partial<BulkPersistedSettings>): void {
  const store = bulkStore();
  if (!store) return;
  try {
    store.setItem(BULK_SETTINGS_KEY, JSON.stringify({ ...readBulkSettings(), ...settings }));
  } catch {
    /* no preferences this session; the dialog still works */
  }
}

const PRESETS: { value: Preset; label: string; name: string; hint: string }[] = [
  { value: 1, label: '1-Up', name: 'Full', hint: 'One certificate per sheet — for framing or a single award.' },
  { value: 2, label: '2-Up', name: 'Half-Sheet', hint: 'Two per sheet — one cut across the middle.' },
  { value: 4, label: '4-Up', name: 'Quarter', hint: 'Four per sheet — the usual class set.' },
  { value: 8, label: '8-Up', name: 'Mini', hint: 'Eight per sheet — wallet-sized, three cuts.' },
  {
    value: 10,
    label: '10-Up',
    name: 'Cards / Stubs',
    hint: 'Ten per sheet as 2 × 5, portrait — calling cards, raffle stubs, numbered tickets.',
  },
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
 * How a preset divides a sheet. Delegates to the engine so the preview, the compositor and the PDF read the
 * same derivation — this file had its own copy, which is exactly the kind of second source that drifts.
 */
const imposition = (preset: Preset, portrait: boolean) => presetGrid(preset, portrait);

/**
 * Auto orientation, per the brief: 2-Up and 8-Up stack portrait, 1-Up and 4-Up lay out landscape, and 10-Up is
 * always portrait (it is a 2 × 5 card grid — see `presetGrid`). Manual override always wins; this only decides
 * the default.
 */
const autoPortrait = (preset: Preset) => presetPortrait(preset);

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

/**
 * What job this box looks like it does, as a *suggestion* for the column heading — never as a decision.
 *
 * This is only ever a pre-filled, editable name. It cannot select a box (that was the bug), and it never
 * overrides what the user types.
 */
const suggestLabel = (element: TextElement): string => {
  const words = `${element.name || ''} ${readable(element)}`;
  const rules: [RegExp, string][] = [
    [/name|awardee|recipient|student|pupil|learner/i, 'Name'],
    [/award|citation|honou?r|achievement|excellence|merit|outstanding/i, 'Award'],
    [/section|grade|class|level|strand/i, 'Section'],
    [/date|school year|s\.?y\.?\s/i, 'Date'],
    [/school|institution|division|district/i, 'School'],
    [/adviser|teacher|principal|signatory|signature/i, 'Signatory'],
    [/certificate|recognition|diploma/i, 'Title'],
  ];
  for (const [pattern, label] of rules) if (pattern.test(words)) return label;
  return 'Field';
};

/** The heading for a new field: the suggestion, or "Field N" when the box gives nothing away. */
const labelForNew = (element: TextElement, ordinal: number): string =>
  suggestLabel(element) === 'Field' ? `Field ${ordinal}` : suggestLabel(element);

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

export interface MergeAndPrintModalProps {
  /**
   * Which step to open on: `1` for Fields & Data, `2` for Print & PDF.
   *
   * The File menu opens straight onto print (there is nothing to find a field for if all you want is ten copies
   * of the page you are looking at), and the Tools card opens on step 1.
   */
  initialStep?: 1 | 2;
}

export const BulkCertificateModal: React.FC<MergeAndPrintModalProps> = ({ initialStep = 1 }) => {
  /** The first-run guide, and the "?" in the header that brings it back. */
  const [guideRequest, setGuideRequest] = useState(0);

  const { project, activePage, setProject } = usePublisher();

  const [open, setOpen] = useState(false);
  const [step, setStep] = useState(0);

  /* fields and data */
  const [fields, setFields] = useState<SelectedField[]>([]);
  const [rows, setRows] = useState<Row[]>([]);
  const [activeRow, setActiveRow] = useState(0);
  const nextRowId = useRef(0);
  /** Never reused. Parsing the label broke as soon as the user renamed a column — `Award` has no number. */
  const nextOrdinal = useRef(1);

  /* paste panel */
  const [pasteOpen, setPasteOpen] = useState(false);
  const [pasteText, setPasteText] = useState('');
  /** `# Sequence`: the auto-number generator's open state and its settings. */
  const [seqOpen, setSeqOpen] = useState(false);
  const [seqColumn, setSeqColumn] = useState(0);
  const [seqPrefix, setSeqPrefix] = useState('TKT-');
  const [seqStart, setSeqStart] = useState('1');
  const [seqEnd, setSeqEnd] = useState('50');
  const [seqPad, setSeqPad] = useState(3);
  const [seqSuffix, setSeqSuffix] = useState('');

  /* print settings — seeded from the last time, because they are the reusable part of this dialog */
  const saved = useRef<BulkPersistedSettings | null>(null);
  if (saved.current === null) saved.current = readBulkSettings();
  const [preset, setPreset] = useState<Preset>(saved.current.preset);
  const [paper, setPaper] = useState<PaperName>(saved.current.paper);
  const [orientation, setOrientation] = useState<OrientationName>(saved.current.orientation);
  const [margin, setMargin] = useState(saved.current.margin);
  const [fitMode, setFitMode] = useState<BulkFitMode>(saved.current.fitMode);
  const [cutLineStyle, setCutLineStyle] = useState<BulkCutLineStyle>(saved.current.cutLineStyle);
  const [autoFit, setAutoFit] = useState(saved.current.autoFit);
  const [unique, setUnique] = useState(saved.current.unique);
  /**
   * Items to print in Repeat mode. Seeded from the preset's own sheet-fill so "one full sheet" is the default
   * without the user touching anything; `fillOneSheet()` re-arms it whenever they change preset.
   */
  const [copies, setCopies] = useState<number>(saved.current.preset);

  /** Arm Repeat mode with exactly one full sheet. Used by `Skip to Print Copies →` and the `Fill 1 sheet` pill. */
  const fillOneSheet = useCallback(() => {
    const per = clampCopies(preset);
    setCopies(per);
    return per;
  }, [preset]);

  // Written whenever any of them changes, and only then: a dialog that has never been touched writes nothing.
  useEffect(() => {
    writeBulkSettings({ preset, paper, orientation, margin, fitMode, cutLineStyle, autoFit, unique });
  }, [preset, paper, orientation, margin, fitMode, cutLineStyle, autoFit, unique]);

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

  /**
   * Opening the dialog selects nothing.
   *
   * It used to guess: the script face, or the box whose name said "name". On a real certificate that guess
   * landed on "Republic of the Philippines" — the one line that is *never* per-recipient — and a merge built
   * on it put the school's name in every name column. Fields come from the user clicking the box they want;
   * zero is a legitimate, and now the starting, answer.
   */
  useEffect(() => {
    const show = () => {
      setFields([]);
      nextOrdinal.current = 1;
      resetRows(0);
      setStep(0);
      setSheetIndex(0);
      setProgress(0);
      setJob(null);
      setPasteOpen(false);
      setPasteText('');
      setOpen(true);
    };

    /**
     * Opening from the File menu lands on Print & PDF.
     *
     * There is nothing to merge when all you want is ten copies of the page on screen, so this path skips to
     * step 2 and pre-arms Repeat with one full sheet — the preview is ready to print the moment it appears.
     * The prop is the default for a bare mount; this event is how the *menu* asks for a different step, since
     * the menu cannot set a prop on a component it does not render.
     */
    const showAtPrint = () => {
      show();
      setUnique(false);
      fillOneSheet();
      setStep(1);
    };
    const onOpen = (event: Event) => {
      const requested = (event as CustomEvent<{ step?: number }>).detail?.step;
      if (requested === 2) showAtPrint();
      else show();
    };
    window.addEventListener('publisher:open-bulk-certificates', onOpen);
    return () => window.removeEventListener('publisher:open-bulk-certificates', onOpen);
    // `fillOneSheet` derives from `preset`; the listener is re-bound when that changes so it is never stale.
  }, [resetRows, fillOneSheet]);

  // Opened with `initialStep={2}`: same pre-armed state, once, on mount.
  useEffect(() => {
    if (initialStep !== 2) return;
    setUnique(false);
    fillOneSheet();
    setStep(1);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /* ── fields ↔ columns ──────────────────────────────────────────────────────────────── */

  /**
   * Add a column for this box.
   *
   * The ordinal is `max(existing ordinals) + 1`, not `length + 1`: remove field 1 of two and the next box must
   * be 3, or a certificate would end up with two boxes both labelled 2 — one in the heading row, one as a pill,
   * and neither telling you which is which.
   */
  const addField = (element: TextElement) => {
    setFields((old) => {
      if (old.some((field) => field.elementId === element.id)) return old;
      const next = nextOrdinal.current;
      nextOrdinal.current += 1;
      return [
        ...old,
        {
          id: element.id,
          elementId: element.id,
          label: labelForNew(element, next),
          sampleText: sampleFor(element),
        },
      ];
    });
    setRows((old) => old.map((row) => ({ ...row, values: [...row.values, ''] })));
  };

  /** Rename a column. The pill is editable so "Field 1" can become "Learner". */
  const renameField = (index: number, label: string) =>
    setFields((old) => old.map((field, i) => (i === index ? { ...field, label } : field)));

  /** Renaming to nothing is allowed while typing; the heading falls back to the ordinal. */
  const headingFor = (field: SelectedField, index: number) => field.label.trim() || `Field ${index + 1}`;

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

  /** The labels the `# Sequence` settings would produce right now — shown live as the preview. */
  const seqPreview = useMemo(
    () =>
      sequenceLabels({
        start: Number(seqStart),
        end: Number(seqEnd),
        prefix: seqPrefix,
        suffix: seqSuffix,
        pad: seqPad,
      }),
    [seqStart, seqEnd, seqPrefix, seqSuffix, seqPad]
  );

  /**
   * Write `# Sequence` into a column.
   *
   * Rows are created when the range is longer than the list and reused when it is shorter, and only the target
   * column is written — a name or date the user already typed in another column survives, which is the whole
   * point of numbering a list you have already pasted. Existing rows keep their tick; new rows arrive ticked.
   */
  const applySequence = () => {
    const labels = seqPreview;
    const column = Math.min(Math.max(0, seqColumn), Math.max(0, fields.length - 1));
    if (!labels.length || !fields.length) {
      setSeqOpen(false);
      return;
    }
    setRows((old) => {
      const count = Math.max(old.length, labels.length);
      const next: Row[] = [];
      for (let i = 0; i < count; i += 1) {
        const existing = old[i];
        if (existing) {
          const values = [...existing.values];
          while (values.length < fields.length) values.push('');
          values[column] = labels[i] ?? values[column] ?? '';
          next.push({ ...existing, values });
        } else {
          nextRowId.current += 1;
          next.push({
            id: `r${nextRowId.current}`,
            values: Array.from({ length: fields.length }, (_, c) => (c === column ? labels[i] ?? '' : '')),
            selected: true,
          });
        }
      }
      return next;
    });
    setActiveRow(0);
    setSeqOpen(false);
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
   * Only boxes the user *selected* are written to. Everything else keeps its authored words — including
   * "Republic of the Philippines", which a merge must never touch, and which the old guessed-default used to
   * replace with a recipient's name.
   *
   * A selected box takes its column's value: the whole box if it is plain text, or just the `{{tags}}` inside it
   * if it carries any. Its type is then fitted to the box with `fitTextToBox`, so a long name shrinks instead of
   * spilling — the same estimator the font tools use, measured against the box a person can see.
   *
   * `row === null` means "Template": the page comes back exactly as authored, braces and all.
   */
  const buildPage = useCallback(
    (row: Row | null): Page => {
      if (!row) return activePage;
      const columnOf = new Map(fields.map((field, index) => [field.elementId, index]));
      const elements = activePage.elements.map((element) => {
        if (element.type !== 'text' || element.locked) return { ...element };
        const column = columnOf.get(element.id);
        // Not one of the user's fields: leave it exactly as designed.
        if (column === undefined) return { ...element };

        const value = row.values[column] ?? '';
        const authored = element.text.match(PLACEHOLDER)
          ? element.text.replace(PLACEHOLDER, () => value)
          : value;
        // Fit inside the frame the user is pointing at. Never grows past the authored size; only shrinks.
        const fitted = fitTextToBox(
          authored,
          element.fontFamily,
          element.fontWeight,
          element.fontSize,
          Math.min(element.fontSize, 9),
          Math.max(8, element.width - element.padding * 2),
          Math.max(8, element.height - element.padding * 2),
          element.lineHeight,
          element.letterSpacing ?? 0
        ).fontSize;
        return { ...element, text: authored, fontSize: fitted, autoFit: element.autoFit };
      });
      return { ...activePage, id: `bulk-${activePage.id}`, elements };
    },
    [activePage, fields]
  );

  /* ── the sheet ─────────────────────────────────────────────────────────────────────── */

  const portrait = orientation === 'auto' ? autoPortrait(preset) : orientation === 'portrait';
  const { cols, rows: rowsPerSheet } = imposition(preset, portrait);
  const active = rows.filter((row) => row.selected);
  /**
   * How many sheets this job prints.
   *
   * In Merge mode it is one row per slot, so the sheet count falls out of the row count. In Repeat mode the
   * number of items is whatever the user asked for — `copies` — which is what lets the dialog print calling
   * cards or a run of flyers with no list at all.
   */
  const itemCount = unique ? active.length : clampCopies(copies);
  const sheets = unique ? Math.max(1, Math.ceil(active.length / preset)) : copiesToSheets(copies, preset);

  /**
   * `Skip to Print Copies →`: no list, just paper.
   *
   * Switches to Repeat so nothing is waiting on a recipient, arms exactly one full sheet, and lands on Step 2. It
   * is deliberately usable with zero fields — the preview shows the page as designed, which is what a run of
   * calling cards is.
   */
  const skipToCopies = useCallback(() => {
    setUnique(false);
    fillOneSheet();
    setStep(1);
  }, [fillOneSheet]);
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

      // Every number below comes from the engine, so the preview, Print and the PDF lay out identically.
      const config = {
        sheetWidth: sheet.width,
        sheetHeight: sheet.height,
        cols,
        rows: rowsPerSheet,
        padding: Math.round((margin / 96) * dpi),
        fitMode,
        cutLineStyle,
        pageWidth: activePage.width,
        pageHeight: activePage.height,
      };
      const slots = imposeSheetForPage(config);

      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, sheet.width, sheet.height);

      // Repeat mode prints the same page `copies` times, across as many sheets as that needs.
      const slotsThisSheet = unique ? preset : Math.min(preset, Math.max(0, itemCount - index * preset));
      for (let slot = 0; slot < slotsThisSheet; slot += 1) {
        if (cancelRef.current) break;
        const geometry = slots[slot];
        if (!geometry) continue;
        const recipient = unique ? index * preset + slot : 0;
        const row = unique ? active[recipient] : null;
        // An empty slot stays white: a half-filled last sheet should not print ghost cards. In Repeat mode there
        // is no row at all — the page prints exactly as designed, which is what `buildPage(null)` returns.
        if (unique && !row) continue;

        const page = buildPage(row);
        const master = resolveMasterElementsForPdf(project, page);
        // Tiles are rendered a touch above the sheet's own dpi so a name is never soft on paper.
        const scale = Math.max(1, Math.min(2.5, (geometry.inner.width * 1.6) / Math.max(1, activePage.width)));
        const tile = await renderPageModelToCanvas(page, scale, false, master);

        const { draw } = geometry;
        if (geometry.clipped) {
          // `fill` overhangs the padded cell by design; clip so no ink lands on the neighbouring certificate.
          ctx.save();
          ctx.beginPath();
          ctx.rect(geometry.inner.x, geometry.inner.y, geometry.inner.width, geometry.inner.height);
          ctx.clip();
          ctx.drawImage(tile, draw.x, draw.y, draw.width, draw.height);
          ctx.restore();
        } else {
          ctx.drawImage(tile, draw.x, draw.y, draw.width, draw.height);
        }
      }

      // Cut lines last and above the artwork: they are marks on the paper, and a card drawn after them would
      // cover the very line the guillotine follows.
      const filledSlots = unique
        ? slots.filter((_, slot) => Boolean(active[index * preset + slot]))
        : slots.slice(0, Math.max(0, itemCount - index * preset));
      const segments = cutLines(config, filledSlots);
      if (segments.length) {
        ctx.save();
        ctx.strokeStyle = CUT_LINE_COLOUR;
        ctx.setLineDash([...CUT_LINE_DASH]);
        ctx.lineWidth = Math.max(1, dpi / 200);
        ctx.beginPath();
        for (const segment of segments) {
          ctx.moveTo(segment.x1, segment.y1);
          ctx.lineTo(segment.x2, segment.y2);
        }
        ctx.stroke();
        ctx.restore();
      }

      return sheet;
    },
    [active, activePage.width, activePage.height, buildPage, cols, copies, cutLineStyle, fitMode, itemCount, margin, paperInches, portrait, preset, project, rowsPerSheet, unique]
  );

  /* ── live preview ──────────────────────────────────────────────────────────────────── */

  const renderKey = `${step}|${activeRow}|${sheetIndex}|${preset}|${paper}|${portrait}|${margin}|${fitMode}|${cutLineStyle}|${unique}|${copies}|${autoFit}|${active.length}|${fields.length}|${rows.map((row) => row.values.join('\u0001')).join('\u0002')}`;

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
  // Merge mode needs a field, a row, and no empty cell. Repeat mode prints the page as designed over and over,
  // so it needs none of that — that is the whole point of printing cards with no list.
  const ready = unique ? fields.length > 0 && active.length > 0 && !emptyCell : copies >= 1;

  /** "items" while merging a list, "copies" while repeating one design — never "certificates" now the tool is general. */
  const unit = unique ? 'item' : 'copy';
  const countLabel = `${itemCount} ${itemCount === 1 ? unit : `${unit === 'copy' ? 'copies' : 'items'}`}`;
  /** "50 copies → 5 sheets of 10-up", the live sentence the brief asks for beside the copies input. */
  const sheetWords = `${sheets} ${sheets === 1 ? 'sheet' : 'sheets'} of ${preset}-up`;

  const hint = unique
    ? !fields.length
      ? 'Click a text box on your design to make it a field.'
      : !active.length
        ? 'Every row is unticked — at least one has to print.'
        : emptyCell
          ? `Row ${active.indexOf(emptyCell) + 1} has an empty cell.`
          : `${countLabel} ready · ${sheets} ${sheets === 1 ? 'sheet' : 'sheets'} of ${preset}-up`
    : `${countLabel} · ${sheets} ${sheets === 1 ? 'sheet' : 'sheets'} of ${preset}-up`;

  /* ── exports ───────────────────────────────────────────────────────────────────────── */

  const guard = () => {
    if (!ready) {
      void notify.notice({
        tone: 'error',
        title: unique ? 'Not ready to print yet' : 'Nothing to print yet',
        message: hint,
      });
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
      void notify.error(
        'The PDF could not be saved',
        error instanceof Error ? error.message : 'Something went wrong while building the file. Try again.'
      );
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
        void notify.notice({
          tone: 'error',
          title: 'Your browser blocked the print window',
          message: 'Allow pop-ups for this site, then press Print again. Nothing you have entered is lost.',
        });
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
      void notify.error(
        'Printing failed',
        error instanceof Error ? error.message : 'Something went wrong while preparing the sheets. Try again.'
      );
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

  /**
   * Closing is deliberate now.
   *
   * The dimmed area behind the dialog used to close it, and the dialog is 90 % of the screen — so a click meant
   * to reach a cell that landed three pixels outside the card threw away a pasted list of two hundred names. The
   * backdrop no longer closes anything, Escape does not either, and the ✕ asks first when there is work to lose:
   * rows pasted in, fields chosen, or a print/PDF job mid-flight.
   */
  const requestClose = async () => {
    if (busy) {
      // A job in flight is not a question of data loss — it is mid-render. Say so rather than prompt.
      void notify.notice({
        tone: 'error',
        title: job === 'print' ? 'The sheets are still being prepared' : 'The PDF is still being built',
        message: 'Cancel the job first, then close.',
      });
      return;
    }
    if (rows.length > 0 || fields.length > 0) {
      const confirmed = await notify.confirm({
        tone: 'question',
        destructive: true,
        title: 'Close Merge & Print?',
        message: 'The list you pasted and the fields you chose will be cleared. Your sheet settings are kept.',
        confirmLabel: 'Close and clear',
        cancelLabel: 'Keep editing',
      });
      if (!confirmed) return;
    }
    setOpen(false);
  };

  if (!open) return null;

  /* ── geometry for the preview overlay ──────────────────────────────────────────────── */

  // Height as a multiple of width — the ratio a fitted box needs. This read `width / height` and was then
  // *multiplied* by it, so every portrait certificate previewed at 320 × 247 instead of 320 × 414: squashed,
  // and the overlays (which were positioned from `scale`) were squashed with it.
  const pageRatio = activePage.height / Math.max(1, activePage.width);
  const fitW = Math.max(0, stage.w - 24);
  const fitH = Math.max(0, stage.h - 24);
  const previewW = fitW && fitH ? Math.min(fitW, fitH / pageRatio) : 320;
  const previewH = previewW * pageRatio;

  const currentRow = activeRow >= 0 ? rows[activeRow] : undefined;
  const fieldIndex = new Map(fields.map((field, index) => [field.elementId, index]));

  /* ── the shell ─────────────────────────────────────────────────────────────────────── */

  return (
    <div
      // `inset-0` + `items-center` puts the card's centre in the middle and lets it grow past both edges. The
      // card is sized from the *visible* window instead: 1.5rem in from every side, so a 125 % scaled shell
      // (where the CSS viewport is only 0.8× the window) still leaves the header and footer reachable.
      className="fixed inset-0 z-[120] flex items-center justify-center bg-slate-900/45 p-3 backdrop-blur-sm sm:p-6"
      // Deliberately no close-on-click: this dialog covers the screen, and a click that overshoots the card is a
      // near-miss, not a decision to discard the data. Closing lives on the ✕ and the footer.
      data-bulk-backdrop="inert"
    >
      <div
        // Height is capped by the offset inset above rather than by `90vh`: nested inside a zoomed root, `vh`
        // measured the window while the card was laid out in the smaller CSS viewport, so the two disagreed by
        // exactly the scale factor and the footer fell off the bottom. `max-w` shrinks with the shell too.
        className="relative flex h-full max-h-[860px] w-full max-w-[1180px] flex-col overflow-hidden rounded-2xl border border-[#e5e9ee] bg-white shadow-2xl"
        onClick={(event) => event.stopPropagation()}
      >
        {/* ── header ─────────────────────────────────────────────────────────────────── */}
        <div className="flex h-[58px] shrink-0 items-center gap-3 border-b border-[#eef1f5] px-5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#efeafd] text-[#5c4bb8]">
            <FileSpreadsheet size={17} />
          </div>
          <div className="min-w-0">
            <h2 className="text-[13.5px] font-bold leading-tight text-[#161a22]">Merge &amp; Print</h2>
            {/* The subtitle is the step's own one-liner: what you are doing here, in the terms of the step. */}
            <p className="truncate text-[10.5px] leading-tight text-[#7b8794]">
              {step === 0
                ? 'Click any text on your design that changes per item, or skip straight to print copies.'
                : 'Choose your sheet layout, paper size, fit, and cut lines, then print or save PDF.'}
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
            <span className="text-[#5c4bb8]">{itemCount}</span> {unique ? 'items' : 'copies'}
            <span className="text-[#c3ccd6]">·</span>
            {sheets} {sheets === 1 ? 'sheet' : 'sheets'}
            <span className="text-[#c3ccd6]">·</span>
            {preset}-up
          </div>
          <button
            type="button"
            onClick={() => setGuideRequest((n) => n + 1)}
            className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-[#8a94a0] hover:bg-[#f4f6f9]"
            aria-label="Show the guide"
            title="How this tool works"
          >
            <HelpCircle size={15} />
          </button>
          <button
            type="button"
            onClick={() => {
              void requestClose();
            }}
            className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-[#8a94a0] hover:bg-[#f4f6f9]"
            aria-label="Close"
          >
            <X size={16} />
          </button>
        </div>

        <GuideGate guide={TOOL_GUIDES['merge-print']} open={open} reopenSignal={guideRequest} />

        {/* ── body ───────────────────────────────────────────────────────────────────── */}
        <div className="flex min-h-0 flex-1 flex-col md:flex-row">
          {step === 0 ? (
            <>
              {/* ── left: the data ───────────────────────────────────────────────────
                  Controls and data on the left, the live visual on the right — the same shape Step 2 has, so
                  the two steps read as one dialog rather than two screens that happen to share a header. */}
              <div className="flex min-h-0 flex-col border-b border-[#eef1f5] md:basis-[42%] md:border-b-0 md:border-r">
                <div className="flex shrink-0 items-center gap-2 border-b border-[#eef1f5] px-4 py-2">
                  <span className="text-[9.5px] font-bold uppercase tracking-[0.08em] text-[#9aa4b0]">
                    Data · {fields.length} {fields.length === 1 ? 'column' : 'columns'}
                  </span>
                  <div className="flex-1" />
                  <button
                    type="button"
                    onClick={() => setSeqOpen((open) => !open)}
                    aria-expanded={seqOpen}
                    title={
                      fields.length === 0
                        ? 'Select a text box on the preview first — the sequence needs a column to count into.'
                        : 'Fill a column with an automatic number series.'
                    }
                    className={`inline-flex h-7 cursor-pointer items-center gap-1 rounded-lg border px-2 text-[10.5px] font-bold ${
                      seqOpen
                        ? 'border-[#c9bdf3] bg-[#efeafd] text-[#4a3f9e]'
                        : 'border-[#dfe4ea] text-[#5b6673] hover:bg-[#f6f8fb]'
                    }`}
                  >
                    <Hash size={11} /> Sequence
                  </button>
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

                  {seqOpen && (
                    <div className={CARD}>
                      <Field
                        label="# Sequence"
                        hint="Numbers a column for you — tickets, raffle stubs, ID numbers. Other columns are left alone."
                      >
                        <select
                          value={fields.length ? Math.min(seqColumn, fields.length - 1) : 0}
                          onChange={(event) => setSeqColumn(Number(event.target.value))}
                          disabled={fields.length === 0}
                          aria-label="Sequence target field"
                          title={
                            fields.length === 0
                              ? 'Select a text box on the preview first — the sequence needs a column to count into.'
                              : 'Which column the numbers go into.'
                          }
                          className={`${FIELD} h-7 py-0 disabled:cursor-not-allowed disabled:bg-[#f4f6f9] disabled:text-[#9aa4b0]`}
                        >
                          {fields.length === 0 ? (
                            <option value={0}>No fields selected</option>
                          ) : (
                            fields.map((field, index) => (
                              <option key={field.id} value={index}>
                                {headingFor(field, index)}
                              </option>
                            ))
                          )}
                        </select>
                      </Field>

                      <div className="mt-2 grid grid-cols-2 gap-1.5">
                        <label className="block">
                          <span className="mb-0.5 block text-[9.5px] font-bold uppercase tracking-[0.05em] text-[#9aa4b0]">
                            Prefix
                          </span>
                          <input
                            value={seqPrefix}
                            onChange={(event) => setSeqPrefix(event.target.value)}
                            placeholder="TKT-"
                            className={`${FIELD} h-7 py-0 font-mono`}
                          />
                        </label>
                        <label className="block">
                          <span className="mb-0.5 block text-[9.5px] font-bold uppercase tracking-[0.05em] text-[#9aa4b0]">
                            Suffix
                          </span>
                          <input
                            value={seqSuffix}
                            onChange={(event) => setSeqSuffix(event.target.value)}
                            placeholder="optional"
                            className={`${FIELD} h-7 py-0 font-mono`}
                          />
                        </label>
                        <label className="block">
                          <span className="mb-0.5 block text-[9.5px] font-bold uppercase tracking-[0.05em] text-[#9aa4b0]">
                            Start
                          </span>
                          <input
                            type="number"
                            value={seqStart}
                            onChange={(event) => setSeqStart(event.target.value)}
                            className={`${FIELD} h-7 py-0`}
                          />
                        </label>
                        <label className="block">
                          <span className="mb-0.5 block text-[9.5px] font-bold uppercase tracking-[0.05em] text-[#9aa4b0]">
                            End
                          </span>
                          <input
                            type="number"
                            value={seqEnd}
                            onChange={(event) => setSeqEnd(event.target.value)}
                            className={`${FIELD} h-7 py-0`}
                          />
                        </label>
                      </div>

                      <div className="mt-1.5">
                        <span className="mb-0.5 block text-[9.5px] font-bold uppercase tracking-[0.05em] text-[#9aa4b0]">
                          Pad digits
                        </span>
                        <div className="flex gap-1">
                          {[
                            { value: 0, label: 'None' },
                            { value: 2, label: '2 (01)' },
                            { value: 3, label: '3 (001)' },
                            { value: 4, label: '4 (0001)' },
                          ].map((option) => (
                            <button
                              key={option.value}
                              type="button"
                              onClick={() => setSeqPad(option.value)}
                              className={`h-6 flex-1 cursor-pointer rounded-md text-[9.5px] font-bold ${
                                seqPad === option.value
                                  ? 'bg-[#5c4bb8] text-white'
                                  : 'border border-[#dfe4ea] text-[#5b6673] hover:bg-[#f6f8fb]'
                              }`}
                            >
                              {option.label}
                            </button>
                          ))}
                        </div>
                      </div>

                      <p className="mt-2 rounded-lg bg-[#f7f5ff] px-2 py-1.5 font-mono text-[9.5px] leading-relaxed text-[#4a3f9e]">
                        {seqPreview.length === 0
                          ? 'No numbers in that range.'
                          : seqPreview.length <= 3
                            ? `${seqPreview.join(', ')} (${seqPreview.length} ${seqPreview.length === 1 ? 'item' : 'items'})`
                            : `${seqPreview.slice(0, 2).join(', ')} … ${seqPreview[seqPreview.length - 1]} (${seqPreview.length} items)`}
                      </p>

                      <div className="mt-2 flex gap-1.5">
                        <button
                          type="button"
                          onClick={applySequence}
                          disabled={!seqPreview.length || fields.length === 0}
                          className="inline-flex h-7 flex-1 cursor-pointer items-center justify-center gap-1 rounded-lg bg-[#5c4bb8] px-2 text-[10.5px] font-bold text-white hover:bg-[#4c3d9e] disabled:cursor-not-allowed disabled:bg-[#c9c6d8]"
                        >
                          <Check size={11} /> Generate
                        </button>
                        <button
                          type="button"
                          onClick={() => setSeqOpen(false)}
                          className="h-7 cursor-pointer rounded-lg px-2 text-[10.5px] font-bold text-[#5b6673] hover:bg-[#f4f6f9]"
                        >
                          Cancel
                        </button>
                      </div>
                    </div>
                  )}

                  {fields.length === 0 ? (
                    <div className="rounded-xl border border-dashed border-[#d3c9f9] bg-[#faf9ff] p-5">
                      <p className="text-[11.5px] font-bold text-[#4a3f9e]">No fields yet</p>
                      <p className="mt-1 text-[10.5px] leading-relaxed text-[#7b8794]">
                        Click any text on your design
                        <ArrowRight size={10} className="mx-0.5 inline-block align-middle" />
                        to highlight the fields you want to bulk-fill (e.g., learner name, award, or date).
                      </p>
                      <p className="mt-2 text-[10px] leading-relaxed text-[#9aa4b0]">
                        Nothing else on the certificate is touched — the school's name on the header stays exactly
                        as designed.
                      </p>
                    </div>
                  ) : (
                    <>
                      {/* field chips, numbered to match the badges on the artwork. The authored words sit
                          underneath, so a column can always be traced back to the box it fills. */}
                      <div className="flex flex-wrap gap-1.5">
                        {fields.map((field, index) => (
                          <span
                            key={field.id}
                            className="inline-flex max-w-full items-center gap-1 rounded-full border border-[#d3c9f9] bg-[#efeafd] py-0.5 pl-1 pr-1 text-[10px] font-bold text-[#4a3f9e]"
                          >
                            <span className="flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-[#5c4bb8] text-[8.5px] text-white">
                              {index + 1}
                            </span>
                            <input
                              value={field.label}
                              onChange={(event) => renameField(index, event.target.value)}
                              aria-label={`Rename field ${index + 1}`}
                              title="Rename this column"
                              className="min-w-[36px] max-w-[92px] flex-1 rounded bg-transparent px-0.5 text-[10px] font-bold text-[#4a3f9e] focus:bg-white focus:outline-none focus:ring-1 focus:ring-[#8b7ce0]"
                              style={{ width: `${Math.max(4, field.label.length + 1)}ch` }}
                            />
                            <span
                              className="max-w-[112px] truncate text-[9.5px] font-medium text-[#8b7ce0]"
                              title={field.sampleText}
                            >
                              · {field.sampleText}
                            </span>
                            <button
                              type="button"
                              onClick={() => removeField(index)}
                              aria-label={`Remove field ${headingFor(field, index)}`}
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
                              {fields.map((field, index) => (
                                <th
                                  key={field.id}
                                  className="truncate px-1 py-1 text-left text-[9.5px] font-bold uppercase tracking-[0.05em] text-[#7b8794]"
                                >
                                  {headingFor(field, index)}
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
                                      aria-label={`Row ${rowIndex + 1}, ${headingFor(field, column)}`}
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

              {/* ── right: the real certificate ───────────────────────────────────── */}
              <div className="flex min-h-0 flex-col border-b border-[#eef1f5] bg-[#f7f9fb] md:basis-[58%] md:border-b-0">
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
                  {/* The tight, page-sized wrapper.
                      Overlays are positioned in **percentages of the page**, inside this box and nothing else.
                      They used to be pixels computed from the stage's fitted width, hung off a container that
                      also carried padding — so every target inherited the stage's letterbox and drifted off the
                      artwork. Percentages against the page cannot drift: whatever width this box ends up, 50 %
                      is the middle of the sheet. */}
                  <div
                    data-bulk-page="true"
                    className="relative shrink-0 overflow-hidden rounded-[3px] bg-white shadow-[0_3px_14px_rgba(21,35,45,0.14)]"
                    style={{ width: previewW, height: previewH }}
                  >
                    {pageUrl ? (
                      <img
                        src={pageUrl}
                        alt={`${activePage.name} preview`}
                        className="pointer-events-none absolute inset-0 h-full w-full select-none"
                        draggable={false}
                      />
                    ) : (
                      <div className="absolute inset-0 flex items-center justify-center text-[10px] text-[#b0b8c1]">
                        Rendering…
                      </div>
                    )}

                    {/* One overlay per editable text box, exactly on its authored frame. */}
                    {textBoxes.map((element) => {
                      const index = fieldIndex.get(element.id);
                      const on = index !== undefined;
                      const snippet = readable(element).slice(0, 46) || 'text';
                      return (
                        <button
                          key={element.id}
                          type="button"
                          data-field-overlay={element.id}
                          data-field-state={on ? 'selected' : 'idle'}
                          onClick={() => toggleField(element)}
                          title={on ? `${index + 1}. ${snippet} — click to remove` : `${snippet} — click to select`}
                          aria-pressed={on}
                          aria-label={on ? `Remove field: ${snippet}` : `Add field: ${snippet}`}
                          className={`group absolute transition ${
                            on
                              ? 'cursor-pointer border-2 border-[#5c4bb8] bg-[#5c4bb8]/12 shadow-[0_0_0_1px_rgba(255,255,255,0.9)]'
                              : 'cursor-pointer border border-dashed border-[rgba(99,102,241,0.35)] hover:border-2 hover:border-solid hover:border-[#6e56cf] hover:bg-[#6e56cf]/12'
                          }`}
                          style={{
                            // Exact percentages of the page: no stage arithmetic to get wrong.
                            left: `${(element.x / activePage.width) * 100}%`,
                            top: `${(element.y / activePage.height) * 100}%`,
                            width: `${(element.width / activePage.width) * 100}%`,
                            height: `${(element.height / activePage.height) * 100}%`,
                            transform: element.rotation ? `rotate(${element.rotation}deg)` : undefined,
                            transformOrigin: 'center center',
                          }}
                        >
                          {on && (
                            <span className="absolute -left-px -top-px flex h-[15px] min-w-[15px] items-center justify-center rounded-br-[3px] rounded-tl-[3px] bg-[#5c4bb8] px-[3px] text-[9px] font-bold leading-none text-white shadow-sm">
                              {index + 1}
                            </span>
                          )}
                          <span
                            className={`pointer-events-none absolute left-0 z-10 hidden whitespace-nowrap rounded bg-[#161a22] px-1.5 py-0.5 text-[9px] font-medium text-white shadow-sm group-hover:block ${
                              // Below the box when the box is near the top, so the tooltip is never clipped.
                              (element.y / activePage.height) * 100 < 6 ? 'top-full mt-1' : '-top-5'
                            }`}
                          >
                            {on ? `${index + 1} · click to remove` : 'Click to select'}
                          </span>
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
            </>
          ) : (
            <>
              {/* ── left: print settings ───────────────────────────────────────────── */}
              <div className="flex min-h-0 flex-col border-b border-[#eef1f5] md:basis-[34%] md:border-b-0 md:border-r">
                <div className="min-h-0 flex-1 space-y-3 overflow-y-auto p-4">
                  <Field label="Items per sheet">
                    <div className="grid grid-cols-2 gap-1">
                      {PRESETS.map((option) => (
                        <button
                          key={option.value}
                          type="button"
                          onClick={() => {
                            setPreset(option.value);
                            // 10-Up is a 2 × 5 card grid, so it is always portrait — landing on it while
                            // landscape is set would silently give five squat rows on a wide sheet.
                            if (option.value === 10) setOrientation('portrait');
                            // A 1-up sheet has no interior cut to make, so it defaults to no lines; going back
                            // to a multi-up sheet restores the equal cuts. A style chosen by hand still wins
                            // until the preset changes again.
                            setCutLineStyle(defaultCutLineStyle(option.value));
                          }}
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

                  <Field
                    label="Card fit"
                    hint={
                      fitMode === 'fit'
                        ? 'Whole certificate inside its slot — the rest of the slot stays white.'
                        : fitMode === 'fill'
                          ? 'Fills the slot and crops the overflow, so no white edge shows.'
                          : 'Stretches to the slot, ignoring the certificate’s proportions.'
                    }
                  >
                    <div className="grid grid-cols-3 gap-1">
                      {(['fit', 'fill', 'stretch'] as const).map((mode) => (
                        <button
                          key={mode}
                          type="button"
                          data-bulk-fit-mode={mode}
                          onClick={() => setFitMode(mode)}
                          aria-pressed={fitMode === mode}
                          className={chip(fitMode === mode)}
                        >
                          {FIT_MODE_LABEL[mode]}
                        </button>
                      ))}
                    </div>
                  </Field>

                  <Field
                    label="Cut lines"
                    hint={
                      cutLineStyle === 'sheet-dividers'
                        ? `Edge-to-edge broken lines at ${preset === 8 ? '1/8' : preset === 4 ? '1/4' : preset === 2 ? '1/2' : '1/1'} of the sheet.`
                        : cutLineStyle === 'card-boxes'
                          ? 'Dashed border around each individual certificate.'
                          : 'No guide marks — the sheet prints clean.'
                    }
                  >
                    <div className="grid grid-cols-3 gap-1">
                      {(
                        [
                          ['none', 'Off'],
                          ['sheet-dividers', 'Equal cuts'],
                          ['card-boxes', 'Card box'],
                        ] as const
                      ).map(([style, label]) => (
                        <button
                          key={style}
                          type="button"
                          data-bulk-cut-style={style}
                          onClick={() => setCutLineStyle(style)}
                          aria-pressed={cutLineStyle === style}
                          className={chip(cutLineStyle === style)}
                        >
                          {label}
                        </button>
                      ))}
                    </div>
                  </Field>

                  <div className="space-y-1.5">
                    <span className={LABEL}>Options</span>
                    {[
                      { checked: autoFit, set: setAutoFit, label: 'Auto-fit long text', hint: 'Shrinks a name that would overflow its box.' },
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
                        onClick={() => {
                          setUnique(false);
                          // The first time Repeat is chosen, arm a full sheet so the preview is printable.
                          if (unique) fillOneSheet();
                        }}
                        aria-pressed={!unique}
                        className={chip(!unique)}
                        title="The same design fills every slot — print a run of cards or flyers."
                      >
                        Repeat
                      </button>
                    </div>
                  </Field>

                  {/* COPIES: only meaningful when repeating, because a merge takes its count from the rows. */}
                  {!unique && (
                    <Field
                      label="Copies"
                      hint={`${itemCount} ${itemCount === 1 ? 'copy' : 'copies'} → ${sheets} ${
                        sheets === 1 ? 'sheet' : 'sheets'
                      } of ${preset}-up`}
                    >
                      <div className="flex items-center gap-1.5">
                        <input
                          type="number"
                          min={MIN_COPIES}
                          max={MAX_COPIES}
                          value={clampCopies(copies)}
                          onChange={(event) => setCopies(clampCopies(Number(event.target.value)))}
                          aria-label="Copies"
                          className={`${FIELD} h-7 w-16 py-0`}
                        />
                        <button
                          type="button"
                          onClick={fillOneSheet}
                          className="h-7 cursor-pointer rounded-lg border border-[#d3c9f9] bg-[#efeafd] px-2 text-[10.5px] font-bold text-[#4a3f9e] hover:bg-[#e5ddfb]"
                        >
                          Fill 1 sheet
                        </button>
                        <span className="text-[10px] font-medium text-[#7b8794]">
                          {sheetWords}
                        </span>
                      </div>
                    </Field>
                  )}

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
                    <span>{FIT_MODE_LABEL[fitMode]}</span>
                    <span className="text-[#c3ccd6]">·</span>
                    <span>{cutLineStyle === 'sheet-dividers' ? 'equal cuts' : cutLineStyle === 'card-boxes' ? 'card boxes' : 'no cut lines'}</span>
                    <span className="text-[#c3ccd6]">·</span>
                    <span>{margin === 0 ? 'no gap' : `${margin}px gap`}</span>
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
                {countLabel} · {sheets}{' '}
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
              <>
                {/* The escape hatch for "I do not have a list". Offered exactly when a merge is impossible —
                    no columns, or columns but no filled rows — so it never competes with a working Next. */}
                {(fields.length === 0 || filledRows.length === 0) && (
                  <button
                    type="button"
                    onClick={skipToCopies}
                    className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-lg border border-[#dfe4ea] px-3 text-[11.5px] font-bold text-[#5b6673] hover:bg-[#f6f8fb]"
                  >
                    Skip to Print Copies <ArrowRight size={12} />
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setStep(1)}
                  disabled={!ready}
                  className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-lg bg-[#5c4bb8] px-4 text-[11.5px] font-bold text-white shadow-sm hover:bg-[#4c3d9e] disabled:cursor-not-allowed disabled:opacity-50"
                >
                  Next: Print Options <ArrowRight size={12} />
                </button>
              </>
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
