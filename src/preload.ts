import { contextBridge, ipcRenderer, IpcRendererEvent } from "electron";
import { UserData } from "./store/slices/user-data-slice";
import type { ColorMode, UiScale } from "./color-mode";
import type { ExportFiles, ExportFormat } from "./export-files";
import type { ImageFile } from "./image-files";
import type { SoundFileRead } from "./sound-files";
import type { DocsPage } from "./docs-links";
import type { ThirdPartyLicense } from "./third-party-licenses";
import type { AppLink } from "./app-links";
import type { AppLocale } from "./i18n/locale";
import type { CrashNotice, ReportSource } from "./crash-reports";
import type { StoryFileRead } from "./story-files";

type SaveResult = { filePath: string } | { error: string } | null;

const listeners = {
  menuAPI: new Map<string, () => void>(),
};

const registerListener = (channel: string, callback: () => void) => {
  const key = `${channel}:${callback.toString()}`;
  listeners.menuAPI.set(key, callback);
  ipcRenderer.on(channel, callback);

  return () => {
    const listener = listeners.menuAPI.get(key);
    if (listener) {
      ipcRenderer.off(channel, listener);
      listeners.menuAPI.delete(key);
    }
  };
};

type OnFilePicked = (name: string, size: number) => void;

const invokePicker = async <T, Picked extends unknown[]>(
  channel: string,
  pickedChannel: string,
  onPicked?: (...picked: Picked) => void,
  ...args: unknown[]
): Promise<T> => {
  const listener = (_event: IpcRendererEvent, ...picked: Picked) => onPicked?.(...picked);
  ipcRenderer.on(pickedChannel, listener);
  try {
    return await ipcRenderer.invoke(channel, ...args);
  } finally {
    ipcRenderer.off(pickedChannel, listener);
  }
};

