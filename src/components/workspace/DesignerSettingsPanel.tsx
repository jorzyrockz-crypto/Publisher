import React, { Suspense, useState } from 'react';
import { usePublisher } from '../../context/PublisherContext';

const IccProfileSection = React.lazy(() => import('./IccProfileSection').then((module) => ({ default: module.IccProfileSection })));
import {
  getSavedClipartFreeKey,
  saveClipartFreeKey,
} from '../../utils/clipartSearch';
import { clearWorkspaceStorage } from '../../utils/workspaceStorage';
import { notify } from '../common/NotifyProvider';
import {
  readUiScalePreference,
  resolveUiScale,
  writeUiScalePreference,
  UI_SCALE_STEPS,
  type UiScalePreference,
} from '../../utils/uiScale';
import { requestUiScaleChange } from '../../utils/uiEvents';
import { useUiScale } from '../../hooks/useUiScale';
import {
  applyPerformanceProfile,
  readDeviceHints,
  readPerformancePreference,
  resolvePerformanceProfile,
  writePerformancePreference,
  type PerformancePreference,
} from '../../utils/deviceProfile';
import {
  Sun,
  Moon,
  Grid,
  Magnet,
  Ruler,
  KeyRound,
  RotateCcw,
  Sparkles,
  Check,
  Trash2,
  Upload,
  Palette,
  X,
} from 'lucide-react';

