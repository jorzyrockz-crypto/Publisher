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
      const expectedSpace = project.colorMode === 'cmyk' ? 'CMYK'
        : project.colorMode === 'grayscale' ? 'GRAY' : 'RGB';
      if (profile.colorSpace !== expectedSpace) {
        throw new Error(`This is a ${profile.colorSpace} profile. Switch the document to ${profile.colorSpace === 'GRAY' ? 'Grayscale' : profile.colorSpace} mode before assigning it. The current mode expects ${expectedSpace}.`);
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
  );
};
