import React, {
  useContext,
  useState,
  useCallback,
  useEffect,
  useMemo,
  useRef,
} from 'react';
import { PublisherContext } from './publisherContextInstance';
import {
  DEFAULT_GROUP_COLOR,
  nextGroupColor,
  nextGroupName,
} from '../constants/elementGroups';
import { projectBaseName } from '../utils/projectFile';
import { requestDrawerClose } from '../utils/uiEvents';
import { ARTBOARD_GAP } from '../constants/artboard';
import { tidyArtboards } from '../utils/artboardLayout';
import { canSwapPictures, swapPicturePatches } from '../utils/swapPictureContents';
import {
  withLink,
  withoutLink,
  themedFieldPatch,
  THEME_FIELDS,
  THEME_ROLES,
  type ThemeRole,
  type ThemeField,
} from '../utils/themeLinks';
import type { Insets } from '../utils/canvasInsets';
import { fillScaleFor, fitScaleFor, measureUsableViewport, FIT_CAP, FIT_PAD } from '../utils/canvasFit';
import { liveUiScale } from '../utils/uiScale';
import { pageBudget } from '../utils/documentBudget';
import { MAX_PAGES } from '../constants/documentBudget';
import { projectTextGeometry, textBoxContentHeight } from '../utils/textBoxGrowth';
import { layoutText } from '../utils/textLayout';
import { applyBackdropToPages } from '../utils/pageBackdrop';
import { FONT_SCHEMES, CUSTOM_FONT_SCHEME_ID } from '../constants/fontSchemes';
import { PAPER_PX_PER_INCH } from '../utils/printSize';
import { loadGoogleFontStylesheet } from '../constants/fonts';
import {
  applyFontSchemeToProject,
  applyTextStyleUniversally,
  schemeFamilies,
  type FontSchemeOptions,
  type TextStyleOptions,
} from '../utils/fontCustomization';
import {
  DocumentProject,
  Page,
  PublisherElement,
  PageMargins,
  PageGuide,
  PageBackgroundPattern,
  PageBackgroundGradient,
  MasterPageDef,
  BrandKit,
  SavedStyle,
  TextElement,
  ShapeElement,
  ImageElement,
  TableElement,
  AccentElement,
  LineElement,
  QRElement,
  ConnectorElement,
  ShapeType,
  BackstageSection,
  AppView,
  HomeSection,
  ElementGroupDef,
  FontScheme,
} from '../types/publisher';
import type { TextControlSection } from '../constants/textControls';
import type { ColourControlRequest } from '../types/colourControl';
import { buildCollageElements } from '../utils/collageBuild';
import { adoptCollageIds, freshCollageIds } from '../utils/collageIdentity';
import type { CollageControlSection } from '../constants/collageControls';
import type { DesignerDrawerTab } from '../constants/studioDrawers';
import { buildMergedPartFromShape } from '../utils/shapePaths';
import { pageRingsToLocal, ringsToPath, shapeOutlineRings } from '../utils/shapeClip';
import { TEMPLATES } from '../constants/templates';
import { preloadProjectFonts } from '../constants/fonts';
import {
  clearWorkspaceStorage,
  flushMirrorSync,
  readBootCache,
  readStoredWorkspace,
  saveWorkspace,
  type StoredWorkspace,
} from '../utils/workspaceStorage';
import { reflowElementsForSize } from '../utils/smartResize';
import type { CompositionStyle } from '../utils/designBlueprints';
import { DEFAULT_BRAND_KITS, mergeDefaultBrandKits, rebrandPageWithKit } from '../utils/brandRebrand';
import { PAGE_SIZES } from '../constants/pageSizes';
import { COLOR_SCHEMES } from '../constants/colorSchemes';
import { applyDesignSurface, designStyleById, designStyleFont, designStylePalette } from '../constants/designStyles';
import { captureSavedStyle, savedStylePatch, savedStyleTargets, type SavedStyleScope } from '../utils/savedStyles';
import { buildMasterPresetElements } from '../constants/masterPresets';
import {
  DEFAULT_PRINT_SETTINGS,
  PrintSettings,
  computeTarpapelMetrics,
} from '../utils/printUtils';

/** The four ways the canvas can present a document. */
export type ViewMode = 'artboard' | 'single' | 'continuous' | 'spread';

/**
 * What the studio is currently trying on the page: a rendered canvas, and where it would land.
 *
 * A canvas rather than a data URL, and the reason is measured. Encoded to WebP and then base64'd into a string, a
 * live-preview frame cost **35 ms** — 7 ms of painting, 22 ms of encoder, the rest the string. Handing over the canvas
 * skips both, and the page draws it directly; there is no `src` to decode either. The cost is that a canvas cannot be
 * shared by two frames at once, so the studio allocates a fresh one per frame rather than repainting in place.
 *
 * `scope: 'all'` previews on every page, which is what the footer's "All pages (5)" promises — showing the draft on
 * one page while the button would write five is the preview lying about the outcome.
 */
export interface LiveBackdropPreview {
  canvas: HTMLCanvasElement;
  scope: 'active' | 'all';
}

export interface PublisherContextType {
  project: DocumentProject;
  activePage: Page;
  selectedElementIds: string[];
  zoom: number;
  pan: { x: number; y: number };
  theme: 'light' | 'dark';
  /**
   * Home or the document editor. The app opens on `home`; the document stays in memory either way,
   * so `openEditor()` returns to exactly the page, selection and zoom you left.
   */
  view: AppView;
  /** Which Home destination is showing (see `HomeSection`). */
  homeSection: HomeSection;
  setHomeSection: (section: HomeSection) => void;
  isBackstageOpen: boolean;
  /** Active File (Backstage) section — shared so any button can deep-link. */
  backstageSection: BackstageSection;
  setBackstageSection: (section: BackstageSection) => void;
  isMailMergeOpen: boolean;
  isWordArtModalOpen: boolean;
  isBuildingBlocksModalOpen: boolean;
  isAIImageModalOpen: boolean;
  /**
   * Backdrop Studio — the procedural renderer's own tool, separate from the AI Image Generator because it answers a
   * different question (what does the page look like behind its text?) at different dimensions (the page's own).
   */
  isBackdropStudioOpen: boolean;
  /** The storybook asset-pack picker (built-in kit + imported .zip packs). */
  /**
   * A request to show a Designer drawer — the shell's replacement for the old docked columns.
   * `serial` lets a second identical request re-open a drawer the user has closed.
   */
  studioPanelRequest: { drawer: DesignerDrawerTab; subTab?: string; serial: number } | null;
  requestStudioPanel: (drawer: DesignerDrawerTab, options?: { subTab?: string }) => void;
  /** Called by the rail once it has honoured a request, so the drawer does not re-open next time. */
  clearStudioPanelRequest: () => void;
  isCollageModalOpen: boolean;
  /**
   * The "print as tarpaulin" door: any design in the workspace, on A4 sheets. Deliberately separate
   * from the print panel — a teacher tiling a poster is doing a different job from a teacher
   * printing a letter, and the modal is reachable from the command search as well.
   */
  isTarpapelModalOpen: boolean;
  editingCollageState: {
    meta: import('../utils/borderArtStyles').CollageMeta;
    groupId?: string;
    elementId?: string;
    originX: number;
    originY: number;
  } | null;
  isBrandBoardModalOpen: boolean;
  isBrandKitModalOpen: boolean;
  brandKits: BrandKit[];
  activeBrandKit: BrandKit;
  rulerVisible: boolean;
  guidesVisible: boolean;
  gridVisible: boolean;
  tarpapelOverlayVisible: boolean;
  printSettings: PrintSettings;
  snapToGuides: boolean;
  snapToGrid: boolean;
  canUndo: boolean;
  canRedo: boolean;
  isEditingMaster: boolean;
  hasClipboard: boolean;
  viewMode: ViewMode;
  toolMode: 'select' | 'pan';
  isLeftPanelOpen: boolean;
  isRightPanelOpen: boolean;
  rightPanelTab: 'inspector' | 'design-ideas';
  /** The pinned Layers panel — open until the user closes it, not until the next click. */
  /**
   * Whether the page preview above the canvas pill is showing — a remembered preference, not a
   * transient, following `isLayersPanelOpen`. See `PagePreviewCard` for the chevron that sets it.
   */
  isPagePreviewOpen: boolean;
  setIsPagePreviewOpen: (open: boolean) => void;
  isLayersPanelOpen: boolean;
  isLayersPanelCollapsed: boolean;

  // Setters & UI controls
  setViewMode: (mode: 'artboard' | 'single' | 'continuous' | 'spread') => void;
  setToolMode: (mode: 'select' | 'pan') => void;
  setIsLeftPanelOpen: (open: boolean) => void;
  setIsRightPanelOpen: (open: boolean) => void;
  setRightPanelTab: (tab: 'inspector' | 'design-ideas') => void;
  setIsLayersPanelOpen: (open: boolean) => void;
  setIsLayersPanelCollapsed: (collapsed: boolean) => void;
  /**
   * "Give me the page." Closes the drawer (and any nested panel in it), the Inspector and the pinned
   * Layers panel in one gesture. Called from the canvas when you click *empty* canvas — the one
   * surface that belongs to nobody, where a click means "I am done with the chrome".
   */
  closeWorkspacePanels: () => void;
  applyDesignRecommendation: (recommendedPage: Page) => void;
  setIsEditingMaster: (editing: boolean) => void;
  toggleMasterPageVisibility: () => void;
  masterPages: MasterPageDef[];
  activeMasterId: string;
  getMasterElementsForPage: (pg: Page) => PublisherElement[];
  addMasterPage: (name?: string) => void;
  selectMasterPage: (masterId: string) => void;
  renameMasterPage: (masterId: string, name: string) => void;
  deleteMasterPage: (masterId: string) => void;
  assignMasterToPage: (pageId: string, masterId: string | null) => void;
  applyMasterPreset: (presetId: string) => void;
  reorderPage: (fromIndex: number, toIndex: number) => void;
  renamePage: (pageId: string, name: string) => void;
  addBookletSpread: () => void;
  padToBookletMultiple: () => void;
  setTheme: (theme: 'light' | 'dark') => void;
  toggleTheme: () => void;
  setView: (view: AppView) => void;
  /** Shows Home, optionally on a named destination (`openHome('templates')`). */
  openHome: (section?: HomeSection) => void;
  openEditor: () => void;
  /**
   * Whether there is a document worth resuming — the Home top bar only offers "Resume Editing"
   * when the workspace actually holds work, so a first-time visitor is not told to resume a blank
   * page they never started.
   */
  hasActiveDocument: boolean;
  setIsBackstageOpen: (open: boolean) => void;
  /** Opens the File view on a specific section (e.g. 'print'). */
  openBackstage: (section?: BackstageSection) => void;
  setIsMailMergeOpen: (open: boolean) => void;
  setIsWordArtModalOpen: (open: boolean) => void;
  setIsBuildingBlocksModalOpen: (open: boolean) => void;
  setIsAIImageModalOpen: (open: boolean) => void;
  setIsBackdropStudioOpen: (open: boolean) => void;
  setIsCollageModalOpen: (open: boolean) => void;
  setIsTarpapelModalOpen: (open: boolean) => void;
  openCollageEditor: (opts: {
    meta: import('../utils/borderArtStyles').CollageMeta;
    groupId?: string;
    elementId?: string;
    originX: number;
    originY: number;
  }) => void;
  replaceCollageGroup: (
    nextElements: PublisherElement[],
    groupId?: string,
    elementId?: string
  ) => void;
  /**
   * Applies a changed `CollageMeta` to a collage already on the page, leaving its position
   * alone. This is what lets the canvas toolbar change a collage without opening the
   * builder — the modal and the toolbar write elements through the same builder.
   */
  patchCollageMeta: (
    groupId: string,
    nextMeta: import('../utils/borderArtStyles').CollageMeta,
    /** The collage's elements. Passed explicitly so an ungrouped collage still patches. */
    memberIds?: string[]
  ) => void;

  /**
   * Nested collage controls (experimental). The canvas bar has direct buttons for one-click
   * changes; anything that needs a value picked sends the user here instead.
   */
  collageControlSection: CollageControlSection | null;
  openCollageControl: (section: CollageControlSection) => void;
  closeCollageControl: () => void;
  /**
   * The same idea for text: the bar's font and colour chips open their section here rather
   * than rendering a picker inside a floating pill.
   */
  textControlSection: TextControlSection | null;
  openTextControl: (section: TextControlSection) => void;
  closeTextControl: () => void;
  /**
   * The Smart Colour panel. A toolbar chip names the colour it wants — a shape's fill, a WordArt's rim,
   * the page — and the drawer opens on it; the panel reads the element again when it paints, so the
   * value on screen is always the document's.
   */
  colourControl: ColourControlRequest | null;
  /**
   * `returnTo` is the section the colour was opened *from* — tapping "Rim colour" inside WordArt's fill
   * panel should come back to that panel, not dump you in the Edit drawer with your section lost.
   */
  openColourControl: (request: ColourControlRequest, returnTo?: TextControlSection | null) => void;
  closeColourControl: () => void;
  /** Closes the colour panel without returning to the section it was opened from. */
  dismissColourControl: () => void;
  setIsBrandBoardModalOpen: (open: boolean) => void;
  setIsBrandKitModalOpen: (open: boolean) => void;
  saveBrandKit: (kit: BrandKit) => void;
  deleteBrandKit: (kitId: string) => void;
  applyBrandKit: (
    kit: BrandKit,
    scope?: 'all' | 'page',
    options?: { stampLogo?: boolean }
  ) => void;
  /** Stores a reusable look in the active brand kit. */
  saveSavedStyle: (style: Omit<SavedStyle, 'id'> & { id?: string }) => void;
  deleteSavedStyle: (styleId: string) => void;
  /** Applies a saved look to the selection, the same role, or all pages — one commit. */
  applySavedStyle: (styleId: string, scope: SavedStyleScope, sourceElementId?: string) => void;
  /** Armed Format Painter style copied from a source element (null when inactive). */
  formatPainterStyle: SavedStyle | null;
  startFormatPainter: (sourceElement: PublisherElement) => void;
  clearFormatPainter: () => void;
  applyFormatPainter: (targetElementId: string) => boolean;
  /** Applies a palette + voice + surface design style, page or document wide — one commit. */
  applyDesignStyle: (styleId: string, scope?: 'page' | 'all') => void;
  setRulerVisible: (visible: boolean) => void;
  setGuidesVisible: (visible: boolean) => void;
  setGridVisible: (visible: boolean) => void;
  setTarpapelOverlayVisible: (visible: boolean) => void;
  setPrintSettings: React.Dispatch<React.SetStateAction<PrintSettings>>;
  matchPageToTarpapelRatio: () => void;
  setSnapToGuides: (snap: boolean) => void;
  setSnapToGrid: (snap: boolean) => void;

  // History
  undo: () => void;
  redo: () => void;

  // Document & Page actions
  workspaceTabs: WorkspaceTab[];
  activeTabId: string;
  switchWorkspaceTab: (tabId: string) => void;
  createNewTab: (
    initialProject?: DocumentProject,
    options?: { kind?: 'document' | 'assistant'; assistantProvider?: string }
  ) => void;
  closeWorkspaceTab: (tabId: string) => void;
  renameWorkspaceTab: (tabId: string, name: string) => void;
  duplicateWorkspaceTab: (tabId: string) => void;
  moveWorkspaceTab: (tabId: string, direction: 'left' | 'right') => void;
  setWorkspaceTabColor: (tabId: string, color?: string) => void;
  /** Records which assistant an assistant tab is showing, so the choice survives a tab switch. */
  setWorkspaceTabProvider: (providerId: string) => void;
  /**
   * The prompt handed from the AI studio to an assistant tab.
   *
   * Lives in the context rather than in either component because the two are not in an ancestor relationship: the
   * studio is a modal over the editor, the assistant is a tab beside the document. A teacher who typed a prompt in
   * one should not have to type it again in the other.
   */
  promptSeed: string;
  setPromptSeed: (value: string) => void;
  /** A picture handed to the AI studio for "Restyle this picture". */
  aiRestyleRequest: { src: string; prompt?: string } | null;
  requestAIRestyle: (request: { src: string; prompt?: string }) => void;
  clearAIRestyleRequest: () => void;
  /** The newest picture imported in an assistant tab, waiting to be inserted into the document. */
  lastImportedImage: ImportedImage | null;
  /**
   * Records an import. The timestamp is stamped here rather than by the caller: it is a fact about when the
   * import happened, and one writer keeps it honest — a component that spelled it itself would be reading the
   * clock during render from the compiler's point of view.
   */
  setLastImportedImage: (value: Omit<ImportedImage, 'importedAt'> | null) => void;
  /**
   * Decode a pasted, dropped or browsed picture and record it as the pending import.
   *
   * It lives in the context rather than in the assistant tab for two reasons: the tab is one of two places an
   * import can come from (the studio can hand one over too), and a context callback has one stable identity, so
   * the tab's paste listener can depend on it without being re-bound on every keystroke.
   */
  importImageFile: (file: File, meta: { provider: string; prompt: string }) => Promise<boolean>;
  setProject: (newProject: DocumentProject) => void;
  setActivePageIndex: (index: number) => void;
  addPage: () => void;
  /** Blank page, same size as its parent, inserted after THAT page and placed to its right. */
  insertPageAfter: (pageId: string) => void;
  /** Clone THAT page (not the active one) and insert it after itself. */
  duplicatePageById: (pageId: string) => void;
  /** False once the document is at its page or element cap — the artboard buttons grey out. */
  canAddPage: boolean;
  /** Why the document cannot grow, for a tooltip. Undefined while it has room. */
  pageLimitReason?: string;
  duplicateActivePage: () => void;
  deleteActivePage: () => void;
  deletePageById: (pageId: string) => void;
  generateBrandBoardSizes: (sizeNames: string[], layoutStyle?: CompositionStyle) => void;
  setPageSize: (sizeName: string) => void;
  setPageOrientation: (orientation: 'portrait' | 'landscape') => void;
  updatePagePosition: (pageIndex: number, x: number, y: number) => void;
  setPageMargins: (margins: PageMargins) => void;
  setPageBackgroundColor: (color: string, role?: ThemeRole) => void;
  setPageBackgroundGradient: (gradient: PageBackgroundGradient | undefined) => void;
  /**
   * The page's fill and its gradient, in **one** commit.
   *
   * A curated gradient is one choice that happens to be two fields — a two-stop gradient *is* the page's ground, and
   * a solid fill is the page's ground with no gradient. Writing them through two calls (`setPageBackgroundGradient`
   * then `setPageBackgroundColor`) would put two entries in the history for one press, so undoing a gradient would
   * step back to a half-applied page: the colours of the gradient with the fill of the preset. This is the one call
   * that keeps the pair together, and it is why the palette gets a writer of its own rather than reusing two.
   *
   * `role` follows the same rule as `setPageBackgroundColor`: a Theme swatch links the fill, anything else unlinks it.
   * Either way both fields are written, because a curated pick has decided about both.
   */
  applyPageFill: (fill: { color?: string; gradient?: PageBackgroundGradient | undefined }, role?: ThemeRole) => void;
  /**
   * Write the page's pattern. `role` is a colour pick's theme role (a link); `keepLink` says "this edit is not about
   * the colour" — see the implementation for the three callers and why they differ.
   */
  setPageBackgroundPattern: (
    pattern: PageBackgroundPattern | undefined,
    role?: ThemeRole,
    options?: { keepLink?: boolean }
  ) => void;
  applyPageBackdrop: (backdrop: {
    backgroundColor: string;
    backgroundGradient?: PageBackgroundGradient;
    backgroundPattern?: PageBackgroundPattern;
  }) => void;
  /**
   * Put a rendered picture behind the page — Backdrop Studio's primary action, and `Set BG`'s in the generator.
   *
   * One commit, so one Undo, even when the scope is every page: applying a backdrop to a five-page handout and
   * pressing Undo five times to get back is not an undo, it is a chore.
   *
   * Replaces rather than stacks — an existing backdrop on a targeted page is removed first. See
   * `utils/pageBackdrop` for why each rule is there.
   */
  applyImageBackdrop: (spec: import('../utils/pageBackdrop').PageBackdropSpec) => void;
  /** Insert a rendered picture as an ordinary, movable element — Backdrop Studio's "Insert as Image". */
  insertBackdropAsImage: (spec: { src: string; name: string; width: number; height: number }) => void;
  /**
   * A backdrop being *tried*, not chosen — drawn over the page without touching the document.
   *
   * Backdrop Studio's whole job is the loop "try a motif, look at it behind my title, try another", and the loop only
   * works if looking costs nothing. So the render lives here, outside `project`:
   *
   *   · it is not a history entry, so sweeping through eleven motifs and pressing Undo once does not walk back
   *     through eleven backdrops;
   *   · it is not in the autosave, so a drag does not write a 40 KB data URL to storage 60 times a second;
   *   · it needs no cleanup on the document side, because closing the studio is the removal.
   *
   * The canvas paints it as the page's ground, *under* every real element, which is the only way the question the
   * tool exists to answer — "does my heading read on this?" — can be answered while the heading is on screen.
   */
  liveBackdropPreview: LiveBackdropPreview | null;
  setLiveBackdropPreview: (preview: LiveBackdropPreview | null) => void;
  setColorScheme: (schemeId: string) => void;
  /**
   * Swap the whole document's type for a scheme — four families at once, fixed headers untouched unless
   * `includeFixed`. One commit, so one Undo step, exactly like `setColorScheme`.
   */
  setFontScheme: (schemeOrId: FontScheme | string, options?: FontSchemeOptions) => void;
  /** "Make every box doing this job look like this one" — role-matched, refitted, one commit. */
  applyTypographyUniversally: (elementId: string, options: TextStyleOptions) => void;
  loadTemplate: (templateId: string) => void;

