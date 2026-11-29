import React, { useEffect, useRef, useState } from 'react';
import { usePublisher } from '../../context/PublisherContext';
import { saveProjectToFile } from '../../utils/imageExport';
import { openShortcutsModal } from '../../utils/uiEvents';
import { exportToPdf } from '../../utils/pdfExport';

import { StudioPressLogo } from '../common/StudioPressLogo';
import { Save, Undo2, Redo2, FileDown, Search, FileText } from 'lucide-react';

/**
 * The editor's top bar.
 *
 * It began life as the ribbon's quick-access strip — the one component both shells rendered while
 * the ribbon was being retired — and it outlived the ribbon. The name and the folder moved with it:
 * there is no ribbon left for it to be quick access *to*.
 */
export const TopBar: React.FC = () => {
  const {
    project,
    canUndo,
    canRedo,
    undo,
    redo,
    setIsBackstageOpen,

    addTextBox,
    addShape,
    addQRCode,
    addPageNumberToken,
    isEditingMaster,
    setIsEditingMaster,
    setIsMailMergeOpen,
    setIsWordArtModalOpen,
    setIsTarpapelModalOpen,
    openBackstage,
    openHome,
  } = usePublisher();

  const [searchQuery, setSearchQuery] = useState('');
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const searchInputRef = useRef<HTMLInputElement>(null);

  // Global app shortcuts that live in the shell: Ctrl+K command search,
  // Ctrl+S save (.spress) and Ctrl+P print — matching the cheatsheet.
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (!(e.ctrlKey || e.metaKey) || e.altKey) return;
      const key = e.key.toLowerCase();

      if (key === 'k') {
        e.preventDefault();
        searchInputRef.current?.focus();
        searchInputRef.current?.select();
        setIsSearchOpen(true);
      } else if (key === 's') {
        e.preventDefault();
        saveProjectToFile(project);
      } else if (key === 'p') {
        // Print publication: open the File ▸ Print tab rather than the bare
        // browser dialog, so page ranges / booklet / bleed settings are reachable.
        e.preventDefault();
        openBackstage('print');
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [project, openBackstage]);

  const quickActions = [
    { label: 'Add Text Box', icon: 'T', action: () => addTextBox() },
    { label: 'Insert Shape', icon: '◻', action: () => addShape('rounded-rect') },
    { label: 'Insert QR Code', icon: '⊞', action: () => addQRCode() },
    { label: 'Insert Page Number', icon: '#', action: () => addPageNumberToken() },
    { label: isEditingMaster ? 'Exit Master Page' : 'Edit Master Page', icon: '◫', action: () => setIsEditingMaster(!isEditingMaster) },
    { label: 'Mail Merge', icon: '✉', action: () => setIsMailMergeOpen(true) },
    { label: 'WordArt Gallery', icon: '✨', action: () => setIsWordArtModalOpen(true) },
    { label: 'Export to PDF', icon: '📄', action: () => exportToPdf(project) },
    {
      label: 'Print as Tarpaulin',
      icon: '🧷',
      action: () => setIsTarpapelModalOpen(true),
    },
    { label: 'Keyboard Shortcuts', icon: '?', action: () => openShortcutsModal() },
  ];

  const filteredActions = quickActions.filter((a) =>
    a.label.toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <div
      className="h-[46px] bg-white text-[#161a22] flex items-center justify-between px-3 select-none text-xs border-b border-[#e5e9ee] relative z-40"
      data-quick-access="true"
    >
      {/* Left: Brand Emblem, Title, Document Name & Ghost Quick Actions */}
      <div className="flex items-center gap-2 min-w-0">
        {/* Brand Emblem + name — the way back to Home, the way out of a document. */}
        <button
          onClick={() => openHome()}
          className="flex items-center gap-2.5 px-1.5 py-1 -ml-1.5 rounded-[8px] hover:bg-[#f4f2ff] transition-colors group cursor-pointer"
          title="StudioPress Home — templates, kits and saved designs"
        >
          <StudioPressLogo size={26} />
          <span className="font-semibold text-[12.5px] tracking-[-0.01em] text-[#161a22] group-hover:text-[#5c4bb8] whitespace-nowrap">
            Publisher Studio
          </span>
        </button>

        {/* File — Save As, Print, Export and Info now live here and only here. */}
        <button
          onClick={() => setIsBackstageOpen(true)}
          className="flex items-center gap-1 px-2 py-1 rounded-[8px] text-[11.5px] font-semibold text-[#4a5661] hover:bg-[#f4f2ff] hover:text-[#5c4bb8] transition-colors cursor-pointer"
          title="File — Save As, Print, Export, Info"
        >
          <FileText size={14} />
          <span>File</span>
        </button>

        <div className="w-[1px] h-4 bg-[#e5e9ee] mx-0.5 flex-shrink-0" />

        {/* No document name here: the active sheet's tab already carries it, and renaming lives
            there. Page number, page size/orientation and save state are the status bar's nouns —
            this bar carries the verbs. */}

        <div className="hidden md:block w-[1px] h-4 bg-[#e5e9ee] mx-0.5 flex-shrink-0" />

        {/* Save */}
        <button
          onClick={() => saveProjectToFile(project)}
          className="p-1.5 hover:bg-[#f4f2ff] text-[#4a5661] hover:text-[#5c4bb8] active:scale-95 rounded-[8px] transition-all cursor-pointer"
          title="Save Publication (.spress)"
        >
          <Save size={15} />
        </button>

        {/* Undo */}
        <button
          onClick={undo}
          disabled={!canUndo}
          className={`p-1.5 rounded-[8px] transition-all ${
            canUndo
              ? 'hover:bg-[#f4f2ff] text-[#4a5661] hover:text-[#5c4bb8] active:scale-95 cursor-pointer'
              : 'text-[#6a7682]/50 cursor-not-allowed'
          }`}
          title="Undo (Ctrl+Z)"
        >
          <Undo2 size={15} />
        </button>

        {/* Redo */}
        <button
          onClick={redo}
          disabled={!canRedo}
          className={`p-1.5 rounded-[8px] transition-all ${
            canRedo
              ? 'hover:bg-[#f4f2ff] text-[#4a5661] hover:text-[#5c4bb8] active:scale-95 cursor-pointer'
              : 'text-[#6a7682]/50 cursor-not-allowed'
          }`}
          title="Redo (Ctrl+Y)"
        >
          <Redo2 size={15} />
        </button>
      </div>

      {/* Center: Calm Light Command Search Bar */}
      <div className="hidden sm:block relative flex-1 max-w-[170px] md:max-w-[260px] lg:max-w-sm mx-2 lg:mx-4">
        <div className="relative">
          <Search
            size={13}
            className="absolute left-2.5 top-1/2 -translate-y-1/2 text-[#6a7682] pointer-events-none"
          />
          <input
            ref={searchInputRef}
            type="text"
            placeholder="Search commands, tools... (Ctrl+K)"
            value={searchQuery}
            onFocus={() => setIsSearchOpen(true)}
            onBlur={() => setTimeout(() => setIsSearchOpen(false), 200)}
            onChange={(e) => {
              setSearchQuery(e.target.value);
              setIsSearchOpen(true);
            }}
            className="w-full bg-[#f8fafb] hover:bg-[#f3f5f7] focus:bg-white text-[#161a22] placeholder-[#6a7682] pl-8 pr-12 py-1 rounded-[8px] text-[11.5px] outline-none border border-[#e5e9ee] focus:border-[#b3a4f2] transition-all"
          />
          <div className="absolute right-2 top-1/2 -translate-y-1/2 flex items-center gap-0.5 text-[9.5px] bg-[#f3f5f7] border border-[#e5e9ee] text-[#5b6673] px-1.5 py-0.5 rounded-[6px] font-mono pointer-events-none">
            <span>Ctrl+K</span>
          </div>
        </div>

        {/* Search Results Dropdown */}
        {isSearchOpen && (
          <div className="absolute top-full left-0 right-0 mt-1.5 bg-white border border-[#e5e9ee] rounded-[12px] shadow-[0_8px_28px_rgba(28,44,58,0.12)] p-1.5 z-50 text-[#161a22] animate-in fade-in duration-100">
            <div className="text-[10px] font-bold text-[#6a7682] px-2 py-1 uppercase tracking-[0.09em]">
              Quick Commands
            </div>
            {filteredActions.map((item, idx) => (
              <button
                key={idx}
                onMouseDown={() => {
                  item.action();
                  setIsSearchOpen(false);
                  setSearchQuery('');
                }}
                className="w-full text-left px-2.5 py-1.5 hover:bg-[#f4f2ff] hover:text-[#5c4bb8] rounded-[8px] text-xs flex items-center gap-2 transition cursor-pointer"
              >
                <span className="w-5 h-5 rounded-[6px] bg-[#f3f5f7] flex items-center justify-center font-bold text-[#4a5661] text-[11px]">
                  {item.icon}
                </span>
                <span className="font-medium">{item.label}</span>
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Right: the primary action. Theme lives in Settings ▸ Appearance; Print lives in
          File ▸ Print and on Ctrl+P; help and the install offer live in the status bar tail. */}
      <div className="flex items-center gap-2">
        <button
          onClick={() => exportToPdf(project)}
          className="flex items-center gap-1.5 px-3 py-1.5 bg-[#6e56cf] hover:bg-[#5c4bb8] active:scale-95 text-white rounded-[8px] font-semibold text-xs transition shadow-2xs cursor-pointer"
          title="Export to PDF"
        >
          <FileDown size={14} />
          <span>Export</span>
        </button>
      </div>
    </div>
  );
};
