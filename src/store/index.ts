import { create } from "zustand";
import { createHistorySlice, HistorySlice } from "./slices/history-slice";
import { createStorySlice, StorySlice } from "./slices/story-slice";
import { createUserDataSlice, UserDataSlice } from "./slices/user-data-slice";
import { createLayoutSlice, LayoutSlice } from "./slices/layout-slice";

export type RootState = UserDataSlice & HistorySlice & StorySlice & LayoutSlice;

export const useStore = create<RootState>()((...a) => ({
  ...createUserDataSlice(...a),
  ...createHistorySlice(...a),
  ...createStorySlice(...a),
  ...createLayoutSlice(...a),
}));

export { HistorySlice, StorySlice, LayoutSlice };
export type {
  ColorMode,
  ColorModeSetting,
  ImagePosition,
  LanguageSetting,
  PathDrop,
  RecentFile,
  StoryExport,
  UiScale,
  UserData,
} from "./slices/user-data-slice";
export { IMAGE_POSITIONS, normalizeUserData, PATH_DROPS } from "./slices/user-data-slice";
export type {
  InspectorTab,
  LayoutState,
  PanelTab,
  RunPane,
  SaveStatus,
  SettingsField,
  SidebarView,
} from "./slices/layout-slice";

export { isRunVisible } from "./slices/layout-slice";

export * from "./selectors";
