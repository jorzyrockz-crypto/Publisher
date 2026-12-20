import React, { useCallback, useMemo, useState } from 'react';
import {
  ArrowRight,
  Copy,
  Layers,
  LayoutTemplate,
  PenLine,
  Pencil,
  Trash2,
  X,
} from 'lucide-react';
import { usePublisher } from '../../context/PublisherContext';
import { RecentDesign, forgetRecentDesign, formatEditedAgo } from '../../utils/recentDesigns';
import { TemplatePagePreview } from '../templates/TemplatePagePreview';
import {
  ContextMenu,
  type ContextMenuState,
  type MenuItem,
} from '../canvas/CanvasContextMenu';
import { useRecentDesigns } from './useRecentDesigns';
import { useDesignLauncher } from './useDesignLauncher';
import { RecentDesignCard } from './RecentDesignCard';
import { OpenFileCard } from './OpenFileCard';

interface HomeDesignsPanelProps {
  query: string;
  onBrowseTemplates: () => void;
}

/**
 * The default "Your designs" view on Home (Canva-style workspace-first launch).
 *
 * Surfaces both open workspace tabs (unsaved work included) and saved designs on this device,
 * filtered live by the hero search bar. When nothing is saved yet — or when a search matches
 * zero designs — it offers clear actions instead of leaving an empty void.
 */
