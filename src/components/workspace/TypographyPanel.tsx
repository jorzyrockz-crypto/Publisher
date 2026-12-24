import React, { useRef, useState } from 'react';
import { AlignCenter, AlignJustify, AlignLeft, AlignRight, ChevronDown, List, ListOrdered } from 'lucide-react';
import { usePublisher } from '../../context/PublisherContext';
import { FloatingDropdown } from '../common/FloatingDropdown';
import { resizeTextBox } from '../../utils/textResize';
import { inferFontRole, ROLE_HINT, ROLE_LABEL } from '../../utils/fontCustomization';
import { DrawerCard as Card } from './DrawerCard';
import { drawerChip as CHIP } from '../../constants/drawerStyles';
import { DrawerSlider as Slider } from './DrawerSlider';
import type { TextElement } from '../../types/publisher';

/**
 * Typography, in the drawer.
 *
 * Step 3 of `docs/inspector-map.md`, and the one that matters most: text is the element people use, and the
 * Inspector was holding *all* of its typography — weight, size, leading, tracking, word space, baseline, indent,
 * columns, lists, hyphenation. Only the font family and the colour had moved (to this drawer's Text pane and the
 * Smart Colour panel). Now the whole block is here, one press from the selection.
 *
 * Three deliberate splits:
 *
 *   · **What the contextual bar already does stays out.** Bold / italic / underline, the alignments and the size
 *     stepper are on the bar, which is visible at the same time as this panel — duplicating them would be two
 *     controls a user has to reconcile. The drawer is for what the bar has no room for.
 *   · **WordArt shares this panel, minus what its paint owns.** The drawer mounts it for every text selection,
 *     but a preset always overrides the face and the weight — a fill or gradient on every style, a required
 *     `paint.weight` on all of them (`docs/plans/wordart-typography.md`) — so the Style card, the Fill card
 *     and the Weight select gate themselves off for a headline instead of offering writes nothing honours.
 *   · **What changes the *measure* goes through `resizeTextBox`.** Going from one column to three, or adding an
 *     indent, changes how the words wrap — so the box has to be re-fitted with the same arithmetic the side
 *     handles use, not grown by a guess. `docs/edit-panel.md` calls this the difference between moving and
 *     sizing; a re-measure is the third verb.
 *
 * Which element is edited is the caller's business: the Text pane knows about the text selection, the Edit
 * drawer's Selection mode knows about the selected element. This component only needs one text box.
 */

const WEIGHTS: { value: NonNullable<TextElement['fontWeight']>; label: string }[] = [
  { value: '300', label: 'Light' },
  { value: 'normal', label: 'Regular' },
  { value: '500', label: 'Medium' },
  { value: '600', label: 'SemiBold' },
  { value: 'bold', label: 'Bold' },
  { value: '800', label: 'ExtraBold' },
  { value: '900', label: 'Black' },
];

const ALIGNMENTS = [
  { value: 'left', label: 'Align text left', Icon: AlignLeft },
  { value: 'center', label: 'Centre text', Icon: AlignCenter },
  { value: 'right', label: 'Align text right', Icon: AlignRight },
  { value: 'justify', label: 'Justify text', Icon: AlignJustify },
] as const satisfies ReadonlyArray<{ value: TextElement['textAlign']; label: string; Icon: typeof AlignLeft }>;

