import { StateCreator } from "zustand";
import type { InspectorClipboard, ProblemSeverity } from "@utils";
import type { StoryComment } from "@models";
import type { StoryExport } from "./user-data-slice";
import type { AppLocale } from "../../i18n/locale";
import type { SystemAppearance } from "../../color-mode";

export type SidebarView = "explorer" | "assets" | "settings" | "export";

export type AssetsPane = "images" | "sounds";

export type PanelTab = "run" | "problems";

export type InspectorTab = "content" | "paths" | "actions" | "properties";

export type RunPane = "variables" | "style" | "script";

export type SaveStatus = "saving" | "saved" | "failed";

export type SettingsField =
  | "icon"
  | "theme"
  | "customCss"
  | "script"
  | "typewriter"
  | "rememberProgress"
  | "meaningModel"
  | "language";

export interface LayoutState {
  /** `null` collapses the sidebar to the activity bar. */
  sidebarView: SidebarView | null;
  sidebarWidth: number;
  /** Share of the Explorer's list height given to the Variables pane, 0–1. */
  variablesFraction: number;
  /** Share of the Assets view's list height given to the Sounds pane, 0–1. */
  soundsFraction: number;
  inspectorWidth: number;
  inspectorTab: InspectorTab;
  inspectorClipboard: InspectorClipboard | null;
  /** The paths, actions and choices just pasted, outlined until the next click. */
  pastedIds: string[];
  panelOpen: boolean;
  panelHeight: number;
  panelTab: PanelTab;
  problemFilter: Record<ProblemSeverity, boolean>;
  collapsedProblemGroups: string[];
  runPoppedOut: boolean;
  /** The Run tab's side pane; `null` hides it. Shared by the docked tab and the pop-out. */
  runPane: RunPane | null;
  runPaneWidth: number;
  /** Incremented on every Run request; the run session restarts when it changes. */
  runRequest: number;
  /** Pending focus request; the Run pane clears it on mount. */
  runPaneFocus: RunPane | null;
  /** Pending focus request for Story settings. */
  settingsFocus: SettingsField | null;
  /** Pending request to open the Explorer's Variables pane. */
  explorerFocus: "variables" | null;
  /** Pending request to open one of the Assets view's panes. */
  assetsFocus: AssetsPane | null;
  /** A never-saved story's export settings, for the load they were made in (`loadCount`). */
  unsavedExport: (StoryExport & { loadCount: number }) | null;
  settingsOpen: boolean;
  licensesOpen: boolean;
  aboutOpen: boolean;
  paletteOpen: boolean;
  moveToPortalOpen: boolean;
  /** Shown in the editor's error snackbar until dismissed or timed out. */
  errorMessage: string | null;
  /** What the last undo or redo changed, when it's out of sight. */
  undoMessage: { text: string } | null;
  /** The title in the notice covering the app while a large story opens; null hides it. */
  openingTitle: string | null;
  /** Autosave's progress, shown in the status bar; null while autosave isn't writing to a file. */
  saveStatus: SaveStatus | null;
  savingFile: boolean;
  exporting: "loadingModel" | "writing" | null;
  /** A comment just added, open for editing; it joins the story when its first edit ends. */
  commentDraft: StoryComment | null;
  editingCommentId: string | null;
  /** Hide comments on the canvas and minimap; not persisted. */
  commentsHidden: boolean;
  locale: AppLocale;
  /** Development builds only: show the pseudo-locale instead of the Language setting's. */
  pseudoLocale: boolean;
  /** The system's preferred languages, from the main process; the Language setting's System follows them. */
  systemLanguages: readonly string[];
  /** What the OS's appearance asks for, kept by `App`; the Color mode setting's System follows it. */
  systemAppearance: SystemAppearance;
}

export const initialLayoutState: LayoutState = {
  sidebarView: "explorer",
  sidebarWidth: 280,
  variablesFraction: 1 / 3,
  soundsFraction: 1 / 4,
  inspectorWidth: 420,
  inspectorTab: "content",
  inspectorClipboard: null,
  pastedIds: [],
  panelOpen: false,
  panelHeight: 260,
  panelTab: "run",
  problemFilter: { error: true, warning: true },
  collapsedProblemGroups: [],
  runPoppedOut: false,
  runPane: "variables",
  runPaneWidth: 280,
  runRequest: 0,
  runPaneFocus: null,
  settingsFocus: null,
  explorerFocus: null,
  assetsFocus: null,
  unsavedExport: null,
  settingsOpen: false,
  licensesOpen: false,
  aboutOpen: false,
  paletteOpen: false,
  moveToPortalOpen: false,
  errorMessage: null,
  undoMessage: null,
  openingTitle: null,
  saveStatus: null,
  savingFile: false,
  exporting: null,
  commentDraft: null,
  editingCommentId: null,
  commentsHidden: false,
  locale: "en-US",
  pseudoLocale: false,
  systemLanguages: [],
  systemAppearance: { dark: true, highContrast: false },
};

export interface LayoutSlice {
  layout: LayoutState;
  setLayout: (update: Partial<LayoutState>) => void;
  toggleSidebarView: (view: SidebarView) => void;
  toggleRunPane: (pane: RunPane) => void;
  requestRun: () => void;
  editRunPane: (pane: "style" | "script") => void;
}

export const isRunVisible = ({ runPoppedOut, panelOpen, panelTab }: LayoutState): boolean =>
  runPoppedOut || (panelOpen && panelTab === "run");

export const createLayoutSlice: StateCreator<LayoutSlice> = (
  set,
): LayoutSlice => ({
  layout: initialLayoutState,

  setLayout: (update) => {
    set((state) => ({
      layout: {
        ...state.layout,
        ...update,
      },
    }));
  },

  toggleSidebarView: (view) => {
    set((state) => ({
      layout: {
        ...state.layout,
        sidebarView: state.layout.sidebarView === view ? null : view,
      },
    }));
  },

  toggleRunPane: (pane) => {
    set((state) => ({
      layout: {
        ...state.layout,
        runPane: state.layout.runPane === pane ? null : pane,
      },
    }));
  },

  requestRun: () => {
    set(({ layout }) => ({
      layout: {
        ...layout,
        ...(!layout.runPoppedOut &&
          (isRunVisible(layout)
            ? { runPoppedOut: true, panelOpen: false }
            : { panelOpen: true, panelTab: "run" })),
        runRequest: layout.runRequest + 1,
      },
    }));
  },

  editRunPane: (pane) => {
    set(({ layout }) => ({
      layout: {
        ...layout,
        ...(layout.runPoppedOut ? {} : { panelOpen: true, panelTab: "run" }),
        runPane: pane,
        runPaneFocus: pane,
      },
    }));
  },
});