export const DesignerSettingsPanel: React.FC = () => {
  const {
    theme,
    setTheme,
    snapToGuides,
    setSnapToGuides,
    snapToGrid,
    setSnapToGrid,
    setIsLeftPanelOpen,
    setIsRightPanelOpen,
  } = usePublisher();

  // Display scale: one number for the whole shell (docs/display-scale.md). Auto stamps the detected window
  // next to it, because "125 %" means nothing without knowing what it decided from.
  const appliedScale = useUiScale();
  const [scalePreference, setScalePreference] = useState<UiScalePreference>(() => readUiScalePreference());
  const detected = `${Math.round(window.innerWidth)} × ${Math.round(window.innerHeight)}`;
  const applyScale = (preference: UiScalePreference) => {
    writeUiScalePreference(preference);
    setScalePreference(preference);
    requestUiScaleChange();
  };

  /*
   * The performance profile: what this device gets to paint. Auto is what most people want, and the
   * number beside it is the evidence — "Auto · 4 cores, touch" answers the question a person actually
   * has ("why did it pick that?") without making them read a doc.
   */
  const hints = useState(() => readDeviceHints())[0];
  const [perfPreference, setPerfPreference] = useState<PerformancePreference>(() => readPerformancePreference());
  const appliedProfile = resolvePerformanceProfile(perfPreference, hints);
  const applyProfile = (preference: PerformancePreference) => {
    writePerformancePreference(preference);
    setPerfPreference(preference);
    applyPerformanceProfile(resolvePerformanceProfile(preference, hints));
  };

  const [cfKey, setCfKey] = useState(() => getSavedClipartFreeKey());
  const [geminiKey, setGeminiKey] = useState(() => {
    try {
      return localStorage.getItem('studiopress_gemini_api_key') || '';
    } catch {
      return '';
    }
  });
  const [savedNotice, setSavedNotice] = useState<string | null>(null);

  const flashNotice = (msg: string) => {
    setSavedNotice(msg);
    window.setTimeout(() => setSavedNotice(null), 2200);
  };

  const handleSaveKeys = () => {
    saveClipartFreeKey(cfKey.trim());
    try {
      if (geminiKey.trim()) {
        localStorage.setItem('studiopress_gemini_api_key', geminiKey.trim());
      } else {
        localStorage.removeItem('studiopress_gemini_api_key');
      }
    } catch {
      // ignore
    }
    flashNotice('API keys saved locally');
  };

  const handleResetLayout = () => {
    try {
      localStorage.removeItem('studiopress_panel_width_left');
      localStorage.removeItem('studiopress_panel_width_right');
    } catch {
      // ignore
    }
    setIsLeftPanelOpen(true);
    setIsRightPanelOpen(false);
    window.dispatchEvent(new Event('resize'));
    flashNotice('Panel layout reset');
  };

  const handleReplaySplash = () => {
    try {
      sessionStorage.removeItem('studiopress_splash_seen');
    } catch {
      // ignore
    }
    window.location.reload();
  };

  const toggleBtn = (active: boolean) =>
    `min-h-[38px] flex items-center justify-center gap-1.5 py-2 px-2.5 rounded-[10px] border text-xs font-medium transition cursor-pointer touch-manipulation active:scale-95 ${
      active
        ? 'bg-[#efeafd] border-[#d3c9f9] text-[#5c4bb8]'
        : 'bg-[#f8fafb] border-[#e5e9ee] text-[#4a5661] hover:bg-[#f4f2ff]'
    }`;

  return (
    <div className="flex-1 overflow-y-auto p-3 space-y-4 touch-manipulation">
      {savedNotice && (
        <div className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-[8px] bg-[#efeafd] text-[#5c4bb8] text-[11px] font-semibold">
          <Check size={12} />
          <span>{savedNotice}</span>
        </div>
      )}

      {/* 1. Appearance & Workspace Mode */}
      <div className="space-y-2">
        <p className="text-[11px] font-semibold text-[#4a5661]">Appearance &amp; Mode</p>
        <div className="grid grid-cols-2 gap-1.5 bg-[#f3f5f7] p-1 rounded-[9px] border border-[#e5e9ee]">
          <button
            type="button"
            onClick={() => setTheme('light')}
            className={`flex items-center justify-center gap-1 py-1.5 rounded-[7px] text-[11px] font-semibold transition cursor-pointer ${
              theme === 'light'
                ? 'bg-white text-[#5c4bb8] shadow-2xs'
                : 'text-[#4a5661] hover:text-[#161a22]'
            }`}
          >
            <Sun size={12} />
            <span>Light</span>
          </button>
          <button
            type="button"
            onClick={() => setTheme('dark')}
            className={`flex items-center justify-center gap-1 py-1.5 rounded-[7px] text-[11px] font-semibold transition cursor-pointer ${
              theme === 'dark'
                ? 'bg-white text-[#5c4bb8] shadow-2xs'
                : 'text-[#4a5661] hover:text-[#161a22]'
            }`}
          >
            <Moon size={12} />
            <span>Dark</span>
          </button>
        </div>

        <div className="space-y-1.5">
          <div className="flex items-baseline justify-between">
            <p className="text-[10.5px] font-semibold text-[#4a5661]">Chrome scale</p>
            <p className="text-[10px] tabular-nums text-[#8a8fa3]">
              {detected} · {Math.round(appliedScale * 100)}%
            </p>
          </div>
          <div className="grid grid-cols-4 gap-1 bg-[#f3f5f7] p-1 rounded-[9px] border border-[#e5e9ee]">
            {(['auto', ...UI_SCALE_STEPS] as UiScalePreference[]).map((option) => {
              const active = scalePreference === option;
              return (
                <button
                  key={String(option)}
                  type="button"
                  onClick={() => applyScale(option)}
                  title={
                    option === 'auto'
                      ? `Match the window — ${Math.round(resolveUiScale('auto', { width: window.innerWidth, height: window.innerHeight }) * 100)}% here`
                      : `Always ${Math.round(option * 100)}%`
                  }
                  className={`py-1 rounded-[7px] text-[10.5px] font-semibold transition cursor-pointer ${
                    active ? 'bg-white text-[#5c4bb8] shadow-2xs' : 'text-[#4a5661] hover:text-[#161a22]'
                  }`}
                >
                  {option === 'auto' ? 'Auto' : `${Math.round(option * 100)}%`}
                </button>
              );
            })}
          </div>
          <p className="text-[9.5px] leading-snug text-[#8a8fa3]">
            Menus, rulers and buttons — the chrome only. The page keeps its size, and zooming the canvas never
            moves this number.
          </p>
        </div>
      </div>

      {/* 1b. Performance. Three choices, and the evidence for the automatic one. */}
      <div className="space-y-1.5">
        <div className="flex items-baseline justify-between">
          <p className="text-[11px] font-semibold text-[#4a5661]">Speed</p>
          <p className="text-[10px] text-[#8a8fa3]">
            {appliedProfile === 'lite' ? 'Lite' : 'Full'} · {[
              hints.cores ? `${hints.cores} cores` : null,
              hints.memoryGb ? `${hints.memoryGb} GB` : null,
              hints.coarsePointer ? 'touch' : null,
            ]
              .filter(Boolean)
              .join(', ') || 'no device hints'}
          </p>
        </div>
        <div className="grid grid-cols-3 gap-1 bg-[#f3f5f7] p-1 rounded-[9px] border border-[#e5e9ee]">
          {(['auto', 'full', 'lite'] as PerformancePreference[]).map((option) => {
            const active = perfPreference === option;
            return (
              <button
                key={option}
                type="button"
                onClick={() => applyProfile(option)}
                title={
                  option === 'auto'
                    ? 'Turn things down only when the device looks small: few cores, little memory, or a touch screen'
                    : option === 'lite'
                    ? 'Never blur behind a floating bar, never draw an off-screen page in full'
                    : 'Everything on: blurred bars, every page drawn in full'
                }
                className={`py-1 rounded-[7px] text-[10.5px] font-semibold transition cursor-pointer ${
                  active ? 'bg-white text-[#5c4bb8] shadow-2xs' : 'text-[#4a5661] hover:text-[#161a22]'
                }`}
              >
                {option === 'auto' ? 'Auto' : option === 'lite' ? 'Lite' : 'Full'}
              </button>
            );
          })}
        </div>
        <p className="text-[9.5px] leading-snug text-[#8a8fa3]">
          On a smaller tablet, Lite drops the blur behind floating bars and draws pages you are not looking
          at as a light sketch. The page you are editing is always exact, and printing and export never
          change.
        </p>
      </div>

      {/* 2. Snapping. The overlays themselves (rulers, guides, grid, tarpaulin tiles) live in the
             status bar's Display popover — this panel used to repeat them as four more switches,
             which made one piece of state look like two independent settings. */}
      <div className="space-y-2">
        <p className="text-[11px] font-semibold text-[#4a5661]">Snapping</p>
        <div className="grid grid-cols-2 gap-1.5">
          <button
            type="button"
            onClick={() => setSnapToGuides(!snapToGuides)}
            className={toggleBtn(snapToGuides)}
          >
            <Magnet size={12} />
            <span>Snap guides</span>
          </button>
          <button
            type="button"
            onClick={() => setSnapToGrid(!snapToGrid)}
            className={toggleBtn(snapToGrid)}
          >
            <Grid size={12} />
            <span>Snap grid</span>
          </button>
        </div>
        <p className="flex items-center gap-1 text-[10.5px] text-[#6a7682]">
          <Ruler size={11} />
          <span>Rulers, guides and grid: status bar ▸ Display</span>
        </p>
      </div>

      {/* 3. ICC profile assignment — loaded only when Settings is open */}
      <Suspense fallback={<div className="border-t border-[#e5e9ee] pt-3 text-[10px] text-[#8a8fa3]">Loading colour management…</div>}>
        <IccProfileSection />
      </Suspense>

      {/* 4. Local API Keys */}
      <div className="space-y-2">
        <p className="text-[11px] font-semibold text-[#4a5661] flex items-center gap-1">
          <KeyRound size={12} className="text-[#6e56cf]" />
          <span>API Keys (Local)</span>
        </p>
        <div className="space-y-1.5">
          <input
            type="password"
            value={cfKey}
            onChange={(e) => setCfKey(e.target.value)}
            placeholder="Clipart.Free Key (cf_...)"
            className="w-full h-7 px-2.5 rounded-[8px] border border-[#e5e9ee] bg-[#f8fafb] text-[11px] text-[#161a22] outline-none focus:border-[#6e56cf]"
          />
          <input
            type="password"
            value={geminiKey}
            onChange={(e) => setGeminiKey(e.target.value)}
            placeholder="Gemini API Key"
            className="w-full h-7 px-2.5 rounded-[8px] border border-[#e5e9ee] bg-[#f8fafb] text-[11px] text-[#161a22] outline-none focus:border-[#6e56cf]"
          />
          {/* Free Cloud AI needs no key: Puter asks for one browser sign-in instead. Said here so nobody goes
              looking for a field to paste something into. */}
          <p className="text-[10.5px] leading-snug text-[#7b8794]">
            <b className="text-[#4a5661]">Puter Free AI</b> needs no key — one browser sign-in the first time you
            generate. Cloud AI and Offline Art work without anything saved here.
          </p>
          <button
            type="button"
            onClick={handleSaveKeys}
            className="w-full py-1.5 rounded-[8px] bg-[#6e56cf] hover:bg-[#5c4bb8] text-white text-[11px] font-semibold transition cursor-pointer"
          >
            Save API Keys
          </button>
        </div>
      </div>

      {/* 5. Workspace Actions */}
      <div className="space-y-1.5 pt-2 border-t border-[#e5e9ee]">
        <p className="text-[11px] font-semibold text-[#4a5661]">Workspace</p>
        <button
          type="button"
          onClick={handleResetLayout}
          className="w-full flex items-center gap-2 px-3 py-1.5 rounded-[8px] border border-[#e5e9ee] bg-[#f8fafb] hover:bg-[#f4f2ff] hover:text-[#5c4bb8] text-[11px] font-medium transition cursor-pointer"
        >
          <RotateCcw size={12} />
          <span>Reset Panels</span>
        </button>
        <button
          type="button"
          onClick={handleReplaySplash}
          className="w-full flex items-center gap-2 px-3 py-1.5 rounded-[8px] border border-[#e5e9ee] bg-[#f8fafb] hover:bg-[#f4f2ff] hover:text-[#5c4bb8] text-[11px] font-medium transition cursor-pointer"
        >
          <Sparkles size={12} className="text-[#6e56cf]" />
          <span>Replay Intro</span>
        </button>
        <button
          type="button"
          onClick={async () => {
            const confirmed = await notify.confirm({
              tone: 'question',
              destructive: true,
              title: 'Reset the workspace?',
              message:
                'Cached browser storage is cleared and unsaved documents in this browser are removed. Saved project files are not touched.',
              confirmLabel: 'Reset workspace',
              cancelLabel: 'Keep everything',
            });
            if (!confirmed) return;
            await clearWorkspaceStorage({ resetCaches: true });
            window.location.reload();
          }}
          className="w-full flex items-center gap-2 px-3 py-1.5 rounded-[8px] border border-[#f2cfd3] bg-[#fff5f6] hover:bg-[#ffe4e7] text-[#b42318] text-[11px] font-medium transition cursor-pointer"
        >
          <Trash2 size={12} />
          <span>Reset App</span>
        </button>
      </div>
    </div>
  );
};
