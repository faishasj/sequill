import JSZip from "jszip";
import { APP_LINKS } from "../app-links";
import { UI_ZOOM_FACTORS } from "../color-mode";
import { getDocsUrl } from "../docs-links";
import {
  getExportFileName,
  getStoryFileName,
  getZipEntries,
} from "../export-files";
import { SOUND_EXTENSIONS, toSoundFile } from "../sound-files";
import { isLanguageSetting, resolveLocale } from "../i18n/locale";
import { MEANING_MODELS } from "../meaning-models";
import { isThirdPartyLicenses, LICENSES_FILE } from "../third-party-licenses";
import { initialUserData, normalizeUserData, type UserData } from "../store/slices/user-data-slice";
import { idbDelete, idbGet, idbKeys, idbMove, idbPut } from "./idb";
import { fireMenuAction, onMenuAction, undoLabels } from "./menu-events";
import {
  deleteBrowserStory,
  describeStorageError,
  listBrowserStoryKeys,
  newBrowserStoryKey,
  readBrowserStory,
  readBrowserStoryInfo,
  writeBrowserStory,
} from "./story-store";
import {
  BrowserStoryInfo,
  mergeUserData,
  reconcileRecentFiles,
} from "./user-data";
import { downloadFile, pickFile, readAsDataUrl, readAsText, readBytes } from "./files";
import { readStoredText, StoredText, toStoredText } from "./stored-text";
import { USER_DATA_KEY, applyPageColorMode, readUserDataJson } from "./page-appearance";
import { t } from "@i18n";
import { parseStoryFile } from "../utils/storyFiles";

declare const SEQUILL_VERSION: string;

type MenuAPI = Window["menuAPI"];

/** Each tab's recovery copy is `recovery:<session>` in the `app` store. */
const RECOVERY_PREFIX = "recovery";
const SESSION_KEY = "sequill:session";
const SESSION_LOCK_PREFIX = "sequill:session:";
/** How many picks Open keeps waiting for the editor to take (`keepOpenedStory`). */
const MAX_PENDING_IMPORTS = 5;
/** Serialize user-data reads and writes across tabs. */
const USER_DATA_LOCK = "sequill:userData";

const readLanguageSetting = () => {
  try {
    const language: unknown = JSON.parse(readUserDataJson() ?? "{}")?.language;
    return isLanguageSetting(language) ? language : "system";
  } catch {
    return "system";
  }
};

const openInBrowser = (url: string) => {
  window.open(url, "_blank", "noopener,noreferrer");
};

let persistAsked = false;
const askToPersist = () => {
  if (persistAsked) return;
  persistAsked = true;
  void navigator.storage?.persist?.().catch(() => false);
};

const readStoredUserData = (): Record<string, unknown> | null => {
  try {
    const data: unknown = JSON.parse(readUserDataJson() ?? "null");
    return typeof data === "object" && data !== null && !Array.isArray(data)
      ? (data as Record<string, unknown>)
      : null;
  } catch {
    return null;
  }
};

/** Run under the cross-tab user-data lock. */
const withUserDataLock = <T>(task: () => Promise<T>): Promise<T> =>
  navigator.locks.request(USER_DATA_LOCK, task) as Promise<T>;

/** The keys of the stories the browser holds, or null when they can't be read (storage blocked). */
const readHeldStories = () =>
  listBrowserStoryKeys().catch((error: unknown): null => {
    console.error("Couldn't list the stories:", error);
    return null;
  });

const findUnlistedStories = async (
  files: unknown,
  held: Set<string>,
): Promise<BrowserStoryInfo[]> => {
  const listed = new Set(
    (Array.isArray(files) ? files : []).map(
      (file: { filePath?: unknown }) => file?.filePath,
    ),
  );
  const unlisted = [...held].filter((key) => !listed.has(key));
  const infos = await Promise.all(
    unlisted.map(async (key) => {
      // One that can't be read is listed next time.
      const info = await readBrowserStoryInfo(key).catch((): null => null);
      return info ? { key, ...info } : null;
    }),
  );
  return infos.filter((info): info is BrowserStoryInfo => info !== null);
};

/**
 * Recovery JSON and base revision, so restoring a draft doesn't conflict with this tab's previous
 * write. Legacy copies are plain strings.
 */
interface StoredRecovery {
  json: StoredText;
  base?: { key: string; rev: number };
}

type Recovery = StoredRecovery & { json: string };

const parseStoredRecovery = async (value: unknown): Promise<Recovery | null> => {
  if (typeof value === "string") return { json: value };
  if (typeof value !== "object" || value === null) return null;
  const { json: stored, base } = value as Partial<StoredRecovery>;
  const json = await readStoredText(stored);
  if (json === null) return null;
  return typeof base?.key === "string" && Number.isInteger(base.rev)
    ? { json, base }
    : { json };
};

