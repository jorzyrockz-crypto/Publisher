import React, { useState } from 'react';
import {
  AlignCenter,
  AlignHorizontalDistributeCenter,
  AlignHorizontalJustifyCenter,
  AlignLeft,
  AlignRight,
  AlignVerticalDistributeCenter,
  AlignVerticalJustifyCenter,
  ArrowDown,
  ArrowDownToLine,
  ArrowUp,
  ArrowUpToLine,
  Blend,
  BookOpen,
  BringToFront,
  ChevronRight,
  Combine,
  Copy,
  Eye,
  EyeOff,
  File,
  Files,
  Grid,
  Group as GroupIcon,
  LayoutDashboard,
  Lock,
  Magnet,
  Palette,
  RotateCw,
  Ruler,
  Scissors,
  SendToBack,
  SlidersHorizontal,
  Spline,
  SquareDashed,
  Trash2,
  Type,
  Ungroup,
  Unlock,
} from 'lucide-react';
import { usePublisher } from '../../context/PublisherContext';
import { ModernSelect } from '../common/ModernSelect';
import { PAGE_SIZES } from '../../constants/pageSizes';
import { resizeTextBox } from '../../utils/textResize';
import { isStickerImage } from '../../utils/stickerStyle';
import type {
  ImageElement,
  PublisherElement,
  QRElement,
  ShapeElement,
  TableElement,
  TextElement,
} from '../../types/publisher';
// The kind-specific panels are the *second* half of the drawer: nothing here is needed to paint the first
// screen, and only one of them is ever on at a time. Lazy keeps them out of the startup bundle — the entry
// module has a budget and had crept past it once these landed eagerly.
const PicturePanel = React.lazy(() =>
  import('./PicturePanel').then((m) => ({ default: m.PicturePanel }))
);
const TypographyPanel = React.lazy(() =>
  import('./TypographyPanel').then((m) => ({ default: m.TypographyPanel }))
);
const TextEffectsPanel = React.lazy(() =>
  import('./TextEffectsPanel').then((m) => ({ default: m.TextEffectsPanel }))
);
const TablePanel = React.lazy(() => import('./TablePanel').then((m) => ({ default: m.TablePanel })));
const QrPanel = React.lazy(() => import('./QrPanel').then((m) => ({ default: m.QrPanel })));
const ShapePanel = React.lazy(() => import('./ShapePanel').then((m) => ({ default: m.ShapePanel })));
const PagePatternCard = React.lazy(() =>
  import('./PagePatternCard').then((m) => ({ default: m.PagePatternCard }))
);
const StickerPanel = React.lazy(() => import('./StickerPanel').then((m) => ({ default: m.StickerPanel })));
const BatchPicturePanel = React.lazy(() =>
  import('./BatchPicturePanel').then((m) => ({ default: m.BatchPicturePanel }))
);
const BatchArrangePanel = React.lazy(() =>
  import('./BatchArrangePanel').then((m) => ({ default: m.BatchArrangePanel }))
);
import type { ShapeColourRole, TextColourRole } from '../../types/colourControl';

/**
 * The drawer's own id. The rail's scroll container scrolls this into view when a nested panel or a newly
 * selected type appends something below the fold — without the id that lookup silently found nothing.
 */
export const EDIT_PANEL_ID = 'sp-edit-panel';

import { DRAWER_CARD } from '../../constants/drawerStyles';

const GROUP_LABEL = 'text-[10.5px] font-bold uppercase tracking-[0.09em] text-[#6a7682]';
const pill = (active: boolean) =>
  `h-7 px-2 rounded-[7px] border text-[11px] font-semibold transition cursor-pointer ${
    active
      ? 'bg-[#efeafd] border-[#d3c9f9] text-[#5c4bb8]'
      : 'bg-white border-[#e5e9ee] text-[#4a5661] hover:bg-[#f4f2ff] hover:text-[#5c4bb8]'
  }`;
const iconBtn =
  'w-8 h-8 rounded-[8px] flex items-center justify-center text-[#4a5661] hover:text-[#5c4bb8] hover:bg-white border border-transparent hover:border-[#e5e9ee] transition cursor-pointer active:scale-95';

/**
 * A number you can see, type and nudge.
 *
 * Committed on Enter or blur rather than on every keystroke: typing "12" would otherwise move the
 * element to 1 first, and every document edit is an undo step. The arrows step the value and commit at
 * once, which is the whole point of having them on a numeric field.
 */
