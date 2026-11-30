import React, { useMemo, useState } from 'react';
import { usePublisher } from '../../context/PublisherContext';
import { ElementRenderer } from '../canvas/ElementRenderer';
import { buildPatternBackgroundStyle } from '../../utils/patternGenerator';
import { buildLinearGradientCss } from '../../constants/gradientSwatches';
import {
  AIDesignAdvice,
  DesignRecommendationCategory,
  fetchAIDesignAdvice,
} from '../../utils/designRecommendations';
import { rankDesignCandidates } from '../../utils/designCandidates';
import {
  getFeedback,
  recordDesignFeedback,
  resetFeedback,
  totalSignals,
} from '../../utils/designFeedback';
import { critiqueDesign, DesignCritique, storedCriticKey } from '../../utils/designCritic';
import { LayoutScore } from '../../utils/layoutScore';
import { PURPOSE_LABEL, PageDiagnosis, diagnosePage, onlyTidyIsEligible, withArticle } from '../../utils/designIntent';
import { X, Sparkles, Wand2, Settings2, Check, ScanEye, Gauge } from 'lucide-react';

/** The score, as a badge: green A, blue B, amber C, red D. */
const scoreTone = (score: LayoutScore) =>
  score.grade === 'A'
    ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
    : score.grade === 'B'
    ? 'bg-sky-50 text-sky-700 border-sky-200'
    : score.grade === 'C'
    ? 'bg-amber-50 text-amber-700 border-amber-200'
    : 'bg-rose-50 text-rose-700 border-rose-200';

/**
 * The verdict, as a banner: what the page needs comes before anything offered for it. Redesign
 * is amber (work to do), refine is sky (nearly there), leave-alone is emerald (nothing to do).
 */
const verdictTone = (diagnosis: PageDiagnosis) =>
  diagnosis.verdict === 'redesign'
    ? 'bg-amber-50 border-amber-200 text-amber-900'
    : diagnosis.verdict === 'refine'
    ? 'bg-sky-50 border-sky-200 text-sky-900'
    : 'bg-emerald-50 border-emerald-200 text-emerald-900';

const GEMINI_KEY_STORAGE = 'studiopress_gemini_api_key';