const readRecoveryAt = async (key: string): Promise<Recovery | null> => {
  try {
    return await parseStoredRecovery(await idbGet("app", key));
  } catch (error) {
    console.error("Couldn't read a recovery copy:", error);
    return null;
  }
};

/**
 * Hold a Web Lock until tab close. With ifAvailable, don't wait; reject if the request fails before
 * grant.
 */
const holdLock = (name: string, ifAvailable: boolean) =>
  new Promise<boolean>((resolve, reject) => {
    navigator.locks
      .request(name, { ifAvailable }, (lock) => {
        resolve(!!lock);
        return lock ? new Promise<void>(() => undefined) : undefined;
      })
      .catch(reject);
  });

/**
 * Session IDs persist across reloads and are held by Web Locks. Duplicate tabs get fresh IDs; resolve
 * only once locked so live recovery copies cannot be taken.
 */
const startSession = async (): Promise<string> => {
  let session: string | null = null;
  try {
    session = sessionStorage.getItem(SESSION_KEY);
  } catch {
    // Storage blocked: a session for this page load only.
  }
  if (!session || !(await holdLock(`${SESSION_LOCK_PREFIX}${session}`, true))) {
    session = crypto.randomUUID();
    // Wait until the new session lock is granted before using its ID.
    await holdLock(`${SESSION_LOCK_PREFIX}${session}`, false);
  }
  try {
    sessionStorage.setItem(SESSION_KEY, session);
  } catch {
    // Storage blocked: use a page-local session.
  }
  return session;
};

/**
 * Move orphaned recovery under this session only while holding the old session's lock; skip live,
 * missing or unreadable copies.
 */
const takeOrphanedRecovery = async (own: string): Promise<Recovery | null> => {
  const prefix = `${RECOVERY_PREFIX}:`;
  const keys = (await idbKeys("app")).filter((key) => key !== own && key.startsWith(prefix));
  for (const key of keys) {
    const taken = await navigator.locks.request(
      `${SESSION_LOCK_PREFIX}${key.slice(prefix.length)}`,
      { ifAvailable: true },
      async (lock) => {
        if (!lock) return null;
        const recovery = await readRecoveryAt(key);
        if (!recovery) return null;
        try {
          await idbMove("app", key, own);
        } catch (error) {
          console.error("Couldn't move a recovery copy:", error);
        }
        return recovery;
      },
    );
    if (taken) return taken;
  }
  return null;
};

