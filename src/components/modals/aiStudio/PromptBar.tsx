/**
 * The Create bar: one floating pill, five segments, and the button they describe.
 *
 * Everything the studio needs before a picture exists is on this line — what to draw, what kind of thing it is, its
 * shape, what it should look like, and how many takes. What is *not* here is anything that only one engine can honour
 * (the offline palette, the seed, the motif); those live behind Options, where they can be labelled.
 *
 * Layout is flex, not percentages. An earlier sketch summed the percentage widths to 115 % and quietly truncated the
 * prompt; the rule now is that the prompt is the only thing that flexes, every other segment has a fixed width, and
 * Create is sized by its own content. The prompt keeps a floor of 220 px so typing never gets tighter than a
 * sentence, and the whole bar scrolls horizontally below that rather than squashing its labels to unreadable.
 *
 * The pill: elevated surface, full radius from `md` up, hairline rules between the segments instead of separate boxes,
 * so the bar reads as one control rather than six. Every colour comes from a theme token — the bar is checked in both
 * themes by `npm run check:dark`.
 */
import React, { useRef, useEffect } from 'react';
import { ArrowRight, ChevronDown, Loader2, X } from 'lucide-react';
import {
  AI_CREATION_TYPES,
  AI_ART_STYLES,
  ASPECT_RATIOS,
  type AIArtStyle,
  type AICreationType,
  type AIAspectRatio,
  type AspectRatioSpec,
} from '../../../utils/aiImageGenerator';
import {
  KIND_LABELS,
  VARIATION_OPTIONS,
  maxVariationFor,
  type VariationOption,
} from '../../../constants/studioBarOptions';
import type { AIEngineMode } from '../../../utils/aiImageGenerator';
import { Popover, MenuOption } from './Popover';

export interface PromptBarProps {
  prompt: string;
  onPromptChange: (value: string) => void;
  onCreate: () => void;
  onCancel: () => void;
  isGenerating: boolean;
  /** Empty prompts cannot be created; the bar says so instead of opening a dialog about it. */
  error: string | null;

  creationType: AICreationType;
  onCreationTypeChange: (type: AICreationType) => void;

  ratioId: AIAspectRatio;
  onRatioChange: (ratio: AIAspectRatio) => void;

  artStyle: AIArtStyle;
  onArtStyleChange: (style: AIArtStyle) => void;

  variation: number;
  onVariationChange: (count: 1 | 3 | 5) => void;
  engineMode: AIEngineMode;
}

/** Which of the four menus is open. One at a time — two menus over one bar is a puzzle, not a picker. */
type OpenMenu = 'kind' | 'size' | 'look' | 'variation' | null;