  // Guides
  addGuide: (orientation: 'horizontal' | 'vertical', position: number) => void;
  /**
   * Move an existing guide.
   *
   * `transient` is what makes a guide drag one history step instead of sixty: the drag writes the
   * position on every frame without touching history, and the release commits through
   * `endInteraction`, exactly as element dragging does.
   */
  moveGuide: (id: string, position: number, options?: { transient?: boolean }) => void;
  /** Remove every guide on the current page, in one undo step. */
  clearGuides: () => void;
  removeGuide: (id: string) => void;

  // Element actions
  addElement: (element: PublisherElement) => void;
  addElementsBatch: (elements: PublisherElement[]) => void;
  /**
   * Insert layers that arrive **already grouped**, as one history step.
   *
   * A Title Lockup is six layers — a kicker, the WordArt, a ribbon, a name — that only mean anything
   * together. Inserting them and then calling `addElementsToGroup` would be two commits, so Undo would
   * take the folder away and leave the artwork, and one more Undo would remove the lockup. The
   * contract is one gesture: one Undo removes the whole lockup, folder included.
   *
   * The elements carry their own `groupId` (see `utils/titleLockupBuild.ts`); this writes the matching
   * folder entry in the same commit, through `commitElementsAndGroups`, which is also the funnel that
   * lets a text box make room for its paint and its words. The new group is left selected, so it
   * drags and resizes as one unit immediately.
   */
  insertElementGroup: (
    elements: PublisherElement[],
    group: { id: string; name: string; color?: string }
  ) => void;
  /**
   * Import a file's pages into the document, in **one** history entry.
   *
   * Every import is one gesture — a teacher chose a file and pressed Import — so it must not arrive as forty undo
   * steps, one per layer, nor as one per page. This is the only writer that adds pages and elements together, which is
   * why it exists here rather than in the importer: `commitProject` owns history, so an atomic import has to be one
   * call to it, and nothing outside this context can make that call.
   *
   * A single imported sheet lands on the current page, on top of what is there. Several sheets become pages of their
   * own, placed after the current one in reading order, and the last one is left selected so the import is visible.
   * Returns the number of pages written, so a caller can say what happened.
   */
  importPages: (pages: Page[], options?: { intoCurrentPage?: boolean }) => number;
  /**
   * Write fields on one element.
   *
   * `themeRole` and `themeField` are how a colour pick records where it came from: pass both and the field is
   * *linked* to that scheme role, so a scheme switch recolours it; pass neither and the write is simply a write.
   * They travel in the patch rather than as a fourth argument because a pick and the width that makes it visible
   * (a stroke colour brings a stroke) must stay one write, and therefore one Undo step.
   */
  updateElement: (
    id: string,
    updates: Partial<PublisherElement> & { themeRole?: ThemeRole; themeField?: ThemeField },
    options?: { transient?: boolean }
  ) => void;
  updateElementsBatch: (
    updatesById: Record<string, Partial<PublisherElement>>,
    options?: { transient?: boolean }
  ) => void;
  beginInteraction: () => void;
  endInteraction: () => void;
  /**
   * Abandon an interaction: restore the snapshot taken by `beginInteraction` and push nothing onto history.
   *
   * The difference from `endInteraction` is the whole reason this exists. `endInteraction` *keeps* whatever
   * the drag wrote and records one undo step; a cancelled gesture must leave the document exactly as it was
   * and leave history untouched, or Escape becomes a second way to make an undo entry.
   */
  cancelInteraction: () => void;
  /**
   * Trade the two pictures' contents: each one's image, description and pre-cut-out copy move into the other's
   * frame, and every framing decision (size, crop, filters, border) stays where it is.
   *
   * One batch write, so it is one undo step, and its own inverse — pressing it twice is the same as not
   * pressing it. Refuses anything that is not exactly two swappable pictures.
   */
  swapPictureContents: (idA: string, idB: string) => void;
  updateSelectedElements: (updates: Partial<PublisherElement>) => void;
  deleteSelectedElements: () => void;
  duplicateSelectedElements: () => void;
  copySelectedElements: () => void;
  pasteElements: () => void;
  toggleElementLock: (id: string) => void;
  toggleElementVisibility: (id: string) => void;
  setElementsVisibility: (ids: string[], visible: boolean) => void;
  setElementsLocked: (ids: string[], locked: boolean) => void;
  renameElement: (id: string, name: string) => void;
  reorderElementLayer: (draggedId: string, targetId: string) => void;
  selectElement: (id: string, multiSelect?: boolean) => void;
  selectElements: (ids: string[], additive?: boolean) => void;
  selectAll: () => void;
  clearSelection: () => void;
  bringForward: () => void;
  sendBackward: () => void;
  bringToFront: () => void;
  sendToBack: () => void;
  alignSelected: (alignment: 'left' | 'center' | 'right' | 'top' | 'middle' | 'bottom') => void;
  distributeSelected: (axis: 'horizontal' | 'vertical') => void;
  groupSelected: () => void;
  ungroupSelected: () => void;
  /** Named, coloured folders — one per element group that has been given one. */
  elementGroups: ElementGroupDef[];
  /**
   * Put elements into a folder. Omit `groupId` to create a new folder (named and coloured for you);
   * pass one to add them to an existing folder. Elements already in a folder are expanded to their
   * whole group, so a drag never tears a group in half.
   */
  addElementsToGroup: (elementIds: string[], groupId?: string) => void;
  /** Rename or recolour a folder. Creates the metadata if the group predates folders. */
  setGroupMeta: (groupId: string, patch: { name?: string; color?: string }) => void;
  mergeSelectedShapes: (op: 'union' | 'combine' | 'subtract' | 'intersect') => Promise<void>;
  clipToShape: () => void;
  autoConnectSelectedShapes: (style?: 'straight' | 'elbow' | 'curved') => void;
  disconnectSelectedShapes: () => void;
  addConnectedDiagramStep: (style?: 'straight' | 'elbow' | 'curved') => void;

  // Quick factory helpers
  addTextBox: (options?: Partial<TextElement>) => void;
  addShape: (shapeType: ShapeType, options?: Partial<ShapeElement>) => void;
  addImage: (src: string, options?: Partial<ImageElement>) => void;
  addPicturePlaceholder: (options?: Partial<ImageElement>) => void;
  fillPlaceholderFromImageElement: (sourceId: string, targetPlaceholderId: string) => void;
  detachImageFromPlaceholder: (elementId: string) => void;
  addTable: (rows: number, cols: number, options?: Partial<TableElement>) => void;
  addAccent: (accentType: AccentElement['accentType'], options?: Partial<AccentElement>) => void;
  addLine: (options?: Partial<LineElement>) => void;
  addQRCode: (value?: string, options?: Partial<QRElement>) => void;
  addPageNumberToken: () => void;

  // Zoom & Pan
  setZoom: (zoom: number) => void;
  setPan: (pan: { x: number; y: number }) => void;
  zoomIn: () => void;
  zoomOut: () => void;
  /** Cover the free canvas area with the page — the overflow is what gets cropped. */
  zoomFill: () => void;
  zoomFit: () => void;
  zoom100: () => void;
}

export interface WorkspaceTab {
  id: string;
  project: DocumentProject;
  tabColor?: string;
  updatedAt: number;
  /**
   * Set on a tab that shows a companion assistant instead of a document.
   *
   * The tab strip is the app's own chrome, so an assistant opened here is genuinely "1/3 of the app" — it shares
   * the rail, the tab bar and the status bar with the document tabs, and switching back is one click. The project
   * a tab carries is still a real (blank) document, because every other part of the app — the layer list, the
   * status bar, the exporter — assumes one exists; the body is what differs.
   */
  kind?: 'document' | 'assistant';
  /** Which assistant, when `kind === 'assistant'`. */
  assistantProvider?: string;
}

/** A picture made elsewhere and brought back into the app, with enough context to insert and label it. */
export interface ImportedImage {
  dataUrl: string;
  width: number;
  height: number;
  /** Which assistant it came from — shown on the preview chip, never claimed as generated here. */
  provider: string;
  prompt: string;
  importedAt: number;
}

const BRAND_KITS_STORAGE_KEY = 'studiopress_brand_kits_v1';

/** The id of the document the workspace makes when there is nothing to restore. */
const BLANK_PROJECT_ID = TEMPLATES.find((t) => t.id === 'blank-letter')?.project.id ?? 'proj-blank';

interface BootWorkspace {
  tabs: WorkspaceTab[];
  activeTabId: string;
  /** True while an IndexedDB copy may still be newer than the in-memory one. */
  expectIndexedDb: boolean;
  savedAt: number;
}

/**
 * Collages saved before they were stamped with an id adopt one here, so a document that
 * predates the change behaves exactly like one inserted today.
 */
function withAdoptedCollages(tabs: WorkspaceTab[]): WorkspaceTab[] {
  let changed = false;
  const next = tabs.map((tab) => {
    const pages = adoptCollageIds(tab.project.pages);
    if (pages === tab.project.pages) return tab;
    changed = true;
    return { ...tab, project: { ...tab.project, pages } };
  });
  return changed ? next : tabs;
}

/**
 * The document a first-time visitor lands with.
 *
 * It used to be `TEMPLATES[0]` — the trifold brochure — which meant the workspace held a finished
 * design nobody had asked for, and "Resume Editing" had a document to offer before the visitor had
 * done anything. A blank page is the honest starting point, and it is what `createNewTab` and
 * `closeWorkspaceTab` already fall back to.
 */
function defaultWorkspace(): WorkspaceTab[] {
  const blank = TEMPLATES.find((template) => template.id === 'blank-letter') ?? TEMPLATES[0];
  return [
    {
      id: 'tab-initial',
      project: JSON.parse(JSON.stringify(blank.project)),
      updatedAt: Date.now(),
    },
  ];
}

/**
 * First paint reads what `localStorage` can serve synchronously (the small
 * mirror, or the pre-IndexedDB keys on first run after the upgrade). When the
 * marker says an IndexedDB copy exists, the provider shows a short restoring
 * screen and swaps in the authoritative document — see `expectIndexedDb`.
 */
function loadInitialWorkspace(): BootWorkspace {
  try {
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      if (params.get('reset') === '1' || params.get('fresh') === '1') {
        void clearWorkspaceStorage({ resetCaches: true });
        params.delete('reset');
        params.delete('fresh');
        const nextSearch = params.toString();
        const cleanUrl = `${window.location.pathname}${nextSearch ? `?${nextSearch}` : ''}${window.location.hash}`;
        window.history.replaceState({}, '', cleanUrl);
        return { tabs: defaultWorkspace(), activeTabId: 'tab-initial', expectIndexedDb: false, savedAt: 0 };
      }
    }
    const cached = readBootCache();
    if (cached.workspace && cached.workspace.tabs.length > 0) {
      const tabs = withAdoptedCollages(
        cached.workspace.tabs.filter(
          (tab) => tab?.id && tab?.project && Array.isArray(tab.project.pages) && tab.project.pages.length > 0
        )
      );
      if (tabs.length > 0) {
        const activeExists = tabs.some((tab) => tab.id === cached.workspace!.activeTabId);
        return {
          tabs,
          activeTabId: activeExists ? cached.workspace.activeTabId : tabs[0].id,
          expectIndexedDb: cached.expectIndexedDb,
          savedAt: cached.savedAt,
        };
      }
    }
    return {
      tabs: defaultWorkspace(),
      activeTabId: 'tab-initial',
      expectIndexedDb: cached.expectIndexedDb,
      savedAt: cached.savedAt,
    };
  } catch {
    return { tabs: defaultWorkspace(), activeTabId: 'tab-initial', expectIndexedDb: false, savedAt: 0 };
  }
}

/**
 * Shown while the authoritative document is read out of IndexedDB. Without it
 * the editor would flash the default template and could export the wrong page.
 * Includes an escape hatch to wipe stuck/corrupted browser storage and start fresh.
 */
const WorkspaceRestoreSplash: React.FC<{ onReset: () => Promise<void> | void }> = ({ onReset }) => {
  const [resetting, setResetting] = useState(false);
  const isDark =
    typeof window !== 'undefined' &&
    (document.documentElement.classList.contains('dark') ||
      localStorage.getItem('studiopress_theme') === 'dark');

  const handleReset = async () => {
    if (resetting) return;
    setResetting(true);
    try {
      await onReset();
    } finally {
      setResetting(false);
    }
  };

  return (
    <div
      className={`h-screen w-screen flex items-center justify-center px-4 ${
        isDark ? 'bg-[#12151c] text-[#f0f3f8]' : 'bg-[#f4f6f8] text-[#161a22]'
      }`}
    >
      <div className="flex flex-col items-center gap-3 text-center max-w-xs">
        <div className="w-8 h-8 rounded-full border-2 border-[#d3c9f9] border-t-[#6e56cf] animate-spin" />
        <p className="text-xs font-semibold">
          {resetting ? 'Resetting workspace…' : 'Restoring your document…'}
        </p>
        <p className={`text-[11px] ${isDark ? 'text-[#9aa5b1]' : 'text-[#6a7682]'}`}>
          Large images load from browser storage
        </p>
        <button
          type="button"
          onClick={handleReset}
          disabled={resetting}
          className={`mt-2 px-3.5 py-1.5 rounded-[8px] border text-[11px] font-semibold transition cursor-pointer disabled:opacity-50 ${
            isDark
              ? 'border-[#2f3644] bg-[#1c212b] hover:bg-[#272e3b] text-[#e2e8f0]'
              : 'border-[#d8dee6] bg-white hover:bg-[#f4f2ff] hover:border-[#d3c9f9] text-[#4a5661] hover:text-[#5c4bb8]'
          }`}
        >
          {resetting ? 'Clearing storage…' : 'Reset App & Start Fresh'}
        </button>
      </div>
    </div>
  );
};

