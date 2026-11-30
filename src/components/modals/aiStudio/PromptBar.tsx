/**
 * The Create bar: one row, five controls, and the button they describe.
 *
 * Everything the studio needs before a picture exists is on this line — what to draw, what kind of thing it is, its
 * shape, what it should look like, and how many takes. What is *not* here is anything that only one engine can honour
 * (the offline palette, the seed, the motif); those live behind Options, where they can be labelled.
 *
 * Layout is flex, not percentages. An earlier sketch summed the percentage widths to 115 % and quietly truncated the
 * prompt; the rule now is that the prompt is the only thing that flexes, every other segment has a fixed width, and
 * Create is sized by its own content. The prompt keeps a floor of 220 px so typing never gets tighter than a
 * sentence, and the whole bar scrolls horizontally below that rather than squashing its labels to unreadable.
 */
import React, { useRef, useEffect } from 'react';
import { ArrowRight, ChevronDown, Loader2, Square, X } from 'lucide-react';
import {
  AI_CREATION_TYPES,
  AI_ART_STYLES,
  ASPECT_RATIOS,
  type AIArtStyle,
  type AICreationType,
  type AIAspectRatio,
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

/** Which of the three menus is open. One at a time — two menus over one bar is a puzzle, not a picker. */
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
        className={`flex items-stretch overflow-x-auto rounded-[14px] border bg-surface transition-colors ${
          error ? 'border-rose-300' : 'border-line focus-within:border-accent-focus'
        }`}
      >
        {/* Describe — the only segment that flexes. */}
        <div className="flex-1 min-w-[220px] px-4 py-2.5">
          <label htmlFor="studio-prompt" className="block text-2xs font-medium text-ink-faint">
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
            placeholder="A cosy reading corner, watercolour…"
            className="mt-0.5 w-full resize-none bg-transparent text-body text-ink outline-none placeholder:text-ink-faint"
          />
        </div>

        <Divider />

        {/* Kind */}
        <Popover
          label="Kind of image"
          open={openMenu === 'kind'}
          onOpenChange={(o) => setOpenMenu(o ? 'kind' : null)}
          panelClassName="w-56"
          trigger={
            <>
              <Segment label="Kind" value={KIND_LABELS[creationType]} chevron />
            </>
          }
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

        <Divider />

        {/* Size */}
        <Popover
          label="Image size"
          open={openMenu === 'size'}
          onOpenChange={(o) => setOpenMenu(o ? 'size' : null)}
          panelClassName="w-60"
          trigger={
            <>
              <Square size={13} className="text-ink-muted" aria-hidden />
              <Segment label="Size" value={ratio.label.split(' (')[0]} chevron />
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

        <Divider />

        {/* Look — a gallery of outcomes, not a list of adjectives. */}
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
                width={26}
                height={26}
                loading="lazy"
                className="h-[26px] w-[26px] rounded-[6px] object-cover"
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
                    className="h-[58px] w-full rounded-[6px] object-cover"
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

        <Divider />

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

        {/* Create */}
        <div className="flex shrink-0 items-center gap-1 pr-1.5">
          {isGenerating && (
            <button
              type="button"
              onClick={onCancel}
              title="Cancel generation"
              className="flex h-9 w-9 items-center justify-center rounded-[10px] text-ink-muted transition-colors hover:bg-rose-50 hover:text-rose-700 cursor-pointer"
            >
              <X size={15} />
            </button>
          )}
          <button
            type="button"
            onClick={onCreate}
            disabled={!canCreate}
            className="flex h-9 items-center gap-1.5 rounded-[10px] bg-accent px-4 text-meta font-semibold text-white transition-colors hover:bg-accent-hover disabled:bg-line disabled:text-ink-faint cursor-pointer disabled:cursor-default"
          >
            {isGenerating ? (
              <>
                <Loader2 size={13} className="animate-spin" aria-hidden />
                <span>Creating…</span>
              </>
            ) : (
              <>
                <span>Create</span>
                <ArrowRight size={13} aria-hidden />
              </>
            )}
          </button>
        </div>
      </div>

      {error && <p className="px-1 text-2xs font-semibold text-rose-700">{error}</p>}
    </div>
  );
};

/* ── bits ───────────────────────────────────────────────────────────────────────────────── */

const Divider: React.FC = () => <div className="my-2.5 w-px shrink-0 self-stretch bg-line" aria-hidden />;

const Segment: React.FC<{ label: string; value: string; chevron?: boolean }> = ({
  label,
  value,
  chevron,
}) => (
  <span className="flex min-w-0 flex-col leading-tight">
    <span className="text-2xs font-medium text-ink-faint">{label}</span>
    <span className="flex items-center gap-1 text-meta font-semibold text-ink">
      <span className="truncate max-w-[110px]">{value}</span>
      {chevron && <ChevronDown size={11} className="shrink-0 text-ink-faint" aria-hidden />}
    </span>
  </span>
);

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