/** Web implementation of the desktop preload bridge. */
export const createWebMenuAPI = (): MenuAPI => {
  /** The revision of each story this tab last read or wrote, which its next write expects. */
  const revisions = new Map<string, number>();
  /** Pending imported files, kept only when the editor accepts them; bound the queue. */
  const opened = new Map<string, string>();
  /**
   * Baseline user data as last returned or requested by this tab; capture per save before async reads
   * or other saves can change it.
   */
  let knownUserData: Record<string, unknown> | null = null;
  /** Retry an unsaved user-data delta under the lock, merging over current storage until it lands. */
  let unsaved: { stored: Record<string, unknown> | null; data: Record<string, unknown> } | null = null;
  const storeUserData = (stored: Record<string, unknown> | null, data: Record<string, unknown>) => {
    try {
      localStorage.setItem(USER_DATA_KEY, JSON.stringify(data));
      unsaved = null;
    } catch (error) {
      unsaved = { stored, data };
      throw error;
    }
  };
  const readUserDataWithUnsaved = (held: Set<string> | null) => {
    const stored = readStoredUserData();
    return {
      stored,
      current: unsaved
        ? mergeUserData(unsaved.stored, unsaved.data as unknown as UserData, stored, held)
        : stored,
    };
  };
  const session = startSession();
  // Recovery calls await and report session startup failures.
  session.catch((): void => undefined);
  const recoveryKey = async () => `${RECOVERY_PREFIX}:${await session}`;

  /** Serialize this tab's writes per story so each expects the previous revision. */
  const writes = new Map<string, Promise<unknown>>();

  const writeStory = async (key: string, json: string) => {
    try {
      revisions.set(
        key,
        await writeBrowserStory(key, json, revisions.get(key) ?? null),
      );
      askToPersist();
      return { filePath: key };
    } catch (error) {
      console.error("Couldn't save the story:", error);
      return { error: describeStorageError(error) };
    }
  };

  const saveTo = (key: string, json: string) => {
    const write = (writes.get(key) ?? Promise.resolve()).then(() =>
      writeStory(key, json),
    );
    writes.set(key, write);
    void write.then(() => {
      if (writes.get(key) === write) writes.delete(key);
    });
    return write;
  };

  const recoveryBase = (json: string) => {
    try {
      const filePath: unknown = JSON.parse(json)?.filePath;
      if (typeof filePath !== "string") return undefined;
      const rev = revisions.get(filePath);
      return rev === undefined ? undefined : { key: filePath, rev };
    } catch {
      return undefined;
    }
  };

  return {
    // Reconcile Recent with stored stories on fetch and persist the result.
    fetchUserData: async () => {
      const data = await withUserDataLock(async () => {
        // Unknown story keys must not cause additions or removals.
        const held = await readHeldStories();
        const { stored, current } = readUserDataWithUnsaved(held);
        const recentFiles =
          held &&
          reconcileRecentFiles(current?.recentFiles, held, await findUnlistedStories(current?.recentFiles, held));
        const read = recentFiles ? { ...current, recentFiles } : current;
        if (read && (recentFiles || unsaved)) {
          try {
            storeUserData(stored, read);
          } catch (error) {
            console.error("Couldn't save the user data:", error);
          }
        }
        return read;
      });
      // Include defaults supplied by loadUserData in the baseline so defaults aren't mistaken for this
      // tab's changes.
      knownUserData = JSON.parse(
        JSON.stringify({ ...initialUserData, ...normalizeUserData((data ?? {}) as Partial<UserData>) }),
      );
      return data === null ? [null, false] : [data as unknown as UserData, true];
    },
    saveUserData: async (data) => {
      const base = knownUserData;
      knownUserData = JSON.parse(JSON.stringify(data));
      try {
        await withUserDataLock(async () => {
          const held = await readHeldStories();
          const { stored, current } = readUserDataWithUnsaved(held);
          storeUserData(stored, mergeUserData(base, data, current, held));
        });
        return true;
      } catch (error) {
        console.error("Couldn't save the user data:", error);
        return false;
      }
    },

    saveStory: (storyJson, filePath, onPicked) => {
      onPicked?.();
      return saveTo(filePath ?? newBrowserStoryKey(), storyJson);
    },
    saveStoryAs: (storyJson, onPicked) => {
      onPicked?.();
      return saveTo(newBrowserStoryKey(), storyJson);
    },
    autosaveStory: async (storyJson, filePath) => {
      const saved = await saveTo(filePath, storyJson);
      return "error" in saved ? saved.error : null;
    },
    // IndexedDB can't write synchronously, so closing the tab with unsaved changes always asks.
    autosaveStoryOnClose: () => "IndexedDB can't write synchronously",

    readRecovery: async () => {
      const own = await recoveryKey();
      let stored = await readRecoveryAt(own);
      if (!stored) stored = await takeOrphanedRecovery(own);
      if (!stored) return null;
      if (stored.base) revisions.set(stored.base.key, stored.base.rev);
      return stored.json;
    },
    writeRecovery: async (json) => {
      try {
        const recovery: StoredRecovery = { json: toStoredText(json), base: recoveryBase(json) };
        await idbPut("app", await recoveryKey(), recovery);
        return null;
      } catch (error) {
        return describeStorageError(error);
      }
    },
    clearRecovery: async () => idbDelete("app", await recoveryKey()),

    // Read without persisting; keepOpenedStory stores accepted imports. Unstored failures use the
    // picked filename.
    openStory: async (onPicked) => {
      const file = await pickFile(".sequill,application/json");
      if (!file) return null;
      onPicked?.(file.name, file.size);
      let storyJson: string;
      try {
        storyJson = await readAsText(file);
      } catch (error) {
        console.error("Couldn't open the story:", error);
        return { filePath: file.name, error: describeStorageError(error) };
      }
      if (!parseStoryFile(storyJson)) return { filePath: file.name, error: t("files.notAStory") };
      const key = newBrowserStoryKey();
      opened.set(key, storyJson);
      while (opened.size > MAX_PENDING_IMPORTS)
        opened.delete(opened.keys().next().value as string);
      return { storyJson, filePath: key };
    },
    keepOpenedStory: async (filePath) => {
      const json = opened.get(filePath);
      if (json === undefined) return t("files.importGone");
      opened.delete(filePath);
      const saved = await saveTo(filePath, json);
      return "error" in saved ? saved.error : null;
    },
    openStoryByPath: async (filePath) => {
      try {
        // Read after this tab's pending writes so the next write expects the latest revision.
        await writes.get(filePath);
        const story = await readBrowserStory(filePath);
        if (!story) return { filePath, missing: true };
        revisions.set(filePath, story.rev);
        return { storyJson: story.json, filePath };
      } catch (error) {
        console.error("Couldn't open the story:", error);
        return { filePath, error: describeStorageError(error) };
      }
    },
    deleteStory: async (filePath) => {
      try {
        await deleteBrowserStory(filePath);
        // Retain the known revision after deletion to reject stale writes instead of reviving the story.
        return null;
      } catch (error) {
        console.error("Couldn't delete the story:", error);
        return describeStorageError(error);
      }
    },
    downloadStory: (storyJson, title) =>
      downloadFile(getStoryFileName(title), storyJson, "application/json"),

    onNew: (callback) => onMenuAction("new", callback),
    onOpen: (callback) => onMenuAction("open", callback),
    onSave: (callback) => onMenuAction("save", callback),
    onSaveAs: (callback) => onMenuAction("saveAs", callback),
    onDownload: (callback) => onMenuAction("download", callback),
    onUndo: (callback) => onMenuAction("undo", callback),
    onRedo: (callback) => onMenuAction("redo", callback),
    onOpenSettings: (callback) => onMenuAction("settings", callback),
    onOpenLicenses: (callback) => onMenuAction("licenses", callback),
    onAbout: (callback) => onMenuAction("about", callback),
    onOpenExample: (callback) =>
      onMenuAction("openExample", (themeId) => callback(themeId)),

    onOpenFile: () => () => undefined,
    takeFileToOpen: async () => null,
    giveBackFileToOpen: () => undefined,
    isSameFile: async (a, b) => a === b,

    getVersion: async () => SEQUILL_VERSION,
    // Web stores no local crash reports; errors remain in the console.
    logError: () => undefined,
    getCrashNotice: async () => null,
    dismissCrashNotice: () => undefined,
    showCrashReports: () => undefined,
    reportProblem: (source) => {
      const query = new URLSearchParams({ template: "bug_report.yml" });
      if (source === "error") query.set("what-happened", "The editor stopped with an error.");
      query.set("version", SEQUILL_VERSION);
      query.set("more", `Web version, ${navigator.userAgent}`);
      openInBrowser(`${APP_LINKS.source}/issues/new?${query.toString()}`);
    },
    openLink: (link) => openInBrowser(APP_LINKS[link]),
    openDocs: (page) => openInBrowser(getDocsUrl(page)),
    showAppMenu: () => undefined,

    selectImageFile: async () => {
      const file = await pickFile(
        "image/jpeg,image/png,image/gif,image/webp,image/svg+xml",
      );
      return file ? readAsDataUrl(file) : null;
    },
    selectSoundFile: async (onPicked) => {
      const file = await pickFile(SOUND_EXTENSIONS.map((extension) => `.${extension}`).join(","));
      if (!file) return null;
      onPicked?.(file.name, file.size);
      try {
        const url = await readAsDataUrl(file);
        return toSoundFile(file.name, url.slice(url.indexOf(",") + 1)) ?? { name: file.name, data: "" };
      } catch (error) {
        return { name: file.name, error: describeStorageError(error) };
      }
    },

    exportStory: async (files, title, format) => {
      const fileName = getExportFileName(title, format);
      try {
        if (format === "zip") {
          const zip = new JSZip();
          getZipEntries(files).forEach(({ path, content }) =>
            zip.file(path, content),
          );
          downloadFile(
            fileName,
            await zip.generateAsync({ type: "blob" }),
            "application/zip",
          );
        } else {
          downloadFile(fileName, files.html, "text/html");
        }
        return { filePath: fileName };
      } catch (error) {
        console.error("Couldn't export the story:", error);
        return {
          error: error instanceof Error ? error.message : String(error),
        };
      }
    },
    revealFile: async () => false,

    readMeaningModel: async (id, onProgress) => {
      const model = MEANING_MODELS.find((m) => m.id === id);
      if (!model) return null;
      const response = await fetch(`/models/${model.file}`);
      return response.ok ? readBytes(response, onProgress) : null;
    },
    readThirdPartyLicenses: async () => {
      try {
        const list: unknown = await (await fetch(`/${LICENSES_FILE}`)).json();
        return isThirdPartyLicenses(list) ? list : [];
      } catch {
        return [];
      }
    },
    openChromiumLicenses: async () => false,

    updateUndoLabel: (action) => {
      undoLabels.undo = action;
    },
    updateRedoLabel: (action) => {
      undoLabels.redo = action;
    },

    setColorMode: applyPageColorMode,
    setUiScale: (scale) => {
      const zoom = UI_ZOOM_FACTORS[scale];
      document.documentElement.style.setProperty(
        "zoom",
        zoom === 1 ? "" : String(zoom),
      );
    },

    getLanguageInfo: async () => ({
      locale: resolveLocale(readLanguageSetting(), navigator.languages),
      systemLanguages: [...navigator.languages],
    }),
    setLocale: (locale) => {
      document.documentElement.lang = locale;
    },
  };
};

export { fireMenuAction };
