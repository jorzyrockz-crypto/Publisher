/**
 * Options — everything that is not on the bar.
 *
 * Three groups, in the order a teacher needs them: which engine answers, what the picture is drawn from (only for the
 * engine that draws), and the craft dials that decide how one take differs from the next.
 *
 * The palette is here rather than on the bar because it is a property of **Offline Art** alone — the renderer reads
 * four colours and paints with them, and a cloud model would ignore them while still looking like it accepted them.
 * So it is not merely tucked away; it is rendered only when the engine is `procedural`, which is the honest version of
 * a control that only sometimes does anything.
 *
 * The sheet is a sibling of the gallery inside the modal, not a floating card: it slides over the gallery from the
 * bar's bottom edge, so the bar stays visible and the teacher can still see what they are tuning.
 */
import React from 'react';
import { X, RotateCw } from 'lucide-react';
import { ColorInput } from '../../common/ColorInput';
import {
  AI_CLOUD_MODELS,
  PROCEDURAL_MOTIFS,
  type AICloudModel,
  type AIEngineMode,
  type ProceduralMotif,
} from '../../../utils/aiImageGenerator';
import { ENGINE_DESCRIPTIONS, ENGINE_LABELS } from '../../../constants/studioBarOptions';

export interface OptionsSheetProps {
  open: boolean;
  onClose: () => void;

  engineMode: AIEngineMode;
  onEngineChange: (mode: AIEngineMode) => void;

  cloudModel: AICloudModel;
  onCloudModelChange: (model: AICloudModel) => void;

  geminiApiKey: string;
  onGeminiApiKeyChange: (key: string) => void;

  negativePrompt: string;
  onNegativePromptChange: (value: string) => void;

  seed: number;
  /** A typed seed. `onReroll` keeps its meaning: pick a random one. */
  onSeedChange: (seed: number) => void;
  onReroll: () => void;

  motif: ProceduralMotif;
  onMotifChange: (motif: ProceduralMotif) => void;
  complexity: number;
  onComplexityChange: (value: number) => void;
  grain: number;
  onGrainChange: (value: number) => void;
  hdPrint: boolean;
  onHdPrintChange: (value: boolean) => void;

  useCustomPalette: boolean;
  onUseCustomPaletteChange: (value: boolean) => void;
  customPalette: { bg1: string; bg2: string; accent1: string; accent2: string };
  onCustomPaletteChange: (next: { bg1: string; bg2: string; accent1: string; accent2: string }) => void;

  /** The exact string the selected engine will receive. Read-only, selectable, no copy button unless asked for. */
  composedPrompt: string;
}

const PALETTE_KEYS = [
  { key: 'bg1', label: 'BG 1' },
  { key: 'bg2', label: 'BG 2' },
  { key: 'accent1', label: 'Art 1' },
  { key: 'accent2', label: 'Art 2' },
] as const;

