import React, { useEffect, useState } from 'react';
import { ArrowLeft } from 'lucide-react';
import { usePublisher } from '../../context/PublisherContext';
import { AssetPackPanel } from './AssetPackPanel';
import { SchoolClipartPanel } from './SchoolClipartPanel';
import { SCHOOL_CLIPART } from '../../constants/schoolClipart';
import { ART_SOURCES } from '../../constants/artSources';

/**
 * Tools — the jobs that begin with material, not with a blank page.
 *
 * Collage Maker and Tarpapel Printer open as modals: they are self-contained jobs with their own
 * preview and their own exit. Story Kit is different — it is a library you pick from while the page
 * stays visible — so it opens *in place*, as a panel inside this sidebar with a way back to Tools.
 * One list, two destinations, chosen by what the job needs rather than by taste.
 *
 * Seven cards now, and the split is five modal jobs (AI Image Generator, Backdrop Studio, Collage Maker, Tarpapel
 * Printer, Merge & Print) to two in-place libraries (Story Kit, School Clipart). The generator joined the modal half rather than the library
 * half because it is a job with its own preview and its own exit — and because it already *was* a modal, reached from
 * a tile strip in Visuals. Nothing about the dialog changed to put it here; it only gained a door.
 */

type Tone = 'violet' | 'amber' | 'teal' | 'rose';

interface ToolBannerProps {
  title: string;
  hint: string;
  /**
   * Clay render base name. Each tool ships two grounds — daylight and night — so the picture keeps
   * its own lighting instead of being filtered, tinted or inverted to fake a dark theme.
   */
  art: string;
  tone: Tone;
  theme: 'light' | 'dark';
  compact?: boolean;
  onClick: () => void;
}

const TONES: Record<Tone, { border: string; hover: string; title: string; glow: string }> = {
  violet: {
    border: 'border-[#e6dffb]',
    hover: 'hover:border-[#c9bcf5] hover:shadow-[0_6px_18px_-6px_rgba(92,75,184,0.35)]',
    title: 'text-[#3c2f96]',
    glow: 'shadow-[0_1px_2px_rgba(92,75,184,0.08)]',
  },
  amber: {
    border: 'border-[#f4e4c6]',
    hover: 'hover:border-[#e8cd97] hover:shadow-[0_6px_18px_-6px_rgba(180,120,20,0.35)]',
    title: 'text-[#8a5310]',
    glow: 'shadow-[0_1px_2px_rgba(180,120,20,0.08)]',
  },
  teal: {
    border: 'border-[#d6ece8]',
    hover: 'hover:border-[#b3ded8] hover:shadow-[0_6px_18px_-6px_rgba(15,118,110,0.35)]',
    title: 'text-[#0b5c56]',
    glow: 'shadow-[0_1px_2px_rgba(15,118,110,0.08)]',
  },
  rose: {
    border: 'border-[#f5dce2]',
    hover: 'hover:border-[#eab8c5] hover:shadow-[0_6px_18px_-6px_rgba(190,55,85,0.3)]',
    title: 'text-[#9f2948]',
    glow: 'shadow-[0_1px_2px_rgba(190,55,85,0.08)]',
  },
};

/**
 * A banner is a clay thumbnail with a label beside it, not an icon in a chip. The renders sit on
 * their own warm ground, so the card borrows that ground and lets the picture bleed to the edge —
 * masked on its left so it melts into the card instead of sitting in a box inside a box.
 */