contextBridge.exposeInMainWorld("menuAPI", {
  fetchUserData: async (
    fileName: string,
  ): Promise<[UserData | null, boolean]> => {
    const [buf, success] = await ipcRenderer.invoke(
      "fetch-user-data",
      fileName,
    );
    const data = buf ? (JSON.parse(buf.toString()) as UserData) : null;
    return [data, success];
  },

  saveUserData: async (data: UserData): Promise<boolean> => {
    const buf = new TextEncoder().encode(JSON.stringify(data));
    const success = await ipcRenderer.invoke("save-user-data", buf);
    return success;
  },

  saveStory: (storyJson: string, filePath?: string, onPicked?: () => void): Promise<SaveResult> =>
    invokePicker("save-story", "save-path-picked", onPicked, storyJson, filePath),

  saveStoryAs: (storyJson: string, onPicked?: () => void): Promise<SaveResult> =>
    invokePicker("save-story-as", "save-path-picked", onPicked, storyJson),

  autosaveStory: async (storyJson: string, filePath: string): Promise<string | null> => {
    return await ipcRenderer.invoke("autosave-story", storyJson, filePath);
  },

  autosaveStoryOnClose: (storyJson: string, filePath: string): string | null => {
    return ipcRenderer.sendSync("autosave-story-on-close", storyJson, filePath);
  },

  readRecovery: async (): Promise<string | null> => {
    return await ipcRenderer.invoke("read-recovery");
  },

  writeRecovery: async (json: string): Promise<string | null> => {
    return await ipcRenderer.invoke("write-recovery", json);
  },

  clearRecovery: async (): Promise<void> => {
    await ipcRenderer.invoke("clear-recovery");
  },

  openStory: (onPicked?: OnFilePicked): Promise<StoryFileRead | null> =>
    invokePicker("open-story", "story-file-picked", onPicked),

  openStoryByPath: async (filePath: string): Promise<StoryFileRead> => {
    return await ipcRenderer.invoke("open-story-by-path", filePath);
  },

  onNew: (callback: () => void) => {
    return registerListener("menu-action-new", callback);
  },

  onOpen: (callback: () => void) => {
    return registerListener("menu-action-open", callback);
  },

  onOpenFile: (callback: () => void) => {
    return registerListener("menu-action-open-file", callback);
  },

  takeFileToOpen: async (): Promise<{ filePath: string; request: number } | null> => {
    return await ipcRenderer.invoke("take-file-to-open");
  },

  giveBackFileToOpen: (filePath: string, request: number) => {
    ipcRenderer.send("give-back-file-to-open", filePath, request);
  },

  isSameFile: async (a: string, b: string): Promise<boolean> => {
    return await ipcRenderer.invoke("is-same-file", a, b);
  },

  onSave: (callback: () => void) => {
    return registerListener("menu-action-save", callback);
  },

  onSaveAs: (callback: () => void) => {
    return registerListener("menu-action-save-as", callback);
  },

  onUndo: (callback: () => void) => {
    return registerListener("menu-action-undo", callback);
  },

  onRedo: (callback: () => void) => {
    return registerListener("menu-action-redo", callback);
  },

  onOpenSettings: (callback: () => void) => {
    return registerListener("menu-action-settings", callback);
  },

  onOpenLicenses: (callback: () => void) => {
    return registerListener("menu-action-licenses", callback);
  },

  onAbout: (callback: () => void) => {
    return registerListener("menu-action-about", callback);
  },

  getVersion: async (): Promise<string> => {
    return await ipcRenderer.invoke("get-version");
  },

  logError: (error: { message: string; stack?: string }) => {
    ipcRenderer.send("log-error", error);
  },

  getCrashNotice: (): Promise<CrashNotice | null> => ipcRenderer.invoke("get-crash-notice"),

  dismissCrashNotice: () => {
    ipcRenderer.send("dismiss-crash-notice");
  },

  reportProblem: (source?: ReportSource) => {
    ipcRenderer.send("report-problem", source);
  },

  showCrashReports: () => {
    ipcRenderer.send("show-crash-reports");
  },

  showAppMenu: (x: number, y: number) => {
    ipcRenderer.send("show-app-menu", x, y);
  },
  openLink: (link: AppLink) => {
    ipcRenderer.send("open-link", link);
  },

  onOpenExample: (callback: (themeId: string) => void) => {
    const handler = (_event: IpcRendererEvent, themeId: string) =>
      callback(themeId);
    ipcRenderer.on("menu-open-example", handler);
    return () => ipcRenderer.off("menu-open-example", handler);
  },

  selectImageFile: async (): Promise<ImageFile | null> => {
    return await ipcRenderer.invoke("select-image-file");
  },

  selectSoundFile: (onPicked?: OnFilePicked): Promise<SoundFileRead | null> =>
    invokePicker("select-sound-file", "sound-file-picked", onPicked),

  exportStory: (
    files: ExportFiles,
    title: string,
    format: ExportFormat,
    lastPath?: string,
  ): Promise<SaveResult> =>
    ipcRenderer.invoke("export-story", files, title, format, lastPath),

  revealFile: (filePath: string): Promise<boolean> => ipcRenderer.invoke("reveal-file", filePath),

  openDocs: (page: DocsPage): void => ipcRenderer.send("open-docs", page),

  readMeaningModel: (id: string): Promise<Uint8Array | null> => ipcRenderer.invoke("read-meaning-model", id),

  readThirdPartyLicenses: (): Promise<ThirdPartyLicense[]> => ipcRenderer.invoke("read-third-party-licenses"),

  openChromiumLicenses: (): Promise<boolean> => ipcRenderer.invoke("open-chromium-licenses"),

  updateUndoLabel: (action: string) => {
    ipcRenderer.send("update-menu-undo", action);
  },

  updateRedoLabel: (action: string) => {
    ipcRenderer.send("update-menu-redo", action);
  },

  setColorMode: (colorMode: ColorMode) =>
    ipcRenderer.send("set-color-mode", colorMode),

  setUiScale: (uiScale: UiScale) => ipcRenderer.send("set-ui-scale", uiScale),

  getLanguageInfo: (): Promise<{ locale: AppLocale; systemLanguages: string[] }> =>
    ipcRenderer.invoke("get-language-info"),

  setLocale: (locale: AppLocale) => ipcRenderer.send("set-locale", locale),

  editorDrawn: () => ipcRenderer.send("editor-drawn"),
});
