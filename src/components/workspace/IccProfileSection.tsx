import React, { useRef, useState } from 'react';
import { usePublisher } from '../../context/PublisherContext';
import { Upload, Palette, X } from 'lucide-react';

export const IccProfileSection: React.FC = () => {
  const { project, setProject } = usePublisher();
  const [profileError, setProfileError] = useState<string | null>(null);
  const [profileBusy, setProfileBusy] = useState(false);
  const profileInputRef = useRef<HTMLInputElement>(null);

  const handleIccProfileImport = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    setProfileBusy(true);
    setProfileError(null);
    try {
      const { readIccProfileFile } = await import('../../utils/iccProfiles');
      const profile = await readIccProfileFile(file);
      if (profile.colorSpace !== 'CMYK') {
        throw new Error(`This is a ${profile.colorSpace} profile. Import a CMYK output profile to use it in CMYK PDF export.`);
      }
      setProject({ ...project, iccProfile: profile });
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
  };

  return (
    <section className="space-y-2 border-t border-line pt-3">
      <div className="flex items-center justify-between gap-2">
        <p className="text-[11px] font-semibold text-ink-secondary flex items-center gap-1.5">
          <Palette size={12} className="text-accent" />
          <span>ICC Color Profile</span>
        </p>
        <span className="text-[9px] font-semibold text-ink-faint uppercase tracking-wide">
          CMYK output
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
        <div className="rounded-tile border border-accent-line bg-accent-soft p-2.5 space-y-1.5">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <p className="text-[11px] font-semibold text-accent-ink break-words">{project.iccProfile.description}</p>
              <p className="text-[9.5px] text-ink-muted break-all">{project.iccProfile.fileName}</p>
            </div>
            <button type="button" onClick={handleRemoveIccProfile} aria-label="Remove ICC profile" title="Remove profile" className="p-1 rounded hover:bg-white text-[#7a718f]">
              <X size={13} />
            </button>
          </div>
          <div className="grid grid-cols-2 gap-x-2 gap-y-1 text-[9.5px] text-ink-muted">
            <span>Color space: <strong>{project.iccProfile.colorSpace}</strong></span>
            <span>ICC version: <strong>{project.iccProfile.version}</strong></span>
            <span>Profile class: <strong>{project.iccProfile.profileClass}</strong></span>
            <span>Size: <strong>{(project.iccProfile.byteLength / 1024).toFixed(1)} KB</strong></span>
          </div>
          <p className="text-[9px] leading-snug text-ink-muted">Embedded in exported CMYK PDFs as the output profile. The app still generates CMYK values with its generic conversion; this profile describes how those values should be interpreted. It does not convert the artwork through this profile.</p>
        </div>
      ) : (
        <p className="text-[10px] leading-snug text-ink-placeholder">No output profile assigned. CMYK PDF export uses generic DeviceCMYK.</p>
      )}
      <button
        type="button"
        disabled={profileBusy}
        onClick={() => profileInputRef.current?.click()}
        className="w-full min-h-[34px] flex items-center justify-center gap-1.5 rounded-tile border border-accent-line bg-accent-soft hover:bg-accent-soft-hover text-accent-ink text-2xs font-semibold disabled:opacity-50"
      >
        <Upload size={12} />
        {profileBusy ? 'Reading profile…' : project.iccProfile ? 'Replace ICC Profile' : 'Import ICC / ICM Profile'}
      </button>
      {profileError && <p role="alert" className="text-[10px] leading-snug text-[#b42318]">{profileError}</p>}
      <p className="text-[9px] leading-snug text-ink-faint">CMYK output profiles up to 4 MB. The profile is embedded in the project and exported PDF.</p>
    </section>
  );
};