export const OptionsSheet: React.FC<OptionsSheetProps> = ({
  open,
  onClose,
  engineMode,
  onEngineChange,
  cloudModel,
  onCloudModelChange,
  geminiApiKey,
  onGeminiApiKeyChange,
  negativePrompt,
  onNegativePromptChange,
  seed,
  onSeedChange,
  onReroll,
  motif,
  onMotifChange,
  complexity,
  onComplexityChange,
  grain,
  onGrainChange,
  hdPrint,
  onHdPrintChange,
  useCustomPalette,
  onUseCustomPaletteChange,
  customPalette,
  onCustomPaletteChange,
  composedPrompt,
}) => {
  if (!open) return null;
  const offline = engineMode === 'procedural';

  return (
    <aside
      aria-label="Studio options"
      className="absolute inset-y-0 right-0 z-10 flex w-[452px] max-w-[92%] flex-col border-l border-line bg-[var(--sp-glass-strong)] shadow-[-18px_0_48px_rgba(21,35,45,0.12)] backdrop-blur-[var(--sp-glass-blur)]"
    >
      <header className="flex shrink-0 items-center justify-between border-b border-[#eef1f5] px-4 py-2.5">
        <h3 className="text-lead font-semibold text-ink">Options</h3>
        <button
          type="button"
          onClick={onClose}
          className="flex items-center gap-1 rounded-[8px] px-2 py-1 text-meta font-bold text-accent-ink transition-colors hover:bg-accent-soft cursor-pointer"
        >
          <X size={12} />
          Done
        </button>
      </header>

      <div className="min-h-0 flex-1 space-y-3 overflow-y-auto px-4 py-3">
        {/* Engine */}
        <Section title="Engine">
          <div className="grid grid-cols-3 gap-1 rounded-[10px] bg-line-soft p-1">
            {(['hybrid', 'cloud', 'procedural'] as const).map((mode) => (
              <button
                key={mode}
                type="button"
                onClick={() => onEngineChange(mode)}
                aria-pressed={engineMode === mode}
                className={`rounded-[7px] py-1.5 text-2xs font-bold transition-colors cursor-pointer ${
                  engineMode === mode
                    ? 'bg-surface text-accent-ink shadow-xs'
                    : 'text-ink-muted hover:text-ink'
                }`}
              >
                {ENGINE_LABELS[mode]}
              </button>
            ))}
          </div>
          <p className="text-[9.5px] leading-snug text-ink-muted">{ENGINE_DESCRIPTIONS[engineMode]}</p>

          {engineMode !== 'procedural' && (
            <label className="flex items-center justify-between gap-2 pt-0.5 text-meta text-ink-body">
              <span>Cloud model</span>
              <select
                value={cloudModel}
                onChange={(e) => onCloudModelChange(e.target.value as AICloudModel)}
                className="rounded-[8px] border border-line bg-surface px-2 py-1 text-meta text-ink outline-none focus:border-accent-focus"
              >
                {AI_CLOUD_MODELS.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.label}
                  </option>
                ))}
              </select>
            </label>
          )}

          {cloudModel === 'gemini' && engineMode !== 'procedural' && (
            <label className="block space-y-1 pt-0.5">
              <span className="flex items-center justify-between text-meta text-ink-body">
                <span>Gemini API key</span>
                <span className="text-[9.5px] text-ink-faint">
                  {geminiApiKey ? 'saved on this machine' : 'optional'}
                </span>
              </span>
              <input
                type="password"
                value={geminiApiKey}
                onChange={(e) => onGeminiApiKeyChange(e.target.value)}
                placeholder="Paste Gemini API key…"
                className="w-full rounded-[8px] border border-line bg-surface-sunken px-2 py-1 text-meta text-ink outline-none focus:border-accent-focus"
              />
            </label>
          )}
        </Section>

        {/* Craft */}
        <Section title="Craft">
          <div className="flex items-center gap-2">
            <label className="flex flex-1 items-center gap-2 text-meta text-ink-body">
              <span className="shrink-0">Seed</span>
              <input
                type="number"
                value={seed}
                onChange={(e) => {
                  const next = Number(e.target.value);
                  if (Number.isFinite(next)) onSeedChange(Math.max(0, Math.floor(next)));
                }}
                className="w-full rounded-[8px] border border-line bg-surface-sunken px-2 py-1 font-mono text-meta text-ink outline-none focus:border-accent-focus"
              />
            </label>
            <button
              type="button"
              onClick={onReroll}
              title="New random seed"
              className="flex items-center gap-1 rounded-[8px] border border-line bg-surface px-2 py-1.5 text-2xs font-bold text-accent-ink transition-colors hover:bg-accent-soft cursor-pointer"
            >
              <RotateCw size={11} />
              Reroll
            </button>
          </div>

          <label className="block space-y-1">
            <span className="text-meta text-ink-body">Avoid (negative prompt)</span>
            <input
              type="text"
              value={negativePrompt}
              onChange={(e) => onNegativePromptChange(e.target.value)}
              placeholder="blurry, watermark, distorted text…"
              className="w-full rounded-[8px] border border-line bg-surface-sunken px-2 py-1 text-meta text-ink outline-none focus:border-accent-focus"
            />
          </label>
        </Section>

        {/* Offline Art only — the palette and the dials belong to the renderer that reads them. */}
        {offline && (
          <Section title="Offline Art" badge="This engine only">
            <div className="grid grid-cols-4 gap-1">
              {PROCEDURAL_MOTIFS.map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => onMotifChange(m.id)}
                  aria-pressed={motif === m.id}
                  className={`rounded-[7px] border px-1 py-1 text-[9.5px] font-semibold transition-colors cursor-pointer ${
                    motif === m.id
                      ? 'border-accent-line bg-accent-soft text-accent-ink'
                      : 'border-line bg-surface-sunken text-ink-muted hover:text-ink'
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>

            <Slider label="Detail" value={complexity} min={1} max={10} onChange={onComplexityChange} />
            <Slider label="Grain" value={grain} min={0} max={100} onChange={onGrainChange} suffix="%" />

            <label className="flex items-center justify-between text-meta text-ink-body">
              <span>2× print-HD size</span>
              <input
                type="checkbox"
                checked={hdPrint}
                onChange={(e) => onHdPrintChange(e.target.checked)}
                className="accent-[#6e56cf]"
              />
            </label>

            <div className="space-y-1 pt-0.5">
              <label className="flex items-center gap-1.5 text-meta text-ink-body cursor-pointer">
                <input
                  type="checkbox"
                  checked={useCustomPalette}
                  onChange={(e) => onUseCustomPaletteChange(e.target.checked)}
                  className="accent-[#6e56cf]"
                />
                <span>Custom colours</span>
              </label>
              {useCustomPalette && (
                <div className="grid grid-cols-4 gap-1.5 rounded-[10px] border border-line bg-surface-sunken p-1.5">
                  {PALETTE_KEYS.map((item) => (
                    <div key={item.key} className="flex flex-col items-center gap-0.5">
                      <ColorInput
                        value={customPalette[item.key]}
                        onChange={(e) =>
                          onCustomPaletteChange({ ...customPalette, [item.key]: e.target.value })
                        }
                        className="h-6 w-6 rounded-full border border-line p-0 cursor-pointer"
                        target="fill"
                      />
                      <span className="text-[9px] font-semibold text-ink-muted">{item.label}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </Section>
        )}

        {/* What the engine actually receives. Not an option, a receipt. */}
        <Section title="What gets sent">
          <p className="max-h-24 select-text overflow-y-auto rounded-[8px] border border-line bg-surface-sunken px-2 py-1.5 text-[10px] leading-relaxed text-ink-body">
            {composedPrompt}
          </p>
        </Section>
      </div>
    </aside>
  );
};

const Section: React.FC<{ title: string; badge?: string; children: React.ReactNode }> = ({
  title,
  badge,
  children,
}) => (
  <section className="space-y-1.5">
    <div className="flex items-center justify-between">
      <h4 className="text-[9.5px] font-bold uppercase tracking-[0.12em] text-ink-faint">{title}</h4>
      {badge && <span className="text-[9px] font-semibold text-amber-700">{badge}</span>}
    </div>
    {children}
  </section>
);

const Slider: React.FC<{
  label: string;
  value: number;
  min: number;
  max: number;
  onChange: (value: number) => void;
  suffix?: string;
}> = ({ label, value, min, max, onChange, suffix = '' }) => (
  <label className="block">
    <span className="flex justify-between text-2xs font-semibold text-ink-muted">
      <span>{label}</span>
      <span>
        {value}
        {suffix}
      </span>
    </span>
    <input
      type="range"
      min={min}
      max={max}
      value={value}
      onChange={(e) => onChange(Number(e.target.value))}
      className="w-full cursor-pointer accent-[#6e56cf]"
    />
  </label>
);