export const HomeDesignsPanel: React.FC<HomeDesignsPanelProps> = ({
  query,
  onBrowseTemplates,
}) => {
  const {
    workspaceTabs,
    activeTabId,
    switchWorkspaceTab,
    renameWorkspaceTab,
    duplicateWorkspaceTab,
    closeWorkspaceTab,
    openEditor,
  } = usePublisher();
  const { items, loading } = useRecentDesigns();
  const { openRecent } = useDesignLauncher();
  const [notice, setNotice] = useState<string | null>(null);
  const [menu, setMenu] = useState<ContextMenuState | null>(null);
  const [savedMenu, setSavedMenu] = useState<ContextMenuState | null>(null);
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameDraft, setRenameDraft] = useState('');

  const needle = query.trim().toLowerCase();

  const matchingTabs = useMemo(
    () =>
      needle
        ? workspaceTabs.filter((tab) =>
            `${tab.project.name} ${tab.project.pageSizeName}`.toLowerCase().includes(needle)
          )
        : workspaceTabs,
    [workspaceTabs, needle]
  );

  const matchingSaved = useMemo(
    () =>
      needle
        ? items.filter((design) =>
            `${design.name} ${design.pageSizeName ?? ''}`.toLowerCase().includes(needle)
          )
        : items,
    [items, needle]
  );

  const openDesign = useCallback(
    async (design: RecentDesign) => {
      const opened = await openRecent(design.id);
      if (!opened) {
        setNotice(`“${design.name}” is no longer stored on this device. Open the saved file instead.`);
      }
    },
    [openRecent]
  );

  const noMatches = needle.length > 0 && matchingTabs.length === 0 && matchingSaved.length === 0;

  const menuTab = useMemo(
    () => (menu?.elementId ? workspaceTabs.find((t) => t.id === menu.elementId) ?? null : null),
    [menu, workspaceTabs]
  );

  const menuItems = useMemo<MenuItem[]>(() => {
    if (!menuTab) return [];
    const canClose = workspaceTabs.length > 1;
    return [
      { kind: 'heading', id: 'heading', label: menuTab.project.name },
      {
        id: 'open',
        label: 'Open',
        icon: <PenLine size={13} />,
        onSelect: () => {
          switchWorkspaceTab(menuTab.id);
          openEditor();
        },
      },
      {
        id: 'rename',
        label: 'Rename',
        icon: <Pencil size={13} />,
        onSelect: () => {
          setRenamingId(menuTab.id);
          setRenameDraft(menuTab.project.name);
        },
      },
      {
        id: 'duplicate',
        label: 'Duplicate',
        icon: <Copy size={13} />,
        onSelect: () => duplicateWorkspaceTab(menuTab.id),
      },
      {
        id: 'close',
        label: 'Close tab',
        icon: <X size={13} />,
        divided: true,
        disabled: !canClose,
        hint: canClose ? undefined : 'Last tab',
        onSelect: () => closeWorkspaceTab(menuTab.id),
      },
      {
        id: 'delete',
        label: 'Delete',
        icon: <Trash2 size={13} />,
        danger: true,
        disabled: !canClose,
        hint: canClose ? undefined : 'Last tab',
        onSelect: () => {
          void forgetRecentDesign(menuTab.project.id).catch(() => {});
          closeWorkspaceTab(menuTab.id);
        },
      },
    ];
  }, [
    menuTab,
    workspaceTabs.length,
    switchWorkspaceTab,
    openEditor,
    duplicateWorkspaceTab,
    closeWorkspaceTab,
  ]);

  const savedMenuDesign = useMemo(
    () => (savedMenu?.elementId ? items.find((d) => d.id === savedMenu.elementId) ?? null : null),
    [savedMenu, items]
  );

  const savedMenuItems = useMemo<MenuItem[]>(() => {
    if (!savedMenuDesign) return [];
    return [
      { kind: 'heading', id: 'heading', label: savedMenuDesign.name },
      {
        id: 'open',
        label: 'Open',
        icon: <PenLine size={13} />,
        onSelect: () => void openDesign(savedMenuDesign),
      },
      {
        id: 'delete',
        label: 'Delete',
        icon: <Trash2 size={13} />,
        danger: true,
        divided: true,
        onSelect: () => {
          void forgetRecentDesign(savedMenuDesign.id).catch(() => {});
        },
      },
    ];
  }, [savedMenuDesign, openDesign]);

  const commitRename = (tabId: string) => {
    const trimmed = renameDraft.trim();
    if (trimmed) renameWorkspaceTab(tabId, trimmed);
    setRenamingId(null);
  };

  return (
    <div id="home-content-panel" role="tabpanel" aria-labelledby="home-tab-designs" className="space-y-6">
      {noMatches ? (
        <div className="rounded-tile border border-dashed border-line bg-surface-sunken px-6 py-10 text-center">
          <p className="text-body font-semibold text-ink">No designs match “{query.trim()}”.</p>
          <p className="mx-auto mt-1 max-w-md text-meta text-ink-muted">
            Try another name, or search the template library instead.
          </p>
          <button
            type="button"
            onClick={onBrowseTemplates}
            className="mt-4 inline-flex cursor-pointer items-center gap-1.5 rounded-full bg-accent px-4 py-1.5 text-meta font-semibold text-white transition-colors hover:bg-accent-hover"
          >
            <LayoutTemplate size={13} />
            Search templates instead
            <ArrowRight size={12} />
          </button>
        </div>
      ) : (
        <>
          {matchingTabs.length > 0 && (
            <section aria-label="Open designs" className="space-y-2.5">
              <div className="flex flex-wrap items-end justify-between gap-3">
                <div>
                  <h2 className="flex items-center gap-1.5 text-lead font-bold tracking-[-0.01em] text-ink">
                    <Layers size={14} className="text-accent-ink" />
                    Open now
                  </h2>
                  <p className="text-meta text-ink-muted">
                    {matchingTabs.length} document{matchingTabs.length === 1 ? '' : 's'} in this
                    workspace — unsaved work included.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={onBrowseTemplates}
                  className="inline-flex cursor-pointer items-center gap-1 rounded-full border border-line bg-surface px-3 py-1 text-meta font-semibold text-ink-body transition-colors hover:border-accent-line hover:bg-accent-soft hover:text-accent-ink"
                >
                  Browse templates
                  <ArrowRight size={12} />
                </button>
              </div>

              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
                {matchingTabs.map((tab) => {
                  const isActive = tab.id === activeTabId;
                  const firstPage = tab.project.pages[0];
                  const isRenaming = renamingId === tab.id;
                  return (
                    <div
                      key={tab.id}
                      className="group flex flex-col text-left"
                      onContextMenu={(event) => {
                        event.preventDefault();
                        event.stopPropagation();
                        setSavedMenu(null);
                        setMenu({ x: event.clientX, y: event.clientY, elementId: tab.id });
                      }}
                    >
                      <button
                        type="button"
                        onClick={() => {
                          if (isRenaming) return;
                          switchWorkspaceTab(tab.id);
                          openEditor();
                        }}
                        title={`Open ${tab.project.name}`}
                        className={`relative flex h-[150px] w-full cursor-pointer items-center justify-center overflow-hidden rounded-tile border bg-surface-sunken p-2.5 transition-[transform,box-shadow,border-color] duration-200 group-hover:-translate-y-0.5 group-hover:shadow-elevated ${
                          isActive ? 'border-accent-line ring-1 ring-accent/20' : 'border-line group-hover:border-accent-line'
                        }`}
                      >
                        {firstPage ? (
                          <span aria-hidden="true" className="pointer-events-none">
                            <TemplatePagePreview page={firstPage} maxWidth={200} maxHeight={126} />
                          </span>
                        ) : null}
                        {isActive && (
                          <span className="absolute right-2 top-2 rounded-full bg-accent px-1.5 py-0.5 text-2xs font-semibold text-white shadow-sm">
                            Open
                          </span>
                        )}
                        <span className="home-card-scrim pointer-events-none absolute inset-0 flex items-center justify-center bg-ink/45">
                          <span className="rounded-full bg-surface px-3 py-1 text-2xs font-semibold text-ink shadow-sm">
                            Resume
                          </span>
                        </span>
                      </button>
                      {isRenaming ? (
                        <input
                          type="text"
                          value={renameDraft}
                          autoFocus
                          onChange={(e) => setRenameDraft(e.target.value)}
                          onBlur={() => commitRename(tab.id)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                              e.preventDefault();
                              commitRename(tab.id);
                            } else if (e.key === 'Escape') {
                              e.preventDefault();
                              setRenamingId(null);
                            }
                          }}
                          className="mt-1.5 w-full rounded-chip border border-accent bg-surface px-1.5 py-0.5 text-meta font-semibold text-ink outline-none ring-2 ring-accent/15"
                        />
                      ) : (
                        <button
                          type="button"
                          onClick={() => {
                            switchWorkspaceTab(tab.id);
                            openEditor();
                          }}
                          className="mt-2 block cursor-pointer truncate text-left text-meta font-semibold text-ink group-hover:text-accent-ink"
                        >
                          {tab.project.name}
                        </button>
                      )}
                      <span className="block truncate text-2xs text-ink-muted">
                        {tab.project.pages.length} page
                        {tab.project.pages.length === 1 ? '' : 's'} · {tab.project.pageSizeName} ·{' '}
                        {formatEditedAgo(tab.updatedAt)}
                      </span>
                    </div>
                  );
                })}
              </div>
            </section>
          )}

          <section aria-label="Saved designs" className="space-y-2.5">
            <div className="flex flex-wrap items-end justify-between gap-3">
              <div>
                <h2 className="text-lead font-bold tracking-[-0.01em] text-ink">Saved on this device</h2>
                <p className="text-meta text-ink-muted">
                  Reopen saved documents right away without hunting for the download.
                </p>
              </div>
              <OpenFileCard variant="pill" />
            </div>

            {!loading && matchingSaved.length === 0 ? (
              <div className="flex flex-col items-center gap-3 rounded-tile border border-dashed border-line bg-surface-sunken px-6 py-8 text-center sm:flex-row sm:justify-between sm:text-left">
                <div className="min-w-0">
                  <p className="text-body font-semibold text-ink">
                    {needle ? `No saved designs match “${query.trim()}”.` : 'No saved designs yet.'}
                  </p>
                  <p className="mt-0.5 text-meta text-ink-muted">
                    Save a design (<kbd className="font-semibold">Ctrl+S</kbd>) or start fresh from a ready-made template.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={onBrowseTemplates}
                  className="inline-flex flex-shrink-0 cursor-pointer items-center gap-1.5 rounded-full bg-accent px-4 py-1.5 text-meta font-semibold text-white transition-colors hover:bg-accent-hover"
                >
                  <LayoutTemplate size={13} />
                  Browse templates
                  <ArrowRight size={12} />
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
                {matchingSaved.map((design) => (
                  <div
                    key={design.id}
                    onContextMenu={(event) => {
                      event.preventDefault();
                      event.stopPropagation();
                      setMenu(null);
                      setSavedMenu({ x: event.clientX, y: event.clientY, elementId: design.id });
                    }}
                  >
                    <RecentDesignCard
                      design={design}
                      layout="grid"
                      onOpen={(d) => void openDesign(d)}
                    />
                  </div>
                ))}
                <OpenFileCard />
              </div>
            )}

            {notice && (
              <p className="rounded-chip border border-line bg-surface-sunken px-2.5 py-1.5 text-2xs text-ink-secondary">
                {notice}
              </p>
            )}
          </section>
        </>
      )}

      {menu && menuItems.length > 0 && (
        <ContextMenu state={menu} items={menuItems} onClose={() => setMenu(null)} />
      )}
      {savedMenu && savedMenuItems.length > 0 && (
        <ContextMenu state={savedMenu} items={savedMenuItems} onClose={() => setSavedMenu(null)} />
      )}
    </div>
  );
};