const NumberField: React.FC<{
  label: string;
  value: number;
  min?: number;
  max?: number;
  suffix?: string;
  title?: string;
  onCommit: (value: number) => void;
}> = ({ label, value, min = -100000, max = 100000, suffix, title, onCommit }) => {
  const [draft, setDraft] = useState<string | null>(null);
  const commit = (raw: string) => {
    const parsed = Number.parseFloat(raw);
    if (Number.isFinite(parsed)) {
      onCommit(Math.max(min, Math.min(max, Math.round(parsed * 10) / 10)));
    }
    setDraft(null);
  };
  return (
    <label className="flex items-center gap-1 min-w-0" title={title ?? label}>
      <span className="text-[10px] font-semibold uppercase tracking-wide text-[#9aa4af] w-3 flex-shrink-0">
        {label}
      </span>
      <input
        type="text"
        inputMode="decimal"
        value={draft ?? String(Math.round(value * 10) / 10)}
        onChange={(e) => setDraft(e.target.value)}
        onFocus={(e) => e.currentTarget.select()}
        onBlur={(e) => commit(e.currentTarget.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter') {
            e.preventDefault();
            commit(e.currentTarget.value);
            e.currentTarget.blur();
          } else if (e.key === 'Escape') {
            setDraft(null);
            e.currentTarget.blur();
          } else if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
            e.preventDefault();
            const next = value + (e.key === 'ArrowUp' ? 1 : -1) * (e.shiftKey ? 10 : 1);
            onCommit(Math.max(min, Math.min(max, next)));
            setDraft(null);
          }
        }}
        aria-label={label}
        className="w-full min-w-0 h-7 px-1.5 rounded-[7px] border border-[#e5e9ee] bg-white text-[11.5px] font-semibold text-[#161a22] text-center outline-none focus:ring-2 focus:ring-[#6e56cf]/25 tabular-nums"
      />
      {suffix && <span className="text-[9.5px] text-[#9aa4af] flex-shrink-0">{suffix}</span>}
    </label>
  );
};

const Group: React.FC<{ title: string; children: React.ReactNode; hint?: string }> = ({
  title,
  children,
  hint,
}) => (
  <div className="space-y-1.5">
    <p className={GROUP_LABEL}>{title}</p>
    <div className={DRAWER_CARD}>{children}</div>
    {hint && <p className="text-[10px] leading-snug text-[#9aa4af]">{hint}</p>}
  </div>
);

/**
 * Edit — the drawer that follows the selection.
 *
 * Every other tab on the rail is about a *source*: Text, My media, Stock, Visuals, Tools, Collage, Brand,
 * Pages. This one is about the thing you are working on, and it changes to match, the way the contextual
 * bar does:
 *
 *   · **nothing selected → Page** — geometry, master page, guides and grid, the view;
 *   · **one thing selected → Selection** — lock and hide, then the editing that belongs to that kind of
 *     thing first (the type navigation and the kind's own panel lead: customization is why the drawer
 *     opened), then colour, then position and size as numbers, arrange and align to the page;
 *   · **several → Arrange** — align, distribute, group, and boolean ops when they are all shapes.
 *
 * The old drawer was called "Page & Design" and held page geometry, a view switch and two buttons that
 * were really links across the screen to the Inspector: nothing in it was about editing. The nested panels
 * (typography, word-art fill, collage layouts) already open *here*, through `textControlSection` and its
 * collage twin, so this is where editing was already happening.
 *
 * `docs/edit-panel.md`.
 */