const ToolBanner: React.FC<ToolBannerProps> = ({
  title,
  hint,
  art,
  tone,
  theme,
  compact = false,
  onClick,
}) => {
  const t = TONES[tone];
  const artWidth = compact ? 58 : 84;
  const src = art === 'bulk-certificates' ? './assets/tools/tool-bulk-certificates.svg' : `./tool-art/${art}-clay${theme === 'dark' ? '-dark' : ''}.webp`;
  return (
    <button
      type="button"
      onClick={onClick}
      title={hint}
      data-tone={tone}
      className={`sp-tool-banner group relative w-full h-[72px] rounded-[12px] overflow-hidden border text-left transition-all duration-150 cursor-pointer ${t.border} ${t.hover} ${t.glow}`}
    >
      <img
        src={src}
        alt=""
        aria-hidden="true"
        loading="lazy"
        decoding="async"
        className="sp-tool-banner__art absolute right-0 top-0 h-full object-cover object-center transition-transform duration-200 group-hover:scale-[1.06]"
        style={{
          width: `${artWidth}px`,
          // The fade runs past the halfway mark: a shorter one leaves a visible edge where the
          // render's own ground meets the card's, which shows worst on the night renders.
          maskImage: 'linear-gradient(to right, transparent 0%, black 55%)',
          WebkitMaskImage: 'linear-gradient(to right, transparent 0%, black 55%)',
        }}
      />
      <span
        className="relative flex h-full flex-col justify-center gap-0.5 pl-3 pr-2"
        style={{ paddingRight: `${artWidth - 10}px` }}
      >
        <span
          className={`sp-tool-banner__title block text-[11.5px] font-bold leading-tight truncate ${t.title}`}
        >
          {title}
        </span>
        <span className="sp-tool-banner__hint block text-[9.5px] leading-tight text-[#8a94a0] truncate">
          {hint}
        </span>
      </span>
    </button>
  );
};

interface SidebarToolsProps {
  compact?: boolean;
  /** The Designer drawer already prints "Tools" as its own header; the block does not repeat it. */
  showLabel?: boolean;
  /**
   * Told when Story Kit takes the whole sidebar, so Pages & Layers can step aside instead of being
   * squeezed into the bottom two centimetres.
   */
  onImmersiveChange?: (immersive: boolean) => void;
}