export const PromptBar: React.FC<PromptBarProps> = ({
  prompt,
  onPromptChange,
  onCreate,
  onCancel,
  isGenerating,
  error,
  creationType,
  onCreationTypeChange,
  ratioId,
  onRatioChange,
  artStyle,
  onArtStyleChange,
  variation,
  onVariationChange,
  engineMode,
}) => {
  const [openMenu, setOpenMenu] = React.useState<OpenMenu>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);

  const style = AI_ART_STYLES.find((s) => s.id === artStyle) ?? AI_ART_STYLES[0];
  const ratio = ASPECT_RATIOS.find((r) => r.id === ratioId) ?? ASPECT_RATIOS[0];
  const maxVariation = maxVariationFor(engineMode);

  /**
   * The textarea grows to three lines and then scrolls.
   *
   * Done in an effect rather than with `rows`, because a fixed `rows` is wrong the moment someone pastes a paragraph
   * and wrong the other way when they delete it again.
   */
  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 72)}px`;
  }, [prompt]);

  const canCreate = prompt.trim().length > 0 && !isGenerating;

  return (
    <div className="space-y-1.5">
      <div
        data-studio-bar
        className={`flex max-w-full items-center rounded-[var(--radius-feature)] border bg-surface px-2 py-1.5 shadow-elevated transition-colors md:rounded-full ${
          error ? 'border-rose-300' : 'border-line focus-within:border-accent-focus'
        }`}
      >
        {/* The five segments, and the rule that keeps their menus alive: **no `overflow` on this strip.**
            `overflow-x-auto` computes `overflow-y` to `auto`, which makes the strip the containing block and the clip
            box for every absolutely-positioned descendant — so the dropdown panels, which are `absolute` children of
            the segment buttons, got sheared off at the strip's bottom edge the moment they opened. The strip is not
            needed: the prompt keeps a 220 px floor and the segments are sized by their labels, so the bar has no
            width floor of its own and simply gives the prompt less room on a narrow window. `check:ai-studio` fails
            if any ancestor of a menu ever grows an overflow again. */}
        <div className="flex min-w-0 flex-1 items-center divide-x divide-line-soft">
        {/* Describe — the only segment that flexes. */}
        <div className="flex-1 min-w-[220px] px-3">
          <label htmlFor="studio-prompt" className="block text-2xs font-medium text-ink-muted">
            Describe your image
          </label>
          <textarea
            id="studio-prompt"
            ref={textareaRef}
            value={prompt}
            rows={1}
            onChange={(e) => onPromptChange(e.target.value)}
            onKeyDown={(e) => {
              // Enter creates; Shift+Enter is a newline. Cmd/Ctrl+Enter is kept because it is what the old box used.
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                if (canCreate) onCreate();
              }
            }}
            placeholder="Describe what you want to create"
            className="mt-0.5 w-full resize-none bg-transparent text-body text-ink outline-none placeholder:text-ink-placeholder"
          />
        </div>

        {/* Kind */}
        <Popover
          label="Kind of image"
          open={openMenu === 'kind'}
          onOpenChange={(o) => setOpenMenu(o ? 'kind' : null)}
          panelClassName="w-56"
          trigger={<Segment label="Kind" value={KIND_LABELS[creationType]} chevron />}
        >
          {AI_CREATION_TYPES.map((type) => (
            <MenuOption
              key={type.id}
              selected={type.id === creationType}
              onClick={() => {
                onCreationTypeChange(type.id);
                setOpenMenu(null);
              }}
            >
              <span className="flex-1">{type.label}</span>
              {type.id === creationType && <span aria-hidden>✓</span>}
            </MenuOption>
          ))}
        </Popover>

        {/* Size — the glyph is the shape of the output, so the choice can be read without the words. */}
        <Popover
          label="Image size"
          open={openMenu === 'size'}
          onOpenChange={(o) => setOpenMenu(o ? 'size' : null)}
          panelClassName="w-60"
          trigger={
            <>
              <RatioGlyph ratio={ratio} />
              <Segment label="Size" value={ratio.label} chevron />
            </>
          }
        >
          {ASPECT_RATIOS.map((r) => (
            <MenuOption
              key={r.id}
              selected={r.id === ratioId}
              onClick={() => {
                onRatioChange(r.id);
                setOpenMenu(null);
              }}
            >
              <span className="flex-1">
                {r.label}
                <span className="ml-1 text-2xs text-ink-faint">
                  {r.width}×{r.height}
                </span>
              </span>
              {r.id === ratioId && <span aria-hidden>✓</span>}
            </MenuOption>
          ))}
        </Popover>

        {/* Look — a gallery of outcomes, not a list of adjectives, with the chosen sample beside the words. */}
        <Popover
          label="Art style"
          open={openMenu === 'look'}
          onOpenChange={(o) => setOpenMenu(o ? 'look' : null)}
          panelClassName="w-[340px]"
          trigger={
            <>
              <img
                src={`./${style.sample}`}
                alt=""
                width={24}
                height={24}
                loading="lazy"
                className="h-6 w-6 shrink-0 rounded-[var(--radius-chip)] border border-line-soft object-cover"
              />
              <Segment label="Look" value={style.label} chevron />
            </>
          }
        >
          <div className="grid grid-cols-2 gap-1.5">
            {AI_ART_STYLES.map((s) => {
              const selected = s.id === artStyle;
              return (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => {
                    onArtStyleChange(s.id);
                    setOpenMenu(null);
                  }}
                  aria-pressed={selected}
                  className={`group rounded-[10px] border p-1 text-left transition-colors cursor-pointer ${
                    selected ? 'border-accent-line bg-accent-soft' : 'border-line hover:border-accent-line'
                  }`}
                >
                  <img
                    src={`./${s.sample}`}
                    alt=""
                    width={140}
                    height={78}
                    loading="lazy"
                    className="h-[58px] w-full rounded-[var(--radius-chip)] object-cover"
                  />
                  <span className="mt-1 block text-2xs font-semibold text-ink">{s.label}</span>
                  <span className="block text-[9px] leading-tight text-ink-muted">{s.bestFor}</span>
                  {s.needsCloud && (
                    <span className="mt-0.5 block text-[9px] font-semibold text-amber-700">
                      Cloud AI only
                    </span>
                  )}
                </button>
              );
            })}
          </div>
          <p className="mt-1.5 px-1 text-[9px] leading-snug text-ink-faint">
            Adds a style clause to every prompt — cloud engines get the words, Offline Art picks the nearest motif.
          </p>
        </Popover>

        {/* Variation */}
        <Popover
          label="How many variations"
          open={openMenu === 'variation'}
          onOpenChange={(o) => setOpenMenu(o ? 'variation' : null)}
          panelClassName="w-64"
          trigger={
            <>
              <VariationFan count={variation} />
              <Segment
                label="Variation"
                value={VARIATION_OPTIONS.find((o) => o.count === variation)?.label ?? 'One'}
              />
            </>
          }
        >
          {VARIATION_OPTIONS.map((option) => (
            <VariationRow
              key={option.count}
              option={option}
              selected={option.count === variation}
              available={option.count <= maxVariation}
              onPick={() => {
                onVariationChange(option.count);
                setOpenMenu(null);
              }}
            />
          ))}
          <p className="mt-1 px-1 text-[9px] leading-snug text-ink-faint">
            {engineMode === 'procedural'
              ? 'Offline Art draws each take locally, so five costs nothing but a moment.'
              : 'Cloud AI signs in once per batch; three at a time keeps the queue happy.'}
          </p>
        </Popover>

        </div>

        {/* Create — or, while a batch is in flight, the only way out of it. */}
        {isGenerating ? (
          <button
            type="button"
            onClick={onCancel}
            title="Cancel generation"
            className="ml-1.5 flex shrink-0 items-center gap-1.5 rounded-full border border-line bg-surface px-4 py-2.5 text-body font-medium text-ink transition-colors hover:bg-surface-sunken cursor-pointer"
          >
            <Loader2 size={14} className="animate-spin" aria-hidden />
            <span>Cancel</span>
            <X size={13} className="text-ink-muted" aria-hidden />
          </button>
        ) : (
          <button
            type="button"
            onClick={onCreate}
            disabled={!canCreate}
            className="ml-1.5 flex shrink-0 items-center gap-1.5 rounded-full bg-accent px-5 py-2.5 text-body font-medium text-white transition-colors hover:bg-accent-hover disabled:bg-line disabled:text-ink-faint cursor-pointer disabled:cursor-default"
          >
            <span>Create</span>
            <ArrowRight size={14} aria-hidden />
          </button>
        )}
      </div>

      {error && <p className="px-1 text-2xs font-semibold text-rose-700">{error}</p>}
    </div>
  );
};

/* ── bits ───────────────────────────────────────────────────────────────────────────────── */

const Segment: React.FC<{ label: string; value: string; chevron?: boolean }> = ({
  label,
  value,
  chevron,
}) => (
  <span className="flex min-w-0 flex-col leading-tight">
    <span className="text-2xs font-medium text-ink-muted">{label}</span>
    <span className="flex items-center gap-1 text-meta font-semibold text-ink">
      <span className="max-w-[88px] truncate md:max-w-[112px]">{value}</span>
      {chevron && <ChevronDown size={11} className="shrink-0 text-ink-faint" aria-hidden />}
    </span>
  </span>
);

/**
 * A rectangle in the shape of the chosen ratio.
 *
 * Two boxes and a scale factor is more honest than a square glyph beside the word "Widescreen": the shape is the thing
 * being chosen, and it stays legible at 15 px where three digits of arithmetic would not.
 */
const RatioGlyph: React.FC<{ ratio: AspectRatioSpec }> = ({ ratio }) => {
  const longest = Math.max(ratio.width, ratio.height);
  return (
    <span
      aria-hidden
      className="block shrink-0 rounded-[3px] border border-ink-faint"
      style={{
        width: Math.round((ratio.width / longest) * 15),
        height: Math.round((ratio.height / longest) * 15),
      }}
    />
  );
};

/**
 * Three offset cards with the count on them — the picker's idea, at bar size.
 *
 * Drawn with divs rather than an image so it inherits the ink colour and works in the dark theme without a second
 * asset.
 */
const VariationFan: React.FC<{ count: number }> = ({ count }) => (
  <span className="relative block h-[26px] w-[30px] shrink-0" aria-hidden>
    {[0, 1, 2].map((i) => {
      const shown = i < Math.min(3, count);
      return (
        <span
          key={i}
          className={`absolute top-0 h-[18px] w-[14px] rounded-[3px] border transition-all ${
            shown ? 'border-accent-line bg-accent-soft' : 'border-line bg-surface opacity-45'
          }`}
          style={{
            left: i * 7,
            transform: `rotate(${(i - 1) * 7}deg)`,
            top: i === 1 ? 1 : 2,
          }}
        />
      );
    })}
    <span className="absolute bottom-0 left-0 text-[9px] font-bold text-ink-muted">{count}×</span>
  </span>
);

const VariationRow: React.FC<{
  option: VariationOption;
  selected: boolean;
  available: boolean;
  onPick: () => void;
}> = ({ option, selected, available, onPick }) => (
  <button
    type="button"
    onClick={onPick}
    disabled={!available}
    aria-pressed={selected}
    className={`w-full rounded-[10px] px-2.5 py-2 text-left transition-colors ${
      selected ? 'bg-accent-soft' : available ? 'hover:bg-line-soft' : 'opacity-55'
    } ${available ? 'cursor-pointer' : 'cursor-default'}`}
  >
    <span className="flex items-center gap-2">
      <VariationFan count={option.count} />
      <span className="flex-1 leading-tight">
        <span className={`block text-meta font-semibold ${selected ? 'text-accent-ink' : 'text-ink'}`}>
          {option.label}
        </span>
        <span className="block text-[9.5px] text-ink-muted">{option.note}</span>
      </span>
      {selected && <span className="text-accent-ink" aria-hidden>✓</span>}
    </span>
  </button>
);
