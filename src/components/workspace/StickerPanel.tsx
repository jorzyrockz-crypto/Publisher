import React from 'react';
import { CaretsToAxisDashedHorizontal, CaretsToAxisDashedVertical, Eraser, Loader2 } from 'lucide-react';
import { usePublisher } from '../../context/PublisherContext';
import { removeImageBackground } from '../../utils/bgRemoval';
import { getBackdropColorUnder } from '../../utils/brandRebrand';
import {
  extractSvgPalette,
  getSmartRecolorTargets,
  isSvgDataUri,
  smartRecolorSvg,
  type SmartRecolorMode,
} from '../../utils/svgRecolor';
import {
  STICKER_DEFAULTS,
  STICKER_FINISHES,
  STICKER_OUTLINE_PRESETS,
  STICKER_OUTLINE_SWATCHES,
  STICKER_PEEL_ANGLES,
  STICKER_RING_ON_WIDTH,
  stickerOutlineColourPatch,
  stickerPaint,
} from '../../utils/stickerStyle';
import { STICKER_BACKGROUND_CARD, STICKER_CARD } from '../../utils/revealDrawerCard';
import { DrawerCard as Card } from './DrawerCard';
import { DrawerSlider as Slider } from './DrawerSlider';
import { drawerChip as CHIP, drawerSwatch as swatchStyle } from '../../constants/drawerStyles';
import type { StickerColourRole } from '../../types/colourControl';
import type { ImageElement } from '../../types/publisher';

/**
 * A sticker, in the drawer.
 *
 * Step 10 of `docs/edit-panel.md`. A sticker is an image in sticker mode (`isStickerImage`: `isSticker`, or the
 * Picture panel's Sticker look), painted without a frame: a die-cut rim that hugs the artwork's own edge rather
 * than its box. Until this panel the left side had *nothing* for one — the drawer handed every picture to
 * `PicturePanel` except a sticker, whose frame and outline controls would have done nothing anyway — and the
 * rim, the finish, the tilt, the artwork's colours and the background all lived in the Inspector's "Sticker
 * Studio" card. That card is deleted; this is the whole of it, and the canvas bar's Sticker button opens it.
 *
 *   · **Sticker** — the way back to a plain picture. The Picture panel has the way in.
 *   · **Die-cut outline** — the rim: four presets, a 0–14 px slider and six one-press colours; and the second
 *     ring outside it, its colour and its width.
 *   · **Finish** — matte, glossy, puffy or neon, and the neon's glow colour.
 *   · **Peel angle** — five tilts, and flip. Any other angle is the Rotation field above.
 *   · **Artwork colours** — for SVG art only: every colour the art uses, each a button that replaces it, and
 *     Brand, Mono and Soft, which re-map the whole drawing onto the brand kit or the surface it sits on.
 *   · **Background** — cut the background out of a raster sticker, and put it back.
 *
 * Colour is *not* a `ColorInput`: `check:colour-panel` requires the Smart Colour panel in a drawer, so the
 * rim, the ring and the glow are buttons that open it on a role of their own (`outline`, `ring`, `glow` —
 * three fields, so three roles), and each artwork colour opens it on `kind: 'artwork'`.
 *
 * Every number and colour here is what is *painted*, not what is stored: `stickerPaint` is the one place the
 * defaults live, and both renderers read it. An unset rim is a 5 px white one, so that is what the slider and
 * the swatch say — the field alone is `undefined`.
 *
 * Where it deliberately differs from the card it replaced — each one a place the card was wrong, not a feature:
 *
 *   · **A colour brings a width.** The card's swatches wrote a colour and nothing else, so a colour picked on a
 *     sticker whose rim was set to None changed nothing you could see. `stickerOutlineColourPatch` gives the
 *     rim its default width when none is painted — text does the same for a stroke and a border.
 *   · **A failed cut-out says so.** The card awaited the removal in a `try`/`finally` with no `catch`, so a
 *     picture it could not clean became an unhandled rejection and a button that quietly stopped. This shows
 *     the message `PicturePanel` shows.
 *   · **A role is offered when it is worn.** The colour panel tabs a ring only while the ring is on and a glow
 *     only under Neon, so there is no swatch for a colour nothing paints.
 *
 * What it does *not* fix, because the card did not: the exporter draws no sheen for Glossy (the screen does),
 * so a glossy sticker prints as a matte one. Every write goes through `updateElement`, as the card's did.
 */