export const SidebarTools: React.FC<SidebarToolsProps> = ({
  compact = false,
  showLabel = true,
  onImmersiveChange,
}) => {
  const {
    setIsCollageModalOpen,
    setIsTarpapelModalOpen,
    setIsAIImageModalOpen,
    setIsBackdropStudioOpen,
    theme,
  } = usePublisher();
  const [view, setView] = useState<'tools' | 'storykit' | 'clipart'>('tools');

  useEffect(() => {
    onImmersiveChange?.(view !== 'tools');
  }, [view, onImmersiveChange]);

  if (view === 'clipart') {
    return (
      <div className="flex min-h-0 flex-1 flex-col">
        <button
          type="button"
          onClick={() => setView('tools')}
          className="group flex h-9 shrink-0 cursor-pointer items-center gap-1.5 border-b border-[#eef1f5] px-3 text-[11px] font-bold text-[#5c4bb8] transition hover:bg-[#f8f6ff]"
        >
          <ArrowLeft size={13} className="transition-transform group-hover:-translate-x-0.5" />
          Tools
        </button>
        <SchoolClipartPanel embedded />
      </div>
    );
  }

  if (view === 'storykit') {
    return (
      <div className="flex min-h-0 flex-1 flex-col">
        <button
          type="button"
          onClick={() => setView('tools')}
          className="group flex items-center gap-1.5 px-3 h-9 shrink-0 border-b border-[#eef1f5] text-[11px] font-bold text-[#5c4bb8] hover:bg-[#f8f6ff] transition cursor-pointer"
        >
          <ArrowLeft size={13} className="transition-transform group-hover:-translate-x-0.5" />
          Tools
        </button>
        <AssetPackPanel embedded />
      </div>
    );
  }

  return (
    <div className={`px-3 pt-2.5 pb-2.5 shrink-0 ${showLabel ? 'border-b border-[#eef1f5]' : ''}`}>
      {/*
        The list's own intro, in the drawer, when the drawer is the only thing on screen.

        The cards below are jobs; two of them are libraries, and a reader who has just come from Stock has no way to
        tell which is which from a picture and a two-word hint. One sentence, and the order of the list stops being a
        puzzle: "Art packs are a *set*. For one piece at a time, Stock searches nine libraries." The compact card still
        carries the short form, because it has no room for a paragraph.
      */}
      {!compact && (
        <p className="mb-2 text-[10px] leading-snug text-[#8a94a0]">
          <span className="font-bold text-[#6a7682]">{ART_SOURCES.kit.label}</span> means a set that matches:
          backdrops, frames and the stickers cut for them. For one piece at a time,{' '}
          <span className="font-bold text-[#6a7682]">{ART_SOURCES.stock.label}</span> searches the libraries.
        </p>
      )}
      {showLabel && (
        <div className="flex items-center justify-between mb-1.5">
          <span className="text-[9px] font-bold uppercase tracking-[0.09em] text-[#9aa4b0]">
            Tools
          </span>
        </div>
      )}
      <div className="space-y-1.5">
        {/*
          First, because it is the only job in this list that begins with nothing. Collage, Tarpapel and Merge & Print
          all begin with material the teacher has already made; this one begins with a sentence. It is also the entry
          the drawer was missing most, and a list whose broadest job sits at the bottom is a list ordered by the order
          it was written in.
        */}
        <ToolBanner
          title="AI Image Generator"
          hint={compact ? 'Picture maker' : 'Posters, stickers, handouts'}
          art="ai-studio"
          theme={theme}
          tone="rose"
          compact={compact}
          onClick={() => setIsAIImageModalOpen(true)}
        />
        {/*
          Second, directly under the generator, because the two are the same job split by one question: does the
          picture have a subject? A subject needs Cloud AI — a model that knows what a puppy is. A ground does not,
          and drawing it locally is both instant and free. Putting Backdrop Studio here rather than at the bottom
          says which one answers which.
        */}
        <ToolBanner
          title="Backdrop Studio"
          hint={compact ? 'Page grounds' : 'Grounds, paper, patterns'}
          art="backdrop-studio"
          theme={theme}
          tone="amber"
          compact={compact}
          onClick={() => setIsBackdropStudioOpen(true)}
        />
        <ToolBanner
          title="Collage Maker"
          hint={compact ? 'Photo grid' : 'Photos into a grid'}
          art="collage"
          theme={theme}
          tone="violet"
          compact={compact}
          onClick={() => setIsCollageModalOpen(true)}
        />
        <ToolBanner
          title="Tarpapel Printer"
          hint={compact ? 'A4 sheets' : 'Any design, on A4 sheets'}
          art="tarpapel"
          theme={theme}
          tone="amber"
          compact={compact}
          onClick={() => setIsTarpapelModalOpen(true)}
        />
        {/*
          A kit, and the card says so.

          The hint used to list the layers — "Backdrops, frames, stickers" — which is what a kit *contains* and not what
          makes it one: a reader comparing it with Stock read two product names and two inventories. "A set that
          matches" is the distinction, and it is the same string Home's shelf and the drawer's own header use, from
          `constants/artSources`. Three surfaces, one sentence, so nobody has to work out whether "art packs" and
          "asset packs" are the same thing.
        */}
        <ToolBanner
          title={ART_SOURCES.kit.label}
          hint={compact ? 'Sets' : ART_SOURCES.kit.hint}
          art="storykit"
          theme={theme}
          tone="teal"
          compact={compact}
          onClick={() => setView('storykit')}
        />
        <ToolBanner
          title="Merge & Print"
          hint="Lists, ticket numbers, 1–10 per sheet"
          art="bulk-certificates"
          theme={theme}
          tone="rose"
          compact={compact}
          onClick={() => window.dispatchEvent(new CustomEvent('publisher:open-bulk-certificates'))}
        />
        <ToolBanner
          title="School Clipart"
          hint={compact ? `${SCHOOL_CLIPART.length} pieces` : 'Part of Studio graphics, not a kit'}
          art="storykit"
          theme={theme}
          tone="violet"
          compact={compact}
          onClick={() => setView('clipart')}
        />
      </div>
    </div>
  );
};