export const PublisherProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const initialWorkspaceRef = useRef<BootWorkspace | null>(null);
  if (!initialWorkspaceRef.current) {
    initialWorkspaceRef.current = loadInitialWorkspace();
  }
  const [isRestoring, setIsRestoring] = useState<boolean>(
    () => initialWorkspaceRef.current!.expectIndexedDb
  );

  const [workspaceTabs, setWorkspaceTabs] = useState<WorkspaceTab[]>(
    () => initialWorkspaceRef.current!.tabs
  );
  const [activeTabId, setActiveTabId] = useState<string>(
    () => initialWorkspaceRef.current!.activeTabId
  );

  const [project, setProjectState] = useState<DocumentProject>(() => {
    const found = initialWorkspaceRef.current!.tabs.find(
      (t) => t.id === initialWorkspaceRef.current!.activeTabId
    );
    return tidyArtboards(
      found ? found.project : initialWorkspaceRef.current!.tabs[0].project
    );
  });

  // The document's weight against its caps — 150 pages, 4,000 elements. One number, computed once per
  // project change, shared by every place that can add a page.
  const budget = useMemo(() => pageBudget(project), [project]);

  const tabHistoriesRef = useRef<
    Record<string, { past: DocumentProject[]; future: DocumentProject[] }>
  >({});

  const interactionSnapshotRef = useRef<DocumentProject | null>(null);

  // Sync active project edits into workspaceTabs (skipped during transient gesture
  // frames like resize/rotate/pan; `endInteraction` / `cancelInteraction` flushes once).
  useEffect(() => {
    if (interactionSnapshotRef.current) return;
    setWorkspaceTabs((prev) => {
      const current = prev.find((t) => t.id === activeTabId);
      if (current && current.project === project) return prev;
      return prev.map((t) => (t.id === activeTabId ? { ...t, project, updatedAt: Date.now() } : t));
    });
  }, [project, activeTabId]);

  // Debounced auto-save of every workspace tab. IndexedDB is the real store
  // (it has no 5 MB ceiling for photo-heavy documents); localStorage only keeps
  // a mirror small enough to boot from instantly.
  const latestTabsRef = useRef({ tabs: workspaceTabs, activeTabId });
  latestTabsRef.current = { tabs: workspaceTabs, activeTabId };
  const saveChainRef = useRef<Promise<unknown>>(Promise.resolve());

  const persistWorkspace = useCallback(() => {
    const snapshot = latestTabsRef.current;
    // Serialise saves: two in flight at once could land out of order.
    saveChainRef.current = saveChainRef.current
      .then(() => saveWorkspace({ tabs: snapshot.tabs, activeTabId: snapshot.activeTabId }))
      .catch(() => {
        // Storage failure must never break editing; the status bar shows the mode.
      });
  }, []);

  useEffect(() => {
    // Never write while the authoritative document is still being restored.
    if (isRestoring) return;
    const timer = window.setTimeout(persistWorkspace, 500);
    return () => window.clearTimeout(timer);
  }, [workspaceTabs, activeTabId, isRestoring, persistWorkspace]);

  useEffect(() => {
    // A tab being closed or hidden cannot await IndexedDB, so write the small
    // mirror synchronously and let the queued save catch up in the background.
    const flush = () => flushMirrorSync(latestTabsRef.current);
    const onVisibilityChange = () => {
      if (document.visibilityState === 'hidden') {
        flush();
        persistWorkspace();
      }
    };
    window.addEventListener('beforeunload', flush);
    document.addEventListener('visibilitychange', onVisibilityChange);
    return () => {
      window.removeEventListener('beforeunload', flush);
      document.removeEventListener('visibilitychange', onVisibilityChange);
    };
  }, [persistWorkspace]);

  const [historyPast, setHistoryPast] = useState<DocumentProject[]>([]);
  const [historyFuture, setHistoryFuture] = useState<DocumentProject[]>([]);

  // A store that never answers must not trap the editor behind the splash.
  const restoreAbandonedRef = useRef(false);
  useEffect(() => {
    if (!isRestoring) return;
    const timer = window.setTimeout(() => {
      restoreAbandonedRef.current = true;
      setIsRestoring(false);
    }, 3000);
    return () => window.clearTimeout(timer);
  }, [isRestoring]);

  // Swap in the authoritative document once IndexedDB answers, unless the
  // synchronous copy was already newer.
  useEffect(() => {
    if (!initialWorkspaceRef.current!.expectIndexedDb) return;
    let cancelled = false;
    const bootSavedAt = initialWorkspaceRef.current!.savedAt;
    void readStoredWorkspace()
      .then((stored: StoredWorkspace | null) => {
        if (cancelled || restoreAbandonedRef.current) return;
        if (!stored || stored.savedAt <= bootSavedAt) return;
        const validTabs = withAdoptedCollages(
          stored.tabs.filter(
            (tab) => tab?.id && tab?.project && Array.isArray(tab.project.pages) && tab.project.pages.length > 0
          )
        );
        if (validTabs.length === 0) return;
        // Documents saved before the artboard chrome had a gutter get re-spaced once, here, because
        // this is the earliest point where the authoritative document is known.
        const spacedTabs = validTabs.map((tab) => ({
          ...tab,
          project: tidyArtboards(tab.project),
        }));
        const activeExists = spacedTabs.some((tab) => tab.id === stored.activeTabId);
        const nextActiveId = activeExists ? stored.activeTabId : spacedTabs[0].id;
        const nextProject = spacedTabs.find((tab) => tab.id === nextActiveId)!.project;
        tabHistoriesRef.current = {};
        setWorkspaceTabs(spacedTabs);
        setActiveTabId(nextActiveId);
        setProjectState(nextProject);
        setHistoryPast([]);
        setHistoryFuture([]);
      })
      .catch(() => {
        // Corrupt or unavailable store: keep whatever localStorage gave us.
      })
      .finally(() => {
        if (!cancelled) setIsRestoring(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const [selectedElementIds, setSelectedElementIds] = useState<string[]>([]);
  const [copiedElements, setCopiedElements] = useState<PublisherElement[]>([]);
  const [isEditingMaster, setIsEditingMasterState] = useState<boolean>(false);
  // A one-pager opens as one fitted page. A document with more papers than that opens in Freeform,
  // because Single view would hide everything but the page you are on — see the effect below.
  const [viewMode, setViewModeState] = useState<ViewMode>('single');
  /** View choices the person made themselves, per document. Those are never overridden. */
  const viewModeChosenRef = useRef<Record<string, ViewMode>>({});
  const setViewMode = useCallback(
    (mode: ViewMode) => {
      viewModeChosenRef.current[project.id] = mode;
      setViewModeState(mode);
    },
    [project.id]
  );

  // The default view follows the papers, not a hard-coded preference: one paper is a page to read,
  // several papers are a layout to arrange, and Single view would show only one of them. An explicit
  // choice from the view control sticks for that document.
  useEffect(() => {
    const chosen = viewModeChosenRef.current[project.id];
    const preferred: ViewMode = chosen ?? (project.pages.length > 1 ? 'artboard' : 'single');
    setViewModeState((current) => (current === preferred ? current : preferred));
  }, [project.id, project.pages.length]);
  const [toolMode, setToolMode] = useState<'select' | 'pan'>('select');
  const [isLeftPanelOpen, setIsLeftPanelOpen] = useState(true);
  const [isRightPanelOpen, setIsRightPanelOpen] = useState(true);
  // Pinned by design: the Layers panel is a surface you work in, so whether it is open is a
  // preference, not a transient. It survives a reload; it does not survive being clicked past.
  const [isLayersPanelOpen, setIsLayersPanelOpenState] = useState<boolean>(() => {
    try {
      return localStorage.getItem('studiopress_layers_open') === 'true';
    } catch {
      return false;
    }
  });
  const [isLayersPanelCollapsed, setIsLayersPanelCollapsed] = useState(false);
  const setIsLayersPanelOpen = (open: boolean) => {
    setIsLayersPanelOpenState(open);
    try {
      localStorage.setItem('studiopress_layers_open', open ? 'true' : 'false');
    } catch {
      // ignore
    }
  };
  // The page preview above the canvas pill. A preference, like the Layers panel: it survives a
  // reload and it does not survive being clicked past. Default off — the card is an aid, not chrome
  // everyone asked for, and a first run should be the editor and nothing else.
  const [isPagePreviewOpen, setIsPagePreviewOpenState] = useState<boolean>(() => {
    try {
      return localStorage.getItem('studiopress_page_preview_open') === 'true';
    } catch {
      return false;
    }
  });
  const setIsPagePreviewOpen = (open: boolean) => {
    setIsPagePreviewOpenState(open);
    try {
      localStorage.setItem('studiopress_page_preview_open', open ? 'true' : 'false');
    } catch {
      // ignore
    }
  };
  const [rightPanelTab, setRightPanelTab] = useState<'inspector' | 'design-ideas'>('inspector');
  const [zoom, setZoomState] = useState<number>(0.8);
  const [pan, setPan] = useState<{ x: number; y: number }>({ x: 0, y: 0 });

  const [theme, setThemeState] = useState<'light' | 'dark'>(() => {
    try {
      const saved = localStorage.getItem('studiopress_theme');
      if (saved === 'dark' || saved === 'light') return saved;
    } catch {
      // ignore
    }
    return 'light';
  });

  useEffect(() => {
    const root = document.documentElement;
    root.classList.toggle('dark', theme === 'dark');
    root.dataset.theme = theme;
    try {
      localStorage.setItem('studiopress_theme', theme);
    } catch {
      // ignore
    }
  }, [theme]);

  const setTheme = useCallback((next: 'light' | 'dark') => setThemeState(next), []);
  const toggleTheme = useCallback(
    () => setThemeState((prev) => (prev === 'light' ? 'dark' : 'light')),
    []
  );
  const [isBackstageOpen, setIsBackstageOpen] = useState(false);
  // The File view section lives here so the toolbar, ribbon and status bar can
  // deep-link straight to Print / Export / New without prop drilling.
  const [backstageSection, setBackstageSection] = useState<BackstageSection>('open');

  /**
   * The app lands on Home. It used to land on a blank canvas, which meant a first-time visitor was
   * shown an empty page and left to find the template gallery in a File menu.
   */
  const [view, setView] = useState<AppView>('home');
  const [homeSection, setHomeSection] = useState<HomeSection>('home');

  const openHome = useCallback((section: HomeSection = 'home') => {
    // Leaving the canvas: drop the selection so nothing is half-selected when you come back to a
    // different page, and close File if it was open — Home is the surface now.
    //
    // The destination resets to `home` unless one is named. Landing on Templates because that is
    // where you were twelve clicks ago, when you asked for "Home", is how a screenshot of the hero
    // ends up behind three menus.
    setHomeSection(section);
    setSelectedElementIds([]);
    setIsBackstageOpen(false);
    setView('home');
  }, []);

  const openEditor = useCallback(() => {
    setIsBackstageOpen(false);
    setView('editor');
  }, []);

  /**
   * Resume means there is something to resume.
   *
   * A pristine blank page is not it: the workspace hands you one at boot, and telling a first-time
   * visitor to "resume" the empty page they never started is a lie. So the pill appears once a tab
   * exists that is not that blank — a created document, a template, an opened file — or once the
   * blank has anything on it.
   */
  const hasActiveDocument = useMemo(
    () =>
      workspaceTabs.length > 1 ||
      workspaceTabs.some(
        (tab) =>
          tab.project.id !== BLANK_PROJECT_ID ||
          tab.project.pages.some((pg) => pg.elements.length > 0)
      ),
    [workspaceTabs]
  );

  const openBackstage = useCallback((section?: BackstageSection) => {
    if (section) setBackstageSection(section);
    setIsBackstageOpen(true);
  }, []);
  const [tarpapelOverlayVisible, setTarpapelOverlayVisible] = useState(false);
  const [printSettings, setPrintSettings] = useState<PrintSettings>(DEFAULT_PRINT_SETTINGS);
  const [isMailMergeOpen, setIsMailMergeOpen] = useState(false);
  const [isWordArtModalOpen, setIsWordArtModalOpen] = useState(false);
  const [isBuildingBlocksModalOpen, setIsBuildingBlocksModalOpen] = useState(false);
  const [isAIImageModalOpen, setIsAIImageModalOpen] = useState(false);
  const [aiRestyleRequest, setAiRestyleRequest] = useState<{
    src: string;
    prompt?: string;
  } | null>(null);
  const requestAIRestyle = useCallback((request: { src: string; prompt?: string }) => {
    setAiRestyleRequest(request);
    setIsAIImageModalOpen(true);
  }, []);
  const clearAIRestyleRequest = useCallback(() => setAiRestyleRequest(null), []);
  const [isBackdropStudioOpen, setIsBackdropStudioOpen] = useState(false);
  /**
   * The backdrop being tried, not chosen. Outside `project` on purpose — see `LiveBackdropPreview` for the three
   * reasons (no history entry, no autosave write, and closing the studio is its own cleanup).
   */
  const [liveBackdropPreview, setLiveBackdropPreview] = useState<LiveBackdropPreview | null>(null);
  const [isTarpapelModalOpen, setIsTarpapelModalOpen] = useState(false);
  // The Designer shell is the only shell, so a panel can no longer be "opened" by toggling a docked
  // column — it is asked for as a drawer. The request carries a serial number so asking for the same
  // drawer twice still re-opens it.
  const [studioPanelRequest, setStudioPanelRequest] = useState<{
    drawer: DesignerDrawerTab;
    subTab?: string;
    serial: number;
  } | null>(null);
  const requestStudioPanel = useCallback(
    (drawer: DesignerDrawerTab, options?: { subTab?: string }) => {
      setStudioPanelRequest((prev) => ({
        drawer,
        subTab: options?.subTab,
        serial: (prev?.serial ?? 0) + 1,
      }));
    },
    []
  );
  const clearStudioPanelRequest = useCallback(() => setStudioPanelRequest(null), []);
  const [isCollageModalOpen, setIsCollageModalOpenState] = useState(false);
  const [collageControlSection, setCollageControlSection] = useState<CollageControlSection | null>(
    null
  );
  const [textControlSection, setTextControlSection] = useState<TextControlSection | null>(null);
  const [colourControl, setColourControl] = useState<ColourControlRequest | null>(null);
  const [editingCollageState, setEditingCollageState] = useState<{
    meta: import('../utils/borderArtStyles').CollageMeta;
    groupId?: string;
    elementId?: string;
    originX: number;
    originY: number;
  } | null>(null);
  const setIsCollageModalOpen = useCallback((open: boolean) => {
    setIsCollageModalOpenState(open);
    if (!open) setEditingCollageState(null);
  }, []);
  const openCollageEditor = useCallback(
    (opts: {
      meta: import('../utils/borderArtStyles').CollageMeta;
      groupId?: string;
      elementId?: string;
      originX: number;
      originY: number;
    }) => {
      setEditingCollageState(opts);
      setIsCollageModalOpenState(true);
    },
    []
  );
  const openCollageControl = useCallback((section: CollageControlSection) => {
    setCollageControlSection(section);
    setTextControlSection(null);
    setColourControl(null);
    // The rail watches these sections and opens the drawer beside the contextual bar.
  }, []);
  const colourReturnRef = useRef<TextControlSection | null>(null);
  const openColourControl = useCallback(
    (request: ColourControlRequest, returnTo?: TextControlSection | null) => {
      colourReturnRef.current = returnTo ?? null;
      setColourControl(request);
      setTextControlSection(null);
      setCollageControlSection(null);
    },
    []
  );
  const closeColourControl = useCallback(() => {
    setColourControl(null);
    const back = colourReturnRef.current;
    colourReturnRef.current = null;
    if (back) setTextControlSection(back);
  }, []);
  const dismissColourControl = useCallback(() => {
    colourReturnRef.current = null;
    setColourControl(null);
  }, []);
  const openTextControl = useCallback((section: TextControlSection) => {
    setTextControlSection(section);
    setColourControl(null);
    setCollageControlSection(null);
    // The rail watches these sections and opens the drawer beside the contextual bar.
  }, []);
  const closeTextControl = useCallback(() => setTextControlSection(null), []);
  const closeCollageControl = useCallback(() => setCollageControlSection(null), []);

  const closeWorkspacePanels = useCallback(() => {
    setIsLeftPanelOpen(false);
    setIsRightPanelOpen(false);
    setIsLayersPanelOpenState(false);
    try {
      localStorage.setItem('studiopress_layers_open', 'false');
    } catch {
      // ignore
    }
    dismissColourControl();
    closeTextControl();
    closeCollageControl();
    requestDrawerClose();
  }, [dismissColourControl, closeTextControl, closeCollageControl]);


  const [isBrandBoardModalOpen, setIsBrandBoardModalOpen] = useState(false);
  const [isBrandKitModalOpen, setIsBrandKitModalOpen] = useState(false);

  const [brandKits, setBrandKits] = useState<BrandKit[]>(() => {
    try {
      const saved = localStorage.getItem(BRAND_KITS_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) {
          return mergeDefaultBrandKits(parsed as BrandKit[]);
        }
      }
    } catch {
      // ignore storage errors
    }
    return DEFAULT_BRAND_KITS;
  });

  useEffect(() => {
    try {
      localStorage.setItem(BRAND_KITS_STORAGE_KEY, JSON.stringify(brandKits));
    } catch {
      // ignore quota errors
    }
  }, [brandKits]);

  const activeBrandKit =
    brandKits.find((k) => k.id === project.activeBrandKitId) || brandKits[0];

  const [rulerVisible, setRulerVisible] = useState(true);
  const [guidesVisible, setGuidesVisible] = useState(true);
  const [gridVisible, setGridVisible] = useState(false);
  const [snapToGuides, setSnapToGuides] = useState(true);
  const [snapToGrid, setSnapToGrid] = useState(false);

  const activePage = project.pages[project.activePageIndex] || project.pages[0];

  const setIsEditingMaster = useCallback((editing: boolean) => {
    setIsEditingMasterState(editing);
    setSelectedElementIds([]);
  }, []);

  const toggleMasterPageVisibility = useCallback(() => {
    const current = project.masterPage || { elements: [], showOnAllPages: true };
    setProjectState((prev) => ({
      ...prev,
      masterPage: {
        ...current,
        showOnAllPages: !current.showOnAllPages,
      },
    }));
  }, [project.masterPage]);

  // Helper to commit a new project state with undo history
  const projectRef = useRef(project);
  projectRef.current = project;

  const syncActiveTabProject = useCallback(
    (nextProject: DocumentProject) => {
      setWorkspaceTabs((prev) => {
        const current = prev.find((t) => t.id === activeTabId);
        if (current && current.project === nextProject) return prev;
        return prev.map((t) =>
          t.id === activeTabId ? { ...t, project: nextProject, updatedAt: Date.now() } : t
        );
      });
    },
    [activeTabId]
  );

  const beginInteraction = useCallback(() => {
    interactionSnapshotRef.current = projectRef.current;
  }, []);

  const cancelInteraction = useCallback(() => {
    const snap = interactionSnapshotRef.current;
    interactionSnapshotRef.current = null;
    if (snap) {
      setProjectState(snap);
      syncActiveTabProject(snap);
    }
  }, [syncActiveTabProject]);

  const endInteraction = useCallback(() => {
    const snap = interactionSnapshotRef.current;
    interactionSnapshotRef.current = null;
    if (snap && snap !== projectRef.current) {
      setHistoryPast((past) => [...past.slice(-30), snap]);
      setHistoryFuture([]);
      syncActiveTabProject(projectRef.current);
    }
  }, [syncActiveTabProject]);

  const commitProject = useCallback(
    (newProject: DocumentProject) => {
      setHistoryPast((past) => [...past.slice(-30), project]);
      setHistoryFuture([]);
      setProjectState(newProject);
    },
    [project]
  );

  const undo = useCallback(() => {
    if (historyPast.length === 0) return;
    const previous = historyPast[historyPast.length - 1];
    setHistoryPast((past) => past.slice(0, past.length - 1));
    setHistoryFuture((future) => [project, ...future]);
    setProjectState(previous);
  }, [historyPast, project]);

  const redo = useCallback(() => {
    if (historyFuture.length === 0) return;
    const next = historyFuture[0];
    setHistoryFuture((future) => future.slice(1));
    setHistoryPast((past) => [...past, project]);
    setProjectState(next);
  }, [historyFuture, project]);

  const setProject = useCallback((newProj: DocumentProject) => {
    commitProject(newProj);
    setSelectedElementIds([]);
  }, [commitProject]);

  const switchWorkspaceTab = useCallback(
    (tabId: string) => {
      if (tabId === activeTabId) return;
      const target = workspaceTabs.find((t) => t.id === tabId);
      if (!target) return;

      tabHistoriesRef.current[activeTabId] = {
        past: historyPast,
        future: historyFuture,
      };
      setWorkspaceTabs((prev) =>
        prev.map((t) => (t.id === activeTabId ? { ...t, project } : t))
      );

      const targetHist = tabHistoriesRef.current[tabId] || { past: [], future: [] };
      setActiveTabId(tabId);
      setProjectState(target.project);
      setHistoryPast(targetHist.past);
      setHistoryFuture(targetHist.future);
      setSelectedElementIds([]);
      setIsEditingMasterState(false);
    },
    [activeTabId, workspaceTabs, historyPast, historyFuture, project]
  );

  const createNewTab = useCallback(
    (
      initialProject?: DocumentProject,
      options?: { kind?: 'document' | 'assistant'; assistantProvider?: string }
    ) => {
      const blankTpl = TEMPLATES.find((t) => t.id === 'blank-letter') || TEMPLATES[0];
      const nextProj: DocumentProject = initialProject
        ? JSON.parse(JSON.stringify(initialProject))
        : {
            ...JSON.parse(JSON.stringify(blankTpl.project)),
            id: `proj-${Date.now()}`,
            name: `Publication ${workspaceTabs.length + 1}`,
          };
      // A document's name is a title; the extension is the save's business. Normalising on the way
      // in means a template named `Honor Roll.pub` and a file opened from an old `.pub` both show a
      // clean title in the tab strip, and neither saves as `Honor Roll.pub.spress`.
      nextProj.name = projectBaseName(nextProj.name) || 'Untitled';
      // Templates and opened files come from the same era; same one-time re-spacing.
      const spacedProj = tidyArtboards(nextProj);
      const newTabId = `tab-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;

      tabHistoriesRef.current[activeTabId] = {
        past: historyPast,
        future: historyFuture,
      };

      setWorkspaceTabs((prev) => [
        ...prev.map((t) => (t.id === activeTabId ? { ...t, project } : t)),
        {
          id: newTabId,
          project: spacedProj,
          updatedAt: Date.now(),
          ...(options?.kind ? { kind: options.kind, assistantProvider: options.assistantProvider } : {}),
        },
      ]);
      setActiveTabId(newTabId);
      setProjectState(spacedProj);
      setHistoryPast([]);
      setHistoryFuture([]);
      setSelectedElementIds([]);
      setIsEditingMasterState(false);
    },
    [activeTabId, workspaceTabs.length, historyPast, historyFuture, project]
  );

  const closeWorkspaceTab = useCallback(
    (tabId: string) => {
      delete tabHistoriesRef.current[tabId];
      if (workspaceTabs.length <= 1) {
        const blankTpl = TEMPLATES.find((t) => t.id === 'blank-letter') || TEMPLATES[0];
        const freshProj: DocumentProject = {
          ...JSON.parse(JSON.stringify(blankTpl.project)),
          id: `proj-${Date.now()}`,
          name: 'Publication 1',
        };
        const freshId = `tab-${Date.now()}`;
        setWorkspaceTabs([{ id: freshId, project: freshProj, updatedAt: Date.now() }]);
        setActiveTabId(freshId);
        setProjectState(freshProj);
        setHistoryPast([]);
        setHistoryFuture([]);
        setSelectedElementIds([]);
        setIsEditingMasterState(false);
        return;
      }

      const idx = workspaceTabs.findIndex((t) => t.id === tabId);
      const remaining = workspaceTabs.filter((t) => t.id !== tabId);
      setWorkspaceTabs(remaining);

      if (tabId === activeTabId) {
        const nextTab = remaining[Math.min(idx, remaining.length - 1)] || remaining[0];
        const nextHist = tabHistoriesRef.current[nextTab.id] || { past: [], future: [] };
        setActiveTabId(nextTab.id);
        setProjectState(nextTab.project);
        setHistoryPast(nextHist.past);
        setHistoryFuture(nextHist.future);
        setSelectedElementIds([]);
        setIsEditingMasterState(false);
      }
    },
    [workspaceTabs, activeTabId]
  );

  const renameWorkspaceTab = useCallback(
    (tabId: string, name: string) => {
      const trimmed = name.trim();
      if (!trimmed) return;
      setWorkspaceTabs((prev) =>
        prev.map((t) =>
          t.id === tabId ? { ...t, project: { ...t.project, name: trimmed } } : t
        )
      );
      if (tabId === activeTabId) {
        setProjectState((p) => ({ ...p, name: trimmed }));
      }
    },
    [activeTabId]
  );

  const duplicateWorkspaceTab = useCallback(
    (tabId: string) => {
      const source = workspaceTabs.find((t) => t.id === tabId);
      if (!source) return;
      const baseProj = tabId === activeTabId ? project : source.project;
      const cloned: DocumentProject = JSON.parse(JSON.stringify(baseProj));
      cloned.id = `proj-${Date.now()}`;
      const cleanName = projectBaseName(cloned.name);
      cloned.name = `${cleanName} (Copy)`;

      const newTabId = `tab-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      tabHistoriesRef.current[activeTabId] = {
        past: historyPast,
        future: historyFuture,
      };

      const idx = workspaceTabs.findIndex((t) => t.id === tabId);
      setWorkspaceTabs((prev) => {
        const synced = prev.map((t) => (t.id === activeTabId ? { ...t, project } : t));
        const copyTab: WorkspaceTab = {
          id: newTabId,
          project: cloned,
          tabColor: source.tabColor,
          updatedAt: Date.now(),
        };
        const next = [...synced];
        next.splice(idx + 1, 0, copyTab);
        return next;
      });
      setActiveTabId(newTabId);
      setProjectState(cloned);
      setHistoryPast([]);
      setHistoryFuture([]);
      setSelectedElementIds([]);
      setIsEditingMasterState(false);
    },
    [workspaceTabs, activeTabId, project, historyPast, historyFuture]
  );

  const moveWorkspaceTab = useCallback(
    (tabId: string, direction: 'left' | 'right') => {
      setWorkspaceTabs((prev) => {
        const idx = prev.findIndex((t) => t.id === tabId);
        if (idx === -1) return prev;
        const targetIdx = direction === 'left' ? idx - 1 : idx + 1;
        if (targetIdx < 0 || targetIdx >= prev.length) return prev;
        const next = [...prev];
        const [item] = next.splice(idx, 1);
        next.splice(targetIdx, 0, item);
        return next;
      });
    },
    []
  );

  const setWorkspaceTabColor = useCallback((tabId: string, color?: string) => {
    setWorkspaceTabs((prev) =>
      prev.map((t) => (t.id === tabId ? { ...t, tabColor: color } : t))
    );
  }, []);

  const setWorkspaceTabProvider = useCallback(
    (providerId: string) => {
      setWorkspaceTabs((prev) => {
        // Only rewrite the tab that actually changed. Mapping unconditionally produced new objects for every tab
        // on every call, so a caller that persisted its provider in an effect re-rendered forever: each render made
        // a fresh array, the effect ran again, and the new array made a fresh render. Returning `prev` unchanged
        // when nothing differs is what ends that loop.
        const target = prev.find((t) => t.id === activeTabId);
        if (!target || target.assistantProvider === providerId) return prev;
        return prev.map((t) => (t.id === activeTabId ? { ...t, assistantProvider: providerId } : t));
      });
    },
    [activeTabId]
  );

  // Seeded from the studio's own starting prompt so an empty tab is not an empty prompt.
  const [promptSeed, setPromptSeed] = useState(
    'Smiling college graduate holding diploma, warm sunlight, studio portrait'
  );
  const [lastImportedImage, setLastImportedImageState] = useState<ImportedImage | null>(null);
  const setLastImportedImage = useCallback((value: Omit<ImportedImage, 'importedAt'> | null) => {
    setLastImportedImageState(value ? { ...value, importedAt: Date.now() } : null);
  }, []);

  const importImageFile = useCallback(
    async (file: File, meta: { provider: string; prompt: string }) => {
      try {
        const { fileToGeneratedImage } = await import('../utils/aiImageGenerator');
        const { dataUrl, width, height } = await fileToGeneratedImage(file);
        setLastImportedImageState({
          dataUrl,
          width,
          height,
          provider: meta.provider,
          prompt: meta.prompt,
          importedAt: Date.now(),
        });
        return true;
      } catch {
        return false;
      }
    },
    []
  );

  const setActivePageIndex = useCallback((index: number) => {
    setProjectState((p) => ({ ...p, activePageIndex: index }));
    setSelectedElementIds([]);
  }, []);

  /**
   * Every way of adding a page goes through `insertPageAt`, so the artboard chrome, the Pages drawer,
   * the sheet bar and the `+` menu cannot disagree about where a new paper lands or what it inherits.
   */
  const insertPageAt = useCallback(
    (index: number, newPage: Page) => {
      // Every add path goes through here, so the document's caps are enforced in one place: 150 pages,
      // or 4,000 elements across them. Past that the pasteboard stops being comfortable.
      if (!pageBudget(project).canAddPage) return;
      const pages = [...project.pages];
      pages.splice(index, 0, newPage);
      // Explicit artboard positions to the right of the insertion have to move over by one slot, or
      // the new paper lands on top of them. Papers without an explicit x are derived from the page
      // order, so the other artboards re-flow on their own.
      const shift = newPage.width + ARTBOARD_GAP;
      const shifted = pages.map((pg, idx) => {
        if (idx <= index) return pg;
        if (pg.x === undefined) return pg;
        if (newPage.x !== undefined && pg.x < newPage.x) return pg;
        return { ...pg, x: pg.x + shift };
      });
      commitProject({ ...project, pages: shifted, activePageIndex: index });
      setSelectedElementIds([]);
    },
    [project, commitProject],
  );

  const buildBlankPage = useCallback(
    (base: Page, name: string): Page => ({
      id: `page-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      name,
      width: base.width,
      height: base.height,
      orientation: base.orientation,
      backgroundColor: '#ffffff',
      margins: { ...base.margins },
      guides: [],
      elements: [],
    }),
    [],
  );

  const addPage = useCallback(() => {
    if (!pageBudget(project).canAddPage) return;
    const last = project.pages[project.pages.length - 1] ?? activePage;
    // Same behaviour as before: append at the right of the rightmost paper, and go there.
    let nextX = 80;
    project.pages.forEach((pg, idx) => {
      const px = pg.x ?? 80 + idx * (pg.width + ARTBOARD_GAP);
      nextX = Math.max(nextX, px + pg.width + ARTBOARD_GAP);
    });
    const newPage = {
      ...buildBlankPage(activePage, `Page ${project.pages.length + 1}`),
      x: nextX,
      y: last.y ?? activePage.y ?? 80,
    };
    commitProject({
      ...project,
      pages: [...project.pages, newPage],
      activePageIndex: project.pages.length,
    });
    setSelectedElementIds([]);
  }, [project, activePage, buildBlankPage, commitProject]);

  /**
   * `+` on a particular artboard means "another one, here" — so the blank page is inserted after that
   * paper and placed beside it, not appended at the far right of the whole document.
   */
  const insertPageAfter = useCallback(
    (pageId: string) => {
      const index = project.pages.findIndex((pg) => pg.id === pageId);
      if (index === -1) return;
      const parent = project.pages[index];
      const newPage: Page = {
        ...buildBlankPage(parent, `Page ${project.pages.length + 1}`),
        x: (parent.x ?? 80 + index * (parent.width + ARTBOARD_GAP)) + parent.width + ARTBOARD_GAP,
        y: parent.y ?? 80,
      };
      insertPageAt(index + 1, newPage);
    },
    [project.pages, buildBlankPage, insertPageAt],
  );

  /** Clone a specific page — the artboard's own duplicate button works on the paper you pressed. */
  const duplicatePageById = useCallback(
    (pageId: string) => {
      const index = project.pages.findIndex((pg) => pg.id === pageId);
      if (index === -1) return;
      const source = project.pages[index];
      const clone: Page = JSON.parse(JSON.stringify(source));
      clone.id = `page-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`;
      clone.name = `${source.name} (Copy)`;
      clone.x = (source.x ?? 80 + index * (source.width + ARTBOARD_GAP)) + source.width + ARTBOARD_GAP;
      clone.y = source.y ?? 80;
      // Fresh ids for the elements, so the copy and the original are separate objects.
      clone.elements = clone.elements.map((el) => ({
        ...el,
        id: `el-${Date.now()}-${Math.random().toString(36).substr(2, 5)}`,
      }));
      insertPageAt(index + 1, clone);
    },
    [project.pages, insertPageAt],
  );

  const duplicateActivePage = useCallback(() => {
    duplicatePageById(activePage.id);
  }, [activePage.id, duplicatePageById]);

  const deleteActivePage = useCallback(() => {
    if (project.pages.length <= 1) return; // Keep at least one page
    const newPages = project.pages.filter((_, idx) => idx !== project.activePageIndex);
    const newIndex = Math.max(0, project.activePageIndex - 1);
    commitProject({
      ...project,
      pages: newPages,
      activePageIndex: newIndex,
    });
    setSelectedElementIds([]);
  }, [project, commitProject]);

  const deletePageById = useCallback(
    (pageId: string) => {
      if (project.pages.length <= 1) return; // Always keep at least one artboard
      const targetIdx = project.pages.findIndex((pg) => pg.id === pageId);
      if (targetIdx === -1) return;
      const newPages = project.pages.filter((pg) => pg.id !== pageId);
      let nextActiveIdx = project.activePageIndex;
      if (targetIdx < project.activePageIndex) {
        nextActiveIdx = project.activePageIndex - 1;
      } else if (targetIdx === project.activePageIndex) {
        nextActiveIdx = Math.max(0, Math.min(targetIdx, newPages.length - 1));
      }
    commitProject({
      ...project,
      pages: newPages,
      activePageIndex: nextActiveIdx,
    });
    setSelectedElementIds([]);
  },
  [project, commitProject]
  );

  const reorderPage = useCallback(
    (fromIndex: number, toIndex: number) => {
      if (
        fromIndex === toIndex ||
        fromIndex < 0 ||
        toIndex < 0 ||
        fromIndex >= project.pages.length ||
        toIndex >= project.pages.length
      ) {
        return;
      }
      const nextPages = [...project.pages];
      const [moved] = nextPages.splice(fromIndex, 1);
      nextPages.splice(toIndex, 0, moved);
      const activeId = activePage.id;
      const nextActiveIdx = Math.max(
        0,
        nextPages.findIndex((p) => p.id === activeId)
      );
      commitProject({
        ...project,
        pages: nextPages,
        activePageIndex: nextActiveIdx,
      });
    },
    [project, activePage.id, commitProject]
  );

  const renamePage = useCallback(
    (pageId: string, name: string) => {
      const trimmed = name.trim();
      if (!trimmed) return;
      commitProject({
        ...project,
        pages: project.pages.map((pg) => (pg.id === pageId ? { ...pg, name: trimmed } : pg)),
      });
    },
    [project, commitProject]
  );

  const addBookletSpread = useCallback(() => {
    const baseCount = project.pages.length;
    let nextX = 80;
    project.pages.forEach((pg, idx) => {
      const px = pg.x ?? 80 + idx * (pg.width + ARTBOARD_GAP);
      nextX = Math.max(nextX, px + pg.width + ARTBOARD_GAP);
    });
    const ts = Date.now();
    const leftPg: Page = {
      id: `page-${ts}-l`,
      name: `Page ${baseCount + 1}`,
      x: nextX,
      y: activePage.y ?? 80,
      width: activePage.width,
      height: activePage.height,
      orientation: activePage.orientation,
      backgroundColor: '#ffffff',
      margins: { ...activePage.margins },
      guides: [],
      elements: [],
    };
    const rightPg: Page = {
      id: `page-${ts}-r`,
      name: `Page ${baseCount + 2}`,
      x: nextX + activePage.width + ARTBOARD_GAP,
      y: activePage.y ?? 80,
      width: activePage.width,
      height: activePage.height,
      orientation: activePage.orientation,
      backgroundColor: '#ffffff',
      margins: { ...activePage.margins },
      guides: [],
      elements: [],
    };
    commitProject({
      ...project,
      pages: [...project.pages, leftPg, rightPg],
      activePageIndex: baseCount,
    });
    setSelectedElementIds([]);
  }, [project, activePage, commitProject]);

  const padToBookletMultiple = useCallback(() => {
    const count = project.pages.length;
    const targetCount = Math.max(4, Math.ceil(count / 4) * 4);
    const needed = targetCount - count;
    if (needed === 0) return;

    let nextX = 80;
    project.pages.forEach((pg, idx) => {
      const px = pg.x ?? 80 + idx * (pg.width + ARTBOARD_GAP);
      nextX = Math.max(nextX, px + pg.width + ARTBOARD_GAP);
    });

    const ts = Date.now();
    const extraPages: Page[] = Array.from({ length: needed }).map((_, i) => ({
      id: `page-${ts}-pad-${i}`,
      name: `Page ${count + i + 1}`,
      x: nextX + i * (activePage.width + ARTBOARD_GAP),
      y: activePage.y ?? 80,
      width: activePage.width,
      height: activePage.height,
      orientation: activePage.orientation,
      backgroundColor: '#ffffff',
      margins: { ...activePage.margins },
      guides: [],
      elements: [],
    }));

    commitProject({
      ...project,
      pages: [...project.pages, ...extraPages],
    });
  }, [project, activePage, commitProject]);

  const setPageSize = useCallback(
    (sizeName: string) => {
      const def = PAGE_SIZES.find((s) => s.name === sizeName);
      if (!def) return;
      const newPages = project.pages.map((pg, idx) => {
        if (idx !== project.activePageIndex) return pg;
        // A banner's safe area is measured in inches, not pixels: 1.5 in clears the hem and the eyelet line on
        // any size of tarpaulin. Everything else keeps the paper rule.
        const marginPad = def.pxPerInch
          ? Math.round(def.pxPerInch * 1.5)
          : def.width < 520 || def.height < 420
            ? 18
            : 40;
        const nextMargins = { top: marginPad, right: marginPad, bottom: marginPad, left: marginPad };
        return {
          ...pg,
          width: def.width,
          height: def.height,
          // The page carries its own resolution, so every inch-based calculation downstream — PDF box, bleed,
          // image DPI — reads the truth instead of assuming paper.
          pxPerInch: def.pxPerInch ?? PAPER_PX_PER_INCH,
          orientation: (def.width > def.height ? 'landscape' : 'portrait') as
            | 'portrait'
            | 'landscape',
          margins: nextMargins,
          elements:
            pg.elements.length > 0
              ? reflowElementsForSize(
                  pg.elements,
                  pg.width,
                  pg.height,
                  def.width,
                  def.height,
                  nextMargins,
                  false
                )
              : pg.elements,
        };
      });
      commitProject({
        ...project,
        pageSizeName: sizeName,
        pages: newPages,
      });
    },
    [project, commitProject]
  );

  const setPageOrientation = useCallback(
    (orientation: 'portrait' | 'landscape') => {
      const newPages = project.pages.map((pg, idx) => {
        if (idx !== project.activePageIndex || pg.orientation === orientation) return pg;
        const w = pg.width;
        const h = pg.height;
        return {
          ...pg,
          orientation,
          width: h,
          height: w,
          elements:
            pg.elements.length > 0
              ? reflowElementsForSize(pg.elements, w, h, h, w, pg.margins, false)
              : pg.elements,
        };
      });
      commitProject({
        ...project,
        pages: newPages,
      });
    },
    [project, commitProject]
  );

  const generateBrandBoardSizes = useCallback(
    (sizeNames: string[], layoutStyle: CompositionStyle = 'auto') => {
      const defs = sizeNames
        .map((name) => PAGE_SIZES.find((s) => s.name === name))
        .filter((d): d is NonNullable<typeof d> => Boolean(d));
      if (defs.length === 0) return;

      // Start laying out new artboards in a neat wrapped row to the right of existing artboards
      let startX = 80;
      let startY = 80;
      project.pages.forEach((pg, idx) => {
        const px = pg.x ?? 80 + idx * (pg.width + ARTBOARD_GAP);
        const py = pg.y ?? 80;
        startX = Math.max(startX, px + pg.width + ARTBOARD_GAP);
        startY = Math.min(startY, py);
      });

      const gap = ARTBOARD_GAP;
      const maxRowWidth = startX + 3600;
      let cursorX = startX;
      let cursorY = startY;
      let rowMaxH = 0;

      const generatedPages: Page[] = defs.map((def, i) => {
        if (i > 0 && cursorX + def.width > maxRowWidth) {
          cursorX = startX;
          cursorY += rowMaxH + gap;
          rowMaxH = 0;
        }

        const marginPad = def.width < 520 || def.height < 420 ? 18 : 40;
        const targetMargins = { top: marginPad, right: marginPad, bottom: marginPad, left: marginPad };
        const reflowedElements = reflowElementsForSize(
          activePage.elements,
          activePage.width,
          activePage.height,
          def.width,
          def.height,
          targetMargins,
          true,
          layoutStyle
        );

        const newPage: Page = {
          id: `page-brand-${Date.now()}-${i}`,
          name: def.displayName.split(' (')[0],
          x: cursorX,
          y: cursorY,
          width: def.width,
          height: def.height,
          orientation: def.width > def.height ? 'landscape' : 'portrait',
          backgroundColor: activePage.backgroundColor,
          backgroundPattern: activePage.backgroundPattern
            ? { ...activePage.backgroundPattern }
            : undefined,
          margins: targetMargins,
          guides: [],
          elements: reflowedElements,
        };

        cursorX += def.width + gap;
        rowMaxH = Math.max(rowMaxH, def.height);
        return newPage;
      });

      commitProject({
        ...project,
        pages: [...project.pages, ...generatedPages],
        activePageIndex: project.pages.length,
      });
      setSelectedElementIds([]);
    },
    [project, activePage, commitProject]
  );

  const updatePagePosition = useCallback(
    (pageIndex: number, x: number, y: number) => {
      setProjectState((prev) => ({
        ...prev,
        pages: prev.pages.map((pg, idx) =>
          idx === pageIndex ? { ...pg, x: Math.round(x), y: Math.round(y) } : pg
        ),
      }));
    },
    []
  );

  const setPageMargins = useCallback(
    (margins: PageMargins) => {
      const newPages = project.pages.map((pg, idx) =>
        idx === project.activePageIndex ? { ...pg, margins } : pg
      );
      commitProject({ ...project, pages: newPages });
    },
    [project, commitProject]
  );

  /**
   * The page fill, and whether it follows the theme.
   *
   * `role` is set only when the colour came from the Theme group; passing it links the page's fill, and omitting
   * it unlinks. Either way the hex is written, so the renderer and the exporter are unchanged.
   */
  const setPageBackgroundColor = useCallback(
    (backgroundColor: string, role?: ThemeRole) => {
      const newPages = project.pages.map((pg, idx) =>
        idx === project.activePageIndex
          ? {
              ...pg,
              backgroundColor,
              themeLinks: role
                ? withLink(pg.themeLinks as never, 'pageBackground' as ThemeField, role)
                : withoutLink(pg.themeLinks as never, 'pageBackground' as ThemeField),
            }
          : pg
      );
      commitProject({ ...project, pages: newPages });
    },
    [project, commitProject]
  );

  /**
   * The page's pattern, and where its ink came from.
   *
   * Three callers write this and they mean three different things by it, which is why the third argument exists:
   *
   *   · a colour pick from the drawer passes the `role` it came with — a Theme swatch links the ink, anything else
   *     (`role` undefined) unlinks it, and a colour is the one edit that can change where the ink comes from;
   *   · the pattern card's own controls — a tile, a slider, `Match theme` — pass `keepLink`, because changing the
   *     tile or the size says nothing about the colour and must not quietly unlink it;
   *   · Clear passes neither: a page with no pattern has no ink to follow, so the link goes with it.
   *
   * Without the distinction, nudging the strength slider on a themed pattern would have turned it bespoke, or a
   * hex typed into the drawer would have left it following a scheme it no longer matched.
   */
  const setPageBackgroundPattern = useCallback(
    (backgroundPattern: PageBackgroundPattern | undefined, role?: ThemeRole, options?: { keepLink?: boolean }) => {
      const newPages = project.pages.map((pg, idx) => {
        if (idx !== project.activePageIndex) return pg;
        const links =
          backgroundPattern === undefined
            ? withoutLink(pg.themeLinks as never, 'patternColor' as ThemeField)
            : role !== undefined
              ? withLink(pg.themeLinks as never, 'patternColor' as ThemeField, role)
              : options?.keepLink
                ? pg.themeLinks
                : withoutLink(pg.themeLinks as never, 'patternColor' as ThemeField);
        return { ...pg, backgroundPattern, themeLinks: links };
      });
      commitProject({ ...project, pages: newPages });
    },
    [project, commitProject]
  );

  const setPageBackgroundGradient = useCallback(
    (backgroundGradient: PageBackgroundGradient | undefined) => {
      const newPages = project.pages.map((pg, idx) =>
        idx === project.activePageIndex ? { ...pg, backgroundGradient } : pg
      );
      commitProject({ ...project, pages: newPages });
    },
    [project, commitProject]
  );

  /**
   * The page's fill and gradient together — see `applyPageFill` in the context type.
   *
   * `gradient` is written whether or not it is `undefined`: a solid pick means "no gradient any more", and a writer
   * that skipped the field on `undefined` would leave a gradient painted under a fill nobody can see.
   */
  const applyPageFill = useCallback(
    (fill: { color?: string; gradient?: PageBackgroundGradient | undefined }, role?: ThemeRole) => {
      const newPages = project.pages.map((pg, idx) => {
        if (idx !== project.activePageIndex) return pg;
        const next: Page = { ...pg, backgroundGradient: fill.gradient };
        if (fill.color !== undefined) next.backgroundColor = fill.color;
        next.themeLinks = role
          ? withLink(pg.themeLinks as never, 'pageBackground' as ThemeField, role)
          : withoutLink(pg.themeLinks as never, 'pageBackground' as ThemeField);
        return next;
      });
      commitProject({ ...project, pages: newPages });
    },
    [project, commitProject]
  );

  const applyPageBackdrop = useCallback(
    (backdrop: {
      backgroundColor: string;
      backgroundGradient?: PageBackgroundGradient;
      backgroundPattern?: PageBackgroundPattern;
    }) => {
      const newPages = project.pages.map((pg, idx) =>
        idx === project.activePageIndex
          ? {
              ...pg,
              backgroundColor: backdrop.backgroundColor,
              backgroundGradient: backdrop.backgroundGradient,
              backgroundPattern: backdrop.backgroundPattern,
            }
          : pg
      );
      commitProject({ ...project, pages: newPages });
    },
    [project, commitProject]
  );

  /**
   * Apply a rendered picture as the page's ground.
   *
   * The geometry, the lock and the replace rule live in `utils/pageBackdrop`; this is the history half — one commit
   * for all targeted pages, and the active page left selected on nothing, because a locked backdrop cannot be
   * selected by clicking it and selecting it in code would put a lock badge on screen the teacher did not ask for.
   */
  const applyImageBackdrop = useCallback(
    (spec: import('../utils/pageBackdrop').PageBackdropSpec) => {
      const nextPages = applyBackdropToPages(project.pages, project.activePageIndex, spec);
      if (nextPages.every((pg, i) => pg === project.pages[i])) return;
      commitProject({ ...project, pages: nextPages });
      setSelectedElementIds([]);
    },
    [project, commitProject]
  );


  /**
   * Switch the document's colour scheme.
   *
   * Two kinds of document arrive here, and the difference is whether anything has ever recorded a link.
   *
   * **Linked documents** (everything created since Theme links): only linked fields move. `themedFieldPatch` reads
   * each element's and each page's own map, so a table whose header is linked follows, a table whose header was
   * set by a `TABLE_THEMES` preset does not, and a hand-picked `#f59e0b` on a shape is never mistaken for another
   * palette's accent. Nothing is forced: no `headerBg`, no `accentColor`, no fill — a field nobody linked keeps
   * the colour the user chose.
   *
   * **Unlinked documents** (everything saved before links existed): there is nothing to follow, so the switch
   * does what it always did for the colours it can attribute with certainty — an exact match on the *previous*
   * scheme's own hex. The old code searched every scheme's primary/secondary/accent/light, which is how a custom
   * pick that happened to be Neon's accent was hijacked; this reads `prevScheme` only, so a hex that is not one
   * of the six the document was actually using is left alone. Tables are not touched at all, not even a legacy
   * one: every `TABLE_THEMES` preset is built from hexes the schemes use too, so a preset cannot be told from a
   * themed table by its hex, and the old code wrote `newScheme.primary/light/secondary` over every table in the
   * document — wiping a preset on a scheme switch, which is the defect that started this. A table changes by a
   * link, a Theme pick, or the Table panel.
   *
   * One commit either way, so a scheme switch is one Undo step.
   */
  const colourSchemeProject = useCallback(
    (schemeId: string): DocumentProject | null => {
      const newScheme = COLOR_SCHEMES.find((s) => s.id === schemeId);
      if (!newScheme) return null;
      const prevScheme =
        COLOR_SCHEMES.find((s) => s.id === project.colorScheme) || COLOR_SCHEMES[0];

      const hexOf = (role: ThemeRole): string => newScheme[role];
      const hexOfPrev = (role: ThemeRole): string => prevScheme[role];

      /** The legacy rule: an exact hit on the previous scheme's hex, and only that. */
      const fromPrevScheme = (color: string | undefined): string | undefined => {
        if (!color) return color;
        const c = color.toLowerCase();
        for (const role of THEME_ROLES) {
          if (c === hexOfPrev(role).toLowerCase()) return hexOf(role);
        }
        return color;
      };

      const patchFor = (el: PublisherElement): Partial<PublisherElement> => {
        // A table is never recoloured by the legacy rule, only by its links. Every `TABLE_THEMES` preset is built
        // from hexes that appear in the schemes too — white paper, slate ink, a pale row — so a legacy table is a
        // table whose header cannot be told apart from a preset's, and the old code resolved that by overwriting
        // all of them. A table keeps the colours it has; a link, or the Table panel, is how it changes.
        // …unless it has a map, which is a table that has since been linked.
        if (el.type === 'table' && !el.themeLinks) return {};
        const linkable = THEME_FIELDS.filter((field) => field in el) as ThemeField[];
        const themed = el.themeLinks
          ? themedFieldPatch(hexOf, el.themeLinks, linkable)
          : {};
        const out: Record<string, unknown> = {};

        for (const field of linkable) {
          const linkedHex = themed[field];
          if (linkedHex !== undefined) {
            out[field] = linkedHex;
            continue;
          }
          // A document that has been linked at all is never read by the legacy rule: an unlinked field there is
          // a decision the user made, not an old hex we failed to attribute.
          if (el.themeLinks) continue;
          const legacyHex = fromPrevScheme((el as unknown as Record<string, string>)[field]);
          if (legacyHex !== undefined) out[field] = legacyHex;
        }
        return out as Partial<PublisherElement>;
      };

      const remapElements = (elements: PublisherElement[]): PublisherElement[] =>
        elements.map((el) => {
          const patch = patchFor(el);
          return Object.keys(patch).length ? ({ ...el, ...patch } as PublisherElement) : el;
        });

      const remapPage = (pg: Page): Page => {
        const out: Record<string, unknown> = {};
        if (pg.themeLinks?.pageBackground) {
          out.backgroundColor = hexOf(pg.themeLinks.pageBackground);
        } else if (!pg.themeLinks) {
          const legacy = fromPrevScheme(pg.backgroundColor);
          if (legacy !== undefined) out.backgroundColor = legacy;
        }
        if (pg.backgroundGradient) {
          const g = { ...pg.backgroundGradient };
          let changed = false;
          const c1 = pg.themeLinks?.gradientColor1
            ? hexOf(pg.themeLinks.gradientColor1)
            : pg.themeLinks
              ? g.color1
              : fromPrevScheme(g.color1);
          if (c1 !== undefined && c1 !== g.color1) { g.color1 = c1; changed = true; }
          const c2 = pg.themeLinks?.gradientColor2
            ? hexOf(pg.themeLinks.gradientColor2)
            : pg.themeLinks
              ? g.color2
              : fromPrevScheme(g.color2);
          if (c2 !== undefined && c2 !== g.color2) { g.color2 = c2; changed = true; }
          if (changed) out.backgroundGradient = g;
        }
        if (pg.backgroundPattern) {
          const ink = pg.themeLinks?.patternColor
            ? hexOf(pg.themeLinks.patternColor)
            : pg.themeLinks
              ? pg.backgroundPattern.color
              : fromPrevScheme(pg.backgroundPattern.color);
          if (ink !== undefined) out.backgroundPattern = { ...pg.backgroundPattern, color: ink };
        }
        return Object.keys(out).length ? ({ ...pg, ...out } as Page) : pg;
      };

      // A page's own link is the new spelling; a document that has never been touched keeps using the old one.
      const updatedPages = project.pages.map((pg) => ({
        ...remapPage(pg),
        elements: remapElements(pg.elements),
      }));

      const updatedMaster = project.masterPage
        ? {
            ...project.masterPage,
            elements: remapElements(project.masterPage.elements),
          }
        : undefined;

      return {
        ...project,
        colorScheme: schemeId,
        pages: updatedPages,
        masterPage: updatedMaster,
      };
    },
    [project]
  );

  const setColorScheme = useCallback(
    (schemeId: string) => {
      const next = colourSchemeProject(schemeId);
      if (next) commitProject(next);
    },
    [colourSchemeProject, commitProject]
  );

  /**
   * Applies a design style — palette, typographic voice and surface treatment — in one commit.
   * `page` touches the active page only; `all` reaches every page and the masters.
   */
  const applyDesignStyle = useCallback(
    (styleId: string, scope: 'page' | 'all' = 'all') => {
      const style = designStyleById(styleId);
      if (!style) return;
      const scheme = designStylePalette(style);
      const font = designStyleFont(style);
      const remapped = colourSchemeProject(style.schemeId) ?? project;
      for (const family of schemeFamilies(font)) void loadGoogleFontStylesheet(family);
      const fonted = applyFontSchemeToProject(remapped, font, {
        scope: scope === 'page' ? 'active' : 'all',
      });
      const patchElements = (elements: PublisherElement[]) =>
        elements.map((el) => applyDesignSurface(el, style.surface, scheme));
      const next: DocumentProject = {
        ...fonted,
        pages: fonted.pages.map((pg, idx) =>
          scope === 'page' && idx !== project.activePageIndex
            ? pg
            : { ...pg, elements: patchElements(pg.elements) }
        ),
        masterPage:
          scope === 'all' && fonted.masterPage
            ? { ...fonted.masterPage, elements: patchElements(fonted.masterPage.elements) }
            : fonted.masterPage,
        masterPages:
          scope === 'all' && fonted.masterPages
            ? fonted.masterPages.map((master) => ({
                ...master,
                elements: patchElements(master.elements),
              }))
            : fonted.masterPages,
      };
      commitProject(next);
    },
    [project, colourSchemeProject, commitProject]
  );

  /**
   * A whole typographic voice, in one commit.
   *
   * Accepts an id from `FONT_SCHEMES` or a `FontScheme` object (the custom editor builds one). Every face is
   * fetched before the project is replaced, so the next paint is the real thing rather than four fallbacks
   * that re-flow a moment later. Fixed headers survive unless the caller opts in; see `fontCustomization`.
   */
  const setFontScheme = useCallback(
    (schemeOrId: FontScheme | string, options?: FontSchemeOptions) => {
      const scheme =
        typeof schemeOrId === 'string'
          ? FONT_SCHEMES.find((s) => s.id === schemeOrId) ??
            (schemeOrId === CUSTOM_FONT_SCHEME_ID ? project.customFontScheme : undefined)
          : schemeOrId;
      if (!scheme) return;
      for (const family of schemeFamilies(scheme)) void loadGoogleFontStylesheet(family);
      commitProject(applyFontSchemeToProject(project, scheme, options));
    },
    [project, commitProject]
  );

  /** Restyle every box doing the same job as this one — font only, or the whole face. */
  const applyTypographyUniversally = useCallback(
    (elementId: string, options: TextStyleOptions) => {
      const pool = [
        ...project.pages.flatMap((pg) => pg.elements),
        ...(project.masterPage?.elements ?? []),
        ...(project.masterPages?.flatMap((master) => master.elements) ?? []),
      ];
      const source = pool.find((el) => el.id === elementId);
      if (!source || source.type !== 'text') return;
      void loadGoogleFontStylesheet(source.fontFamily);
      commitProject(applyTextStyleUniversally(project, source, options));
    },
    [project, commitProject]
  );

  const saveBrandKit = useCallback((kit: BrandKit) => {
    setBrandKits((prev) => {
      const exists = prev.some((k) => k.id === kit.id);
      return exists ? prev.map((k) => (k.id === kit.id ? kit : k)) : [...prev, kit];
    });
  }, []);

  const deleteBrandKit = useCallback((kitId: string) => {
    setBrandKits((prev) => {
      const next = prev.filter((k) => k.id !== kitId);
      return next.length > 0 ? next : DEFAULT_BRAND_KITS;
    });
  }, []);

  const applyBrandKit = useCallback(
    (
      kit: BrandKit,
      scope: 'all' | 'page' = 'all',
      options?: { stampLogo?: boolean }
    ) => {
      const nextPages = project.pages.map((pg, idx) => {
        if (scope === 'page' && idx !== project.activePageIndex) return pg;
        return rebrandPageWithKit(pg, kit, options);
      });
      const nextProject = {
        ...project,
        activeBrandKitId: kit.id,
        pages: nextPages,
      };
      void preloadProjectFonts(nextProject);
      commitProject(nextProject);
    },
    [project, commitProject]
  );

  const saveSavedStyle = useCallback(
    (style: Omit<SavedStyle, 'id'> & { id?: string }) => {
      setBrandKits((prev) => {
        if (prev.length === 0) return prev;
        const targetId =
          project.activeBrandKitId && prev.some((k) => k.id === project.activeBrandKitId)
            ? project.activeBrandKitId
            : prev[0].id;
        return prev.map((kit) => {
          if (kit.id !== targetId) return kit;
          const existing = kit.styles ?? [];
          const id = style.id ?? `style-${Date.now()}`;
          let name = style.name;
          if (existing.some((s) => s.id !== id && s.name === name)) {
            let n = 2;
            while (existing.some((s) => s.name === `${style.name} ${n}`)) n += 1;
            name = `${style.name} ${n}`;
          }
          const entry: SavedStyle = { ...style, name, id };
          return {
            ...kit,
            styles: [...existing.filter((s) => s.id !== entry.id), entry],
          };
        });
      });
    },
    [project.activeBrandKitId]
  );

  const deleteSavedStyle = useCallback((styleId: string) => {
    setBrandKits((prev) =>
      prev.map((kit) =>
        kit.styles?.some((s) => s.id === styleId)
          ? { ...kit, styles: kit.styles.filter((s) => s.id !== styleId) }
          : kit
      )
    );
  }, []);

  const [formatPainterStyle, setFormatPainterStyle] = useState<SavedStyle | null>(null);
  const startFormatPainter = useCallback((sourceElement: PublisherElement) => {
    const captured = captureSavedStyle(sourceElement);
    if (!captured) {
      setFormatPainterStyle(null);
      return;
    }
    setFormatPainterStyle({ ...captured, id: '__format-painter__' });
  }, []);
  const clearFormatPainter = useCallback(() => setFormatPainterStyle(null), []);
  useEffect(() => {
    if (!formatPainterStyle) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setFormatPainterStyle(null);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [formatPainterStyle]);

  const applySavedStyle = useCallback(
    (styleId: string, scope: SavedStyleScope, sourceElementId?: string) => {
      const kit =
        brandKits.find((k) => k.id === project.activeBrandKitId) ?? brandKits[0];
      const style = kit?.styles?.find((s) => s.id === styleId);
      if (!style) return;
      const source = sourceElementId
        ? activePage.elements.find((el) => el.id === sourceElementId)
        : selectedElementIds
            .map((id) => activePage.elements.find((el) => el.id === id))
            .find(Boolean);
      const selection = new Set<string>(
        selectedElementIds.length > 0
          ? selectedElementIds
          : sourceElementId
            ? [sourceElementId]
            : []
      );
      const applyTo = (elements: PublisherElement[]): PublisherElement[] =>
        elements.map((el) => {
          const inScope =
            scope === 'selection'
              ? selection.has(el.id)
              : savedStyleTargets(style, el, scope, source);
          if (!inScope) return el;
          const patch = savedStylePatch(style, el);
          if (!patch || Object.keys(patch).length === 0) return el;
          return { ...el, ...patch } as PublisherElement;
        });
      const pages = project.pages.map((pg, idx) => {
        if (scope !== 'all' && idx !== project.activePageIndex) return pg;
        return { ...pg, elements: applyTo(pg.elements) };
      });
      const masterPage =
        scope === 'all' && project.masterPage
          ? { ...project.masterPage, elements: applyTo(project.masterPage.elements) }
          : project.masterPage;
      const masterPages =
        scope === 'all' && project.masterPages
          ? project.masterPages.map((master) => ({
              ...master,
              elements: applyTo(master.elements),
            }))
          : project.masterPages;
      const family =
        style.kind === 'wordart'
          ? style.wordArt?.fontFamily
          : style.kind === 'text'
            ? style.text?.fontFamily
            : undefined;
      if (family) void loadGoogleFontStylesheet(family);
      commitProject({ ...project, pages, masterPage, masterPages });
    },
    [brandKits, project, selectedElementIds, activePage, commitProject]
  );

  const loadTemplate = useCallback(
    async (templateId: string) => {
      const tpl = TEMPLATES.find((t) => t.id === templateId);
      if (!tpl) return;
      const cloned: DocumentProject = JSON.parse(JSON.stringify(tpl.project));
      // Settle the faces the template is set in before the page is measured: a script headline
      // laid out in the fallback face is sized for a font it is not drawn in, and every
      // neighbouring box inherits the mistake. Times out quickly if the network is slow.
      await preloadProjectFonts(cloned);
      createNewTab(cloned);
      setIsBackstageOpen(false);
      // A template is a document, so choosing one is a commitment to the editor.
      setView('editor');
    },
    [createNewTab]
  );

  // Guides
  const addGuide = useCallback(
    (orientation: 'horizontal' | 'vertical', position: number) => {
      const newGuide: PageGuide = {
        id: `guide-${Date.now()}`,
        orientation,
        position,
      };
      const updatedPage = {
        ...activePage,
        guides: [...activePage.guides, newGuide],
      };
      const newPages = project.pages.map((pg, idx) =>
        idx === project.activePageIndex ? updatedPage : pg
      );
      commitProject({ ...project, pages: newPages });
    },
    [project, activePage, commitProject]
  );

  const moveGuide = useCallback(
    (id: string, position: number, options?: { transient?: boolean }) => {
      const write = (prev: typeof project) => {
        const newPages = prev.pages.map((pg, idx) =>
          idx === prev.activePageIndex
            ? {
                ...pg,
                guides: (pg.guides ?? []).map((g) => (g.id === id ? { ...g, position } : g)),
              }
            : pg
        );
        return { ...prev, pages: newPages };
      };
      if (options?.transient) {
        setProjectState(write);
        return;
      }
      commitProject(write(project));
    },
    [project, commitProject]
  );

  const clearGuides = useCallback(() => {
    if (!activePage.guides?.length) return;
    const newPages = project.pages.map((pg, idx) =>
      idx === project.activePageIndex ? { ...pg, guides: [] } : pg
    );
    commitProject({ ...project, pages: newPages });
  }, [project, activePage, commitProject]);

  const removeGuide = useCallback(
    (id: string) => {
      const updatedPage = {
        ...activePage,
        guides: activePage.guides.filter((g) => g.id !== id),
      };
      const newPages = project.pages.map((pg, idx) =>
        idx === project.activePageIndex ? updatedPage : pg
      );
      commitProject({ ...project, pages: newPages });
    },
    [project, activePage, commitProject]
  );

  // Multi-Master Page resolution & helpers
  const masterPages: MasterPageDef[] =
    project.masterPages && project.masterPages.length > 0
      ? project.masterPages
      : [
          {
            id: 'master-a',
            name: 'Master A',
            elements: project.masterPage?.elements || [],
          },
        ];
  const activeMaster =
    masterPages.find((m) => m.id === project.activeMasterId) || masterPages[0];
  const activeMasterId = activeMaster.id;

  const getMasterElementsForPage = useCallback(
    (pg: Page): PublisherElement[] => {
      if (pg.hideMaster || project.masterPage?.showOnAllPages === false) return [];
      const found = pg.masterId
        ? masterPages.find((m) => m.id === pg.masterId)
        : masterPages[0];
      return found?.elements || [];
    },
    [masterPages, project.masterPage?.showOnAllPages]
  );

  const addMasterPage = useCallback(
    (name?: string) => {
      const nextNum = masterPages.length + 1;
      const newMaster: MasterPageDef = {
        id: `master-${Date.now()}`,
        name: name?.trim() || `Master ${String.fromCharCode(64 + nextNum)}`,
        elements: [],
      };
      const nextMasters = [...masterPages, newMaster];
      commitProject({
        ...project,
        masterPages: nextMasters,
        activeMasterId: newMaster.id,
        masterPage: {
          elements: nextMasters[0].elements,
          showOnAllPages: project.masterPage?.showOnAllPages ?? true,
        },
      });
      setIsEditingMasterState(true);
      setSelectedElementIds([]);
    },
    [masterPages, project, commitProject]
  );

  const selectMasterPage = useCallback(
    (masterId: string) => {
      if (!masterPages.some((m) => m.id === masterId)) return;
      setProjectState((p) => ({ ...p, activeMasterId: masterId }));
      setIsEditingMasterState(true);
      setSelectedElementIds([]);
    },
    [masterPages]
  );

  const renameMasterPage = useCallback(
    (masterId: string, name: string) => {
      const trimmed = name.trim();
      if (!trimmed) return;
      const nextMasters = masterPages.map((m) =>
        m.id === masterId ? { ...m, name: trimmed } : m
      );
      commitProject({ ...project, masterPages: nextMasters });
    },
    [masterPages, project, commitProject]
  );

  const deleteMasterPage = useCallback(
    (masterId: string) => {
      if (masterPages.length <= 1) return;
      const nextMasters = masterPages.filter((m) => m.id !== masterId);
      const nextActiveId =
        activeMasterId === masterId ? nextMasters[0].id : activeMasterId;
      commitProject({
        ...project,
        masterPages: nextMasters,
        activeMasterId: nextActiveId,
        pages: project.pages.map((pg) =>
          pg.masterId === masterId ? { ...pg, masterId: nextMasters[0].id } : pg
        ),
        masterPage: {
          elements: nextMasters[0].elements,
          showOnAllPages: project.masterPage?.showOnAllPages ?? true,
        },
      });
    },
    [masterPages, activeMasterId, project, commitProject]
  );

  const assignMasterToPage = useCallback(
    (pageId: string, masterId: string | null) => {
      commitProject({
        ...project,
        pages: project.pages.map((pg) =>
          pg.id === pageId
            ? masterId === null
              ? { ...pg, hideMaster: true }
              : { ...pg, hideMaster: false, masterId }
            : pg
        ),
      });
    },
    [project, commitProject]
  );

  const applyMasterPreset = useCallback(
    (presetId: string) => {
      const presetEls = buildMasterPresetElements(
        presetId,
        activePage.width,
        activePage.height,
        activePage.margins,
        project.name
      );
      const nextMasters = masterPages.map((m) =>
        m.id === activeMasterId ? { ...m, elements: presetEls } : m
      );
      commitProject({
        ...project,
        masterPages: nextMasters,
        activeMasterId,
        masterPage: {
          elements: nextMasters[0].elements,
          showOnAllPages: true,
        },
      });
      setIsEditingMasterState(true);
      setSelectedElementIds([]);
    },
    [activePage, project, masterPages, activeMasterId, commitProject]
  );

  // Helper to get/update elements on either Active Master Page or Active Page
  const currentElements = isEditingMaster
    ? activeMaster.elements
    : activePage.elements;

  const commitCurrentElements = useCallback(
    (nextElements: PublisherElement[]) => {
      // Text frames grow to hold their paint and their words — a shadow or a WordArt extrusion is
      // not clipped by the box that carries it, and a box never cuts off the last line typed into
      // it. This is where a master page, an added or removed element and a reorder land; a committed
      // `updateElement` / `updateElementsBatch` on an ordinary page runs the same function in its own
      // branch, and so does `commitElementsAndGroups`. It is not one funnel, so a new writer has to
      // ask for it, and `check:text-wiring` is what notices one that does not. Transient writes are
      // previews and skip it on purpose. See utils/textBoxGrowth.
      nextElements = projectTextGeometry(nextElements, currentElements);

      if (isEditingMaster) {
        const nextMasters = masterPages.map((m) =>
          m.id === activeMasterId ? { ...m, elements: nextElements } : m
        );
        commitProject({
          ...project,
          masterPages: nextMasters,
          activeMasterId,
          masterPage: {
            elements: nextMasters[0].elements,
            showOnAllPages: project.masterPage?.showOnAllPages ?? true,
          },
        });
      } else {
        const updatedPage = { ...activePage, elements: nextElements };
        const newPages = project.pages.map((pg, idx) =>
          idx === project.activePageIndex ? updatedPage : pg
        );
        commitProject({ ...project, pages: newPages });
      }
    },
    [isEditingMaster, masterPages, activeMasterId, project, activePage, currentElements, commitProject]
  );

  // Element actions
  const addElement = useCallback(
    (element: PublisherElement) => {
      const maxZ = currentElements.reduce((acc, el) => Math.max(acc, el.zIndex), 0);
      const withZ = { ...element, zIndex: maxZ + 1 };
      commitCurrentElements([...currentElements, withZ]);
      setSelectedElementIds([element.id]);
    },
    [currentElements, commitCurrentElements]
  );

  const addElementsBatch = useCallback(
    (elements: PublisherElement[]) => {
      if (elements.length === 0) return;
      let maxZ = currentElements.reduce((acc, el) => Math.max(acc, el.zIndex), 0);
      const withZ = elements.map((el) => {
        maxZ += 1;
        return { ...el, zIndex: el.zIndex > 0 ? maxZ + el.zIndex - 1 : maxZ };
      });
      commitCurrentElements([...currentElements, ...withZ]);
      setSelectedElementIds(withZ.map((el) => el.id));
    },
    [currentElements, commitCurrentElements]
  );

  /**
   * The one writer that can add pages *and* elements in a single history step. See `importPages` in the type.
   *
   * Three decisions, all of them the difference between an import that feels native and one that feels like a plugin:
   *
   *   · **One `commitProject`.** Every page and every layer goes in at once, so Ctrl+Z is the import and not a layer.
   *   · **The budget is respected, not discovered.** Pages are trimmed to what is left, and the trim is reported by
   *     the count returned rather than by a document that silently grew past its cap.
   *   · **Artboards do not overlap.** Imported pages are laid out to the right of the current paper with the same gap
   *     the artboard itself uses, so a five-page PDF arrives as five sheets in a row rather than five stacked on top
   *     of each other.
   */
  const importPages = useCallback(
    (pages: Page[], options?: { intoCurrentPage?: boolean }) => {
      if (pages.length === 0) return 0;
      const intoCurrent = options?.intoCurrentPage ?? pages.length === 1;

      if (intoCurrent) {
        const sheet = pages[0];
        const offsetX = Math.max(0, Math.round((activePage.width - sheet.width) / 2));
        const offsetY = Math.max(0, Math.round((activePage.height - sheet.height) / 2));
        const inserted = sheet.elements.map((element) => ({
          ...element,
          x: element.x + offsetX,
          y: element.y + offsetY,
        }));
        commitCurrentElements([...currentElements, ...inserted]);
        setSelectedElementIds(inserted.map((element) => element.id));
        return 1;
      }

      const room = Math.max(0, MAX_PAGES - project.pages.length);
      const accepted = pages.slice(0, room);
      if (accepted.length === 0) return 0;

      let nextX = 80;
      project.pages.forEach((pg, idx) => {
        const px = pg.x ?? 80 + idx * (pg.width + ARTBOARD_GAP);
        nextX = Math.max(nextX, px + pg.width + ARTBOARD_GAP);
      });
      const baseY = activePage.y ?? 80;
      const added = accepted.map((sheet, index) => ({
        ...sheet,
        x: nextX + index * (sheet.width + ARTBOARD_GAP),
        y: baseY,
      }));
      commitProject({
        ...project,
        pages: [...project.pages, ...added],
        activePageIndex: project.pages.length + added.length - 1,
      });
      setSelectedElementIds([]);
      return added.length;
    },
    [project, activePage, currentElements, commitCurrentElements, commitProject]
  );

  const replaceCollageGroup = useCallback(
    (nextElements: PublisherElement[], groupId?: string, elementId?: string) => {
      const remaining = currentElements.filter((el) => {
        if (groupId && el.groupId === groupId) return false;
        if (!groupId && elementId && el.id === elementId) return false;
        return true;
      });
      let maxZ = remaining.reduce((acc, el) => Math.max(acc, el.zIndex), 0);
      const withZ = nextElements.map((el, i) => ({
        ...el,
        zIndex: maxZ + (el.zIndex > 0 ? el.zIndex : i + 1),
      }));
      commitCurrentElements([...remaining, ...withZ]);
      setSelectedElementIds(withZ.map((el) => el.id));
    },
    [currentElements, commitCurrentElements]
  );

  const patchCollageMeta = useCallback(
    (
      groupId: string,
      nextMeta: import('../utils/borderArtStyles').CollageMeta,
      memberIds?: string[]
    ) => {
      const memberIdSet = memberIds?.length ? new Set(memberIds) : null;
      const members = memberIdSet
        ? currentElements.filter((el) => memberIdSet.has(el.id))
        : currentElements.filter((el) => el.groupId === groupId);
      if (members.length === 0) return;

      // The collage's own top-left, never the page centre: a restyle must not move it.
      const originX = Math.min(...members.map((el) => el.x));
      const originY = Math.min(...members.map((el) => el.y));
      const baseZ = Math.min(...members.map((el) => el.zIndex));

      const { elements, pageBackdrop } = buildCollageElements({
        meta: nextMeta,
        originX,
        originY,
        pageWidth: activePage.width,
        pageHeight: activePage.height,
        margins: activePage.margins,
        groupId: groupId || undefined,
        groupSlots: true,
      });

      // Reuse the ids and z-order of the elements being replaced. The builder mints new
      // ids, and a new id is a broken reference: undo restores the previous elements, the
      // selection still points at the new ones, and the toolbar silently empties. Keeping
      // the z values also stops the collage creeping up the stack one patch at a time.
      const pool = new Map<string, PublisherElement[]>();
      members.forEach((member) => {
        const key = member.name ?? '';
        const list = pool.get(key) ?? [];
        list.push(member);
        pool.set(key, list);
      });
      const rebuilt = elements.map((el) => {
        const previous = pool.get(el.name ?? '')?.shift();
        return {
          ...el,
          id: previous?.id ?? el.id,
          zIndex: previous?.zIndex ?? baseZ + el.zIndex,
        };
      });
      const replaced = new Set(members.map((el) => el.id));
      const remaining = currentElements.filter((el) => !replaced.has(el.id));

      if (pageBackdrop) applyPageBackdrop(pageBackdrop);
      commitCurrentElements([...remaining, ...rebuilt]);
      // Reselect the rebuilt group, so the toolbar survives its own click.
      setSelectedElementIds(rebuilt.map((el) => el.id));
    },
    [currentElements, activePage, commitCurrentElements, applyPageBackdrop]
  );

  /**
   * Wrap a patch so the element's `themeLinks` records what the colour came from.
   *
   * A role links the field; no role unlinks it. This is the one place element colours pass through, so the rule
   * lives here rather than at each of the twelve call sites — and a caller that passes `{ fillColor }` with no
   * role (a Quick style's own paint, a preset, a template) leaves the field bespoke by default, which is what
   * "the style chose this, the user did not" should mean.
   */
  const withThemeLink = (
    element: PublisherElement | undefined,
    updates: Partial<PublisherElement> & { themeRole?: ThemeRole; themeField?: ThemeField }
  ): Partial<PublisherElement> => {
    const { themeRole, themeField, ...rest } = updates;
    if (!themeField) return rest;
    const links = 'themeLinks' in rest ? (rest as { themeLinks?: unknown }).themeLinks : element?.themeLinks;
    return {
      ...rest,
      themeLinks: themeRole
        ? withLink(links as never, themeField, themeRole)
        : withoutLink(links as never, themeField),
    } as Partial<PublisherElement>;
  };

  const updateElement = useCallback(
    (id: string, rawUpdates: Partial<PublisherElement>, options?: { transient?: boolean }) => {
      // The element is looked up once here: the link needs to know what the map was before this write.
      const target = currentElements.find((el) => el.id === id);
      const updates = withThemeLink(target, rawUpdates as never);
      if (isEditingMaster) {
        if (options?.transient) {
          setProjectState((prev) => ({
            ...prev,
            masterPage: {
              ...(prev.masterPage || { showOnAllPages: true, elements: [] }),
              elements: (prev.masterPage?.elements || []).map((el) =>
                el.id === id ? ({ ...el, ...updates } as PublisherElement) : el
              ),
            },
          }));
          return;
        }
        const updated = currentElements.map((el) =>
          el.id === id ? ({ ...el, ...updates } as PublisherElement) : el
        );
        commitCurrentElements(updated);
        return;
      }

      if (options?.transient) {
        setProjectState((prev) => {
          const targetPageIdx = prev.pages.findIndex((pg) =>
            pg.elements.some((el) => el.id === id)
          );
          if (targetPageIdx === -1) return prev;
          const newPages = prev.pages.map((pg, idx) =>
            idx === targetPageIdx
              ? {
                  ...pg,
                  elements: pg.elements.map((el) =>
                    el.id === id ? ({ ...el, ...updates } as PublisherElement) : el
                  ),
                }
              : pg
          );
          return { ...prev, pages: newPages, activePageIndex: targetPageIdx };
        });
        return;
      }

      const targetPageIdx = project.pages.findIndex((pg) =>
        pg.elements.some((el) => el.id === id)
      );
      if (targetPageIdx === -1) return;

      // A committed write makes room for the paint and the words it brought, as it does on a master page
      // (`commitCurrentElements`). This branch used to commit straight to the project and skip that, so
      // choosing Neon on an ordinary page left the glow cut off by its own box. A transient write, above,
      // is a preview in the middle of a gesture and stays cheap, so it does not grow the box. A commit is
      // compared with the state the preview already wrote, so a caller that previews paint or words
      // carries its own fit into every write, as the WordArt rail does (`wordArtConfigPatch`).
      // `check:text-wiring` holds all of this.
      const newPages = project.pages.map((pg, idx) =>
        idx === targetPageIdx
          ? {
              ...pg,
              elements: projectTextGeometry(
                pg.elements.map((el) =>
                  el.id === id ? ({ ...el, ...updates } as PublisherElement) : el
                ),
                pg.elements
              ),
            }
          : pg
      );
      commitProject({ ...project, pages: newPages, activePageIndex: targetPageIdx });
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [isEditingMaster, currentElements, commitCurrentElements, project, commitProject]
  );

  const updateElementsBatch = useCallback(
    (
      updatesById: Record<string, Partial<PublisherElement>>,
      options?: { transient?: boolean }
    ) => {
      const ids = Object.keys(updatesById);
      if (ids.length === 0) return;

      if (isEditingMaster) {
        if (options?.transient) {
          setProjectState((prev) => ({
            ...prev,
            masterPage: {
              ...(prev.masterPage || { showOnAllPages: true, elements: [] }),
              elements: (prev.masterPage?.elements || []).map((el) =>
                updatesById[el.id] ? ({ ...el, ...updatesById[el.id] } as PublisherElement) : el
              ),
            },
          }));
          return;
        }
        const updated = currentElements.map((el) =>
          updatesById[el.id] ? ({ ...el, ...updatesById[el.id] } as PublisherElement) : el
        );
        commitCurrentElements(updated);
        return;
      }

      if (options?.transient) {
        setProjectState((prev) => {
          const targetPageIdx = prev.pages.findIndex((pg) =>
            pg.elements.some((el) => Boolean(updatesById[el.id]))
          );
          if (targetPageIdx === -1) return prev;
          const newPages = prev.pages.map((pg, idx) =>
            idx === targetPageIdx
              ? {
                  ...pg,
                  elements: pg.elements.map((el) =>
                    updatesById[el.id]
                      ? ({ ...el, ...updatesById[el.id] } as PublisherElement)
                      : el
                  ),
                }
              : pg
          );
          return { ...prev, pages: newPages, activePageIndex: targetPageIdx };
        });
        return;
      }

      const targetPageIdx = project.pages.findIndex((pg) =>
        pg.elements.some((el) => Boolean(updatesById[el.id]))
      );
      if (targetPageIdx === -1) return;

      // Room for the paint and the words, as in `updateElement` above.
      const newPages = project.pages.map((pg, idx) =>
        idx === targetPageIdx
          ? {
              ...pg,
              elements: projectTextGeometry(
                pg.elements.map((el) =>
                  updatesById[el.id] ? ({ ...el, ...updatesById[el.id] } as PublisherElement) : el
                ),
                pg.elements
              ),
            }
          : pg
      );
      commitProject({ ...project, pages: newPages, activePageIndex: targetPageIdx });
    },
    [isEditingMaster, currentElements, commitCurrentElements, project, commitProject]
  );

  const swapPictureContents = useCallback(
    (idA: string, idB: string) => {
      const pair = currentElements.filter(
        (el): el is ImageElement => (el.id === idA || el.id === idB) && el.type === 'image'
      );
      // The bar hides the button in these cases, but the action must hold on its own: a stale render, a
      // keyboard path or a later caller can reach it without the bar having been shown.
      if (!canSwapPictures(pair)) return;
      const [a, b] = pair.sort((left, right) => (left.id === idA ? -1 : 1));
      const [patchA, patchB] = swapPicturePatches(a, b);
      updateElementsBatch({ ...patchA, ...patchB });
    },
    [currentElements, updateElementsBatch]
  );

  const updateSelectedElements = useCallback(
    (updates: Partial<PublisherElement>) => {
      if (selectedElementIds.length === 0) return;
      const updated = currentElements.map((el) =>
        selectedElementIds.includes(el.id) ? ({ ...el, ...updates } as PublisherElement) : el
      );
      commitCurrentElements(updated);
    },
    [currentElements, selectedElementIds, commitCurrentElements]
  );

  const deleteSelectedElements = useCallback(() => {
    if (selectedElementIds.length === 0) return;
    const updated = currentElements.filter((el) => !selectedElementIds.includes(el.id));
    commitCurrentElements(updated);
    setSelectedElementIds([]);
  }, [currentElements, selectedElementIds, commitCurrentElements]);

  const duplicateSelectedElements = useCallback(() => {
    if (selectedElementIds.length === 0) return;
    const duplicated: PublisherElement[] = [];
    const newIds: string[] = [];
    const groupMap = new Map<string, string>();

    currentElements.forEach((el) => {
      if (selectedElementIds.includes(el.id)) {
        const newId = `el-${Date.now()}-${Math.random().toString(36).substr(2, 5)}`;
        newIds.push(newId);
        let nextGroupId = el.groupId;
        if (el.groupId) {
          if (!groupMap.has(el.groupId)) {
            groupMap.set(el.groupId, `grp-${Date.now()}-${Math.random().toString(36).substr(2, 4)}`);
          }
          nextGroupId = groupMap.get(el.groupId);
        }
        duplicated.push({
          ...el,
          id: newId,
          groupId: nextGroupId,
          x: el.x + 20,
          y: el.y + 20,
          zIndex: el.zIndex + 1,
        });
      }
    });

    commitCurrentElements([...currentElements, ...freshCollageIds(duplicated)]);
    setSelectedElementIds(newIds);
  }, [currentElements, selectedElementIds, commitCurrentElements]);

  const copySelectedElements = useCallback(() => {
    if (selectedElementIds.length === 0) return;
    const toCopy = currentElements.filter((el) => selectedElementIds.includes(el.id));
    setCopiedElements(JSON.parse(JSON.stringify(toCopy)));
  }, [currentElements, selectedElementIds]);

  const pasteElements = useCallback(() => {
    if (copiedElements.length === 0) return;
    const maxZ = currentElements.reduce((acc, el) => Math.max(acc, el.zIndex), 0);
    const pasted: PublisherElement[] = [];
    const newIds: string[] = [];

    copiedElements.forEach((el, idx) => {
      const newId = `el-${Date.now()}-${Math.random().toString(36).substr(2, 5)}`;
      newIds.push(newId);
      pasted.push({
        ...el,
        id: newId,
        x: el.x + 24,
        y: el.y + 24,
        zIndex: maxZ + idx + 1,
      });
    });

    commitCurrentElements([...currentElements, ...freshCollageIds(pasted)]);
    setSelectedElementIds(newIds);
  }, [copiedElements, currentElements, commitCurrentElements]);

  const toggleElementLock = useCallback(
    (id: string) => {
      const target = currentElements.find((el) => el.id === id);
      if (!target) return;
      updateElement(id, { locked: !target.locked });
    },
    [currentElements, updateElement]
  );

  const toggleElementVisibility = useCallback(
    (id: string) => {
      const target = currentElements.find((el) => el.id === id);
      if (!target) return;
      updateElement(id, { visible: target.visible === false ? true : false });
    },
    [currentElements, updateElement]
  );

  const setElementsVisibility = useCallback(
    (ids: string[], visible: boolean) => {
      if (ids.length === 0) return;
      const idSet = new Set(ids);
      commitCurrentElements(
        currentElements.map((el) => (idSet.has(el.id) ? { ...el, visible } : el))
      );
    },
    [currentElements, commitCurrentElements]
  );

  const setElementsLocked = useCallback(
    (ids: string[], locked: boolean) => {
      if (ids.length === 0) return;
      const idSet = new Set(ids);
      commitCurrentElements(
        currentElements.map((el) => (idSet.has(el.id) ? { ...el, locked } : el))
      );
    },
    [currentElements, commitCurrentElements]
  );

  const renameElement = useCallback(
    (id: string, name: string) => {
      const trimmed = name.trim();
      if (!trimmed) return;
      updateElement(id, { name: trimmed });
    },
    [updateElement]
  );

  const reorderElementLayer = useCallback(
    (draggedId: string, targetId: string) => {
      if (draggedId === targetId) return;
      // Sort top-to-bottom (descending zIndex) matching Layers panel display
      const desc = [...currentElements].sort((a, b) => b.zIndex - a.zIndex);
      const fromIdx = desc.findIndex((el) => el.id === draggedId);
      const toIdx = desc.findIndex((el) => el.id === targetId);
      if (fromIdx === -1 || toIdx === -1) return;

      const [moved] = desc.splice(fromIdx, 1);
      desc.splice(toIdx, 0, moved);

      const total = desc.length;
      const zMap = new Map<string, number>();
      desc.forEach((el, idx) => zMap.set(el.id, total - idx));

      commitCurrentElements(
        currentElements.map((el) => ({
          ...el,
          zIndex: zMap.get(el.id) ?? el.zIndex,
        }))
      );
    },
    [currentElements, commitCurrentElements]
  );

  const selectElement = useCallback(
    (id: string, multiSelect = false) => {
      const target = currentElements.find((el) => el.id === id);
      const groupIds =
        target?.groupId
          ? currentElements.filter((el) => el.groupId === target.groupId).map((el) => el.id)
          : [id];

      setSelectedElementIds((prev) => {
        if (multiSelect) {
          const isAlreadySelected = prev.includes(id);
          if (isAlreadySelected) {
            return prev.filter((item) => !groupIds.includes(item));
          }
          return Array.from(new Set([...prev, ...groupIds]));
        }
        return groupIds;
      });
    },
    [currentElements]
  );

  const selectElements = useCallback(
    (ids: string[], additive = false) => {
      if (ids.length === 0) {
        if (!additive) setSelectedElementIds([]);
        return;
      }
      const groupSet = new Set<string>();
      ids.forEach((id) => {
        groupSet.add(id);
        const target = currentElements.find((el) => el.id === id);
        if (target?.groupId) {
          currentElements
            .filter((el) => el.groupId === target.groupId)
            .forEach((el) => groupSet.add(el.id));
        }
      });
      const expanded = Array.from(groupSet);
      setSelectedElementIds((prev) =>
        additive ? Array.from(new Set([...prev, ...expanded])) : expanded
      );
    },
    [currentElements]
  );

  /**
   * Element writes that also touch group metadata land here, so a folder and its membership are one
   * undo step. Same page/master branch as `commitCurrentElements`, plus the folder list.
   */
  const commitElementsAndGroups = useCallback(
    (nextElements: PublisherElement[], nextGroups: ElementGroupDef[]) => {
      nextElements = projectTextGeometry(nextElements, currentElements);
      if (isEditingMaster) {
        const nextMasters = masterPages.map((m) =>
          m.id === activeMasterId ? { ...m, elements: nextElements } : m
        );
        commitProject({
          ...project,
          masterPages: nextMasters,
          activeMasterId,
          elementGroups: nextGroups,
          masterPage: {
            elements: nextMasters[0].elements,
            showOnAllPages: project.masterPage?.showOnAllPages ?? true,
          },
        });
      } else {
        const newPages = project.pages.map((pg, idx) =>
          idx === project.activePageIndex ? { ...activePage, elements: nextElements } : pg
        );
        commitProject({ ...project, pages: newPages, elementGroups: nextGroups });
      }
    },
    [isEditingMaster, masterPages, activeMasterId, project, activePage, currentElements, commitProject]
  );

  /**
   * Insert a pre-grouped set of layers as one undo step.
   *
   * The stacking order is the array's own order: a lockup is authored back to front, so the sun rays
   * are behind the ribbon without the caller having to invent z-indexes. `commitElementsAndGroups`
   * writes the elements and the folder together — one `commitProject`, one history entry — and it is
   * the same funnel `groupSelected` uses, so a lockup folder behaves exactly like one made by hand.
   */
  const insertElementGroup = useCallback(
    (elements: PublisherElement[], group: { id: string; name: string; color?: string }) => {
      if (elements.length === 0) return;
      const baseZ = currentElements.reduce((acc, el) => Math.max(acc, el.zIndex), 0);
      const withZ = elements.map((el, index) => ({ ...el, zIndex: baseZ + 1 + index }));
      const groups = project.elementGroups ?? [];
      const nextGroups = groups.some((existing) => existing.id === group.id)
        ? groups.map((existing) =>
            existing.id === group.id
              ? { ...existing, name: group.name, color: group.color ?? existing.color }
              : existing
          )
        : [
            ...groups,
            {
              id: group.id,
              name: group.name,
              color: group.color ?? nextGroupColor(groups),
            },
          ];
      commitElementsAndGroups([...currentElements, ...withZ], nextGroups);
      setSelectedElementIds(withZ.map((el) => el.id));
    },
    [currentElements, project.elementGroups, commitElementsAndGroups]
  );

  const addElementsToGroup = useCallback(
    (elementIds: string[], groupId?: string) => {
      if (elementIds.length === 0) return;
      // A drag must not tear a group in half: any element that already belongs to a folder brings
      // the rest of that folder with it.
      const ids = new Set(elementIds);
      elementIds.forEach((id) => {
        const element = currentElements.find((el) => el.id === id);
        if (element?.groupId) {
          currentElements
            .filter((el) => el.groupId === element.groupId)
            .forEach((el) => ids.add(el.id));
        }
      });

      const groups = project.elementGroups ?? [];
      const targetGroupId =
        groupId ?? `grp-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      const nextElements = currentElements.map((el) =>
        ids.has(el.id) ? { ...el, groupId: targetGroupId } : el
      );
      const nextGroups = groups.some((group) => group.id === targetGroupId)
        ? groups
        : [
            ...groups,
            {
              id: targetGroupId,
              name: nextGroupName(groups),
              color: nextGroupColor(groups),
            },
          ];
      commitElementsAndGroups(nextElements, nextGroups);
    },
    [currentElements, project.elementGroups, commitElementsAndGroups]
  );

  const groupSelected = useCallback(() => {
    if (selectedElementIds.length < 2) return;
    addElementsToGroup(selectedElementIds);
  }, [selectedElementIds, addElementsToGroup]);

  const setGroupMeta = useCallback(
    (groupId: string, patch: { name?: string; color?: string }) => {
      const groups = project.elementGroups ?? [];
      const nextGroups = groups.some((group) => group.id === groupId)
        ? groups.map((group) => (group.id === groupId ? { ...group, ...patch } : group))
        : [
            ...groups,
            {
              id: groupId,
              name: patch.name ?? 'Group',
              color: patch.color ?? DEFAULT_GROUP_COLOR,
            },
          ];
      commitProject({ ...project, elementGroups: nextGroups });
    },
    [project, commitProject]
  );

  const ungroupSelected = useCallback(() => {
    if (selectedElementIds.length === 0) return;
    const selectedGroupIds = new Set(
      currentElements
        .filter((el) => selectedElementIds.includes(el.id) && el.groupId)
        .map((el) => el.groupId as string)
    );
    const updated = currentElements.map((el) =>
      selectedElementIds.includes(el.id) || (el.groupId && selectedGroupIds.has(el.groupId))
        ? { ...el, groupId: undefined }
        : el
    );
    // A folder with no members is not a folder — drop its name and colour with it.
    const stillUsed = new Set(updated.map((el) => el.groupId).filter(Boolean) as string[]);
    const nextGroups = (project.elementGroups ?? []).filter((group) => stillUsed.has(group.id));
    commitElementsAndGroups(updated, nextGroups);
  }, [currentElements, selectedElementIds, project.elementGroups, commitElementsAndGroups]);

  const selectAll = useCallback(() => {
    setSelectedElementIds(currentElements.map((el) => el.id));
  }, [currentElements]);

  const clearSelection = useCallback(() => {
    setSelectedElementIds([]);
  }, []);

  // Arrange / Z-Order
  const bringToFront = useCallback(() => {
    if (selectedElementIds.length === 0) return;
    const maxZ = currentElements.reduce((acc, el) => Math.max(acc, el.zIndex), 0);
    const updated = currentElements.map((el) =>
      selectedElementIds.includes(el.id) ? { ...el, zIndex: maxZ + 1 } : el
    );
    commitCurrentElements(updated);
  }, [currentElements, selectedElementIds, commitCurrentElements]);

  const sendToBack = useCallback(() => {
    if (selectedElementIds.length === 0) return;
    const minZ = currentElements.reduce((acc, el) => Math.min(acc, el.zIndex), 0);
    const updated = currentElements.map((el) =>
      selectedElementIds.includes(el.id) ? { ...el, zIndex: Math.max(0, minZ - 1) } : el
    );
    commitCurrentElements(updated);
  }, [currentElements, selectedElementIds, commitCurrentElements]);

  const bringForward = useCallback(() => {
    if (selectedElementIds.length === 0) return;
    const updated = currentElements.map((el) =>
      selectedElementIds.includes(el.id) ? { ...el, zIndex: el.zIndex + 1 } : el
    );
    commitCurrentElements(updated);
  }, [currentElements, selectedElementIds, commitCurrentElements]);

  const sendBackward = useCallback(() => {
    if (selectedElementIds.length === 0) return;
    const updated = currentElements.map((el) =>
      selectedElementIds.includes(el.id) ? { ...el, zIndex: Math.max(0, el.zIndex - 1) } : el
    );
    commitCurrentElements(updated);
  }, [currentElements, selectedElementIds, commitCurrentElements]);

  // Alignment
  const alignSelected = useCallback(
    (alignment: 'left' | 'center' | 'right' | 'top' | 'middle' | 'bottom') => {
      if (selectedElementIds.length === 0) return;

      const selected = activePage.elements.filter((el) => selectedElementIds.includes(el.id));
      if (selected.length === 0) return;

      // If single element selected, align relative to page margins or page bounds!
      if (selected.length === 1) {
        const el = selected[0];
        let newX = el.x;
        let newY = el.y;

        if (alignment === 'left') newX = activePage.margins.left;
        else if (alignment === 'center') newX = (activePage.width - el.width) / 2;
        else if (alignment === 'right') newX = activePage.width - activePage.margins.right - el.width;
        else if (alignment === 'top') newY = activePage.margins.top;
        else if (alignment === 'middle') newY = (activePage.height - el.height) / 2;
        else if (alignment === 'bottom') newY = activePage.height - activePage.margins.bottom - el.height;

        updateElement(el.id, { x: newX, y: newY });
        return;
      }

      // If multiple elements selected, align relative to their bounding box
      const minX = Math.min(...selected.map((el) => el.x));
      const maxX = Math.max(...selected.map((el) => el.x + el.width));
      const minY = Math.min(...selected.map((el) => el.y));
      const maxY = Math.max(...selected.map((el) => el.y + el.height));
      const centerX = (minX + maxX) / 2;
      const centerY = (minY + maxY) / 2;

      const updated = activePage.elements.map((el) => {
        if (!selectedElementIds.includes(el.id)) return el;
        if (alignment === 'left') return { ...el, x: minX };
        if (alignment === 'center') return { ...el, x: centerX - el.width / 2 };
        if (alignment === 'right') return { ...el, x: maxX - el.width };
        if (alignment === 'top') return { ...el, y: minY };
        if (alignment === 'middle') return { ...el, y: centerY - el.height / 2 };
        if (alignment === 'bottom') return { ...el, y: maxY - el.height };
        return el;
      });

      const newPages = project.pages.map((pg, idx) =>
        idx === project.activePageIndex ? { ...pg, elements: updated } : pg
      );
      commitProject({ ...project, pages: newPages });
    },
    [project, activePage, selectedElementIds, commitProject, updateElement]
  );

  const distributeSelected = useCallback(
    (axis: 'horizontal' | 'vertical') => {
      const selected = activePage.elements.filter((el) => selectedElementIds.includes(el.id));
      if (selected.length < 3) return;

      if (axis === 'horizontal') {
        const sorted = [...selected].sort((a, b) => a.x - b.x);
        const minX = sorted[0].x;
        const last = sorted[sorted.length - 1];
        const maxX = last.x + last.width;
        const totalElementsWidth = sorted.reduce((sum, el) => sum + el.width, 0);
        const gap = (maxX - minX - totalElementsWidth) / (sorted.length - 1);

        let currentX = minX;
        const idToX: Record<string, number> = {};
        sorted.forEach((el) => {
          idToX[el.id] = currentX;
          currentX += el.width + gap;
        });

        const updated = activePage.elements.map((el) =>
          idToX[el.id] !== undefined ? { ...el, x: idToX[el.id] } : el
        );
        const newPages = project.pages.map((pg, idx) =>
          idx === project.activePageIndex ? { ...pg, elements: updated } : pg
        );
        commitProject({ ...project, pages: newPages });
      } else {
        const sorted = [...selected].sort((a, b) => a.y - b.y);
        const minY = sorted[0].y;
        const last = sorted[sorted.length - 1];
        const maxY = last.y + last.height;
        const totalElementsHeight = sorted.reduce((sum, el) => sum + el.height, 0);
        const gap = (maxY - minY - totalElementsHeight) / (sorted.length - 1);

        let currentY = minY;
        const idToY: Record<string, number> = {};
        sorted.forEach((el) => {
          idToY[el.id] = currentY;
          currentY += el.height + gap;
        });

        const updated = activePage.elements.map((el) =>
          idToY[el.id] !== undefined ? { ...el, y: idToY[el.id] } : el
        );
        const newPages = project.pages.map((pg, idx) =>
          idx === project.activePageIndex ? { ...pg, elements: updated } : pg
        );
        commitProject({ ...project, pages: newPages });
      }
    },
    [project, activePage, selectedElementIds, commitProject]
  );

  // Quick factory helpers
  const addTextBox = useCallback(
    (options?: Partial<TextElement>) => {
      const defaultText: TextElement = {
        id: `txt-${Date.now()}`,
        type: 'text',
        x: activePage.margins.left + 50,
        y: activePage.margins.top + 50,
        width: 320,
        height: 120,
        rotation: 0,
        zIndex: 10,
        text: 'Click here and enter your publication text. Customize font, size, columns and styles from the ribbon above.',
        fontFamily: 'Segoe UI',
        fontSize: 16,
        fontWeight: 'normal',
        fontStyle: 'normal',
        textDecoration: 'none',
        color: '#1e293b',
        textAlign: 'left',
        verticalAlign: 'top',
        columns: 1,
        columnGap: 12,
        lineHeight: 1.4,
        padding: 8,
        // Text behaves like type: no clipped words, ever. The box grows to hold what is typed
        // (utils/textBoxGrowth) rather than shrinking the words to fit a frame nobody sized.
        autoSizeText: true,
        ...options,
      };
      if (options?.width == null) {
        const laid = layoutText({ ...defaultText, autoFit: 'none' });
        const maxLineWidth = laid.lines.reduce(
          (max, line) => Math.max(max, line.runs.reduce((sum, run) => sum + run.width, 0)),
          0
        );
        if (maxLineWidth > 0) {
          defaultText.width = Math.min(
            defaultText.width,
            Math.max(48, Math.ceil(maxLineWidth + laid.padding * 2 + 4))
          );
        }
      }
      if (options?.height == null) {
        defaultText.height = textBoxContentHeight(defaultText);
      }
      addElement(defaultText);
    },
    [activePage, addElement]
  );

  const activeScheme = COLOR_SCHEMES.find((s) => s.id === project.colorScheme) || COLOR_SCHEMES[0];


  const addShape = useCallback(
    (shapeType: ShapeType, options?: Partial<ShapeElement>) => {
      const defaultShape: ShapeElement = {
        id: `shp-${Date.now()}`,
        type: 'shape',
        shapeType,
        x: activePage.margins.left + 60,
        y: activePage.margins.top + 60,
        width: 160,
        height: 120,
        rotation: 0,
        zIndex: 5,
        fillColor: activeScheme.primary,
        strokeColor: activeScheme.dark,
        strokeWidth: 2,
        cornerRadius: shapeType === 'rounded-rect' ? 12 : 0,
        ...options,
      };
      addElement(defaultShape);
    },
    [activePage, activeScheme, addElement]
  );

  const addImage = useCallback(
    (src: string, options?: Partial<ImageElement>) => {
      const defaultImg: ImageElement = {
        id: `img-${Date.now()}`,
        type: 'image',
        src,
        x: activePage.margins.left + 40,
        y: activePage.margins.top + 40,
        width: 260,
        height: 180,
        rotation: 0,
        zIndex: 8,
        aspectRatioLocked: true,
        borderColor: '#cbd5e1',
        // Clip art, logos and photos arrive without a frame; a border is only
        // drawn once the user asks for one in Format → Border.
        borderWidth: 0,
        maskShape: 'none',
        // Inserted art is not a filled placeholder: no Detach button, no inherited crop.
        isPlaceholder: false,
        ...options,
      };
      addElement(defaultImg);
    },
    [activePage, addElement]
  );

  /** Insert the render as a normal picture: unlocked, movable, resizable — a card or a banner, not a ground. */
  const insertBackdropAsImage = useCallback(
    (spec: { src: string; name: string; width: number; height: number }) => {
      const width = Math.max(60, Math.round(spec.width));
      const height = Math.max(60, Math.round(spec.height));
      addImage(spec.src, {
        name: spec.name,
        width,
        height,
        x: Math.round((activePage.width - width) / 2),
        y: Math.round((activePage.height - height) / 2),
        objectFit: 'cover',
        borderWidth: 0,
        isPageBackdrop: false,
      });
    },
    [addImage, activePage]
  );

  const addPicturePlaceholder = useCallback(
    (options?: Partial<ImageElement>) => {
      const placeholderImg: ImageElement = {
        id: `ph-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        type: 'image',
        name: 'Picture Placeholder',
        src: '',
        x: activePage.margins.left + 40,
        y: activePage.margins.top + 40,
        width: 240,
        height: 180,
        rotation: 0,
        zIndex: 8,
        objectFit: 'cover',
        aspectRatioLocked: true,
        borderRadius: 8,
        maskShape: 'none',
        isPlaceholder: true,
        ...options,
      };
      addElement(placeholderImg);
    },
    [activePage, addElement]
  );

  const fillPlaceholderFromImageElement = useCallback(
    (sourceId: string, targetPlaceholderId: string) => {
      const sourceEl = currentElements.find(
        (el): el is ImageElement => el.id === sourceId && el.type === 'image'
      );
      const targetEl = currentElements.find(
        (el): el is ImageElement => el.id === targetPlaceholderId && el.type === 'image'
      );
      if (!sourceEl || !targetEl || !sourceEl.src || sourceEl.id === targetEl.id) return;

      const nextName =
        !targetEl.name || targetEl.name === 'Picture Placeholder'
          ? sourceEl.name || targetEl.name
          : targetEl.name;

      const updated = currentElements
        .filter((el) => el.id !== sourceId)
        .map((el) =>
          el.id === targetPlaceholderId
            ? ({
                ...el,
                src: sourceEl.src,
                name: nextName,
                // Once a real picture is placed, later template polishing must not treat it as
                // an empty slot and replace the user's chosen image with stock artwork.
                isPlaceholder: false,
              } as PublisherElement)
            : el
        );

      commitCurrentElements(updated);
      setSelectedElementIds([targetPlaceholderId]);
    },
    [currentElements, commitCurrentElements]
  );

  const detachImageFromPlaceholder = useCallback(
    (elementId: string) => {
      const targetEl = currentElements.find(
        (el): el is ImageElement => el.id === elementId && el.type === 'image'
      );
      if (!targetEl || !targetEl.src) return;

      const maxZ = currentElements.reduce((m, e) => Math.max(m, e.zIndex), 0);
      const detachedId = `img-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      const detachedEl: ImageElement = {
        ...targetEl,
        id: detachedId,
        name: targetEl.name && targetEl.name !== 'Picture Placeholder' ? targetEl.name : 'Detached Image',
        x: Math.min(activePage.width - 60, targetEl.x + 24),
        y: Math.min(activePage.height - 60, targetEl.y + 24),
        zIndex: maxZ + 1,
        borderArt: 'none',
        borderWidth: 0,
        // A detached picture is a picture, not a plate: the placeholder's rounded corners and its
        // crop are exactly what a person had to clear by hand after detaching.
        borderRadius: 0,
        maskShape: 'none',
        objectFit: 'contain',
        imageScale: 1,
        imageRotation: 0,
        panX: 0,
        panY: 0,
        isPlaceholder: false,
      };

      const updated = currentElements.map((el) =>
        el.id === elementId
          ? ({
              ...el,
              src: '',
              originalSrc: undefined,
              bgRemoved: false,
              name: 'Picture Placeholder',
              isPlaceholder: true,
            } as PublisherElement)
          : el
      );

      commitCurrentElements([...updated, detachedEl]);
      setSelectedElementIds([detachedId]);
    },
    [currentElements, activePage, commitCurrentElements]
  );

  const addTable = useCallback(
    (rows: number, cols: number, options?: Partial<TableElement>) => {
      const data: string[][] = [];
      for (let r = 0; r < rows; r++) {
        const row: string[] = [];
        for (let c = 0; c < cols; c++) {
          row.push(r === 0 ? `Header ${c + 1}` : `Data ${r},${c + 1}`);
        }
        data.push(row);
      }
      const defaultTable: TableElement = {
        id: `tbl-${Date.now()}`,
        type: 'table',
        x: activePage.margins.left + 30,
        y: activePage.margins.top + 30,
        width: 420,
        height: rows * 36,
        rotation: 0,
        zIndex: 9,
        rows,
        cols,
        data,
        themeId: 'indigo-office',
        headerBg: activeScheme.primary,
        headerColor: '#ffffff',
        cellBg: '#ffffff',
        altRowBg: activeScheme.light,
        cellColor: '#1e293b',
        borderColor: activeScheme.secondary,
        borderWidth: 1,
        bandedRows: true,
        showHeaderRow: true,
        // A new table is themed by default: its header and its alternating rows follow the scheme, so a scheme
        // switch recolours them. The border is left bespoke — a frame that moves with the palette is rarely wanted.
        // A caller that passes its own colours (`options`) gets those instead, and stays linked to the same roles.
        themeLinks: { headerBg: 'primary', altRowBg: 'light' },
        ...options,
      };
      addElement(defaultTable);
    },
    [activePage, activeScheme, addElement]
  );

  const addAccent = useCallback(
    (accentType: AccentElement['accentType'], options?: Partial<AccentElement>) => {
      const defaultAccent: AccentElement = {
        id: `acc-${Date.now()}`,
        type: 'accent',
        accentType,
        x: activePage.margins.left + 40,
        y: activePage.margins.top + 80,
        width: accentType === 'coupon' ? 320 : 400,
        height: accentType === 'coupon' ? 180 : 100,
        rotation: 0,
        zIndex: 10,
        title: accentType === 'coupon' ? 'SPECIAL SAVINGS COUPON' : 'PULL QUOTE HIGHLIGHT',
        subtitle: accentType === 'coupon' ? 'Save 25% on your next order' : '— Publication Editor',
        text: 'This is an authentic MS Publisher style accent building block for highlights, coupons and mastheads.',
        badgeText: 'LIMITED EDITION',
        accentColor: activeScheme.primary,
        ...options,
      };
      addElement(defaultAccent);
    },
    [activePage, activeScheme, addElement]
  );

  const addLine = useCallback(
    (options?: Partial<LineElement>) => {
      const defaultLine: LineElement = {
        id: `line-${Date.now()}`,
        type: 'line',
        x: activePage.margins.left + 50,
        y: activePage.margins.top + 100,
        width: 300,
        height: 2,
        rotation: 0,
        zIndex: 6,
        strokeColor: activeScheme.primary,
        strokeWidth: 2,
        strokeDash: 'solid',
        ...options,
      };
      addElement(defaultLine);
    },
    [activePage, activeScheme, addElement]
  );

  const addQRCode = useCallback(
    (value = 'https://example.com', options?: Partial<QRElement>) => {
      const defaultQR: QRElement = {
        id: `qr-${Date.now()}`,
        type: 'qr',
        name: 'QR Code',
        x: activePage.margins.left + 60,
        y: activePage.margins.top + 60,
        width: 140,
        height: 140,
        rotation: 0,
        zIndex: 10,
        value,
        fgColor: '#0f172a',
        bgColor: '#ffffff',
        ...options,
      };
      addElement(defaultQR);
    },
    [activePage, addElement]
  );

  const addPageNumberToken = useCallback(() => {
    addTextBox({
      name: 'Page Number',
      text: 'Page {{PageNumber}} of {{TotalPages}}',
      x: activePage.width / 2 - 80,
      y: activePage.height - activePage.margins.bottom - 30,
      width: 160,
      height: 30,
      fontSize: 11,
      color: '#64748b',
      textAlign: 'center',
      fontWeight: '600',
    });
  }, [activePage, addTextBox]);

  // Merge 2+ selected shapes (Union, Combine, Subtract, Intersect)
  const mergeSelectedShapes = useCallback(
    async (op: 'union' | 'combine' | 'subtract' | 'intersect') => {
      const shapes = currentElements.filter(
        (el): el is ShapeElement =>
          selectedElementIds.includes(el.id) && el.type === 'shape'
      );
      if (shapes.length < 2) return;

      const minX = Math.min(...shapes.map((s) => s.x));
      const minY = Math.min(...shapes.map((s) => s.y));
      const maxX = Math.max(...shapes.map((s) => s.x + s.width));
      const maxY = Math.max(...shapes.map((s) => s.y + s.height));

      const base = shapes[0];
      const mergedParts = shapes.flatMap((s) =>
        s.shapeType === 'merged' && (s.mergedPath || s.mergedParts)
          ? s.mergedPath
            ? [
                {
                  d: s.mergedPath,
                  x: s.x - minX,
                  y: s.y - minY,
                  width: s.width,
                  height: s.height,
                  rotation: s.rotation || 0,
                  // the path is stored in the frame it was generated for
                  scaleX: s.width / (s.mergedBaseWidth || s.width || 1),
                  scaleY: s.height / (s.mergedBaseHeight || s.height || 1),
                },
              ]
            : (s.mergedParts || []).map((p) => ({
                ...p,
                x: p.x + (s.x - minX),
                y: p.y + (s.y - minY),
              }))
          : [buildMergedPartFromShape(s, minX, minY)]
      );

      // Load the boolean engine only when a user invokes a shape merge.
      const { mergeShapeGeometry } = await import('../utils/shapeBoolean');
      // One real path: true union / subtract / intersect instead of a mask.
      const mergedPath = mergeShapeGeometry(mergedParts, op) ?? undefined;

      const mergedShape: ShapeElement = {
        id: `shp-merged-${Date.now()}`,
        type: 'shape',
        name: `Merged (${op})`,
        shapeType: 'merged',
        x: Math.round(minX),
        y: Math.round(minY),
        width: Math.max(20, Math.round(maxX - minX)),
        height: Math.max(20, Math.round(maxY - minY)),
        rotation: 0,
        zIndex: Math.max(...shapes.map((s) => s.zIndex)),
        fillColor: base.fillColor,
        fillType: base.fillType,
        gradientColor2: base.gradientColor2,
        gradientAngle: base.gradientAngle,
        strokeColor: base.strokeColor,
        strokeWidth: base.strokeWidth,
        strokeDash: base.strokeDash,
        shadow: base.shadow,
        glow: base.glow,
        glowColor: base.glowColor,
        glowSize: base.glowSize,
        mergeOp: op,
        mergedPath,
        mergedBaseWidth: mergedPath ? Math.max(20, Math.round(maxX - minX)) : undefined,
        mergedBaseHeight: mergedPath ? Math.max(20, Math.round(maxY - minY)) : undefined,
        mergedParts,
      };

      const remaining = currentElements.filter(
        (el) => !shapes.some((s) => s.id === el.id)
      );
      commitCurrentElements([...remaining, mergedShape]);
      setSelectedElementIds([mergedShape.id]);
    },
    [currentElements, selectedElementIds, commitCurrentElements]
  );

  // Clip the selected content to a shape's boundary (image or shape content)
  const clipToShape = useCallback(() => {
    const selected = currentElements.filter((el) => selectedElementIds.includes(el.id));
    const shapes = selected.filter((el): el is ShapeElement => el.type === 'shape');
    if (shapes.length === 0) return;

    // The bottom-most selected shape is the frame; everything else is content.
    const frame = shapes[0];
    const content = selected.filter((el) => el.id !== frame.id);
    if (content.length === 0) return;

    const updates: Record<string, Partial<PublisherElement>> = {};
    const frameUnrotated = shapeOutlineRings({ ...frame, rotation: 0 });
    const frameLocalPath = ringsToPath(frameUnrotated, frame.x, frame.y);
    const framePageRings = shapeOutlineRings(frame);

    for (const el of content) {
      if (el.type === 'image') {
        // The image adopts the frame: same box, same angle, clipped to it.
        updates[el.id] = {
          x: frame.x,
          y: frame.y,
          width: frame.width,
          height: frame.height,
          rotation: frame.rotation || 0,
          clipPathD: frameLocalPath,
          clipBaseWidth: frame.width,
          clipBaseHeight: frame.height,
          maskShape: 'none',
          zIndex: (frame.zIndex || 0) + 0.5,
        };
      } else if (el.type === 'shape') {
        // Shapes keep their place; the frame is expressed in their local space.
        updates[el.id] = {
          clipPathD: pageRingsToLocal(framePageRings, el),
          clipBaseWidth: el.width,
          clipBaseHeight: el.height,
        };
      }
    }

    if (Object.keys(updates).length > 0) updateElementsBatch(updates);
  }, [currentElements, selectedElementIds, updateElementsBatch]);

  // Auto-connect 2+ selected elements (or update existing connector style without duplicating)
  const autoConnectSelectedShapes = useCallback(
    (style: 'straight' | 'elbow' | 'curved' = 'elbow') => {
      const selected = currentElements.filter(
        (el) => selectedElementIds.includes(el.id) && el.type !== 'connector'
      );
      if (selected.length < 2) return;

      // Sort left-to-right / top-to-bottom for natural diagram flow
      const ordered = [...selected].sort((a, b) =>
        Math.abs(a.x - b.x) > 40 ? a.x - b.x : a.y - b.y
      );

      let nextElements = [...currentElements];
      let maxZ = nextElements.reduce((acc, el) => Math.max(acc, el.zIndex), 0);
      const newConnectors: ConnectorElement[] = [];

      for (let i = 0; i < ordered.length - 1; i++) {
        const fromEl = ordered[i];
        const toEl = ordered[i + 1];

        const existingIdx = nextElements.findIndex(
          (el) =>
            el.type === 'connector' &&
            ((el.fromId === fromEl.id && el.toId === toEl.id) ||
              (el.fromId === toEl.id && el.toId === fromEl.id))
        );

        if (existingIdx !== -1) {
          const existing = nextElements[existingIdx] as ConnectorElement;
          nextElements[existingIdx] = {
            ...existing,
            connectorStyle: style,
          };
        } else {
          maxZ += 1;
          newConnectors.push({
            id: `conn-${Date.now()}-${i}`,
            type: 'connector',
            name: `Connector ${i + 1}`,
            fromId: fromEl.id,
            toId: toEl.id,
            connectorStyle: style,
            x: 0,
            y: 0,
            width: 10,
            height: 10,
            rotation: 0,
            zIndex: maxZ,
            strokeColor: activeScheme.primary,
            strokeWidth: 2.5,
            strokeDash: 'solid',
            arrowEnd: true,
          });
        }
      }

      commitCurrentElements([...nextElements, ...newConnectors]);
    },
    [currentElements, selectedElementIds, activeScheme, commitCurrentElements]
  );

  const disconnectSelectedShapes = useCallback(() => {
    if (selectedElementIds.length < 2) return;
    const idSet = new Set(selectedElementIds);
    const updated = currentElements.filter(
      (el) => !(el.type === 'connector' && idSet.has(el.fromId) && idSet.has(el.toId))
    );
    if (updated.length !== currentElements.length) {
      commitCurrentElements(updated);
    }
  }, [currentElements, selectedElementIds, commitCurrentElements]);

  // Spawn a connected next-step diagram node from the currently selected element
  const addConnectedDiagramStep = useCallback(
    (style: 'straight' | 'elbow' | 'curved' = 'elbow') => {
      if (selectedElementIds.length !== 1) return;
      const source = currentElements.find((el) => el.id === selectedElementIds[0]);
      if (!source || source.type === 'connector') return;

      const maxZ = currentElements.reduce((acc, el) => Math.max(acc, el.zIndex), 0);
      const nextShape: ShapeElement = {
        id: `shp-${Date.now()}`,
        type: 'shape',
        name: 'Diagram Step',
        shapeType: source.type === 'shape' ? source.shapeType : 'rounded-rect',
        x: Math.round(source.x + source.width + 70),
        y: Math.round(source.y),
        width: source.width,
        height: source.height,
        rotation: 0,
        zIndex: maxZ + 1,
        fillColor: source.type === 'shape' ? source.fillColor : activeScheme.primary,
        strokeColor: source.type === 'shape' ? source.strokeColor : activeScheme.dark,
        strokeWidth: 2,
        cornerRadius: 12,
        label: 'Next Step',
        labelColor: '#ffffff',
      };

      const connector: ConnectorElement = {
        id: `conn-${Date.now()}`,
        type: 'connector',
        name: 'Diagram Connector',
        fromId: source.id,
        toId: nextShape.id,
        connectorStyle: style,
        x: 0,
        y: 0,
        width: 10,
        height: 10,
        rotation: 0,
        zIndex: maxZ + 2,
        strokeColor: activeScheme.primary,
        strokeWidth: 2.5,
        strokeDash: 'solid',
        arrowEnd: true,
      };

      commitCurrentElements([...currentElements, nextShape, connector]);
      setSelectedElementIds([nextShape.id]);
    },
    [selectedElementIds, currentElements, activeScheme, commitCurrentElements]
  );

  // Zoom
  const setZoom = useCallback((newZoom: number) => {
    setZoomState(Math.min(3.0, Math.max(0.2, newZoom)));
  }, []);

  const zoomIn = useCallback(() => {
    setZoomState((z) => Math.min(3.0, Number((z + 0.1).toFixed(2))));
  }, []);

  const zoomOut = useCallback(() => {
    setZoomState((z) => Math.max(0.2, Number((z - 0.1).toFixed(2))));
  }, []);

  const zoom100 = useCallback(() => {
    setZoomState(1.0);
    setPan({ x: 0, y: 0 });
  }, []);

  /**
   * Centre the active paper in the canvas, off-centre by half of whatever a floating panel covers.
   * One `scrollIntoView` for the middle, then one scroll of the difference — the paper has no idea
   * what a panel is, and this does not teach it.
   */
  const centreActivePage = useCallback(
    (insets: Insets) => {
      const pageId = activePage.id;
      requestAnimationFrame(() => {
        const viewport = document.querySelector('[data-canvas-viewport]');
        const paper = viewport?.querySelector(`[data-canvas-page-id="${pageId}"]`);
        if (!viewport || !paper) return;
        paper.scrollIntoView({ block: 'center', inline: 'center' });
        // Insets are measured in visual pixels; `scrollBy` takes layout pixels.
        const scale = liveUiScale();
        const nudgeX = (insets.right - insets.left) / 2 / scale;
        const nudgeY = (insets.bottom - insets.top) / 2 / scale;
        if (nudgeX || nudgeY) {
          requestAnimationFrame(() => viewport.scrollBy({ left: nudgeX, top: nudgeY }));
        }
      });
    },
    [activePage.id]
  );

  const zoomFit = useCallback(() => {
    // The free part of the canvas: the viewport minus any floating panel covering it. The same
    // measurement the zoom menu ticks against and the canvas fits into, so all three agree.
    const { insets, usable } = measureUsableViewport();
    const el = document.querySelector('[data-canvas-viewport]') as HTMLElement | null;

    // No canvas mounted yet (first paint): fall back to window arithmetic. The padding is the same
    // 72 × 96 the fit has always kept for the rulers, the page shadow and the zoom toolbar.
    const containerW = usable ? usable.right - usable.left : el?.clientWidth || window.innerWidth - 380;
    const containerH = usable ? usable.bottom - usable.top : el?.clientHeight || window.innerHeight - 240;
    const fitScale = usable
      ? fitScaleFor(activePage, usable)
      : Math.min(
          (containerW - FIT_PAD.x) / activePage.width,
          (containerH - FIT_PAD.y) / activePage.height,
          FIT_CAP
        );
    // A page without a measurable size produced NaN here, and a NaN zoom draws nothing.
    const safeScale = Number.isFinite(fitScale) ? fitScale : 1;
    setZoomState(Number(Math.min(3.0, Math.max(0.2, safeScale)).toFixed(2)));
    setPan({ x: 0, y: 0 });

    // A fit into the *free* area has to land off the viewport's centre by half the panel, or the
    // smaller paper still ends up underneath it. Only when something is covering the canvas, so the
    // ordinary fit is untouched.
    if (insets.left || insets.right || insets.top || insets.bottom) centreActivePage(insets);
  }, [activePage, centreActivePage]);

  const zoomFill = useCallback(() => {
    const { insets, usable } = measureUsableViewport();
    const el = document.querySelector('[data-canvas-viewport]') as HTMLElement | null;
    const cover = usable
      ? fillScaleFor(activePage, usable)
      : Math.max(
          (el?.clientWidth || window.innerWidth - 380) / activePage.width,
          (el?.clientHeight || window.innerHeight - 240) / activePage.height
        );
    const safeScale = Number.isFinite(cover) ? cover : 1;
    setZoomState(Number(Math.min(3.0, Math.max(0.2, safeScale)).toFixed(2)));
    setPan({ x: 0, y: 0 });
    centreActivePage(insets);
  }, [activePage, centreActivePage]);

  const handleResetWorkspace = useCallback(async () => {
    restoreAbandonedRef.current = true;
    await clearWorkspaceStorage({ resetCaches: true });
    const freshTabs = defaultWorkspace();
    tabHistoriesRef.current = {};
    setWorkspaceTabs(freshTabs);
    setActiveTabId(freshTabs[0].id);
    setProjectState(freshTabs[0].project);
    setHistoryPast([]);
    setHistoryFuture([]);
    setIsRestoring(false);
  }, []);

  // Hold the editor back until the real document is in memory, so nobody sees
  // (or exports) the default template while IndexedDB is still answering.
  if (isRestoring) {
    return <WorkspaceRestoreSplash onReset={handleResetWorkspace} />;
  }

  return (
    <PublisherContext.Provider
      value={{
        project,
        activePage,
        selectedElementIds,
        zoom,
        pan,
        studioPanelRequest,
        requestStudioPanel,
        clearStudioPanelRequest,
        theme,
        view,
        homeSection,
        setHomeSection,
        isBackstageOpen,
        backstageSection,
        setBackstageSection,
        isMailMergeOpen,
        isWordArtModalOpen,
        isBuildingBlocksModalOpen,
        isAIImageModalOpen,
        isBackdropStudioOpen,
        isCollageModalOpen,
        isTarpapelModalOpen,
        editingCollageState,
        isBrandBoardModalOpen,
        isBrandKitModalOpen,
        brandKits,
        activeBrandKit,
        rulerVisible,
        guidesVisible,
        gridVisible,
        snapToGuides,
        snapToGrid,
        canUndo: historyPast.length > 0,
        canRedo: historyFuture.length > 0,
        isEditingMaster,
        hasClipboard: copiedElements.length > 0,
        viewMode,
        toolMode,
        isLeftPanelOpen,
        isRightPanelOpen,
        rightPanelTab,
        isPagePreviewOpen,
        setIsPagePreviewOpen,
        isLayersPanelOpen,
        isLayersPanelCollapsed,

        setViewMode,
        setToolMode,
        setIsLeftPanelOpen,
        setIsRightPanelOpen,
        setRightPanelTab,
        setIsLayersPanelOpen,
        setIsLayersPanelCollapsed,
        closeWorkspacePanels,
        applyDesignRecommendation: (recommendedPage: Page) => {
          const updatedPages = project.pages.map((pg, idx) =>
            idx === project.activePageIndex
              ? {
                  ...pg,
                  elements: JSON.parse(JSON.stringify(recommendedPage.elements)),
                  backgroundColor: recommendedPage.backgroundColor,
                  backgroundGradient: recommendedPage.backgroundGradient,
                  backgroundPattern: recommendedPage.backgroundPattern,
                }
              : pg
          );
          commitProject({ ...project, pages: updatedPages });
          setSelectedElementIds([]);
        },
        setIsEditingMaster,
        toggleMasterPageVisibility,
        masterPages,
        activeMasterId,
        getMasterElementsForPage,
        addMasterPage,
        selectMasterPage,
        renameMasterPage,
        deleteMasterPage,
        assignMasterToPage,
        applyMasterPreset,
        reorderPage,
        renamePage,
        addBookletSpread,
        padToBookletMultiple,
        setTheme,
        toggleTheme,
        setView,
        openHome,
        openEditor,
        hasActiveDocument,
        setIsBackstageOpen,
        openBackstage,
        setIsMailMergeOpen,
        setIsWordArtModalOpen,
        setIsBuildingBlocksModalOpen,
        setIsAIImageModalOpen,
        setIsBackdropStudioOpen,
        setIsCollageModalOpen,
        setIsTarpapelModalOpen,
        openCollageEditor,
        replaceCollageGroup,
        patchCollageMeta,
        collageControlSection,
        openCollageControl,
        closeCollageControl,
        textControlSection,
        openTextControl,
        colourControl,
        openColourControl,
        closeColourControl,
        dismissColourControl,
        closeTextControl,
        setIsBrandBoardModalOpen,
        setIsBrandKitModalOpen,
        saveBrandKit,
        deleteBrandKit,
        applyBrandKit,
        saveSavedStyle,
        deleteSavedStyle,
        applySavedStyle,
        formatPainterStyle,
        startFormatPainter,
        clearFormatPainter,
        applyFormatPainter: (targetElementId: string) => {
          if (!formatPainterStyle) return false;
          const target = activePage.elements.find((el) => el.id === targetElementId);
          if (!target) {
            setFormatPainterStyle(null);
            return false;
          }
          const patch = savedStylePatch(formatPainterStyle, target);
          setFormatPainterStyle(null);
          if (!patch || Object.keys(patch).length === 0) return false;
          const updatedPages = project.pages.map((pg, idx) =>
            idx === project.activePageIndex
              ? {
                  ...pg,
                  elements: pg.elements.map((el) =>
                    el.id === targetElementId ? ({ ...el, ...patch } as PublisherElement) : el
                  ),
                }
              : pg
          );
          commitProject({ ...project, pages: updatedPages });
          return true;
        },
        applyDesignStyle,
        setRulerVisible,
        setGuidesVisible,
        setGridVisible,
        setSnapToGuides,
        setSnapToGrid,

        undo,
        redo,

        workspaceTabs,
        activeTabId,
        switchWorkspaceTab,
        createNewTab,
        closeWorkspaceTab,
        renameWorkspaceTab,
        duplicateWorkspaceTab,
        moveWorkspaceTab,
        setWorkspaceTabColor,
        setWorkspaceTabProvider,
        promptSeed,
        setPromptSeed,
        aiRestyleRequest,
        requestAIRestyle,
        clearAIRestyleRequest,
        lastImportedImage,
        setLastImportedImage,
        importImageFile,
        setProject,
        setActivePageIndex,
        addPage,
        insertPageAfter,
        duplicatePageById,
        canAddPage: budget.canAddPage,
        pageLimitReason: budget.blockedBy,
        duplicateActivePage,
        deleteActivePage,
        deletePageById,
        generateBrandBoardSizes,
        setPageSize,
        setPageOrientation,
        updatePagePosition,
        setPageMargins,
        setPageBackgroundColor,
        setPageBackgroundGradient,
        applyPageFill,
        setPageBackgroundPattern,
        applyPageBackdrop,
        applyImageBackdrop,
        insertBackdropAsImage,
        liveBackdropPreview,
        setLiveBackdropPreview,
        setColorScheme,
        setFontScheme,
        applyTypographyUniversally,
        loadTemplate,

        addGuide,
        removeGuide,
        moveGuide,
        clearGuides,

        addElement,
        addElementsBatch,
        insertElementGroup,
        importPages,
        updateElement,
        updateElementsBatch,
        beginInteraction,
        endInteraction,
        cancelInteraction,
        swapPictureContents,
        updateSelectedElements,
        deleteSelectedElements,
        duplicateSelectedElements,
        copySelectedElements,
        pasteElements,
        toggleElementLock,
        toggleElementVisibility,
        setElementsVisibility,
        setElementsLocked,
        renameElement,
        reorderElementLayer,
        selectElement,
        selectElements,
        selectAll,
        clearSelection,
        bringForward,
        sendBackward,
        bringToFront,
        sendToBack,
        alignSelected,
        distributeSelected,
        groupSelected,
        ungroupSelected,
        elementGroups: project.elementGroups ?? [],
        addElementsToGroup,
        setGroupMeta,
        mergeSelectedShapes,
        autoConnectSelectedShapes,
        disconnectSelectedShapes,
        addConnectedDiagramStep,

        addTextBox,
    clipToShape,
        addShape,
        addImage,
        addPicturePlaceholder,
        fillPlaceholderFromImageElement,
        detachImageFromPlaceholder,
        addTable,
        addAccent,
        addLine,
        addQRCode,
        addPageNumberToken,

        setZoom,
        setPan,
        zoomIn,
        zoomOut,
        zoomFit,
        zoom100,
        zoomFill,
        tarpapelOverlayVisible,
        setTarpapelOverlayVisible,
        printSettings,
        setPrintSettings,
        matchPageToTarpapelRatio: () => {
          const m = computeTarpapelMetrics(activePage, printSettings);
          const targetRatio = m.totalPosterWIn / Math.max(0.1, m.totalPosterHIn);
          const baseW = activePage.width;
          const nextH = Math.max(200, Math.round(baseW / targetRatio));
          const updatedPages = project.pages.map((pg, idx) =>
            idx === project.activePageIndex
              ? {
                  ...pg,
                  width: baseW,
                  height: nextH,
                  orientation: (baseW > nextH ? 'landscape' : 'portrait') as 'portrait' | 'landscape',
                  elements: reflowElementsForSize(
                    pg.elements,
                    pg.width,
                    pg.height,
                    baseW,
                    nextH,
                    pg.margins
                  ),
                }
              : pg
          );
          commitProject({ ...project, pages: updatedPages });
        },
      }}
    >
      {children}
    </PublisherContext.Provider>
  );
};

export const usePublisher = () => {
  const context = useContext(PublisherContext);
  if (!context) {
    throw new Error('usePublisher must be used within a PublisherProvider');
  }
  return context;
};
