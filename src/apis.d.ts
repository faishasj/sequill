import { ColorMode, UiScale, UserData } from "./store/slices/user-data-slice";
import { ExportFiles, ExportFormat } from "./export-files";
import { SoundFileRead } from "./sound-files";
import type { DocsPage } from "./docs-links";
import type { ThirdPartyLicense } from "./third-party-licenses";
import type { AppLink } from "./app-links";
import type { AppLocale } from "./i18n/locale";
import type { CrashNotice, ReportSource } from "./crash-reports";
import type { StoryFileRead } from "./story-files";

export {};

/** Null when the save dialog is cancelled. */
type SaveResult = { filePath: string } | { error: string } | null;

/** `size` is in bytes. */
type OnFilePicked = (name: string, size: number) => void;

declare global {
  interface Window {
    menuAPI: {
      fetchUserData: () => Promise<[UserData | null, boolean]>;
      saveUserData: (data: UserData) => Promise<boolean>;
      /** Saves to `filePath`, or asks where when it's absent; null when the dialog is cancelled. */
      saveStory: (storyJson: string, filePath?: string) => Promise<SaveResult>;
      saveStoryAs: (storyJson: string) => Promise<SaveResult>;
      /** Writes the story to its file without a dialog; resolves to why it failed, or null. */
      autosaveStory: (storyJson: string, filePath: string) => Promise<string | null>;
      /** Synchronous autosave for `beforeunload`; also removes the recovery copy once written. */
      autosaveStoryOnClose: (storyJson: string, filePath: string) => string | null;
      /** The recovery copy's JSON (see `src/utils/recovery.ts`), or null when there is none. */
      readRecovery: () => Promise<string | null>;
      /** Resolves to why the write failed, or null. */
      writeRecovery: (json: string) => Promise<string | null>;
      clearRecovery: () => Promise<void>;
      /** Asks for a story file and reads it, calling `onPicked` first; null when the dialog is cancelled. */
      openStory: (onPicked?: OnFilePicked) => Promise<StoryFileRead | null>;
      openStoryByPath: (filePath: string) => Promise<StoryFileRead>;
      onNew: (callback: () => void) => () => void;
      onOpen: (callback: () => void) => () => void;
      /** The OS asked to open a story file; take it with `takeFileToOpen`. */
      onOpenFile: (callback: () => void) => () => void;
      /** The story file the OS asked to open, with the number of its request, once; null when there's none. */
      takeFileToOpen: () => Promise<{ filePath: string; request: number } | null>;
      /** Returns a pending file unless a newer open request has arrived. */
      giveBackFileToOpen: (filePath: string, request: number) => void;
      /** Whether two paths name the same file, through symlinks and differences in case. */
      isSameFile: (a: string, b: string) => Promise<boolean>;
      onSave: (callback: () => void) => () => void;
      onDownload?: (callback: () => void) => () => void;
      /** Web only: download a `.sequill` file named after the story's title. */
      downloadStory?: (storyJson: string, title: string) => void;
      /**
       * Web only: persist an accepted import before loading it as saved; rejected imports are not
       * stored. Null on success.
       */
      keepOpenedStory?: (filePath: string) => Promise<string | null>;
      /** Web only: delete a browser-stored story; null on success. */
      deleteStory?: (filePath: string) => Promise<string | null>;
      onSaveAs: (callback: () => void) => () => void;
      onUndo: (callback: () => void) => () => void;
      onRedo: (callback: () => void) => () => void;
      onOpenSettings: (callback: () => void) => () => void;
      onOpenLicenses: (callback: () => void) => () => void;
      onAbout: (callback: () => void) => () => void;
      getVersion: () => Promise<string>;
      openLink: (link: AppLink) => void;
      /** Adds an error to the crash reports' log, on this computer. */
      logError: (error: { message: string; stack?: string }) => void;
      /** The crash to tell the user about since Sequill last quit or its window last crashed, or null. */
      getCrashNotice: () => Promise<CrashNotice | null>;
      /** Forgets the crash notice once the user has closed it. */
      dismissCrashNotice: () => void;
      /** Pre-fills GitHub's bug report form; the user submits it. */
      reportProblem: (source?: ReportSource) => void;
      showCrashReports: () => void;
      /** Opens the application menu at a point in the page (Windows and Linux, which show no menu bar). */
      showAppMenu: (x: number, y: number) => void;
      onOpenExample: (callback: (themeId: string) => void) => () => void;
      selectImageFile: () => Promise<string | null>;
      selectSoundFile: (onPicked?: OnFilePicked) => Promise<SoundFileRead | null>;
      /** Exports beside `lastPath` when given; resolves like a save. */
      exportStory: (
        files: ExportFiles,
        title: string,
        format: ExportFormat,
        lastPath?: string,
      ) => Promise<SaveResult>;
      /** Shows the file in Finder (or the system's file manager); false when it no longer exists. */
      revealFile: (filePath: string) => Promise<boolean>;
      openDocs: (page: DocsPage) => void;
      /**
       * The meaning model `id` names (`MEANING_MODELS`), or null when this build doesn't have it. The web
       * reports the bytes read so far.
       */
      readMeaningModel: (id: string, onProgress?: (bytesRead: number) => void) => Promise<Uint8Array | null>;
      /** The third-party software the app ships, with its licences; empty when the build has no list. */
      readThirdPartyLicenses: () => Promise<ThirdPartyLicense[]>;
      /** Opens Chromium's licences (LICENSES.chromium.html) in the browser; false when it's missing. */
      openChromiumLicenses: () => Promise<boolean>;
      updateUndoLabel: (action: string) => void;
      updateRedoLabel: (action: string) => void;
      setColorMode: (colorMode: ColorMode) => void;
      setUiScale: (uiScale: UiScale) => void;
      /** The locale the main process launched in and the system's preferred languages. */
      getLanguageInfo: () => Promise<{ locale: AppLocale; systemLanguages: string[] }>;
      setLocale: (locale: AppLocale) => void;
      /** Desktop only: tells the main process the editor has drawn. */
      editorDrawn?: () => void;
    };
  }
}