export const DesignerEditPanel: React.FC = () => {
  const {
    project,
    activePage,
    selectedElementIds,
    toolMode,
    setToolMode,
    viewMode,
    setViewMode,
    rulerVisible,
    setRulerVisible,
    gridVisible,
    setGridVisible,
    snapToGuides,
    setSnapToGuides,
    snapToGrid,
    setSnapToGrid,
    setPageSize,
    setPageOrientation,
    setPageMargins,
    openColourControl,
    updateElement,
    updateElementsBatch,
    alignSelected,
    distributeSelected,
    bringToFront,
    bringForward,
    sendBackward,
    sendToBack,
    toggleElementLock,
    toggleElementVisibility,
    duplicateSelectedElements,
    deleteSelectedElements,
    groupSelected,
    ungroupSelected,
    mergeSelectedShapes,
    setRightPanelTab,
    setIsRightPanelOpen,
    masterPages,
    activeMasterId,
    selectMasterPage,
    isEditingMaster,
    setIsEditingMaster,
    toggleMasterPageVisibility,
    openTextControl,
    textControlSection,
  } = usePublisher();

  const selected: PublisherElement[] = activePage.elements.filter((el) =>
    selectedElementIds.includes(el.id)
  );
  const mode: 'page' | 'selection' | 'arrange' =
    selected.length === 0 ? 'page' : selected.length === 1 ? 'selection' : 'arrange';

  const openAdvanced = () => {
    setRightPanelTab('inspector');
    setIsRightPanelOpen(true);
  };

  const margins = activePage.margins ?? { top: 48, right: 48, bottom: 48, left: 48 };

  /* ── Page ─────────────────────────────────────────────────────────────────────────────── */
  const pageSection = (
    <>
      <Group title="Page">
        <div className="space-y-2">
          <div className="flex items-center gap-1.5">
            <div className="flex-1 min-w-0">
              <ModernSelect
                ariaLabel="Page size"
                value={project.pageSizeName}
                onChange={(value) => setPageSize(value)}
                options={PAGE_SIZES.map((size) => ({
                  value: size.name,
                  label: size.displayName,
                }))}
              />
            </div>
            <button
              type="button"
              onClick={() =>
                setPageOrientation(activePage.orientation === 'portrait' ? 'landscape' : 'portrait')
              }
              className="flex items-center gap-1 h-7 px-2 rounded-[7px] border border-[#e5e9ee] bg-white hover:bg-[#f4f2ff] text-[11px] font-medium text-[#4a5661] hover:text-[#5c4bb8] transition cursor-pointer"
              title="Toggle orientation"
            >
              <RotateCw size={11} />
              {activePage.orientation === 'portrait' ? 'Portrait' : 'Landscape'}
            </button>
          </div>

          <div>
            <span className="text-[11px] text-[#4a5661]">Margins</span>
            <div className="mt-1 grid grid-cols-4 gap-1">
              {(
                [
                  { label: 'Norm', value: 48, hint: 'Normal (0.5")' },
                  { label: 'Narrow', value: 24, hint: 'Narrow (0.25")' },
                  { label: 'Wide', value: 96, hint: 'Wide (1.0")' },
                  { label: 'None', value: 0, hint: 'No margins (0")' },
                ] as const
              ).map((option) => {
                const active =
                  margins.top === option.value &&
                  margins.right === option.value &&
                  margins.bottom === option.value &&
                  margins.left === option.value;
                return (
                  <button
                    key={option.label}
                    type="button"
                    onClick={() =>
                      setPageMargins({
                        top: option.value,
                        right: option.value,
                        bottom: option.value,
                        left: option.value,
                      })
                    }
                    title={option.hint}
                    className={`h-6 rounded-[6px] text-[9.5px] font-semibold transition cursor-pointer ${pill(active)}`}
                  >
                    {option.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex items-center justify-between">
            <span className="text-[11px] text-[#4a5661]">Page fill</span>
            {/* A swatch that opens the Smart Colour panel: the same palette the rest of the app uses,
                with room to see it. The colour still lands on the page in one tap. */}
            <button
              type="button"
              onClick={() => openColourControl({ kind: 'page-fill', label: 'Page fill' })}
              title="Page fill — smart colours"
              aria-label="Page fill colour"
              className="w-8 h-6 rounded-[6px] border border-[#e5e9ee] cursor-pointer"
              style={
                activePage.backgroundGradient
                  ? {
                      background: `linear-gradient(${activePage.backgroundGradient.angle ?? 135}deg, ${activePage.backgroundGradient.color1}, ${activePage.backgroundGradient.color2})`,
                    }
                  : { backgroundColor: activePage.backgroundColor || '#ffffff' }
              }
            />
          </div>
        </div>
      </Group>

      {/* A pattern is the page fill, textured — so it sits directly under it, not four groups further down. */}
      <React.Suspense fallback={null}>
        <PagePatternCard />
      </React.Suspense>

      <Group
        title="Master page"
        hint="Master elements sit behind every page that uses them; select the master to edit it on the canvas."
      >
        <div className="space-y-2">
          <div className="flex items-center gap-1.5">
            <div className="flex-1 min-w-0">
              <ModernSelect
                ariaLabel="Master page"
                value={activeMasterId}
                onChange={(value) => selectMasterPage(value)}
                options={masterPages.map((master) => ({
                  value: master.id,
                  label: master.name,
                }))}
              />
            </div>
            <button
              type="button"
              onClick={() => setIsEditingMaster(!isEditingMaster)}
              aria-pressed={isEditingMaster}
              className={`h-7 px-2 rounded-[7px] border text-[11px] font-semibold transition cursor-pointer ${
                isEditingMaster
                  ? 'bg-[#efeafd] border-[#d3c9f9] text-[#5c4bb8]'
                  : 'bg-white border-[#e5e9ee] text-[#4a5661] hover:text-[#5c4bb8]'
              }`}
              title={isEditingMaster ? 'Back to the page' : 'Edit the master on the canvas'}
            >
              {isEditingMaster ? 'Editing' : 'Edit'}
            </button>
          </div>
          <button
            type="button"
            onClick={toggleMasterPageVisibility}
            className="w-full h-7 rounded-[7px] border border-[#e5e9ee] bg-white hover:bg-[#f4f2ff] text-[11px] font-medium text-[#4a5661] hover:text-[#5c4bb8] transition cursor-pointer"
            title="Show or hide the master on every page"
          >
            {project.masterPage?.showOnAllPages === false ? 'Show on every page' : 'Hide from every page'}
          </button>
        </div>
      </Group>

      <Group title="Guides & grid">
        <div className="grid grid-cols-3 gap-1">
          <button
            type="button"
            onClick={() => setRulerVisible(!rulerVisible)}
            className={`${pill(rulerVisible)} flex items-center justify-center gap-1`}
            title="Rulers"
          >
            <Ruler size={11} /> Rulers
          </button>
          <button
            type="button"
            onClick={() => setGridVisible(!gridVisible)}
            className={`${pill(gridVisible)} flex items-center justify-center gap-1`}
            title="Grid"
          >
            <Grid size={11} /> Grid
          </button>
          <button
            type="button"
            onClick={() => {
              // Both on → both off; otherwise both on. The old condition was `!(a || b)`, so with guides-snap
              // off and grid-snap on the button read as "on" and one click turned *both* off.
              const next = !(snapToGuides && snapToGrid);
              setSnapToGuides(next);
              setSnapToGrid(next);
            }}
            className={`${pill(snapToGuides && snapToGrid)} flex items-center justify-center gap-1`}
            title={
              snapToGuides && snapToGrid
                ? 'Snap: guides and grid — click to turn both off'
                : snapToGuides
                  ? 'Snap: guides only — click to add the grid'
                  : snapToGrid
                    ? 'Snap: grid only — click to add guides'
                    : 'Snap: off — click to turn guides and grid on'
            }
            aria-pressed={snapToGuides && snapToGrid}
          >
            <Magnet size={11} /> Snap
          </button>
        </div>
        <div className="grid grid-cols-2 gap-1">
          <button
            type="button"
            onClick={() => setToolMode('select')}
            className={`${pill(toolMode === 'select')} flex items-center justify-center gap-1`}
            title="Select tool (V)"
          >
            <SquareDashed size={11} /> Select
          </button>
          <button
            type="button"
            onClick={() => setToolMode('pan')}
            className={`${pill(toolMode === 'pan')} flex items-center justify-center gap-1`}
            title="Hand tool (H, or hold Space)"
          >
            <LayoutDashboard size={11} /> Pan
          </button>
        </div>
      </Group>

      <Group title="View">
        <div className="grid grid-cols-4 gap-1">
          {(
            [
              { mode: 'artboard' as const, label: 'Freeform — every page on one pasteboard', Icon: LayoutDashboard },
              { mode: 'single' as const, label: 'Single page', Icon: File },
              { mode: 'continuous' as const, label: 'Continuous scroll', Icon: Files },
              { mode: 'spread' as const, label: 'Two-page spread', Icon: BookOpen },
            ] as const
          ).map(({ mode: view, label, Icon }) => (
            <button
              key={view}
              type="button"
              onClick={() => setViewMode(view)}
              className={`${pill(viewMode === view)} flex items-center justify-center h-7`}
              title={label}
              aria-label={label}
            >
              <Icon size={12} />
            </button>
          ))}
        </div>
      </Group>
    </>
  );

  /* ── One element ──────────────────────────────────────────────────────────────────────── */
  const primary = selected[0];
  const isText = primary?.type === 'text';
  const isWordArt = isText && Boolean((primary as TextElement).isWordArt);
  const locked = Boolean(primary?.locked);
  const hidden = primary?.visible === false;

  const patchPrimary = (patch: Partial<PublisherElement>) => {
    if (!primary) return;
    updateElement(primary.id, patch);
  };

  /**
   * Moving and sizing are different verbs.
   *
   * A move is two numbers and nothing else. A *width* on a text box is not a number either — it is a new
   * measure, so the words rewarp and the frame follows where they land (`resizeTextBox`, the same
   * arithmetic the side handles use). Setting a height stays literal: the user is choosing the frame, and
   * the document's growth pass will still refuse to clip the words inside it.
   */
  const move = (patch: { x?: number; y?: number }) => {
    if (!primary) return;
    patchPrimary(patch);
  };
  const setWidth = (width: number) => {
    if (!primary) return;
    const next = Math.max(8, width);
    if (primary.type === 'text') {
      updateElement(primary.id, resizeTextBox(primary as TextElement, {
        x: primary.x,
        y: primary.y,
        width: next,
        height: primary.height,
      }) as Partial<PublisherElement>);
      return;
    }
    patchPrimary({ width: next });
  };
  const setHeight = (height: number) => {
    if (!primary) return;
    patchPrimary({ height: Math.max(8, height) });
  };

  /**
   * The picture in hand, if the selection is exactly one picture. `PicturePanel` owns everything about it, so
   * this file stays about *where* the panel is rather than what is in it — the same split the colour panel
   * uses. A sticker is an image element too, and `StickerPanel` owns *it*: the two are told apart by
   * `isStickerImage`, the renderers' own test, so an image painted as a sticker is never handed the Picture
   * panel — whose frame and outline controls do nothing to one.
   */
  const image = primary?.type === 'image' ? (primary as ImageElement) : null;
  const picture = image && !isStickerImage(image) ? image : null;
  const sticker = image && isStickerImage(image) ? image : null;
  /** A table and a QR have no other home: the drawer is the only place they can be edited. */
  const table = primary?.type === 'table' ? (primary as TableElement) : null;
  /**
   * Every text box, a WordArt headline included. Effects, curve and frame go here — the Inspector's Effects tab
   * did, and a headline can wear an outline or sit in a coloured box like any other text (the panel drops its
   * own Curve card for a headline, which has a Curve section of its own). The typography stack mounts from the
   * same selection: `TypographyPanel` gates off the cards a preset's paint would override (Style, Fill, Weight),
   * so one panel serves both kinds of text and the five WordArt sections stay the paint's home.
   */
  const textBox = primary?.type === 'text' ? (primary as TextElement) : null;
  const qr = primary?.type === 'qr' ? (primary as QRElement) : null;
  /**
   * The shape in hand. `ShapePanel` owns all of it — geometry, paint, outline, shadow and glow, label, and the
   * diagram step — and it is the only place a shape is formatted: the Inspector's shape card is deleted, and
   * the canvas bar's Effects button opens this panel on its Effects card.
   */
  const shape = primary?.type === 'shape' ? (primary as ShapeElement) : null;

  /**
   * What is selected: its name, lock and hide. First, because everything below is about *it*.
   */
  const selectionIdentity = primary && (
    <Group title={primary.type === 'image' ? (sticker ? 'Sticker selected' : 'Picture selected') : primary.type === 'text' ? 'Text selected' : `${primary.type.charAt(0).toUpperCase() + primary.type.slice(1)} selected`}>
        <div className="flex items-center justify-between gap-1.5">
          <span className="text-[11.5px] font-semibold text-[#161a22] truncate">
            {primary.type === 'text'
              ? (primary as TextElement).text.trim().slice(0, 22) || 'Text box'
              : primary.type.charAt(0).toUpperCase() + primary.type.slice(1)}
          </span>
          <div className="flex items-center gap-0.5 flex-shrink-0">
            <button
              type="button"
              onClick={() => toggleElementLock(primary.id)}
              className={iconBtn}
              title={locked ? 'Unlock' : 'Lock — stop it moving by accident'}
              aria-pressed={locked}
            >
              {locked ? <Lock size={13} className="text-[#5c4bb8]" /> : <Unlock size={13} />}
            </button>
            <button
              type="button"
              onClick={() => toggleElementVisibility(primary.id)}
              className={iconBtn}
              title={hidden ? 'Show' : 'Hide'}
              aria-pressed={hidden}
            >
              {hidden ? <EyeOff size={13} className="text-[#5c4bb8]" /> : <Eye size={13} />}
            </button>
          </div>
        </div>
    </Group>
  );

  const selectionSection = primary && (
    <>
      {/* Colour for the thing in hand. Shapes used to mean opening the right-hand Inspector; this is
          the same palette, in the drawer, one button per role the element actually has. */}
      {(isText || primary?.type === 'shape') && (
        <Group
          title="Colour"
          hint="Document-aware suggestions, recent colours and an eyedropper."
        >
          <div className="grid grid-cols-2 gap-1">
            {[
              { id: 'fill', label: isText ? 'Text' : 'Fill', swatch: (primary as unknown as Record<string, string>)?.[isText ? 'color' : 'fillColor'] },
              {
                id: isText ? 'highlight' : 'stroke',
                label: isText ? 'Highlight' : 'Frame',
                swatch: (primary as unknown as Record<string, string>)?.[isText ? 'backgroundColor' : 'strokeColor'],
              },
              ...(isText && !isWordArt
                ? [{ id: 'stroke', label: 'Stroke', swatch: (primary as unknown as Record<string, string>)?.textStrokeColor }]
                : []),
            ].map((option) => (
              <button
                key={option.id}
                type="button"
                onClick={() => {
                  if (!primary) return;
                  const label = `${option.label} colour`;
                  openColourControl(
                    isText
                      ? { kind: 'text', elementId: primary.id, role: option.id as TextColourRole, label }
                      : { kind: 'shape', elementId: primary.id, role: option.id as ShapeColourRole, label }
                  );
                }}
                className={`${pill(false)} flex items-center justify-center gap-1.5`}
                title={`${option.label} colour — smart colours`}
              >
                <span
                  className="w-3 h-3 rounded-full border border-black/15 flex-shrink-0"
                  style={{ backgroundColor: option.swatch || '#ffffff' }}
                />
                {option.label}
              </button>
            ))}
          </div>
        </Group>
      )}

      <Group title="Position & size">
        <div className="grid grid-cols-2 gap-1.5">
          <NumberField label="X" value={primary.x} suffix="px" onCommit={(x) => move({ x })} />
          <NumberField label="Y" value={primary.y} suffix="px" onCommit={(y) => move({ y })} />
          <NumberField
            label="W"
            value={primary.width}
            min={8}
            suffix="px"
            onCommit={(width) => setWidth(width)}
          />
          <NumberField
            label="H"
            value={primary.height}
            min={8}
            suffix="px"
            onCommit={(height) => setHeight(height)}
          />
        </div>
        <div className="grid grid-cols-2 gap-1.5">
          <NumberField
            label="∠"
            value={primary.rotation || 0}
            min={-360}
            max={360}
            suffix="°"
            title="Rotation"
            onCommit={(rotation) => patchPrimary({ rotation })}
          />
          <label className="flex items-center gap-1 min-w-0" title="Opacity">
            <span className="text-[10px] font-semibold uppercase tracking-wide text-[#9aa4af] w-3 flex-shrink-0">
              %
            </span>
            <input
              type="range"
              min={0}
              max={100}
              step={5}
              value={Math.round((primary.opacity ?? 1) * 100)}
              onChange={(e) => patchPrimary({ opacity: Number(e.target.value) / 100 })}
              aria-label="Opacity"
              className="w-full accent-[#6e56cf] cursor-pointer"
            />
          </label>
        </div>
        {/* Blend mode: the one property of the old geometry block that had no home on the left. The bar
            cannot carry it (it is not a per-bar verb like bold), and the Inspector copy goes with the
            block this replaces — one control, one place. */}
        <label className="flex items-center gap-2" title="Blend mode">
          <span className="text-[10px] font-semibold uppercase tracking-wide text-[#9aa4af] w-10 flex-shrink-0">
            Blend
          </span>
          <div className="flex-1 min-w-0">
            <ModernSelect
              ariaLabel="Blend mode"
              value={primary.blendMode || 'normal'}
              onChange={(value) =>
                patchPrimary({
                  blendMode: value as NonNullable<PublisherElement['blendMode']>,
                })
              }
              options={[
                { value: 'normal', label: 'Normal' },
                { value: 'multiply', label: 'Multiply' },
                { value: 'screen', label: 'Screen' },
                { value: 'overlay', label: 'Overlay' },
                { value: 'darken', label: 'Darken' },
                { value: 'lighten', label: 'Lighten' },
                { value: 'soft-light', label: 'Soft Light' },
                { value: 'hard-light', label: 'Hard Light' },
                { value: 'color-dodge', label: 'Color Dodge' },
                { value: 'difference', label: 'Difference' },
              ]}
            />
          </div>
        </label>
        {/* A clip set by the batch tools needs somewhere to be undone for one element: a shape undoes it
            in ShapePanel and a picture in PicturePanel, so this row is for the rest. */}
        {primary.clipPathD && primary.type !== 'shape' && (primary.type !== 'image' || Boolean(sticker)) && (
          <div className="flex items-center justify-between rounded-[9px] border border-[#d3c9f9] bg-[#efeafd] px-2 py-1.5">
            <span className="flex items-center gap-1 text-[10px] font-semibold text-[#5c4bb8]">
              <Scissors size={11} /> Clipped to a shape
            </span>
            <button
              type="button"
              onClick={() =>
                patchPrimary({
                  clipPathD: undefined,
                  clipBaseWidth: undefined,
                  clipBaseHeight: undefined,
                })
              }
              className="text-[10px] font-bold text-[#5c4bb8] hover:text-[#b42318]"
            >
              Remove
            </button>
          </div>
        )}
      </Group>

      <Group title="Arrange">
        <div className="grid grid-cols-4 gap-1">
          {(
            [
              { label: 'Bring to front', Icon: BringToFront, run: bringToFront },
              { label: 'Bring forward', Icon: ArrowUp, run: bringForward },
              { label: 'Send backward', Icon: ArrowDown, run: sendBackward },
              { label: 'Send to back', Icon: SendToBack, run: sendToBack },
            ] as const
          ).map(({ label, Icon, run }) => (
            <button
              key={label}
              type="button"
              onClick={run}
              className={`${pill(false)} flex items-center justify-center h-7`}
              title={label}
              aria-label={label}
            >
              <Icon size={12} />
            </button>
          ))}
        </div>
        <div className="grid grid-cols-2 gap-1">
          <button
            type="button"
            onClick={duplicateSelectedElements}
            className={`${pill(false)} flex items-center justify-center gap-1`}
            title="Duplicate (Ctrl+D)"
          >
            <Copy size={11} /> Duplicate
          </button>
          <button
            type="button"
            onClick={deleteSelectedElements}
            className="h-7 px-2 rounded-[7px] border border-[#f3c6c6] bg-white text-[11px] font-semibold text-[#b42318] hover:bg-[#ffe4e7] transition cursor-pointer flex items-center justify-center gap-1"
            title="Delete"
          >
            <Trash2 size={11} /> Delete
          </button>
        </div>
      </Group>

      <Group title="Align to page" hint="Left and right use the margins; centre uses the page.">
        <div className="grid grid-cols-3 gap-1">
          {(
            [
              { label: 'Align left', Icon: AlignLeft, run: () => alignSelected('left') },
              { label: 'Centre horizontally', Icon: AlignCenter, run: () => alignSelected('center') },
              { label: 'Align right', Icon: AlignRight, run: () => alignSelected('right') },
              { label: 'Align top', Icon: ArrowUpToLine, run: () => alignSelected('top') },
              { label: 'Centre vertically', Icon: AlignVerticalJustifyCenter, run: () => alignSelected('middle') },
              { label: 'Align bottom', Icon: ArrowDownToLine, run: () => alignSelected('bottom') },
            ] as const
          ).map(({ label, Icon, run }) => (
            <button
              key={label}
              type="button"
              onClick={run}
              className={`${pill(false)} flex items-center justify-center h-7`}
              title={label}
              aria-label={label}
            >
              <Icon size={12} />
            </button>
          ))}
        </div>
      </Group>


    </>
  );

  /**
   * The type navigation: Font / Letters / Colour / Text Box — and a headline's own four sections.
   */
  const selectionNav = primary && (
    (isText || isWordArt) && (
      <Group title={isWordArt ? 'WordArt' : 'Typography'}>
        <div className="grid grid-cols-2 gap-1">
          <button
            type="button"
            onClick={() => openTextControl('type')}
            className={`${pill(textControlSection === 'type')} flex items-center justify-center gap-1`}
            title="Fonts for this box"
          >
            <Type size={11} /> Font
          </button>
          <button
            type="button"
            onClick={() => openTextControl('letters')}
            className={`${pill(textControlSection === 'letters')} flex items-center justify-center gap-1`}
            title="Weight, size, leading and tracking"
          >
            <Type size={11} /> Letters
          </button>
          <button
            type="button"
            onClick={() => openTextControl('colour')}
            className={`${pill(textControlSection === 'colour')} flex items-center justify-center gap-1`}
            title="Text colour"
          >
            <Palette size={11} /> Colour
          </button>
          <button
            type="button"
            onClick={() => openTextControl('textbox')}
            className={`${pill(textControlSection === 'textbox')} flex items-center justify-center gap-1`}
            title="Alignment, columns, padding, drop cap & fitting"
          >
            <SquareDashed size={11} /> Text Box
          </button>
          {isWordArt && (
            <>
              <button
                type="button"
                onClick={() => openTextControl('wordart-fill')}
                className={`${pill(textControlSection === 'wordart-fill')} flex items-center justify-center gap-1`}
                title="Fill & stroke"
              >
                <Palette size={11} /> Fill &amp; stroke
              </button>
              <button
                type="button"
                onClick={() => openTextControl('wordart-effects')}
                className={`${pill(textControlSection === 'wordart-effects')} flex items-center justify-center gap-1`}
                title="3D & shadow"
              >
                <SquareDashed size={11} /> 3D
              </button>
              <button
                type="button"
                onClick={() => openTextControl('wordart-curve')}
                className={`${pill(textControlSection === 'wordart-curve')} flex items-center justify-center gap-1`}
                title="Curve"
              >
                <Spline size={11} /> Curve
              </button>
              <button
                type="button"
                onClick={() => openTextControl('wordart-presets')}
                className={`${pill(textControlSection === 'wordart-presets')} flex items-center justify-center gap-1`}
                title="WordArt presets"
              >
                <Combine size={11} /> Presets
              </button>
            </>
          )}
        </div>
      </Group>
    )
  );

  /* ── Several ──────────────────────────────────────────────────────────────────────────── */
  const allShapes = selected.length >= 2 && selected.every((el) => el.type === 'shape');
  /**
   * Two or more pictures, and only pictures, get the batch picture tools: crop-to-ratio applies to a crop, and
   * a text box has none. One picture is not a batch and keeps the single-picture panel.
   */
  const batchImages =
    selected.length >= 2 && selected.every((el) => el.type === 'image')
      ? (selected as ImageElement[])
      : null;
  const hasGroup = selected.some((el) => Boolean(el.groupId));

  const arrangeSection = (
    <>
      <Group title={`${selected.length} selected`} hint="Align and distribute work inside the selection.">
        <div className="grid grid-cols-3 gap-1">
          {(
            [
              { label: 'Align left', Icon: AlignLeft, run: () => alignSelected('left') },
              { label: 'Align centre', Icon: AlignHorizontalJustifyCenter, run: () => alignSelected('center') },
              { label: 'Align right', Icon: AlignRight, run: () => alignSelected('right') },
              { label: 'Align top', Icon: ArrowUpToLine, run: () => alignSelected('top') },
              { label: 'Align middle', Icon: AlignVerticalJustifyCenter, run: () => alignSelected('middle') },
              { label: 'Align bottom', Icon: ArrowDownToLine, run: () => alignSelected('bottom') },
            ] as const
          ).map(({ label, Icon, run }) => (
            <button
              key={label}
              type="button"
              onClick={run}
              className={`${pill(false)} flex items-center justify-center h-7`}
              title={label}
              aria-label={label}
            >
              <Icon size={12} />
            </button>
          ))}
        </div>
        <div className="grid grid-cols-2 gap-1">
          <button
            type="button"
            onClick={() => distributeSelected('horizontal')}
            disabled={selected.length < 3}
            className={`${pill(false)} flex items-center justify-center gap-1 disabled:opacity-40 disabled:cursor-not-allowed`}
            title="Distribute evenly across (needs three or more)"
          >
            <AlignHorizontalDistributeCenter size={11} /> Across
          </button>
          <button
            type="button"
            onClick={() => distributeSelected('vertical')}
            disabled={selected.length < 3}
            className={`${pill(false)} flex items-center justify-center gap-1 disabled:opacity-40 disabled:cursor-not-allowed`}
            title="Distribute evenly down (needs three or more)"
          >
            <AlignVerticalDistributeCenter size={11} /> Down
          </button>
        </div>
      </Group>

      <Group title="Group">
        <div className="grid grid-cols-2 gap-1">
          <button
            type="button"
            onClick={groupSelected}
            className={`${pill(false)} flex items-center justify-center gap-1`}
            title="Group (Ctrl+G)"
          >
            <GroupIcon size={11} /> Group
          </button>
          <button
            type="button"
            onClick={ungroupSelected}
            disabled={!hasGroup}
            className={`${pill(false)} flex items-center justify-center gap-1 disabled:opacity-40 disabled:cursor-not-allowed`}
            title="Ungroup"
          >
            <Ungroup size={11} /> Ungroup
          </button>
        </div>
        {allShapes && (
          <div className="grid grid-cols-4 gap-1">
            {(
              [
                { op: 'union' as const, label: 'Union' },
                { op: 'combine' as const, label: 'Combine' },
                { op: 'subtract' as const, label: 'Subtract' },
                { op: 'intersect' as const, label: 'Intersect' },
              ] as const
            ).map(({ op, label }) => (
              <button
                key={op}
                type="button"
                onClick={() => mergeSelectedShapes(op)}
                className={`${pill(false)} h-7 text-[10px]`}
                title={`${label} the selected shapes`}
              >
                {label}
              </button>
            ))}
          </div>
        )}
      </Group>

      <Group title="Selection">
        <div className="grid grid-cols-2 gap-1">
          <button
            type="button"
            onClick={duplicateSelectedElements}
            className={`${pill(false)} flex items-center justify-center gap-1`}
            title="Duplicate (Ctrl+D)"
          >
            <Copy size={11} /> Duplicate
          </button>
          <button
            type="button"
            onClick={deleteSelectedElements}
            className="h-7 px-2 rounded-[7px] border border-[#f3c6c6] bg-white text-[11px] font-semibold text-[#b42318] hover:bg-[#ffe4e7] transition cursor-pointer flex items-center justify-center gap-1"
            title="Delete"
          >
            <Trash2 size={11} /> Delete
          </button>
        </div>
        <div className="grid grid-cols-2 gap-1">
          <button
            type="button"
            onClick={() => updateElementsBatch(Object.fromEntries(selected.map((el) => [el.id, { locked: true }])))}
            className={`${pill(false)} flex items-center justify-center gap-1`}
            title="Lock everything selected"
          >
            <Lock size={11} /> Lock
          </button>
          <button
            type="button"
            onClick={() =>
              updateElementsBatch(Object.fromEntries(selected.map((el) => [el.id, { locked: false }])))
            }
            className={`${pill(false)} flex items-center justify-center gap-1`}
            title="Unlock everything selected"
          >
            <Unlock size={11} /> Unlock
          </button>
        </div>
      </Group>
    </>
  );

  return (
    // `flow-root` is load-bearing: without it the first group's margin collapses through this box, the
    // drawer scroller loses that height at the top, and a tall panel (a picture's cards, say) clips its own
    // first row when scrolled. It establishes a block formatting context, which contains the margin.
    <div id={EDIT_PANEL_ID} className="flow-root space-y-3.5 pb-6" data-edit-panel={mode}>
      <div className="flex items-center justify-between">
        <p className="text-[11px] font-semibold text-[#4a5661]">
          {mode === 'page' ? 'Page setup' : mode === 'selection' ? 'This selection' : 'Arrange'}
        </p>
        <span className="text-[10px] font-semibold uppercase tracking-[0.08em] text-[#9aa4af]">
          {mode === 'page' ? 'No selection' : mode === 'selection' ? '1 item' : `${selected.length} items`}
        </span>
      </div>

      {mode === 'page' && pageSection}
      {/* Selection reads: what it is, then its own tools — the type navigation and the kind's panel —
          then colour, then the placement every element shares. Customization first, geometry second. */}
      {mode === 'selection' && selectionIdentity}
      {mode === 'selection' && selectionNav}
      {/* One suspend for all of them: each panel is its own chunk, and a null fallback keeps the drawer from
          flashing a spinner under the selection header while a 4 kB chunk arrives. */}
      <React.Suspense fallback={null}>
        {mode === 'selection' && picture && <PicturePanel image={picture} />}
        {mode === 'selection' && sticker && <StickerPanel sticker={sticker} />}
        {mode === 'selection' && textBox && <TypographyPanel text={textBox} />}
        {mode === 'selection' && textBox && <TextEffectsPanel text={textBox} />}
        {mode === 'selection' && table && <TablePanel table={table} />}
        {mode === 'selection' && qr && <QrPanel qr={qr} />}
        {mode === 'selection' && shape && <ShapePanel shape={shape} />}
      </React.Suspense>
      {mode === 'selection' && selectionSection}
      {mode === 'arrange' && arrangeSection}
      <React.Suspense fallback={null}>
        {mode === 'arrange' && batchImages && <BatchPicturePanel images={batchImages} />}
        {mode === 'arrange' && <BatchArrangePanel selection={selected} />}
      </React.Suspense>

      {/*
        The two surfaces this panel is not: the Inspector for the long tail, and Design Ideas for a
        suggestion. Both live on the right, both are opened deliberately — the drawer does not reach
        across the screen on its own.
      */}
      <div className="grid grid-cols-2 gap-1.5 pt-0.5">
        <button
          type="button"
          onClick={openAdvanced}
          className="h-8 rounded-[9px] border border-[#e5e9ee] bg-white hover:bg-[#f4f2ff] text-[11px] font-semibold text-[#4a5661] hover:text-[#5c4bb8] transition cursor-pointer flex items-center justify-center gap-1"
          title="Everything else — filters, effects, exact values"
        >
          <SlidersHorizontal size={12} />
          Advanced
          <ChevronRight size={11} className="opacity-50" />
        </button>
        <button
          type="button"
          onClick={() => {
            setRightPanelTab('design-ideas');
            setIsRightPanelOpen(true);
          }}
          className="h-8 rounded-[9px] border border-[#d3c9f9] bg-[#f4f2ff] hover:bg-[#efeafd] text-[11px] font-semibold text-[#5c4bb8] transition cursor-pointer flex items-center justify-center gap-1"
          title="Design ideas for this page"
        >
          <Blend size={12} />
          Design ideas
        </button>
      </div>
    </div>
  );
};
