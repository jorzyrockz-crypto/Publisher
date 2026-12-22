/**
 * Options — everything that is not on the bar.
 *
 * Two groups now, in the order a teacher needs them: which engine answers, and the craft dials that decide how one
 * take differs from the next.
 *
 * There used to be a third: a palette, four motif chips, detail and grain sliders, and a 2× print switch, all shown
 * only when the engine was `procedural`. They are gone, and not because they were badly made — they belonged to the
 * local renderer, which is now **Backdrop Studio**, its own tool, rendering at the page's own pixels instead of at one
 * of four picture ratios. Keeping a second copy of those dials here would mean two places to tune one engine, and the
 * copy in a prompt box would be the worse one: a prompt box implies the sentence steers the picture, and the
 * procedural renderer only ever read keywords from it.
 *
 * What is left in their place is a door. The engine row offers the two cloud modes, and under it sits one honest line
 * pointing at the tool that draws offline.
 */
import React from 'react';
import { X, RotateCw } from 'lucide-react';
import { Sparkles } from 'lucide-react';
import { AI_CLOUD_MODELS, type AICloudModel, type AIEngineMode } from '../../../utils/aiImageGenerator';
import type { AIStrength } from '../../../utils/aiPromptBuilder';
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

  /** Opens Backdrop Studio — the local renderer's own tool, and the only offline path left. */
  onOpenBackdropStudio: () => void;

  /** Style strength: how hard the chosen look pushes. */
  styleStrength: AIStrength;
  onStyleStrengthChange: (value: AIStrength) => void;
  /** Keep the picture inside the document's palette. */
  useDocumentColours: boolean;
  onUseDocumentColoursChange: (value: boolean) => void;
  /** The document palette shown beside the switch, so the colours are not a mystery. */
  documentColours: string[];
  /** Optional style reference picture. */
  referenceSrc: string | null;
  onReferenceFile: (file: File | null) => void;
  onClearReference: () => void;
  /** True when the chosen engine reads a reference picture (Gemini). */
  referenceSupported: boolean;
  /** The exact string the selected engine will receive. Read-only, selectable, no copy button unless asked for. */
  composedPrompt: string;
}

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
  onOpenBackdropStudio,
  styleStrength,
  onStyleStrengthChange,
  useDocumentColours,
  onUseDocumentColoursChange,
  documentColours,
  referenceSrc,
  onReferenceFile,
  onClearReference,
  referenceSupported,
  composedPrompt,
}) => {
  if (!open) return null;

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
          <div className="grid grid-cols-2 gap-1 rounded-[10px] bg-line-soft p-1">
            {(['hybrid', 'cloud'] as const).map((mode) => (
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

          {cloudModel === 'gemini' && (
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

        {/* Style controls */}
        <Section title="Style controls">
          <div className="space-y-1">
            <span className="text-meta text-ink-body">Style strength</span>
            <div className="grid grid-cols-3 gap-1 rounded-[10px] bg-line-soft p-1">
              {(['low', 'medium', 'high'] as const).map((level) => (
                <button
                  key={level}
                  type="button"
                  onClick={() => onStyleStrengthChange(level)}
                  aria-pressed={styleStrength === level}
                  className={`min-h-[32px] rounded-[7px] py-1.5 text-2xs font-bold capitalize transition-colors cursor-pointer ${
                    styleStrength === level
                      ? 'bg-surface text-accent-ink shadow-xs'
                      : 'text-ink-muted hover:text-ink'
                  }`}
                >
                  {level}
                </button>
              ))}
            </div>
          </div>

          <label className="flex min-h-[36px] items-center justify-between gap-2 text-meta text-ink-body cursor-pointer">
            <span>Use document colours</span>
            <input
              type="checkbox"
              checked={useDocumentColours}
              onChange={(e) => onUseDocumentColoursChange(e.target.checked)}
              className="h-4 w-4 accent-accent cursor-pointer"
            />
          </label>
          {useDocumentColours && (
            <div className="space-y-1 rounded-[8px] border border-line bg-surface-sunken px-2 py-1.5">
              <div className="flex items-center gap-1" aria-hidden>
                {documentColours.map((hex) => (
                  <span
                    key={hex}
                    className="h-4 w-4 rounded-full border border-black/10"
                    style={{ backgroundColor: hex }}
                  />
                ))}
              </div>
              <p className="text-[9.5px] leading-snug text-ink-muted">
                Adds these {documentColours.join(', ')} to the prompt. The picture may not match them exactly.
              </p>
            </div>
          )}

          <div className="space-y-1">
            <span className="text-meta text-ink-body">Style reference picture (Gemini only)</span>
            <div className="flex items-center gap-1.5">
              {referenceSrc && (
                <img
                  src={referenceSrc}
                  alt="Style reference"
                  className={`h-10 w-10 rounded-[7px] border border-line object-cover ${
                    referenceSupported ? '' : 'opacity-40'
                  }`}
                />
              )}
              <label
                aria-disabled={!referenceSupported}
                title={
                  referenceSupported
                    ? 'Add a picture for Gemini to use as a style reference'
                    : 'Select the Gemini Cloud model first'
                }
                className={`flex min-h-[36px] items-center rounded-[8px] border border-line px-2 py-1.5 text-2xs font-bold ${
                  referenceSupported
                    ? 'cursor-pointer bg-surface text-accent-ink hover:bg-accent-soft'
                    : 'cursor-not-allowed bg-surface-sunken text-ink-faint'
                }`}
              >
                <input
                  type="file"
                  accept="image/*"
                  disabled={!referenceSupported}
                  className="hidden"
                  onChange={(e) => {
                    onReferenceFile(e.target.files?.[0] ?? null);
                    e.target.value = '';
                  }}
                />
                {referenceSrc ? 'Replace reference' : 'Add reference image'}
              </label>
              {referenceSrc && (
                <button
                  type="button"
                  onClick={onClearReference}
                  className="min-h-[36px] rounded-[8px] border border-line bg-surface px-2 py-1.5 text-2xs font-bold text-ink-muted hover:bg-surface-sunken cursor-pointer"
                >
                  Clear
                </button>
              )}
            </div>
            {referenceSrc && !referenceSupported ? (
              <p
                role="status"
                className="rounded-[8px] border border-amber-300 bg-amber-50 px-2 py-1.5 text-[9.5px] leading-snug text-amber-900"
              >
                The reference picture is ignored with this engine. Only Gemini uses a reference picture.
                Switch the Cloud model to Gemini, or clear the reference.
              </p>
            ) : (
              <p className="text-[9.5px] leading-snug text-ink-muted">
                {referenceSupported
                  ? 'Gemini reads the picture itself as a style reference.'
                  : 'Reference pictures work only with the Gemini Cloud model.'}
              </p>
            )}
          </div>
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

        {/*
          The door. Not a third engine in a segmented control — the local renderer is a tool of its own now, with a
          preview at the page's real proportions and controls that fit what it actually draws. A switch here would
          promise the same surface for a different job, which is the mistake this whole round is undoing.
        */}
        <Section title="No connection?">
          <div className="rounded-[10px] border border-line bg-surface-sunken px-2.5 py-2">
            <p className="text-[10px] leading-relaxed text-ink-body">
              <b className="text-ink">Backdrop Studio</b> draws grounds, paper textures and patterns in this browser —
              no key, no sign-in, no connection. It works at your page&rsquo;s exact size, so nothing is cropped.
            </p>
            <button
              type="button"
              onClick={onOpenBackdropStudio}
              className="mt-1.5 flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-[8px] border border-accent-line bg-accent-soft px-2 py-1.5 text-2xs font-bold text-accent-ink transition-colors hover:bg-accent-soft/70"
            >
              <Sparkles size={11} />
              Open Backdrop Studio
            </button>
          </div>
        </Section>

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
