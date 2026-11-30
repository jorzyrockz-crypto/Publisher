import React, { useRef, useState } from 'react';
import { usePublisher } from '../../context/PublisherContext';
import {
  getSavedClipartFreeKey,
  saveClipartFreeKey,
} from '../../utils/clipartSearch';
import {
  getPollinationsKey,
  savePollinationsKey,
} from '../../utils/apiEndpoints';
import { clearWorkspaceStorage } from '../../utils/workspaceStorage';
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
    project,
    setProject,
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

  const [cfKey, setCfKey] = useState(() => getSavedClipartFreeKey());
  const [geminiKey, setGeminiKey] = useState(() => {
    try {
      return localStorage.getItem('studiopress_gemini_api_key') || '';
    } catch {
      return '';
    }
  });
  const [pollinationsKey, setPollinationsKey] = useState(() => getPollinationsKey());
  const [savedNotice, setSavedNotice] = useState<string | null>(null);
  const [profileError, setProfileError] = useState<string | null>(null);
  const [profileBusy, setProfileBusy] = useState(false);
  const profileInputRef = useRef<HTMLInputElement>(null);

  const flashNotice = (msg: string) => {
    setSavedNotice(msg);
    window.setTimeout(() => setSavedNotice(null), 2200);
  };

  const handleSaveKeys = () => {
    saveClipartFreeKey(cfKey.trim());
    savePollinationsKey(pollinationsKey.trim());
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

  const handleIccProfileImport = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    setProfileBusy(true);
    setProfileError(null);
    try {
      const { readIccProfileFile } = await import('../../utils/iccProfiles');
      const profile = await readIccProfileFile(file);
      const expectedSpace = project.colorMode === 'cmyk' ? 'CMYK'
        : project.colorMode === 'grayscale' ? 'GRAY' : 'RGB';
      if (profile.colorSpace !== expectedSpace) {
        throw new Error(`This is a ${profile.colorSpace} profile. Switch the document to ${profile.colorSpace === 'GRAY' ? 'Grayscale' : profile.colorSpace} mode before assigning it. The current mode expects ${expectedSpace}.`);
      }
      setProject({ ...project, iccProfile: profile });
      flashNotice('ICC profile assigned to this document');
    } catch (error) {
      setProfileError(error instanceof Error ? error.message : 'Could not read this ICC profile.');
    } finally {
      setProfileBusy(false);
    }
  };

  const handleRemoveIccProfile = () => {
    const next = { ...project };
    delete next.iccProfile;
    setProject(next);
    setProfileError(null);
    flashNotice('ICC profile removed from this document');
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
            <p className="text-[10.5px] font-semibold text-[#4a5661]">Display scale</p>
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
            Grows the chrome on a large screen; the artwork keeps its size.
          </p>
        </div>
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

      {/* 3. ICC profile assignment */}
      <section className="space-y-2 border-t border-[#e5e9ee] pt-3">
        <div className="flex items-center justify-between gap-2">
          <p className="text-[11px] font-semibold text-[#4a5661] flex items-center gap-1.5">
            <Palette size={12} className="text-[#6e56cf]" />
            <span>ICC Color Profile</span>
          </p>
          <span className="text-[9px] font-semibold text-[#8a8fa3] uppercase tracking-wide">
            {project.colorMode ?? 'rgb'}
          </span>
        </div>
        <input
          ref={profileInputRef}
          type="file"
          accept=".icc,.icm,application/vnd.iccprofile"
          onChange={handleIccProfileImport}
          className="hidden"
          aria-label="Import ICC profile"
        />
        {project.iccProfile ? (
          <div className="rounded-[9px] border border-[#d8d2f3] bg-[#f7f5ff] p-2.5 space-y-1.5">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <p className="text-[11px] font-semibold text-[#39316e] break-words">{project.iccProfile.description}</p>
                <p className="text-[9.5px] text-[#6a648b] break-all">{project.iccProfile.fileName}</p>
              </div>
              <button type="button" onClick={handleRemoveIccProfile} aria-label="Remove ICC profile" title="Remove profile" className="p-1 rounded hover:bg-white text-[#7a718f]">
                <X size={13} />
              </button>
            </div>
            <div className="grid grid-cols-2 gap-x-2 gap-y-1 text-[9.5px] text-[#625b80]">
              <span>Color space: <strong>{project.iccProfile.colorSpace}</strong></span>
              <span>ICC version: <strong>{project.iccProfile.version}</strong></span>
              <span>Profile class: <strong>{project.iccProfile.profileClass}</strong></span>
              <span>Size: <strong>{(project.iccProfile.byteLength / 1024).toFixed(1)} KB</strong></span>
            </div>
            {project.iccProfile.colorSpace !== (project.colorMode === 'cmyk' ? 'CMYK' : project.colorMode === 'grayscale' ? 'GRAY' : 'RGB') && (
              <p role="status" className="text-[9px] leading-snug text-[#9a6700]">This profile does not match the current document mode. It remains stored but is not used.</p>
            )}
            <p className="text-[9px] leading-snug text-[#746d91]">Stored with this document. Assignment is metadata only; it does not yet transform colours or provide a soft proof.</p>
          </div>
        ) : (
          <p className="text-[10px] leading-snug text-[#6a7682]">No profile assigned. Import an ICC/ICM profile that matches the document mode.</p>
        )}
        <button
          type="button"
          disabled={profileBusy}
          onClick={() => profileInputRef.current?.click()}
          className="w-full min-h-[34px] flex items-center justify-center gap-1.5 rounded-[8px] border border-[#d8d2f3] bg-[#f7f5ff] hover:bg-[#efeafd] text-[#5c4bb8] text-[10.5px] font-semibold disabled:opacity-50"
        >
          <Upload size={12} />
          {profileBusy ? 'Reading profile…' : project.iccProfile ? 'Replace ICC Profile' : 'Import ICC / ICM Profile'}
        </button>
        {profileError && <p role="alert" className="text-[10px] leading-snug text-[#b42318]">{profileError}</p>}
        <p className="text-[9px] leading-snug text-[#8a8fa3]">Supports RGB, CMYK, and Grayscale profiles up to 4 MB. The profile is embedded in the project file for portability. Profile-based conversion and gamut proofing are not active yet.</p>
      </section>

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
          <input
            type="password"
            value={pollinationsKey}
            onChange={(e) => setPollinationsKey(e.target.value)}
            placeholder="Pollinations API Key"
            className="w-full h-7 px-2.5 rounded-[8px] border border-[#e5e9ee] bg-[#f8fafb] text-[11px] text-[#161a22] outline-none focus:border-[#6e56cf]"
          />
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
            if (
              !window.confirm(
                'Reset StudioPress workspace and clear cached browser storage? Unsaved documents in this browser will be removed.'
              )
            ) {
              return;
            }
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
