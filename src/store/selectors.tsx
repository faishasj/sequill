import { RootState, StoryExport } from "@store";
import { ExportFormat } from "../export-files";
import { resolveColorMode } from "../color-mode";

export const selectUserData = (state: RootState) => state.userData;
export const selectColorMode = (state: RootState) =>
  resolveColorMode(state.userData.colorMode, state.layout.systemAppearance);
export const selectUiScale = (state: RootState) => state.userData.uiScale;
export const selectLanguage = (state: RootState) => state.userData.language;
export const selectImagePosition = (state: RootState) => state.userData.imagePosition;
export const selectPathDrop = (state: RootState) => state.userData.pathDrop;
export const selectNewNodeDefaults = (state: RootState) => state.userData.newNodes;
/** Include locale in text-producing selectors so they recompute on language changes. */
export const selectLocale = (state: RootState) => state.layout.locale;
export const selectSystemLanguages = (state: RootState) => state.layout.systemLanguages;
export const selectLayout = (state: RootState) => state.layout;
export const selectSetLayout = (state: RootState) => state.setLayout;
export const selectToggleSidebarView = (state: RootState) =>
  state.toggleSidebarView;
export const selectToggleRunPane = (state: RootState) => state.toggleRunPane;
export const selectRequestRun = (state: RootState) => state.requestRun;
export const selectEditRunPane = (state: RootState) => state.editRunPane;
export const selectFilePath = (state: RootState) => state.filePath;

/** One object per format, so a story without its own settings selects the same one each time. */
const DEFAULT_STORY_EXPORTS: Record<ExportFormat, StoryExport> = {
  html: { format: "html" },
  zip: { format: "zip" },
};

/** Saved stories use per-file settings; unsaved stories use this load's layout settings. */
export const selectStoryExport = (state: RootState): StoryExport => {
  const fallback = DEFAULT_STORY_EXPORTS[state.userData.exportFormat];
  if (state.filePath) return state.userData.storyExports?.[state.filePath] ?? fallback;
  const unsaved = state.layout.unsavedExport;
  return unsaved && unsaved.loadCount === state.loadCount ? unsaved : fallback;
};
