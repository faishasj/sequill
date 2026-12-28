import { t } from "@i18n";
import { useStore } from "@store";
import { addRecentFile, storyFileName } from "@utils";

/** Read current user data at call time; opening and saving can finish after other changes. */
export const addStoryToRecent = (filePath: string, title: unknown) => {
  const { userData, setUserData } = useStore.getState();
  const recentFiles = addRecentFile(userData.recentFiles, filePath, title, new Date().toISOString());
  const updated = { ...userData, recentFiles };
  setUserData(updated);
  void window.menuAPI.saveUserData(updated);
};

/**
 * Persist an accepted web import before marking it saved. Add it to Recent even if opening is
 * superseded. On failure open unsaved and report the error.
 */
export const keepOpenedStory = (filePath: string, title: string | undefined, open: (filePath: string | null) => void) => {
  const keep = window.menuAPI.keepOpenedStory;
  const { recentFiles } = useStore.getState().userData;
  if (!keep || recentFiles.some((file) => file.filePath === filePath)) {
    open(filePath);
    return;
  }
  void keep(filePath).then((error) => {
    if (!error) addStoryToRecent(filePath, title);
    open(error ? null : filePath);
    if (!error) return;
    useStore.getState().setLayout({
      errorMessage: t("editor.autosaveFailed", { file: (typeof title === "string" && title.trim()) || storyFileName(filePath), reason: error }),
    });
  });
};