export const DesignIdeasPanel: React.FC = () => {
  const {
    project,
    activePage,
    applyDesignRecommendation,
  } = usePublisher();

  const [category, setCategory] = useState<DesignRecommendationCategory>('all');
  const [vibePrompt, setVibePrompt] = useState('');
  const [aiAdvice, setAiAdvice] = useState<AIDesignAdvice | null>(null);
  const [isGenerating, setIsGenerating] = useState(false);
  const [appliedId, setAppliedId] = useState<string | null>(null);
  const [showKeyConfig, setShowKeyConfig] = useState(false);
  const [critique, setCritique] = useState<DesignCritique | null>(null);
  const [isCritiquing, setIsCritiquing] = useState(false);
  // Learned preferences are state, so a signal re-ranks the list in the same commit.
  const [feedback, setFeedback] = useState(() => getFeedback());
  // The shelf shows what is worth applying for this page. "Show alternatives anyway" drops that
  // bar on a page that has been told to leave it — a different direction is a legitimate want,
  // it is just not an improvement. The choice is recorded against the page it was made for, so a
  // new page starts from its own verdict's bar without an effect to reset anything.
  const [showAllFor, setShowAllFor] = useState<string | null>(null);
  const [apiKeyDraft, setApiKeyDraft] = useState(() => {
    try {
      return localStorage.getItem(GEMINI_KEY_STORAGE) || '';
    } catch {
      return '';
    }
  });

  // What the page is and what it needs — decided before anything is offered.
  const diagnosis = useMemo(() => diagnosePage(activePage), [activePage]);

  const activePageId = activePage?.id;
  const showAll = showAllFor !== null && showAllFor === activePageId;
  const setShowAll = (value: boolean) => setShowAllFor(value ? activePageId ?? null : null);

  // Suggestions arrive ranked by how well they score as layouts, nudged by what this user has
  // actually kept before — and only after they have passed the purpose, safety and worth-it gates.
  const signals = totalSignals(feedback);

  const ranked = useMemo(
    () => rankDesignCandidates(activePage, aiAdvice, { limit: 8, feedback, showAll }),
    [activePage, aiAdvice, feedback, showAll]
  );
  const recommendations = useMemo(
    () => (category === 'all' ? ranked : ranked.filter((c) => c.category === category)),
    [ranked, category]
  );

  const pageScore = diagnosis.score;

  // Why the shelf is empty, most specific reason first: a filtered-out category; a purpose that
  // allows nothing but a tidy-up (the only case where "nothing else suits it" is true); the bar
  // having been dropped; then the verdict — never a bare "no suggestions".
  const emptyShelf = (): { headline: string; detail: string } => {
    if (category !== 'all' && ranked.length > 0) {
      const label = category === 'layouts' ? 'layout' : category === 'photo' ? 'photo' : 'theme';
      return { headline: `No ${label} suggestions for this page — switch to All.`, detail: '' };
    }
    if (onlyTidyIsEligible(diagnosis.purpose)) {
      return {
        headline: `${withArticle(PURPOSE_LABEL[diagnosis.purpose]).replace(/^./, (c) => c.toUpperCase())} keeps its own structure.`,
        detail: showAll
          ? 'Even with the bar dropped, nothing else suits it — your own layout, tightened, is the only suggestion, and there was nothing to tighten.'
          : 'Nothing else suits it, and your own layout had nothing to tighten.',
      };
    }
    if (showAll) {
      return { headline: 'No safe suggestion for this page.', detail: 'Every layout either lost content or broke something on this page.' };
    }
    if (diagnosis.verdict === 'leave-alone') {
      return { headline: 'Nothing here would be an improvement.', detail: 'What you have is already the best version of this page.' };
    }
    if (diagnosis.verdict === 'refine') {
      return { headline: 'Nothing here beats your page by enough to be worth applying.', detail: 'The issues listed above are quick to fix by hand — small moves, not a new layout.' };
    }
    return { headline: 'Every layout was unsafe for this page.', detail: 'Try adding or moving content first, then ask again.' };
  };

  const handleCritique = async () => {
    setIsCritiquing(true);
    try {
      const result = await critiqueDesign(activePage);
      setCritique(result);
    } finally {
      setIsCritiquing(false);
    }
  };

  const handleAskAI = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    setIsGenerating(true);
    try {
      const advice = await fetchAIDesignAdvice(activePage, vibePrompt || 'Modern studio layout', apiKeyDraft);
      setAiAdvice(advice);
    } finally {
      setIsGenerating(false);
    }
  };

  const handleSaveKey = () => {
    try {
      if (apiKeyDraft.trim()) {
        localStorage.setItem(GEMINI_KEY_STORAGE, apiKeyDraft.trim());
      } else {
        localStorage.removeItem(GEMINI_KEY_STORAGE);
      }
    } catch {
      // ignore storage errors
    }
    setShowKeyConfig(false);
  };

  return (
    <div className="p-3 space-y-3">
      {/* Hybrid AI / Vibe Prompt Bar */}
      <div className="p-2.5 rounded-2xl bg-gradient-to-br from-indigo-50/90 to-purple-50/70 border border-[#d3c9f9]/80 space-y-2">
        <div className="flex items-center justify-between">
          <span className="text-[10.5px] font-bold text-indigo-950 flex items-center gap-1">
            <Sparkles size={12} className="text-[#5c4bb8]" />
            <span>Design Ideas</span>
            <span className="text-[8.5px] px-1.5 py-0.2 rounded-full bg-white/80 text-[#5c4bb8] border border-[#d3c9f9] font-bold">
              Hybrid
            </span>
          </span>
          <button
            type="button"
            onClick={() => setShowKeyConfig(!showKeyConfig)}
            className="p-1 rounded-lg hover:bg-white/70 text-[#5c4bb8] transition"
            title="Optional: Configure Gemini API Key for AI palette & font suggestions"
          >
            <Settings2 size={12} />
          </button>
        </div>

        {showKeyConfig && (
          <div className="p-2 rounded-xl bg-white border border-[#d3c9f9] space-y-1.5 text-[10px]">
            <label className="block font-semibold text-slate-600">
              Optional Gemini API Key (for AI Custom Vibes)
            </label>
            <input
              type="password"
              value={apiKeyDraft}
              onChange={(e) => setApiKeyDraft(e.target.value)}
              placeholder="AIza... (leave blank for instant local)"
              className="w-full px-2 py-1 rounded-lg border border-slate-200 text-[10.5px] outline-none focus:border-[#d3c9f9]"
            />
            <div className="flex justify-end gap-1">
              <button
                type="button"
                onClick={() => setShowKeyConfig(false)}
                className="px-2 py-0.5 rounded-md text-slate-500 hover:bg-slate-100"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleSaveKey}
                className="px-2 py-0.5 rounded-md bg-[#6e56cf] text-white font-bold"
              >
                Save
              </button>
            </div>
          </div>
        )}

        <form onSubmit={handleAskAI} className="flex items-center gap-1">
          <input
            type="text"
            value={vibePrompt}
            onChange={(e) => setVibePrompt(e.target.value)}
            placeholder="Vibe: Graduation, Tech, Pastel..."
            className="flex-1 bg-white border border-[#d3c9f9]/90 rounded-xl px-2.5 py-1.5 text-[11px] text-slate-700 outline-none focus:border-[#d3c9f9]"
          />
          <button
            type="submit"
            disabled={isGenerating}
            className="px-2.5 py-1.5 rounded-[8px] bg-[#6e56cf] hover:bg-[#5c4bb8] disabled:opacity-50 !text-white text-[10.5px] font-semibold flex items-center gap-1 transition cursor-pointer"
            title="Generate custom style suggestion"
          >
            <Wand2 size={11} />
            <span>{isGenerating ? '...' : 'Style'}</span>
          </button>
        </form>
      </div>

      {/* Category Filter Chips */}
      <div className="grid grid-cols-4 gap-1 bg-slate-100 p-0.5 rounded-xl">
        {(
          [
            { id: 'all', label: 'All' },
            { id: 'layouts', label: 'Layouts' },
            { id: 'color-dark', label: 'Themes' },
            { id: 'photo', label: 'Photos' },
          ] as const
        ).map((c) => (
          <button
            key={c.id}
            type="button"
            onClick={() => setCategory(c.id)}
            className={`py-1 rounded-lg text-[9.5px] font-bold transition cursor-pointer ${
              category === c.id
                ? 'bg-white text-[#5c4bb8] shadow-2xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            {c.label}
          </button>
        ))}
      </div>

      {/* What the page is, what it needs, why — and — with a key — a second opinion from a vision model. */}
      <div className="rounded-2xl border border-slate-200 bg-white p-2.5 space-y-2">
        {/* The verdict leads: redesign, refine, or leave it. Everything below answers to it. */}
        <div className={`rounded-xl border px-2.5 py-2 ${verdictTone(diagnosis)}`} data-verdict={diagnosis.verdict}>
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-bold leading-tight">{diagnosis.headline}</span>
            <span className="text-[8.5px] font-semibold uppercase tracking-wide opacity-70 flex-shrink-0">
              {diagnosis.verdict === 'leave-alone' ? 'Leave it' : diagnosis.verdict === 'refine' ? 'Refine' : 'Redesign'}
            </span>
          </div>
          <p className="text-[9.5px] leading-snug mt-1 opacity-90">{diagnosis.reason}</p>
          {diagnosis.purpose !== 'general' && (
            <p className="text-[9px] leading-snug mt-1 opacity-70">
              Read as {withArticle(PURPOSE_LABEL[diagnosis.purpose])} — only layouts that suit one are offered.
            </p>
          )}
        </div>

        <div className="flex items-center justify-between">
          <span className="text-[10.5px] font-bold text-slate-700 flex items-center gap-1">
            <Gauge size={12} className="text-[#5c4bb8]" /> This page
          </span>
          <span
            className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${scoreTone(pageScore)}`}
            title={pageScore.highlights.join(' · ') || 'No highlights yet'}
          >
            {pageScore.total} / 100 · {pageScore.grade}
          </span>
        </div>

        {pageScore.issues.length === 0 ? (
          <div className="text-[9.5px] text-emerald-700">
            {pageScore.highlights.slice(0, 2).join(' · ') || 'Nothing to fix.'}
          </div>
        ) : (
          <ul className="space-y-1">
            {pageScore.issues.slice(0, 3).map((issue) => (
              <li key={issue.id} className="text-[9.5px] leading-snug flex gap-1">
                <span
                  className={`mt-1 w-1.5 h-1.5 rounded-full flex-shrink-0 ${
                    issue.severity === 'bad'
                      ? 'bg-rose-500'
                      : issue.severity === 'warn'
                      ? 'bg-amber-500'
                      : 'bg-slate-400'
                  }`}
                />
                <span className="text-slate-600">
                  <span className="font-semibold text-slate-800">{issue.label}.</span> {issue.detail}
                </span>
              </li>
            ))}
          </ul>
        )}

        {signals > 0 && (
          <button
            type="button"
            onClick={() => {
              resetFeedback();
              setFeedback({});
            }}
            className="w-full text-left text-[9px] text-slate-400 hover:text-slate-600 cursor-pointer"
            title="Forget which kinds of suggestion you have picked"
          >
            Reset learned preferences ({signals} signal{signals === 1 ? '' : 's'})
          </button>
        )}

        <button
          type="button"
          onClick={handleCritique}
          disabled={isCritiquing || !storedCriticKey()}
          title={
            storedCriticKey()
              ? 'Render the page and have a vision model review it'
              : 'Add your Gemini key to enable the AI second opinion'
          }
          className={`w-full h-8 rounded-xl text-[10px] font-bold flex items-center justify-center gap-1.5 transition ${
            storedCriticKey()
              ? 'bg-[#efeafd] text-[#5c4bb8] hover:bg-[#e6e0fb] cursor-pointer'
              : 'bg-slate-50 text-slate-400 cursor-not-allowed'
          }`}
        >
          <ScanEye size={12} />
          {isCritiquing ? 'Reviewing…' : critique ? 'Review again' : 'Second opinion'}
        </button>

        {critique && (
          <div className="rounded-xl bg-slate-50 border border-slate-200 p-2 space-y-1">
            <div className="text-[9.5px] font-bold text-slate-800">
              {critique.score} / 100 — {critique.verdict}
            </div>
            <ol className="list-decimal list-inside space-y-0.5">
              {critique.fixes.map((fix) => (
                <li key={fix} className="text-[9.5px] text-slate-600 leading-snug">
                  {fix}
                </li>
              ))}
            </ol>
          </div>
        )}
      </div>

      {/* Live Mini-Canvas Recommendations — ranked, with the reason on each card */}
      <div className="space-y-2.5">
        {recommendations.length === 0 && (() => {
          const shelf = emptyShelf();
          return (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-3 space-y-1.5 text-center">
              <div className="text-[10.5px] font-bold text-slate-700">{shelf.headline}</div>
              {shelf.detail && <p className="text-[9.5px] leading-snug text-slate-500">{shelf.detail}</p>}
              {!showAll && (
                <button
                  type="button"
                  onClick={() => setShowAll(true)}
                  className="mt-1 px-2.5 py-1 rounded-lg bg-[#efeafd] hover:bg-[#e6e0fb] text-[#5c4bb8] text-[10px] font-bold cursor-pointer transition"
                >
                  Show alternatives anyway
                </button>
              )}
            </div>
          );
        })()}
        {ranked.length > 0 && diagnosis.verdict !== 'redesign' && (
          <button
            type="button"
            onClick={() => setShowAll(!showAll)}
            className="w-full text-left text-[9px] text-slate-400 hover:text-slate-600 cursor-pointer"
            title={showAll ? 'Hide what does not improve the page' : 'Drop the bar: show every safe, eligible layout'}
          >
            {showAll
              ? 'Showing every safe suggestion — back to only what is worth applying'
              : diagnosis.verdict === 'leave-alone'
              ? 'Only alternatives are shown — see every safe suggestion'
              : 'Only what beats this page is shown — see every safe suggestion'}
          </button>
        )}
        {recommendations.map((rec) => {
          const pg = rec.page;
          const thumbW = 216;
          const scale = thumbW / pg.width;
          const thumbH = Math.min(180, Math.round(pg.height * scale));
          const effScale = Math.min(scale, thumbH / pg.height);
          const renderW = Math.round(pg.width * effScale);
          const renderH = Math.round(pg.height * effScale);
          const isApplied = appliedId === rec.id;

          return (
            <div
              key={rec.id}
              className="group relative w-full text-left bg-white hover:bg-[#efeafd] border border-slate-200 hover:border-[#d3c9f9] rounded-2xl p-2 transition-all shadow-2xs hover:shadow-md cursor-pointer space-y-1.5"
              onClick={() => {
                applyDesignRecommendation(pg);
                setFeedback(recordDesignFeedback(rec.learnKey, 'accepted'));
                setAppliedId(rec.id);
                window.setTimeout(() => setAppliedId(null), 1500);
              }}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key !== 'Enter' && e.key !== ' ') return;
                e.preventDefault();
                applyDesignRecommendation(pg);
                setFeedback(recordDesignFeedback(rec.learnKey, 'accepted'));
              }}
            >
              {/* The score, and the one thing that would make this layout better. */}
              <div className="flex items-center gap-1.5 px-1">
                <span
                  className={`text-[9px] font-bold px-1.5 py-0.5 rounded-full border flex items-center gap-0.5 flex-shrink-0 ${scoreTone(rec.score)}`}
                  title={rec.score.issues.map((i) => `${i.label}: ${i.detail}`).join('\n') || 'No issues found'}
                >
                  <Gauge size={9} />
                  {rec.score.total} · {rec.score.grade}
                </span>
                {rec.alternative ? (
                  <span
                    className="text-[8.5px] font-bold px-1.5 py-0.5 rounded-full bg-slate-100 text-slate-600 flex-shrink-0"
                    title={`A different direction, not a better page: ${rec.uplift >= 0 ? '+' : ''}${rec.uplift} against your ${pageScore.total}.`}
                  >
                    Alternative · {rec.uplift >= 0 ? '+' : ''}{rec.uplift}
                  </span>
                ) : (
                  <span
                    className={`text-[8.5px] font-bold px-1.5 py-0.5 rounded-full flex-shrink-0 ${
                      rec.uplift > 0 ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-700'
                    }`}
                    title={`${rec.uplift >= 0 ? '+' : ''}${rec.uplift} points against your page's ${pageScore.total}.`}
                  >
                    {rec.uplift >= 0 ? '+' : ''}{rec.uplift} vs yours
                  </span>
                )}
                <span className="text-[9px] text-slate-500 truncate flex-1">{rec.rationale}</span>
                {rec.exploring && (
                  <span className="text-[8px] font-bold text-[#5c4bb8] px-1 rounded bg-[#efeafd]">
                    new
                  </span>
                )}
              </div>
              <button
                type="button"
                title="Not this one"
                aria-label={`Dismiss ${rec.title}`}
                onClick={(e) => {
                  e.stopPropagation();
                  setFeedback(recordDesignFeedback(rec.learnKey, 'dismissed'));
                }}
                className="absolute top-1 left-1 z-10 w-5 h-5 rounded-full bg-white/90 border border-slate-200 text-slate-500 hover:text-rose-600 hover:border-rose-200 flex items-center justify-center opacity-0 group-hover:opacity-100 transition cursor-pointer"
              >
                <X size={11} />
              </button>
              <div className="flex justify-center bg-slate-100/80 rounded-xl p-2 relative overflow-hidden">
                <div
                  className="shadow-sm rounded-md overflow-hidden relative bg-white border border-slate-200/80"
                  style={{
                    width: `${renderW}px`,
                    height: `${renderH}px`,
                    backgroundColor: pg.backgroundColor,
                    backgroundImage: pg.backgroundGradient
                      ? buildLinearGradientCss(
                          pg.backgroundGradient.color1,
                          pg.backgroundGradient.color2,
                          pg.backgroundGradient.angle
                        )
                      : undefined,
                    ...buildPatternBackgroundStyle(pg.backgroundPattern, effScale),
                  }}
                >
                  <div
                    className="pointer-events-none select-none"
                    style={{
                      width: `${pg.width}px`,
                      height: `${pg.height}px`,
                      transform: `scale(${effScale})`,
                      transformOrigin: 'top left',
                      position: 'relative',
                    }}
                  >
                    {pg.elements
                      .filter((el) => el.visible !== false)
                      .map((el) => (
                        <div
                          key={el.id}
                          style={{
                            position: 'absolute',
                            left: `${el.x}px`,
                            top: `${el.y}px`,
                            width: `${el.width}px`,
                            height: `${el.height}px`,
                            transform: `rotate(${el.rotation}deg)`,
                            transformOrigin: 'center center',
                            zIndex: el.zIndex,
                            opacity: el.opacity !== undefined ? el.opacity : 1,
                          }}
                        >
                          <ElementRenderer
                            element={el}
                            isSelected={false}
                            pageNumber={project.activePageIndex + 1}
                            totalPages={project.pages.length}
                          />
                        </div>
                      ))}
                  </div>
                </div>

                <span
                  className={`absolute top-2 right-2 px-2 py-0.5 rounded-full text-[9px] font-bold shadow-xs transition ${
                    isApplied
                      ? 'bg-emerald-600 text-white opacity-100'
                      : 'bg-[#6e56cf] text-white opacity-0 group-hover:opacity-100'
                  }`}
                >
                  {isApplied ? (
                    <span className="flex items-center gap-0.5">
                      <Check size={10} /> Applied
                    </span>
                  ) : (
                    'Apply'
                  )}
                </span>
              </div>

              <div className="flex items-center justify-between px-1">
                <div className="min-w-0">
                  <div className="text-[11px] font-bold text-slate-800 truncate">{rec.title}</div>
                  <div className="text-[9.5px] text-slate-500 truncate">{rec.subtitle}</div>
                </div>
                <span className="text-[8.5px] font-bold px-1.5 py-0.5 rounded-full bg-slate-100 text-slate-600 flex-shrink-0">
                  {rec.badge}
                </span>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
