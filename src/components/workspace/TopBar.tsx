import React, { useEffect, useMemo, useRef, useState } from 'react';
import { usePublisher } from '../../context/PublisherContext';
import { saveProjectToFile } from '../../utils/imageExport';
import { openShortcutsModal } from '../../utils/uiEvents';
import { exportToPdf } from '../../utils/pdfExport';
import { StudioPressLogo } from '../common/StudioPressLogo';
import {
  Save, Undo2, Redo2, FileDown, Search, FileText, ArrowRight, Command, Star, Copy, Trash2, Layers, SlidersHorizontal,
} from 'lucide-react';

type CommandCategory = 'Insert' | 'Design' | 'Manage' | 'Publish' | 'Help';
type StudioCommand = {
  id: string;
  label: string;
  description: string;
  category: CommandCategory;
  keywords: string[];
  run: () => void;
};

export const TopBar: React.FC = () => {
  const {
    project, canUndo, canRedo, undo, redo, setIsBackstageOpen,
    selectedElementIds, duplicateSelectedElements, deleteSelectedElements,
    groupSelected, setIsRightPanelOpen, setRightPanelTab,
    addTextBox, addShape, addQRCode, addPageNumberToken,
    isEditingMaster, setIsEditingMaster, setIsMailMergeOpen,
    setIsWordArtModalOpen, setIsTarpapelModalOpen, setIsAIImageModalOpen,
    openBackstage, openHome, requestStudioPanel,
  } = usePublisher();

  const [searchQuery, setSearchQuery] = useState('');
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);
  const [favoriteIds, setFavoriteIds] = useState<string[]>(() => {
    try {
      const stored = window.localStorage.getItem('publisher.commandCenter.favorites');
      if (!stored) return [];
      const parsed: unknown = JSON.parse(stored);
      return Array.isArray(parsed) ? parsed.filter((id): id is string => typeof id === 'string') : [];
    } catch {
      return [];
    }
  });
  useEffect(() => {
    try {
      window.localStorage.setItem('publisher.commandCenter.favorites', JSON.stringify(favoriteIds));
    } catch {
      // Local storage may be unavailable in private or restricted browsing modes.
    }
  }, [favoriteIds]);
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

  const commands = useMemo<StudioCommand[]>(() => [
    { id: 'text', label: 'Add Text Box', description: 'Insert editable text onto the page', category: 'Insert', keywords: ['text', 'title', 'heading', 'caption', 'typography'], run: () => addTextBox() },
    { id: 'shape', label: 'Insert Shape', description: 'Add a rounded rectangle to the page; browse more in Visuals', category: 'Insert', keywords: ['shape', 'rectangle', 'circle', 'star', 'geometry'], run: () => addShape('rounded-rect') },
    { id: 'visuals', label: 'Open Visuals', description: 'Browse shapes, lines, tables, QR codes and stickers', category: 'Insert', keywords: ['visual', 'elements', 'graphics', 'sticker', 'table', 'line', 'qr'], run: () => requestStudioPanel('visuals') },
    { id: 'photos', label: 'Find Photos & Stock Art', description: 'Search available photo and illustration sources', category: 'Insert', keywords: ['photo', 'image', 'stock', 'picture', 'illustration'], run: () => requestStudioPanel('stock') },
    { id: 'media', label: 'Open My Media', description: 'Browse files you have uploaded', category: 'Insert', keywords: ['upload', 'my media', 'library', 'files'], run: () => requestStudioPanel('media') },
    { id: 'ai-image', label: 'AI Image Generator', description: 'Open the image generator; availability depends on configured provider access', category: 'Insert', keywords: ['ai', 'generate', 'generator', 'picture', 'art'], run: () => setIsAIImageModalOpen(true) },
    { id: 'wordart', label: 'WordArt Gallery', description: 'Insert decorative display text', category: 'Insert', keywords: ['word art', 'decorative text', 'lettering'], run: () => setIsWordArtModalOpen(true) },
    { id: 'qr', label: 'Insert QR Code', description: 'Add a scannable QR code', category: 'Insert', keywords: ['qr', 'code', 'barcode'], run: () => addQRCode() },
    { id: 'page-number', label: 'Insert Page Number', description: 'Add a dynamic page number token', category: 'Insert', keywords: ['page', 'number', 'pagination'], run: () => addPageNumberToken() },
    { id: 'backdrop', label: 'Backdrop Studio & Backgrounds', description: 'Open Tools to access Backdrop Studio, textures and patterns', category: 'Design', keywords: ['background', 'backdrop', 'paper', 'texture', 'pattern'], run: () => requestStudioPanel('tools') },
    { id: 'brand', label: 'Brand Studio', description: 'Open brand colors, kits and font schemes', category: 'Design', keywords: ['brand', 'palette', 'color', 'colour', 'font scheme', 'identity'], run: () => requestStudioPanel('brand') },
    { id: 'edit', label: 'Page Setup & Margins', description: 'Change page size, orientation, margins and guides', category: 'Design', keywords: ['page size', 'setup', 'orientation', 'margin', 'ruler', 'guide', 'grid'], run: () => requestStudioPanel('edit') },
    { id: 'collage', label: 'Collage Maker', description: 'Arrange photos in a ready-made collage layout', category: 'Design', keywords: ['collage', 'photo grid', 'layout'], run: () => requestStudioPanel('collage') },
    { id: 'tools', label: 'Open Tools', description: 'Access Tarpapel, Story Kits, School Clipart and other utilities', category: 'Design', keywords: ['tools', 'tarpapel', 'tarpaulin', 'story kit', 'clipart', 'certificate', 'merge'], run: () => requestStudioPanel('tools') },
    { id: 'text-panel', label: 'Text Tools', description: 'Open text editing and typography controls', category: 'Design', keywords: ['text tools', 'fonts', 'typography', 'drop cap', 'columns'], run: () => requestStudioPanel('text') },
    { id: 'pages', label: 'Manage Pages', description: 'Add, reorder, duplicate and manage document pages', category: 'Manage', keywords: ['pages', 'page list', 'duplicate page', 'master page', 'spread', 'booklet'], run: () => requestStudioPanel('pages') },
    { id: 'master', label: isEditingMaster ? 'Exit Master Page' : 'Edit Master Page', description: 'Edit recurring elements shared across pages', category: 'Manage', keywords: ['master', 'template', 'recurring'], run: () => setIsEditingMaster(!isEditingMaster) },
    { id: 'mail-merge', label: 'Mail Merge', description: 'Personalize publications from a data list', category: 'Manage', keywords: ['mail merge', 'bulk', 'personalize', 'data'], run: () => setIsMailMergeOpen(true) },
    { id: 'file', label: 'Open File & Document Options', description: 'Save as, document information, print and export settings', category: 'Publish', keywords: ['file', 'save as', 'document', 'backstage', 'print settings'], run: () => setIsBackstageOpen(true) },
    { id: 'print', label: 'Print Settings', description: 'Open print options, page ranges and layout settings', category: 'Publish', keywords: ['print', 'printer', 'paper', 'booklet'], run: () => openBackstage('print') },
    { id: 'tarpapel', label: 'Print as Tarpapel', description: 'Split a large design across printable A4 sheets', category: 'Publish', keywords: ['tarpapel', 'tarpaulin', 'poster print', 'tile', 'large format'], run: () => setIsTarpapelModalOpen(true) },
    { id: 'export', label: 'Export to PDF', description: 'Create a PDF copy of your publication', category: 'Publish', keywords: ['pdf', 'export', 'download', 'print file'], run: () => exportToPdf(project) },
    { id: 'shortcuts', label: 'Keyboard Shortcuts', description: 'View available keyboard commands', category: 'Help', keywords: ['help', 'keyboard', 'shortcut', 'keys'], run: () => openShortcutsModal() },
  ], [
    addTextBox, addShape, addQRCode, addPageNumberToken, isEditingMaster,
    setIsEditingMaster, setIsMailMergeOpen, setIsWordArtModalOpen,
    setIsTarpapelModalOpen, setIsAIImageModalOpen, requestStudioPanel,
    setIsBackstageOpen, openBackstage, project,
  ]);

  const validFavoriteIds = useMemo(
    () => favoriteIds.filter((id) => commands.some((item) => item.id === id)),
    [favoriteIds, commands],
  );
  const filteredCommands = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    if (!query) return commands;
    return commands.filter((item) =>
      [item.label, item.description, item.category, ...item.keywords].join(' ').toLowerCase().includes(query)
    );
  }, [commands, searchQuery]);
  const displayedCommands = useMemo(() => {
    if (searchQuery.trim()) return filteredCommands;
    const pinned = validFavoriteIds
      .map((id) => commands.find((item) => item.id === id))
      .filter((item): item is StudioCommand => Boolean(item));
    return [...pinned, ...commands.filter((item) => !validFavoriteIds.includes(item.id))];
  }, [commands, filteredCommands, searchQuery, validFavoriteIds]);

  const toggleFavorite = (id: string) => {
    setFavoriteIds((current) => current.includes(id)
      ? current.filter((favoriteId) => favoriteId !== id)
      : [...current, id]);
  };

  useEffect(() => setActiveIndex(0), [searchQuery]);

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
    <div className="h-[46px] bg-white text-[#161a22] flex items-center justify-between px-2 sm:px-3 select-none text-xs border-b border-[#e5e9ee] relative z-40 gap-1.5" data-quick-access="true">
      <div className="flex items-center gap-1.5 min-w-0 flex-shrink-0">
        <button onClick={() => openHome()} className="flex items-center gap-2 px-1 py-1 rounded-[8px] hover:bg-[#f4f2ff] transition-colors group cursor-pointer" title="Publisher Studio Home">
          <StudioPressLogo size={26} />
          <span className="hidden md:inline font-semibold text-[12.5px] tracking-[-0.01em] text-[#161a22] group-hover:text-[#5c4bb8] whitespace-nowrap">Publisher Studio</span>
        </button>
        <button onClick={() => setIsBackstageOpen(true)} className="hidden sm:flex items-center gap-1 px-2 py-1 rounded-[8px] text-[11.5px] font-semibold text-[#4a5661] hover:bg-[#f4f2ff] hover:text-[#5c4bb8] transition-colors cursor-pointer" title="File — Save As, Print, Export, Info">
          <FileText size={14} /><span>File</span>
        </button>
        <button onClick={() => saveProjectToFile(project)} className="p-1.5 hover:bg-[#f4f2ff] text-[#4a5661] hover:text-[#5c4bb8] rounded-[8px] cursor-pointer" title="Save Publication (.spress)"><Save size={15} /></button>
        <button onClick={undo} disabled={!canUndo} className="p-1.5 rounded-[8px] hover:bg-[#f4f2ff] text-[#4a5661] disabled:opacity-40 cursor-pointer" title="Undo (Ctrl+Z)"><Undo2 size={15} /></button>
        <button onClick={redo} disabled={!canRedo} className="p-1.5 rounded-[8px] hover:bg-[#f4f2ff] text-[#4a5661] disabled:opacity-40 cursor-pointer" title="Redo (Ctrl+Y)"><Redo2 size={15} /></button>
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
            aria-activedescendant={isSearchOpen && displayedCommands[activeIndex] ? `publisher-command-${displayedCommands[activeIndex].id}` : undefined}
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
          <div id="publisher-command-results" role="listbox" aria-label="Command results" className="absolute top-full left-0 right-0 sm:left-auto sm:w-[min(420px,calc(100vw-24px))] mt-1.5 bg-white border border-[#e5e9ee] rounded-[12px] shadow-[0_12px_36px_rgba(28,44,58,0.16)] p-1.5 z-50 text-[#161a22] max-h-[min(70vh,560px)] overflow-y-auto">
            <div className="flex items-center justify-between px-2 py-1.5">
              <span className="text-[9px] font-bold text-[#6a7682] uppercase tracking-[0.09em]">{searchQuery.trim() ? 'Search results' : validFavoriteIds.length ? 'Pinned first · All commands' : 'All commands'}</span>
              <span className="text-[9px] text-[#9aa4af]">{filteredCommands.length} available</span>
            </div>
            {displayedCommands.length ? displayedCommands.map((item, index) => (
              <div
                key={item.id}
                id={`publisher-command-${item.id}`}
                role="option"
                aria-selected={activeIndex === index}
                onMouseEnter={() => setActiveIndex(index)}
                onClick={() => runCommand(item)}
                onKeyDown={(event) => {
                  if (event.key === 'Enter') runCommand(item);
                }}
                className={`w-full text-left px-2.5 py-2 rounded-[8px] flex items-center gap-2.5 transition cursor-pointer ${activeIndex === index ? 'bg-[#f4f2ff] text-[#5c4bb8]' : 'hover:bg-[#f8fafb]'}`}
              >
                <span className="w-7 h-7 flex-shrink-0 rounded-[8px] bg-[#f3f5f7] flex items-center justify-center"><Search size={13} /></span>
                <span className="min-w-0 flex-1">
                  <span className="flex items-center gap-2"><span className="block text-[11px] font-semibold truncate">{item.label}</span><span className="text-[8px] text-[#929ba6] uppercase tracking-wide flex-shrink-0">{item.category}</span></span>
                  <span className="block text-[9.5px] text-[#8a94a0] truncate">{item.description}</span>
                </span>
                <span className="flex items-center gap-1 flex-shrink-0">
                  <span
                    role="button"
                    tabIndex={0}
                    aria-label={favoriteIds.includes(item.id) ? `Unpin ${item.label}` : `Pin ${item.label}`}
                    title={favoriteIds.includes(item.id) ? 'Remove from pinned commands' : 'Pin command for quick access'}
                    onMouseDown={(event) => event.preventDefault()}
                    onClick={(event) => { event.stopPropagation(); toggleFavorite(item.id); }}
                    onKeyDown={(event) => {
                      if (event.key === 'Enter' || event.key === ' ') {
                        event.preventDefault();
                        event.stopPropagation();
                        toggleFavorite(item.id);
                      }
                    }}
                    className="p-1 rounded hover:bg-white/80 text-[#8a94a0] hover:text-[#6e56cf] cursor-pointer"
                  ><Star size={13} fill={favoriteIds.includes(item.id) ? 'currentColor' : 'none'} /></span>
                  <ArrowRight size={13} className="text-[#a0a8b2]" />
                </span>
              </div>
            )) : (
              <div className="px-3 py-6 text-center"><p className="text-[11px] font-semibold text-[#4a5661]">No matching commands</p><p className="text-[10px] text-[#8a94a0] mt-1">Try a tool name or action such as “background”, “QR” or “print”.</p></div>
            )}
            <div className="border-t border-[#eef1f5] mt-1.5 pt-1.5 px-2 flex items-center justify-between text-[9px] text-[#9aa4af]"><span>↑ ↓ to navigate · Enter to open</span><span>Esc to close</span></div>
          </div>
        )}
      </div>

      <div className="flex items-center gap-1.5 flex-shrink-0">
        {selectedElementIds.length > 0 && (
          <div className="flex items-center gap-0.5 mr-0.5 pl-1.5 border-l border-[#e5e9ee]" role="toolbar" aria-label="Selected object actions">
            <span className="hidden lg:inline text-[9px] text-[#8a94a0] font-medium px-1.5 whitespace-nowrap">
              {selectedElementIds.length} selected
            </span>
            <button
              type="button"
              onClick={duplicateSelectedElements}
              className="p-1.5 rounded-[7px] text-[#4a5661] hover:bg-[#f4f2ff] hover:text-[#5c4bb8] cursor-pointer"
              title="Duplicate selection"
              aria-label="Duplicate selection"
            ><Copy size={14} /></button>
            {selectedElementIds.length > 1 && (
              <button
                type="button"
                onClick={groupSelected}
                className="p-1.5 rounded-[7px] text-[#4a5661] hover:bg-[#f4f2ff] hover:text-[#5c4bb8] cursor-pointer"
                title="Group selected objects"
                aria-label="Group selected objects"
              ><Layers size={14} /></button>
            )}
            <button
              type="button"
              onClick={() => { setRightPanelTab('inspector'); setIsRightPanelOpen(true); }}
              className="p-1.5 rounded-[7px] text-[#4a5661] hover:bg-[#f4f2ff] hover:text-[#5c4bb8] cursor-pointer"
              title="Open selection inspector"
              aria-label="Open selection inspector"
            ><SlidersHorizontal size={14} /></button>
            <button
              type="button"
              onClick={deleteSelectedElements}
              className="p-1.5 rounded-[7px] text-[#b42318] hover:bg-[#fff1f2] cursor-pointer"
              title="Delete selection"
              aria-label="Delete selection"
            ><Trash2 size={14} /></button>
          </div>
        )}
        <button onClick={() => exportToPdf(project)} className="flex items-center gap-1 px-2 sm:px-3 py-1.5 bg-[#6e56cf] hover:bg-[#5c4bb8] active:scale-95 text-white rounded-[8px] font-semibold text-[11px] sm:text-xs transition shadow-2xs cursor-pointer" title="Export to PDF">
          <FileDown size={14} /><span className="hidden xs:inline">Export</span>
        </button>
      </div>
    </div>
  );
};
