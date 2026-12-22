import React, { useEffect, useMemo, useRef, useState } from 'react';
import { usePublisher } from '../../context/PublisherContext';
import { saveProjectToFile } from '../../utils/imageExport';
import { openShortcutsModal } from '../../utils/uiEvents';
import { exportToPdf } from '../../utils/pdfExport';
import { IMPORT_ACCEPT, IMPORT_LABEL } from '../../utils/pubConverter';
import { StudioPressLogo } from '../common/StudioPressLogo';
import {
  Save, Undo2, Redo2, FileDown, Search, FileText, Command, HelpCircle,
} from 'lucide-react';

type CommandCategory = 'Insert' | 'Design' | 'Manage' | 'Publish' | 'Help';
type StudioCommand = { id: string; label: string; category: CommandCategory; keywords: string; run: () => void };

export const TopBar: React.FC = () => {
  const {
    project, canUndo, canRedo, undo, redo, setIsBackstageOpen,
    addTextBox, addShape, addQRCode, addPageNumberToken,
    isEditingMaster, setIsEditingMaster, setIsMailMergeOpen,
    setIsWordArtModalOpen, setIsTarpapelModalOpen, setIsAIImageModalOpen,
    openBackstage, openHome, requestStudioPanel,
  } = usePublisher();

  const [searchQuery, setSearchQuery] = useState('');
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const searchRootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (!(event.ctrlKey || event.metaKey) || event.altKey) return;
      const key = event.key.toLowerCase();
      if (key === 'k') {
        event.preventDefault();
        setIsSearchOpen(true);
        requestAnimationFrame(() => {
          searchInputRef.current?.focus();
          searchInputRef.current?.select();
        });
      } else if (key === 's') {
        event.preventDefault();
        saveProjectToFile(project);
      } else if (key === 'p') {
        event.preventDefault();
        openBackstage('print');
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [project, openBackstage]);

  const commands = useMemo<StudioCommand[]>(() => {
    const actions: Record<string, () => void> = {
      text: () => addTextBox(), shape: () => addShape('rounded-rect'),
      visuals: () => requestStudioPanel('visuals'), photos: () => requestStudioPanel('stock'),
      media: () => requestStudioPanel('media'), 'ai-image': () => setIsAIImageModalOpen(true),
      wordart: () => setIsWordArtModalOpen(true), qr: () => addQRCode(),
      'page-number': () => addPageNumberToken(),
      // The palette's action opens File ▸ Open, where the importer, its toggle and its explanation live. A command
      // that opened a second, differently-behaved file picker would be the fourth way to import a picture.
      'import-file': () => openBackstage('open'),
      brand: () => requestStudioPanel('brand'), edit: () => requestStudioPanel('edit'),
      collage: () => requestStudioPanel('collage'), tools: () => requestStudioPanel('tools'),
      'text-panel': () => requestStudioPanel('text'), pages: () => requestStudioPanel('pages'),
      master: () => setIsEditingMaster(!isEditingMaster), 'mail-merge': () => setIsMailMergeOpen(true),
      print: () => openBackstage('print'), tarpapel: () => setIsTarpapelModalOpen(true),
      shortcuts: () => openShortcutsModal(),
    };
    const specs: [string, string, CommandCategory, string][] = [
      ['text', 'Add Text Box', 'Insert', 'title heading caption'],
      ['shape', 'Insert Shape', 'Insert', 'rectangle circle star'],
      ['visuals', 'Open Visuals', 'Insert', 'graphics sticker table line qr'],
      ['photos', 'Find Photos & Stock Art', 'Insert', 'photo stock picture illustration'],
      ['media', 'Open My Media', 'Insert', 'upload library files'],
      ['ai-image', 'AI Image Generator', 'Insert', 'generate picture art'],
      ['wordart', 'WordArt Gallery', 'Insert', 'decorative lettering'],
      ['qr', 'Insert QR Code', 'Insert', 'barcode'],
      // A file is an Insert in the sense people mean — "put this drawing on my page" — and the palette's search is
      // where a teacher who has never used the File menu will look for it.
      // The label follows the build's capability: a palette that offers `.pub` in a build with no converter is the
      // same broken promise the picker used to make, one screen earlier.
      ['import-file', IMPORT_LABEL, 'Insert', IMPORT_ACCEPT.includes('.pub') ? 'svg pdf pub publisher import file drawing vector convert' : 'svg pdf import file drawing vector'],
      ['page-number', 'Insert Page Number', 'Insert', 'pagination'],
      ['brand', 'Brand Studio', 'Design', 'palette color colour fonts identity'],
      ['edit', 'Page Setup & Margins', 'Design', 'size orientation margin ruler guide grid'],
      ['collage', 'Collage Maker', 'Design', 'photo grid layout'],
      ['tools', 'Open Tools & Backgrounds', 'Design', 'background backdrop texture pattern tarpapel story kit clipart certificate merge'],
      ['text-panel', 'Text Tools', 'Design', 'fonts typography drop cap columns'],
      ['pages', 'Manage Pages', 'Manage', 'page list duplicate master spread booklet'],
      ['master', isEditingMaster ? 'Exit Master Page' : 'Edit Master Page', 'Manage', 'template recurring'],
      ['mail-merge', 'Mail Merge', 'Manage', 'bulk personalize data'],
      ['print', 'Print Settings', 'Publish', 'printer paper booklet'],
      ['tarpapel', 'Print as Tarpapel', 'Publish', 'tarpaulin poster tile large format'],
      ['shortcuts', 'Keyboard Shortcuts', 'Help', 'keyboard shortcut keys'],
    ];
    return specs.map(([id, label, category, keywords]) => ({ id, label, category, keywords, run: actions[id] }));
  }, [
    addTextBox, addShape, addQRCode, addPageNumberToken, isEditingMaster,
    setIsEditingMaster, setIsMailMergeOpen, setIsWordArtModalOpen,
    setIsTarpapelModalOpen, setIsAIImageModalOpen, requestStudioPanel,
    setIsBackstageOpen, openBackstage, project,
  ]);

  const filteredCommands = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    return query
      ? commands.filter((item) => `${item.label} ${item.category} ${item.keywords}`.toLowerCase().includes(query))
      : commands;
  }, [commands, searchQuery]);

  const displayedCommands = filteredCommands;

  useEffect(() => setActiveIndex(0), [searchQuery]);

  useEffect(() => {
    if (!isSearchOpen || !displayedCommands[activeIndex]) return;
    const activeCommand = searchRootRef.current?.querySelector<HTMLElement>(
      `[data-command-id="${displayedCommands[activeIndex].id}"]`,
    );
    activeCommand?.scrollIntoView({ block: 'nearest' });
  }, [activeIndex, displayedCommands, isSearchOpen]);

  useEffect(() => {
    if (!isSearchOpen) return;
    const onPointerDown = (event: MouseEvent) => {
      if (!searchRootRef.current?.contains(event.target as Node)) setIsSearchOpen(false);
    };
    window.addEventListener('mousedown', onPointerDown);
    return () => window.removeEventListener('mousedown', onPointerDown);
  }, [isSearchOpen]);

  const runCommand = (item: StudioCommand) => {
    item.run();
    setIsSearchOpen(false);
    setSearchQuery('');
    searchInputRef.current?.blur();
  };

  return (
    <div className="h-[46px] bg-surface text-ink flex items-center justify-between px-2 sm:px-3 select-none text-body border-b border-line relative z-40 gap-1.5" data-quick-access="true">
      <div className="flex items-center gap-1.5 min-w-0 flex-shrink-0">
        <button onClick={() => openHome()} className="flex items-center gap-2 px-1 py-1 rounded-tile hover:bg-accent-soft-hover transition-colors group cursor-pointer" title="StudioPress Home">
          <StudioPressLogo size={26} />
          <span className="hidden md:inline font-semibold text-lead tracking-[-0.01em] text-ink group-hover:text-accent-ink whitespace-nowrap">StudioPress</span>
        </button>
        <button onClick={() => setIsBackstageOpen(true)} className="hidden sm:flex items-center gap-1 px-2 py-1 rounded-tile text-body font-semibold text-ink-secondary hover:bg-accent-soft-hover hover:text-accent-ink transition-colors cursor-pointer" title="File — Save As, Print, Export, Info">
          <FileText size={14} /><span>File</span>
        </button>
        <button onClick={() => saveProjectToFile(project)} className="p-1.5 hover:bg-accent-soft-hover text-ink-secondary hover:text-accent-ink rounded-tile cursor-pointer" title="Save Publication (.spress)"><Save size={15} /></button>
        <button onClick={undo} disabled={!canUndo} className="p-1.5 rounded-tile hover:bg-accent-soft-hover text-ink-secondary disabled:opacity-40 cursor-pointer" title="Undo (Ctrl+Z)"><Undo2 size={15} /></button>
        <button onClick={redo} disabled={!canRedo} className="p-1.5 rounded-tile hover:bg-accent-soft-hover text-ink-secondary disabled:opacity-40 cursor-pointer" title="Redo (Ctrl+Y)"><Redo2 size={15} /></button>
      </div>

      <div ref={searchRootRef} className="relative flex-1 min-w-[112px] max-w-[390px] mx-1 sm:mx-2">
        <div className="relative">
          <Search size={14} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-[#6a7682] pointer-events-none" />
          <input
            ref={searchInputRef}
            type="text"
            role="combobox"
            aria-label="Search commands and tools"
            aria-expanded={isSearchOpen}
            aria-controls="publisher-command-results"
            aria-haspopup="dialog"
            aria-autocomplete="list"
            placeholder="Search tools…"
            value={searchQuery}
            onFocus={() => setIsSearchOpen(true)}
            onChange={(event) => setSearchQuery(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === 'ArrowDown') {
                event.preventDefault();
                setActiveIndex((index) => Math.min(index + 1, Math.max(displayedCommands.length - 1, 0)));
              } else if (event.key === 'ArrowUp') {
                event.preventDefault();
                setActiveIndex((index) => Math.max(index - 1, 0));
              } else if (event.key === 'Enter' && displayedCommands[activeIndex]) {
                event.preventDefault();
                runCommand(displayedCommands[activeIndex]);
              } else if (event.key === 'Escape') {
                setIsSearchOpen(false);
                setSearchQuery('');
                searchInputRef.current?.blur();
              }
            }}
            className="w-full h-8 bg-[#f8fafb] hover:bg-[#f3f5f7] focus:bg-white text-[#161a22] placeholder-[#6a7682] pl-8 pr-12 py-1 rounded-[8px] text-[11.5px] outline-none border border-[#e5e9ee] focus:border-[#b3a4f2] transition-all"
          />
          <div className="absolute right-2 top-1/2 -translate-y-1/2 flex items-center gap-0.5 text-[9px] bg-[#f3f5f7] border border-[#e5e9ee] text-[#5b6673] px-1.5 py-0.5 rounded-[6px] font-mono pointer-events-none">
            <span className="hidden sm:inline">Ctrl+K</span><Command size={10} className="sm:hidden" />
          </div>
        </div>

        {isSearchOpen && (
          <div id="publisher-command-results" role="dialog" aria-label="Command results" className="absolute top-full left-1/2 -translate-x-1/2 w-[min(420px,calc(100vw-16px))] sm:left-auto sm:translate-x-0 sm:w-[min(420px,calc(100vw-24px))] mt-1.5 bg-white border border-[#e5e9ee] rounded-[12px] shadow-[0_12px_36px_rgba(28,44,58,0.16)] p-1.5 z-50 text-[#161a22] max-h-[min(70vh,560px)] overflow-y-auto">
            <div className="flex items-center justify-between px-2 py-1.5">
              <span className="text-[9px] font-bold text-[#6a7682] uppercase tracking-[0.09em]">{searchQuery.trim() ? 'Search results' : 'All commands'}</span>
            </div>
            {displayedCommands.length ? displayedCommands.map((item, index) => {
              const showCategoryHeader = !searchQuery.trim() && (index === 0 || displayedCommands[index - 1].category !== item.category);
              return (
                <React.Fragment key={item.id}>
                  {showCategoryHeader && (
                    <div className="px-2.5 pt-2 pb-1 text-2xs font-bold text-ink-muted uppercase tracking-[0.08em]">
                      {item.category}
                    </div>
                  )}
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      data-command-id={item.id}
                      onMouseEnter={() => setActiveIndex(index)}
                      onFocus={() => setActiveIndex(index)}
                      onClick={() => runCommand(item)}
                      aria-current={activeIndex === index ? 'true' : undefined}
                      className={`min-w-0 flex-1 text-left px-2.5 py-2 rounded-tile flex items-center gap-2.5 transition cursor-pointer ${activeIndex === index ? 'bg-accent-soft-hover text-accent-ink' : 'hover:bg-surface-sunken'}`}
                    >
                      <span className="w-7 h-7 flex-shrink-0 rounded-tile bg-surface-sunken flex items-center justify-center"><Search size={13} /></span>
                      <span className="min-w-0 flex-1">
                        <span className="flex items-center gap-2"><span className="block text-meta font-semibold truncate">{item.label}</span><span className="text-2xs text-ink-faint uppercase tracking-wide flex-shrink-0">{item.category}</span></span>
                      </span>
                    </button>
                  </div>
                </React.Fragment>
              );
            }) : (
              <div className="px-3 py-6 text-center"><p className="text-meta font-semibold text-ink-secondary">No matching commands</p></div>
            )}
          </div>
        )}
      </div>

      <div className="flex items-center gap-1.5 flex-shrink-0">
        <button
          type="button"
          onClick={() => openShortcutsModal()}
          className="p-1.5 rounded-tile hover:bg-accent-soft-hover text-ink-secondary hover:text-accent-ink transition-colors cursor-pointer"
          title="Help & Keyboard Shortcuts"
          aria-label="Help and Keyboard Shortcuts"
        >
          <HelpCircle size={15} />
        </button>
        <button
          type="button"
          onClick={() => openBackstage('export')}
          className="flex items-center gap-1 px-2 sm:px-3 py-1.5 bg-accent hover:bg-accent-hover active:scale-95 text-white rounded-chip font-semibold text-meta sm:text-body transition shadow-2xs cursor-pointer"
          title="Export — PDF, CMYK, 300 DPI PNG/ZIP"
        >
          <FileDown size={14} /><span className="hidden xs:inline">Export</span>
        </button>
      </div>
    </div>
  );
};