const px = (value: number) => `${value}px`;

/** One colour, one button, one Smart Colour role — a colour in a drawer is never a popover. */
const ColourButton: React.FC<{
  sticker: ImageElement;
  role: StickerColourRole;
  /** What the button says. */
  text: string;
  /** What the Smart Colour panel is titled when it opens. */
  panel: string;
  colour: string;
  className?: string;
}> = ({ sticker, role, text, panel, colour, className = '' }) => {
  const { openColourControl } = usePublisher();
  return (
    <button
      type="button"
      onClick={() => openColourControl({ kind: 'sticker', elementId: sticker.id, role, label: panel })}
      className={`${CHIP(false)} flex items-center justify-center gap-1.5 ${className}`}
      title={`${panel} — smart colours`}
    >
      <span className="h-3 w-3 shrink-0 rounded-full border border-black/15" style={swatchStyle(colour)} />
      {text}
    </button>
  );
};

export const StickerPanel: React.FC<{ sticker: ImageElement }> = ({ sticker }) => {
  const { updateElement, openColourControl, activePage, project, isEditingMaster, activeBrandKit } = usePublisher();
  const [cleaning, setCleaning] = React.useState(false);
  const [notice, setNotice] = React.useState<string | null>(null);

  const patch = (values: Partial<ImageElement>) => updateElement(sticker.id, values);

  // One resolution per render, through the function both renderers use: what the controls show is what is painted.
  const paint = stickerPaint(sticker);
  const ringOn = paint.ringWidth > 0;

  /**
   * Cut the background out. Starts from the original, so a second press re-cleans the source instead of eating
   * into the cut-out, and keeps that original for Restore. The card passed its own never-changed defaults
   * (flood, auto, 28, 1) — which are `removeImageBackground`'s own, so there is nothing to pass.
   */
  const removeBackground = async () => {
    const source = sticker.originalSrc || sticker.src;
    if (!source || cleaning) return;
    setCleaning(true);
    setNotice(null);
    try {
      const cleaned = await removeImageBackground(source);
      patch({ originalSrc: sticker.originalSrc || sticker.src, src: cleaned, bgRemoved: true });
    } catch {
      setNotice('That sticker could not be cut out automatically. Try art with a plainer background.');
    } finally {
      setCleaning(false);
    }
  };

  // ── Artwork colours: only an SVG has colours to replace ────────────────────────────────────────────────
  const isSvg = isSvgDataUri(sticker.src);
  const palette = isSvg ? extractSvgPalette(sticker.src) : [];
  // What the page is under the sticker decides what "readable" means for Mono and Soft, so it is looked up
  // against the page's (or the master's) own elements, the way the Inspector's card did.
  const siblings = isEditingMaster ? project.masterPage?.elements || [] : activePage.elements;
  const artSvg = palette.length > 0;
  const baseSrc = sticker.originalSrc && isSvgDataUri(sticker.originalSrc) ? sticker.originalSrc : sticker.src;
  const backdrop = artSvg
    ? getBackdropColorUnder(sticker, siblings, activePage.backgroundColor || '#ffffff')
    : '#ffffff';
  const targets = artSvg ? getSmartRecolorTargets(activeBrandKit, backdrop) : null;
  const modes: { id: SmartRecolorMode; label: string; hint: string; swatches: string[] }[] = targets
    ? [
        {
          id: 'brand',
          label: 'Brand',
          hint: `Map the art onto ${activeBrandKit.name}`,
          swatches: [targets.dominant, targets.secondary, targets.accent],
        },
        { id: 'mono', label: 'Mono', hint: 'One ink colour, guaranteed readable on this surface', swatches: [targets.ink] },
        { id: 'tint', label: 'Soft', hint: 'Quiet watermark tint blended into the backdrop', swatches: [targets.dominant] },
      ]
    : [];
  const applyMode = (mode: SmartRecolorMode) => {
    const next = smartRecolorSvg(baseSrc, activeBrandKit, backdrop, mode);
    if (!next || next === sticker.src) return;
    patch({ originalSrc: baseSrc, src: next });
  };

  return (
    <div className="space-y-3">
      <Card
        id={STICKER_CARD}
        title="Sticker"
        hint="The outline follows the artwork's own edge, not a box around it."
      >
        <button
          type="button"
          onClick={() => patch({ isSticker: false, effectPreset: 'none' })}
          className={`${CHIP(false)} w-full`}
          title="Switch to the rectangular Picture tools"
        >
          Turn back into a picture
        </button>
      </Card>

      <Card title="Die-cut outline">
        <div className="grid grid-cols-4 gap-1">
          {STICKER_OUTLINE_PRESETS.map((preset) => {
            const active = paint.outlineWidth === preset.width;
            return (
              <button
                key={preset.label}
                type="button"
                aria-pressed={active}
                onClick={() => patch({ stickerOutlineWidth: preset.width })}
                className={CHIP(active)}
              >
                {preset.label}
              </button>
            );
          })}
        </div>
        <Slider
          label="Outline width"
          value={paint.outlineWidth}
          min={0}
          max={14}
          format={px}
          resetTo={STICKER_DEFAULTS.outlineWidth}
          onChange={(stickerOutlineWidth) => patch({ stickerOutlineWidth })}
        />
        <div className="flex items-center justify-between gap-1.5">
          <div className="flex items-center gap-1">
            {STICKER_OUTLINE_SWATCHES.map((colour) => {
              const active = paint.outlineColour.toLowerCase() === colour;
              return (
                <button
                  key={colour}
                  type="button"
                  aria-label={`Outline ${colour}`}
                  aria-pressed={active}
                  title={colour}
                  // A colour on a sticker with no rim brings the rim's default width, so the press is visible.
                  onClick={() => patch(stickerOutlineColourPatch(sticker, colour))}
                  style={{ backgroundColor: colour }}
                  className={`h-4 w-4 cursor-pointer rounded-full border transition ${
                    active ? 'scale-110 border-[#161a22] ring-2 ring-[#6e56cf]' : 'border-[#cbd5e1]'
                  }`}
                />
              );
            })}
          </div>
          <ColourButton
            sticker={sticker}
            role="outline"
            text="More"
            panel="Sticker outline"
            colour={paint.outlineColour}
          />
        </div>

        <div className="space-y-2 border-t border-[#e5e9ee] pt-2">
          <label className="flex cursor-pointer items-center justify-between gap-2">
            <span className="text-[11px] font-semibold text-[#161a22]">Double ring</span>
            <input
              type="checkbox"
              checked={ringOn}
              onChange={() => patch({ stickerOutlineWidth2: ringOn ? 0 : STICKER_RING_ON_WIDTH })}
              className="h-3.5 w-3.5 cursor-pointer accent-[#6e56cf]"
              aria-label="Double ring"
            />
          </label>
          {ringOn && (
            <div className="grid grid-cols-2 gap-2">
              <Slider
                label="Ring width"
                value={paint.ringWidth}
                min={1}
                max={10}
                format={px}
                resetTo={STICKER_RING_ON_WIDTH}
                onChange={(stickerOutlineWidth2) => patch({ stickerOutlineWidth2 })}
              />
              <ColourButton
                sticker={sticker}
                role="ring"
                text="Ring"
                panel="Outer ring"
                colour={paint.ringColour}
                className="self-end"
              />
            </div>
          )}
        </div>
      </Card>

      <Card title="Finish">
        <div className="grid grid-cols-2 gap-1">
          {STICKER_FINISHES.map((finish) => {
            const active = paint.finish === finish.id;
            return (
              <button
                key={finish.id}
                type="button"
                aria-pressed={active}
                onClick={() => patch({ stickerFinish: finish.id })}
                className={CHIP(active)}
              >
                {finish.label}
              </button>
            );
          })}
        </div>
        {paint.finish === 'neon' && (
          <ColourButton
            sticker={sticker}
            role="glow"
            text="Neon glow"
            panel="Neon glow"
            colour={paint.glowColour}
            className="w-full"
          />
        )}
      </Card>

      <Card title="Peel angle" hint="Any other angle is Rotation, under Position & size.">
        <div className="grid grid-cols-5 gap-1">
          {STICKER_PEEL_ANGLES.map((degrees) => {
            const active = Math.round(sticker.rotation || 0) === degrees;
            return (
              <button
                key={degrees}
                type="button"
                aria-pressed={active}
                onClick={() => patch({ rotation: degrees })}
                className={CHIP(active)}
              >
                {degrees}°
              </button>
            );
          })}
        </div>
        {/* A mirror left to right is drawn across a vertical axis, so Flip H wears the vertical-axis glyph. In lucide 1.x
            the old `FlipHorizontal2` / `FlipVertical2` names are aliases for the opposite pictures (carets to a
            horizontal axis, and to a vertical one), so the glyphs are named for what they draw. */}
        <div className="grid grid-cols-2 gap-1">
          <button
            type="button"
            aria-pressed={Boolean(sticker.flipH)}
            onClick={() => patch({ flipH: !sticker.flipH })}
            className={`${CHIP(Boolean(sticker.flipH))} flex items-center justify-center gap-1`}
            title="Flip left to right"
          >
            <CaretsToAxisDashedVertical size={11} /> Flip H
          </button>
          <button
            type="button"
            aria-pressed={Boolean(sticker.flipV)}
            onClick={() => patch({ flipV: !sticker.flipV })}
            className={`${CHIP(Boolean(sticker.flipV))} flex items-center justify-center gap-1`}
            title="Flip top to bottom"
          >
            <CaretsToAxisDashedHorizontal size={11} /> Flip V
          </button>
        </div>
      </Card>

      {artSvg && (
        <Card
          title="Artwork colours"
          hint="Each dot replaces one colour everywhere it appears in the drawing."
        >
          <div className="flex flex-wrap items-center gap-1.5">
            {palette.map((colour) => (
              <button
                key={colour}
                type="button"
                aria-label={`Replace ${colour}`}
                title={`Replace ${colour}`}
                onClick={() =>
                  openColourControl({ kind: 'artwork', elementId: sticker.id, from: colour, label: 'Artwork colour' })
                }
                className="h-5 w-5 cursor-pointer rounded-full border border-black/15 transition hover:scale-110"
                style={swatchStyle(colour)}
              />
            ))}
          </div>
          <div className="grid grid-cols-3 gap-1">
            {modes.map((mode) => (
              <button
                key={mode.id}
                type="button"
                title={mode.hint}
                onClick={() => applyMode(mode.id)}
                className="flex cursor-pointer flex-col items-center gap-1 rounded-[7px] border border-[#e5e9ee] bg-white py-1.5 text-[#4a5661] transition hover:bg-[#f4f2ff] hover:text-[#5c4bb8]"
              >
                <span className="flex items-center -space-x-1">
                  {mode.swatches.map((swatch, index) => (
                    <span
                      key={`${mode.id}-${index}`}
                      className="block h-2.5 w-2.5 rounded-full border border-white"
                      style={{ backgroundColor: swatch }}
                    />
                  ))}
                </span>
                <span className="text-[9px] font-bold">{mode.label}</span>
              </button>
            ))}
          </div>
          {sticker.originalSrc && isSvgDataUri(sticker.originalSrc) && (
            <button
              type="button"
              onClick={() => patch({ src: sticker.originalSrc, originalSrc: undefined })}
              className={`${CHIP(false)} w-full`}
              title="Put the artwork's own colours back"
            >
              Reset colours
            </button>
          )}
        </Card>
      )}

      {sticker.src && (
        <Card
          id={STICKER_BACKGROUND_CARD}
          title="Background"
          hint="Cuts out a plain backdrop. The original is kept, so Restore can put it back."
        >
          <div className="grid grid-cols-2 gap-1">
            <button
              type="button"
              onClick={removeBackground}
              disabled={cleaning}
              className={`${CHIP(true)} flex items-center justify-center gap-1 disabled:cursor-not-allowed disabled:opacity-40`}
              title="Remove the sticker's background"
            >
              {cleaning ? <Loader2 size={11} className="animate-spin" /> : <Eraser size={11} />}
              {cleaning ? 'Removing…' : 'Auto-remove'}
            </button>
            <button
              type="button"
              onClick={() => patch({ src: sticker.originalSrc, originalSrc: undefined, bgRemoved: false })}
              disabled={!sticker.originalSrc}
              className={`${CHIP(false)} disabled:cursor-not-allowed disabled:opacity-40`}
              title="Put the original picture back"
            >
              Restore
            </button>
          </div>
          {notice && (
            <p className="rounded-[8px] border border-[#f3c6c6] bg-[#fff5f5] px-2 py-1.5 text-[10.5px] leading-snug text-[#b42318]">
              {notice}
            </p>
          )}
        </Card>
      )}
    </div>
  );
};