export const TypographyPanel: React.FC<{ text: TextElement; mode?: 'full' | 'styles' }> = ({
  text,
  mode = 'full',
}) => {
  const {
    updateElement,
    updateElementsBatch,
    activeBrandKit,
    applyTypographyUniversally,
    openColourControl,
    isEditingMaster,
    project,
    activePage,
  } = usePublisher();
  const typeScopeBtnRef = useRef<HTMLButtonElement>(null);
  const [isTypeScopeOpen, setIsTypeScopeOpen] = useState(false);
  // Quick Styles spreads to every block wearing this one's style id, so the pool is the page's (or the
  // master's, while editing it) — the same read the Inspector did.
  const elementsPool = isEditingMaster ? project.masterPage?.elements || [] : activePage.elements;

  const patch = (values: Partial<TextElement>) => updateElement(text.id, values);

  /**
   * Re-measure, don't guess. Changing the columns, the gap, the indent or the size changes what fits on a line,
   * so the box is re-fitted with `resizeTextBox` — the same arithmetic the side handles use — and the patch the
   * change asked for is folded in first so the measurement sees the new typography rather than the old one.
   */
  const remeasure = (values: Partial<TextElement>, width = text.width) => {
    const next = { ...text, ...values };
    updateElement(text.id, {
      ...values,
      ...(resizeTextBox(next, { x: text.x, y: text.y, width, height: text.height }) as Partial<TextElement>),
    });
  };

  const weight = (text.fontWeight ?? 'normal') as NonNullable<TextElement['fontWeight']>;
  const lineHeight = text.lineHeight ?? 1.4;
  const letterSpacing = text.letterSpacing ?? 0;
  const wordSpacing = text.wordSpacing ?? 0;
  const baselineShift = text.baselineShift ?? 0;
  const textIndent = text.textIndent ?? 0;
  const columns = (text.columns ?? 1) as 1 | 2 | 3;
  const columnGap = text.columnGap ?? 24;
  const listStyle = text.listStyle ?? 'none';

  // The brand kit's looks, exactly the seven the Inspector offered, and the pool of blocks a style id
  // covers for "apply this look to all of them".
  const kit = activeBrandKit;
  const quickStyles = [
    { id: 'title', label: 'Title', font: kit.headingFont, size: 40, weight: '800' as const, color: kit.colors.dark, italic: false },
    { id: 'h1', label: 'Heading 1', font: kit.headingFont, size: 28, weight: 'bold' as const, color: kit.colors.dark, italic: false },
    { id: 'h2', label: 'Heading 2', font: kit.headingFont, size: 20, weight: '600' as const, color: kit.colors.primary, italic: false },
    { id: 'h3', label: 'Heading 3', font: kit.headingFont, size: 15, weight: '600' as const, color: kit.colors.dark, italic: false },
    { id: 'body', label: 'Body', font: kit.bodyFont, size: 12, weight: 'normal' as const, color: kit.colors.dark, italic: false },
    { id: 'caption', label: 'Caption', font: kit.bodyFont, size: 9.5, weight: '500' as const, color: '#64748b', italic: false },
    { id: 'quote', label: 'Quote', font: kit.bodyFont, size: 14, weight: 'normal' as const, color: kit.colors.primary, italic: true },
  ];
  const siblings = elementsPool.filter(
    (el) => el.type === 'text' && el.textStyleId === (text.textStyleId || '')
  );
  const role = inferFontRole(text);
  const roleWord = ROLE_LABEL[role].toLowerCase();
  const canSpread = role !== 'fixed' && !text.locked;
  // The element says what it is; the paint's own cards (Style, Fill, Weight) stay out of a WordArt stack —
  // the preset's fill/gradient and required weight would override every write they make.
  const wordArt = Boolean(text.isWordArt);

  return (
    <div className="space-y-3">
      {/* `styles` is the Text pane's share: what the contextual bar cannot do, and nothing it already does. */}
      <Card title="Weight & size" hint="Size also has a stepper on the text bar, above the canvas.">
        <div className={`grid ${wordArt ? 'grid-cols-1' : 'grid-cols-2'} gap-1.5`}>
          {/* A preset forces its own weight (a required `paint.weight`), so the select would change nothing. */}
          {!wordArt && (
            <label className="min-w-0">
              <span className="mb-0.5 block text-[10px] font-semibold text-[#4a5661]">Weight</span>
              <select
                value={weight}
                onChange={(event) => patch({ fontWeight: event.target.value as TextElement['fontWeight'] })}
                aria-label="Font weight"
                className="h-7 w-full cursor-pointer rounded-[7px] border border-[#e5e9ee] bg-white px-1.5 text-[11px] font-semibold text-[#161a22] outline-none"
              >
                {WEIGHTS.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </label>
          )}
          <label className="min-w-0">
            <span className="mb-0.5 block text-[10px] font-semibold text-[#4a5661]">Size</span>
            <span className="flex items-center gap-1">
              <input
                type="number"
                min={6}
                max={600}
                value={Math.round(text.fontSize)}
                onChange={(event) =>
                  remeasure({ fontSize: Math.max(6, Math.min(600, Number(event.target.value) || 12)) })
                }
                aria-label="Font size"
                className="h-7 w-full rounded-[7px] border border-[#e5e9ee] bg-white px-1.5 text-center text-[11px] font-semibold tabular-nums text-[#161a22] outline-none"
              />
              <span className="text-[10px] text-[#9aa4af]">px</span>
            </span>
          </label>
        </div>
      </Card>

      <Card title="Spacing" hint="Double-click a slider to put it back.">
        <Slider
          label="Leading"
          title="Line height"
          value={lineHeight}
          min={0.75}
          max={3}
          step={0.05}
          resetTo={1.4}
          format={(v) => v.toFixed(2)}
          onChange={(lineHeight) => patch({ lineHeight })}
        />
        <Slider
          label="Tracking"
          title="Letter spacing"
          value={letterSpacing}
          min={-4}
          max={24}
          step={0.5}
          resetTo={0}
          format={(v) => `${v}px`}
          onChange={(letterSpacing) => patch({ letterSpacing })}
        />
        <Slider
          label="Word space"
          value={wordSpacing}
          min={-4}
          max={24}
          step={1}
          resetTo={0}
          format={(v) => `${v}px`}
          onChange={(wordSpacing) => patch({ wordSpacing })}
        />
        <Slider
          label="Baseline"
          value={baselineShift}
          min={-16}
          max={16}
          step={1}
          resetTo={0}
          format={(v) => `${v > 0 ? '+' : ''}${v}px`}
          onChange={(baselineShift) => patch({ baselineShift })}
        />
      </Card>

      {mode === 'full' && (
        <>
          {/* The Character tab's head, migrated from the Inspector's text card: the kit's looks, the
              reset, and the spread — nothing the contextual bar already does. A WordArt preset owns its
              face and weight, so the card stays out of a headline's stack. */}
          {!wordArt && (
          <Card
            title="Style"
            hint="Quick looks bound to the active brand kit; Clear puts the box back to plain body text."
          >
            <div className="grid grid-cols-4 gap-1 bg-[#f8fafb] p-1 rounded-[9px] border border-[#e5e9ee]">
              {quickStyles.map((st) => (
                <button
                  key={st.id}
                  type="button"
                  title={`${st.label} · ${st.font} ${st.size}px`}
                  onClick={() =>
                    patch({
                      textStyleId: st.id,
                      fontFamily: st.font,
                      fontSize: st.size,
                      fontWeight: st.weight,
                      fontStyle: st.italic ? 'italic' : 'normal',
                      color: st.color,
                    })
                  }
                  className={`py-1 rounded-[6px] text-[9.5px] font-bold transition ${
                    text.textStyleId === st.id
                      ? 'bg-white shadow-xs text-[#5c4bb8]'
                      : 'text-[#4a5661] hover:bg-white'
                  }`}
                >
                  {st.label}
                </button>
              ))}
              <button
                type="button"
                title="Clear formatting: back to plain body text"
                onClick={() =>
                  patch({
                    textStyleId: undefined,
                    fontWeight: 'normal',
                    fontStyle: 'normal',
                    textDecoration: 'none',
                    textTransform: 'none',
                    fontVariant: 'normal',
                    letterSpacing: 0,
                    wordSpacing: 0,
                    baselineShift: 0,
                    textStrokeWidth: 0,
                    shadow: false,
                    color: '#0f172a',
                  })
                }
                className="py-1 rounded-[6px] text-[9.5px] font-bold text-[#b42318] hover:bg-white"
              >
                Clear
              </button>
            </div>
            {siblings.length > 1 && (
              <button
                type="button"
                onClick={() =>
                  updateElementsBatch(
                    Object.fromEntries(
                      siblings.map((el) => [
                        el.id,
                        {
                          fontFamily: text.fontFamily,
                          fontSize: text.fontSize,
                          fontWeight: text.fontWeight,
                          fontStyle: text.fontStyle,
                          color: text.color,
                        },
                      ])
                    )
                  )
                }
                className="mt-1.5 text-left text-[10px] font-semibold text-[#5c4bb8] hover:underline"
              >
                Apply this look to all {siblings.length} “{text.textStyleId}” blocks
              </button>
            )}
            <div className="relative mt-2.5 border-t border-[#eef1f4] pt-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-semibold text-[#161a22]">Universal</span>
                <span
                  className="text-[10px] text-[#9aa4af]"
                  title={ROLE_HINT[role]}
                  data-font-role={role}
                >
                  Role: {ROLE_LABEL[role]}
                </span>
              </div>
              <button
                ref={typeScopeBtnRef}
                type="button"
                disabled={!canSpread}
                aria-expanded={isTypeScopeOpen}
                onClick={() => setIsTypeScopeOpen((open) => !open)}
                className="mt-1 w-full flex items-center justify-between rounded-[8px] border border-[#e5e9ee] bg-white px-2.5 py-1.5 text-[11px] font-semibold text-[#161a22] outline-none transition hover:bg-[#f8fafb] disabled:opacity-40 disabled:cursor-not-allowed"
              >
                <span>Apply to All…</span>
                <ChevronDown size={12} className="text-[#9aa4af]" />
              </button>
              <FloatingDropdown
                isOpen={isTypeScopeOpen && canSpread}
                onClose={() => setIsTypeScopeOpen(false)}
                anchorRef={typeScopeBtnRef}
                className="p-1.5 w-64"
              >
                {[
                  {
                    key: 'font-all',
                    label: `Use this font for all ${roleWord} text`,
                    hint: 'Keeps each box\u2019s weight, colour and spacing',
                    mode: 'font-only' as const,
                    scope: 'all' as const,
                  },
                  {
                    key: 'font-page',
                    label: `Use this font for ${roleWord} text on this page`,
                    hint: 'This page only — other pages stay as they are',
                    mode: 'font-only' as const,
                    scope: 'active' as const,
                  },
                  {
                    key: 'full-all',
                    label: `Copy this full style to all ${roleWord} text`,
                    hint: 'Font, weight, colour and spacing',
                    mode: 'full-style' as const,
                    scope: 'all' as const,
                  },
                ].map((action) => (
                  <button
                    key={action.key}
                    type="button"
                    data-font-action={action.key}
                    onClick={() => {
                      applyTypographyUniversally(text.id, {
                        mode: action.mode,
                        scope: action.scope,
                      });
                      setIsTypeScopeOpen(false);
                    }}
                    className="w-full text-left px-2 py-1.5 rounded-[8px] hover:bg-[#f4f2ff] transition cursor-pointer"
                  >
                    <span className="block text-[11px] font-medium text-[#161a22]">{action.label}</span>
                    <span className="block text-[10px] text-[#9aa4af]">{action.hint}</span>
                  </button>
                ))}
              </FloatingDropdown>
            </div>
          </Card>
          )}

          {/* Case, script position, strikethrough and OpenType — the rest of the Character tab. Bold,
              italic and underline stay on the bar; this panel never grows a second copy of them. */}
          <Card title="Case & OpenType" hint="Caps and small caps are rendering, not new letters; kerning and ligatures are the font's own spacing.">
            <div className="grid grid-cols-4 gap-1 bg-[#f8fafb] p-1 rounded-[9px] border border-[#e5e9ee]">
              {(
                [
                  { id: 'upper', label: 'TT', title: 'All Caps (TT)', on: text.textTransform === 'uppercase' },
                  { id: 'small', label: 'TtCAP', title: 'Small Caps', on: text.fontVariant === 'small-caps' },
                  { id: 'title', label: 'Aa', title: 'Title Case', on: text.textTransform === 'capitalize' },
                  { id: 'lower', label: 'tt', title: 'Lowercase', on: text.textTransform === 'lowercase' },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  title={opt.title}
                  aria-label={opt.title}
                  aria-pressed={opt.on}
                  onClick={() => {
                    if (opt.id === 'upper') {
                      patch({
                        textTransform: text.textTransform === 'uppercase' ? 'none' : 'uppercase',
                        fontVariant: 'normal',
                      });
                    } else if (opt.id === 'small') {
                      patch({
                        fontVariant: text.fontVariant === 'small-caps' ? 'normal' : 'small-caps',
                        textTransform: 'none',
                      });
                    } else if (opt.id === 'title') {
                      patch({
                        textTransform: text.textTransform === 'capitalize' ? 'none' : 'capitalize',
                        fontVariant: 'normal',
                      });
                    } else {
                      patch({
                        textTransform: text.textTransform === 'lowercase' ? 'none' : 'lowercase',
                        fontVariant: 'normal',
                      });
                    }
                  }}
                  className={`py-1 rounded-[6px] text-[10px] font-bold transition ${
                    opt.on ? 'bg-white shadow-xs text-[#5c4bb8]' : 'text-[#4a5661] hover:bg-white'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
            <div className="mt-1.5 grid grid-cols-4 gap-1 bg-[#f8fafb] p-1 rounded-[9px] border border-[#e5e9ee]">
              {(
                [
                  { id: 'normal', label: 'Aa', title: 'Normal baseline' },
                  { id: 'super', label: 'x²', title: 'Superscript (raised, smaller)' },
                  { id: 'sub', label: 'x₂', title: 'Subscript (lowered, smaller)' },
                ] as const
              ).map((opt) => {
                const on = (text.script || 'normal') === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    title={opt.title}
                    aria-label={opt.title}
                    aria-pressed={on}
                    onClick={() =>
                      patch({ script: opt.id === (text.script || 'normal') ? 'normal' : opt.id })
                    }
                    className={`py-1 rounded-[6px] text-[10px] font-bold transition ${
                      on ? 'bg-white shadow-xs text-[#5c4bb8]' : 'text-[#4a5661] hover:bg-white'
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
              <button
                type="button"
                title="Strikethrough"
                aria-label="Strikethrough"
                aria-pressed={text.textDecoration === 'line-through'}
                onClick={() =>
                  patch({
                    textDecoration:
                      text.textDecoration === 'line-through' ? 'none' : 'line-through',
                  })
                }
                className={`py-1 rounded-[6px] text-[10px] font-bold line-through transition ${
                  text.textDecoration === 'line-through'
                    ? 'bg-white shadow-xs text-[#5c4bb8]'
                    : 'text-[#4a5661] hover:bg-white'
                }`}
              >
                S
              </button>
            </div>
            <div className="mt-1.5 flex items-center gap-4 text-[10px] text-[#4a5661]">
              <label className="flex items-center gap-1 cursor-pointer">
                <input
                  type="checkbox"
                  checked={text.kerning !== false}
                  onChange={(event) => patch({ kerning: event.target.checked })}
                  aria-label="Kerning"
                  className="h-3 w-3 cursor-pointer accent-[#6e56cf]"
                />
                Kerning
              </label>
              <label className="flex items-center gap-1 cursor-pointer">
                <input
                  type="checkbox"
                  checked={Boolean(text.ligatures)}
                  onChange={(event) => patch({ ligatures: event.target.checked })}
                  aria-label="Ligatures"
                  className="h-3 w-3 cursor-pointer accent-[#6e56cf]"
                />
                Ligatures
              </label>
            </div>
          </Card>

          {/* Text fill: solid, a two-stop ramp, or none — the gradient stops and angle lived in the
              Inspector; Smart Colour owns the plain colour and the highlight. A WordArt face is its preset's
              Fill & Stroke section (every style paints a fill or a gradient of its own), never this card. */}
          {!wordArt && (
          <Card title="Fill" hint="Solid, a two-stop ramp, or no fill at all — with no fill the stroke carries the letters.">
            <div className="flex gap-1">
              {(['solid', 'gradient', 'none'] as const).map((mode) => {
                const isNone = text.color === 'transparent';
                const isActive =
                  mode === 'none' ? isNone : !isNone && (text.textFillType || 'solid') === mode;
                return (
                  <button
                    key={mode}
                    type="button"
                    aria-pressed={isActive}
                    onClick={() => {
                      if (mode === 'none') {
                        patch({
                          textFillType: 'solid',
                          color: 'transparent',
                          textStrokeWidth: text.textStrokeWidth || 1.5,
                        });
                      } else {
                        patch({
                          textFillType: mode,
                          color: isNone ? '#161a22' : text.color,
                          textGradientColor2:
                            text.textGradientColor2 || activeBrandKit.colors.secondary,
                        });
                      }
                    }}
                    className={`px-2.5 py-1 rounded-[7px] text-[10px] font-bold capitalize transition cursor-pointer ${
                      isActive
                        ? 'bg-white shadow-xs text-[#5c4bb8] border border-[#d3c9f9]'
                        : 'text-[#4a5661] hover:bg-white border border-transparent'
                    }`}
                  >
                    {mode}
                  </button>
                );
              })}
            </div>
            {text.textFillType === 'gradient' && text.color !== 'transparent' && (
              <div className="mt-1.5 flex items-center gap-1.5 rounded-[9px] border border-[#e5e9ee] bg-[#f8fafb] p-1">
                <button
                  type="button"
                  title="Gradient start — opens the colour panel"
                  aria-label="Gradient start colour"
                  onClick={() =>
                    openColourControl({ kind: 'text', elementId: text.id, role: 'fill', label: 'Text fill' })
                  }
                  className="w-6 h-6 rounded-full border border-slate-200 cursor-pointer overflow-hidden p-0 flex-shrink-0"
                  style={{ background: text.color }}
                />
                <button
                  type="button"
                  onClick={() =>
                    patch({
                      color: text.textGradientColor2 || activeBrandKit.colors.secondary,
                      textGradientColor2: text.color,
                    })
                  }
                  className="px-1.5 py-0.5 rounded-md text-[10px] font-semibold text-[#4a5661] hover:text-[#5c4bb8] hover:bg-white transition cursor-pointer"
                  title="Swap gradient stops"
                  aria-label="Swap gradient stops"
                >
                  ⇄
                </button>
                <button
                  type="button"
                  title="Gradient end — opens the colour panel"
                  aria-label="Gradient end colour"
                  onClick={() =>
                    openColourControl({
                      kind: 'text',
                      elementId: text.id,
                      role: 'gradientEnd',
                      label: 'Gradient end',
                    })
                  }
                  className="w-6 h-6 rounded-full border border-slate-200 cursor-pointer overflow-hidden p-0 flex-shrink-0"
                  style={{ background: text.textGradientColor2 || activeBrandKit.colors.secondary }}
                />
                <input
                  type="range"
                  min={0}
                  max={360}
                  step={5}
                  value={text.textGradientAngle ?? 90}
                  onChange={(event) => patch({ textGradientAngle: Number(event.target.value) })}
                  className="flex-1 min-w-0 accent-[#6e56cf] cursor-pointer"
                  title="Gradient angle"
                  aria-label="Gradient angle"
                />
                <span className="font-mono text-[10px] text-[#9aa4af] w-8 text-right flex-shrink-0">
                  {text.textGradientAngle ?? 90}°
                </span>
              </div>
            )}
          </Card>
          )}

          <Card title="Paragraph">
            <div className="grid grid-cols-4 gap-1">
              {ALIGNMENTS.map(({ value, label, Icon }) => (
                <button
                  key={value}
                  type="button"
                  onClick={() => patch({ textAlign: value })}
                  aria-pressed={(text.textAlign || 'left') === value}
                  aria-label={label}
                  title={label}
                  className={`${CHIP((text.textAlign || 'left') === value)} flex items-center justify-center`}
                >
                  <Icon size={12} />
                </button>
              ))}
            </div>
            <div className="grid grid-cols-3 gap-1">
              {(
                [
                  { value: 'none' as const, label: 'No list', Icon: null },
                  { value: 'bullet' as const, label: 'Bulleted list', Icon: List },
                  { value: 'number' as const, label: 'Numbered list', Icon: ListOrdered },
                ] as const
              ).map(({ value, label, Icon }) => (
                <button
                  key={value}
                  type="button"
                  onClick={() => patch({ listStyle: value })}
                  aria-pressed={listStyle === value}
                  aria-label={label}
                  title={label}
                  className={`${CHIP(listStyle === value)} flex items-center justify-center gap-1`}
                >
                  {Icon ? <Icon size={12} /> : <span className="text-[10px]">None</span>}
                </button>
              ))}
            </div>
            <div className="grid grid-cols-2 gap-1.5">
              <label className="min-w-0">
                <span className="mb-0.5 block text-[10px] font-semibold text-[#4a5661]">Indent</span>
                <span className="flex items-center gap-1">
                  <input
                    type="number"
                    min={0}
                    max={200}
                    value={Math.round(textIndent)}
                    onChange={(event) =>
                      remeasure({ textIndent: Math.max(0, Math.min(200, Number(event.target.value) || 0)) })
                    }
                    aria-label="First-line indent"
                    className="h-7 w-full rounded-[7px] border border-[#e5e9ee] bg-white px-1.5 text-center text-[11px] font-semibold tabular-nums text-[#161a22] outline-none"
                  />
                  <span className="text-[10px] text-[#9aa4af]">px</span>
                </span>
              </label>
              <label className="flex items-center justify-between gap-2 self-end pb-1">
                <span className="text-[11px] font-semibold text-[#161a22]">Hyphenate</span>
                <input
                  type="checkbox"
                  checked={Boolean(text.hyphenate)}
                  onChange={(event) => patch({ hyphenate: event.target.checked })}
                  aria-label="Hyphenate"
                  className="h-3.5 w-3.5 cursor-pointer accent-[#6e56cf]"
                />
              </label>
            </div>
            <div>
              <span className="mb-0.5 block text-[10px] font-semibold text-[#4a5661]">
                Vertical align
              </span>
              <div className="grid grid-cols-3 gap-1">
                {(['top', 'middle', 'bottom'] as const).map((vAlign) => (
                  <button
                    key={vAlign}
                    type="button"
                    onClick={() => patch({ verticalAlign: vAlign })}
                    aria-pressed={(text.verticalAlign || 'top') === vAlign}
                    className={`${CHIP((text.verticalAlign || 'top') === vAlign)} flex items-center justify-center capitalize`}
                  >
                    {vAlign}
                  </button>
                ))}
              </div>
            </div>
          </Card>

          {/* Tab stops with leaders — the Paragraph tab's long tail, one stop the way the Inspector
              offered it: a position and the leader it drags along. */}
          <Card title="Tab stops" hint="Where a tab jumps to, and the leader it drags along.">
            <div className="grid grid-cols-4 gap-1">
              {(
                [
                  { id: 'none', label: 'None' },
                  { id: 'dot', label: '···' },
                  { id: 'dash', label: '---' },
                  { id: 'line', label: '───' },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => patch({ tabLeader: opt.id })}
                  aria-pressed={(text.tabLeader || 'none') === opt.id}
                  className={CHIP((text.tabLeader || 'none') === opt.id)}
                >
                  {opt.label}
                </button>
              ))}
            </div>
            <label className="mt-1.5 flex items-center gap-1.5">
              <span className="text-[10px] font-semibold text-[#4a5661]">Stop</span>
              <input
                type="number"
                min={0}
                max={1200}
                value={text.tabStops?.[0] ?? 0}
                onChange={(event) => {
                  const next = Math.max(0, Number(event.target.value) || 0);
                  patch({ tabStops: next > 0 ? [next] : [] });
                }}
                aria-label="Tab stop"
                className="w-16 h-7 rounded-[7px] border border-[#e5e9ee] bg-white px-1.5 text-center text-[11px] font-mono font-semibold tabular-nums text-[#161a22] outline-none focus:bg-white"
              />
              <span className="text-[9.5px] text-[#9aa4af] leading-tight">
                px from the left edge · 0 = right margin
              </span>
            </label>
          </Card>

          <Card
            title="Columns"
            hint={
              columns > 1
                ? 'Narrower columns wrap differently, so the box was re-measured.'
                : 'Two or three columns re-measure the box to fit.'
            }
          >
            <div className="grid grid-cols-3 gap-1">
              {([1, 2, 3] as const).map((count) => (
                <button
                  key={count}
                  type="button"
                  onClick={() => remeasure({ columns: count })}
                  aria-pressed={columns === count}
                  className={CHIP(columns === count)}
                  title={count === 1 ? 'One column' : `${count} columns`}
                >
                  {count} col{count === 1 ? '' : 's'}
                </button>
              ))}
            </div>
            {columns > 1 && (
              <Slider
                label="Gap"
                value={columnGap}
                min={8}
                max={96}
                step={2}
                resetTo={24}
                format={(v) => `${v}px`}
                onChange={(columnGap) => remeasure({ columnGap })}
              />
            )}
          </Card>

          <Card
            title="Fitting"
            hint="Shrink-to-fit keeps the words inside the frame; the alternative is a box that grows."
          >
            <label className="flex cursor-pointer items-center justify-between gap-2">
              <span className="text-[11px] font-semibold text-[#161a22]">Shrink to fit</span>
              <input
                type="checkbox"
                checked={text.autoFit === 'shrink'}
                onChange={(event) => patch({ autoFit: event.target.checked ? 'shrink' : 'none' })}
                aria-label="Shrink to fit"
                className="h-3.5 w-3.5 cursor-pointer accent-[#6e56cf]"
              />
            </label>
          </Card>

          <Card title="Drop cap" hint="A large decorative initial at the start of the block.">
            <label className="flex cursor-pointer items-center justify-between gap-2">
              <span className="text-[11px] font-semibold text-[#161a22]">Drop cap</span>
              <input
                type="checkbox"
                checked={Boolean(text.dropCap)}
                onChange={(event) => patch({ dropCap: event.target.checked })}
                aria-label="Drop cap"
                className="h-3.5 w-3.5 cursor-pointer accent-[#6e56cf]"
              />
            </label>
          </Card>
        </>
      )}
    </div>
  );
};
