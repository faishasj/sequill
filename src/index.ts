import {
  app,
  autoUpdater,
  BrowserWindow,
  crashReporter,
  dialog,
  ipcMain,
  IpcMainEvent,
  IpcMainInvokeEvent,
  Menu,
  MenuItemConstructorOptions,
  MessageBoxOptions,
  MessageBoxReturnValue,
  nativeTheme,
  net,
  powerMonitor,
  protocol,
  session,
  shell,
  WebContents,
} from "electron";
import { spawnSync } from "child_process";
import * as fs from "fs";
import * as path from "path";
import JSZip from "jszip";
import {
  COLOR_TOKENS,
  ColorMode,
  isColorMode,
  isUiScale,
  resolveSavedColorMode,
  UI_ZOOM_FACTORS,
  UiScale,
} from "./color-mode";
import { splashDone } from "./splash";
import { TITLE_BAR_HEIGHT } from "./window-chrome";
import { describeReadError, describeWriteError, readSoundFile, writeFileAtomic, writeFileAtomicSync } from "./file-io";
import { ExportFiles, ExportFormat, getExportFileName, getSuggestedFileName, getZipEntries } from "./export-files";
import { IMAGE_EXTENSIONS, ImageFile, toImageFile } from "./image-files";
import { SOUND_EXTENSIONS, SoundFileRead } from "./sound-files";
import { MEANING_MODELS } from "./meaning-models";
import { getDocsUrl, isDocsPage } from "./docs-links";
import { APP_LINKS, isAppLink } from "./app-links";
import { isAppFile, isExternalLink, isFrameDocument, isSamePage } from "./navigation";
import {
  CHROMIUM_LICENSES_FILE,
  LICENSES_FILE,
  PRELOAD_LICENSES_FILE,
  ThirdPartyLicense,
  isThirdPartyLicenses,
  mergeLicenses,
} from "./third-party-licenses";
import {
  findStoryPath,
  getRegPath,
  getWindowsAssociation,
  getWindowsDisassociation,
  isSameFile,
  readStoryFile,
  StoryFileRead,
} from "./story-files";
import { readRecentStories } from "./recent-stories";
import { createChosenFiles, getPermittedPath } from "./chosen-files";
import {
  canUpdate,
  createUpdateChecks,
  getGitHubRepo,
  getUpdateFeedUrl,
  readUpdatesSetting,
  UPDATE_INTERVAL_MS,
  UpdateNotice,
} from "./updates";
import {
  appendErrorLog,
  beginSession,
  CRASH_DUMPS_FOLDER,
  CrashNotice,
  endSession,
  ERROR_LOG_FILE,
  ErrorReport,
  getIssueOs,
  getIssueUrl,
  readErrorLog,
  ReportSource,
  reportsSince,
  SESSION_FILE,
  toErrorReport,
} from "./crash-reports";
import { toLoggedError } from "./utils/watchErrors";
import { repository } from "../package.json";
import { AppLocale, i18n, isAppLocale, isLanguageSetting, resolveLocale, setLocale, t } from "./i18n";
import { AppMenuAction, AppMenuItem, getAppMenu, RecentStory } from "./app-menu";
declare const MAIN_WINDOW_WEBPACK_ENTRY: string;
declare const MAIN_WINDOW_PRELOAD_WEBPACK_ENTRY: string;

// Register or forget story file associations during Squirrel install/update/uninstall.
if (process.platform === "win32") {
  const squirrelEvent = process.argv[1];
  const commands =
    squirrelEvent === "--squirrel-install" || squirrelEvent === "--squirrel-updated"
      ? getWindowsAssociation(process.execPath, process.resourcesPath)
      : squirrelEvent === "--squirrel-uninstall"
        ? getWindowsDisassociation()
        : [];
  for (const args of commands) spawnSync(getRegPath(process.env.SystemRoot), args, { windowsHide: true });
}
if (require("electron-squirrel-startup")) {
  app.quit();
}

app.setName("Sequill");

/** Forward file-open requests to the existing instance. */
const isFirstInstance = app.requestSingleInstanceLock();
if (!isFirstInstance) app.quit();

// Crash reports stay on this computer, beside Electron's minidumps.
app.setAppLogsPath();
app.setPath("crashDumps", path.join(app.getPath("logs"), CRASH_DUMPS_FOLDER));
crashReporter.start({ uploadToServer: false });

const errorLogFile = () => path.join(app.getPath("logs"), ERROR_LOG_FILE);
const sessionFile = () => path.join(app.getPath("userData"), SESSION_FILE);
const launchedAt = new Date().toISOString();
const REPORTED_ERRORS = 10;
let crashNotice: CrashNotice | null = null;

/** Logs anything thrown in `processName`; never throws itself. */
const logError = (processName: string, thrown: unknown): ErrorReport | null => {
  console.error(`Error in ${processName}:`, thrown);
  const report = toErrorReport(toLoggedError(thrown), processName, app.getVersion(), app.getPath("home"));
  if (report) appendErrorLog(errorLogFile(), report);
  return report;
};

const recentErrors = (since: string) => reportsSince(readErrorLog(errorLogFile()), since).slice(-REPORTED_ERRORS);

process.on("uncaughtException", (error) => {
  logError("main", error);
  // A listener here replaces Electron's own dialog, so show it as Electron would.
  dialog.showErrorBox(t("crash.mainError"), error.stack ?? String(error));
});
process.on("unhandledRejection", (reason) => {
  logError("main", reason);
});

// Child processes that die are logged; the editor's own process is handled with its window.
app.on("child-process-gone", (_event, details) => {
  if (details.reason === "clean-exit" || details.reason === "killed") return;
  logError(details.name ?? details.type, `${details.type} process gone (${details.reason}, exit code ${details.exitCode})`);
});

app.once("ready", () => {
  // The editor's CSP allows its own `file:` origin, which would also let story images and CSS load
  // local files or, on Windows, a share on another computer that is sent the user's credentials.
  const appRoot = path.resolve(__dirname, "..");
  protocol.handle("file", (request) =>
    isAppFile(request.url, appRoot)
      ? net.fetch(request, { bypassCustomProtocolHandlers: true })
      : new Response(null, { status: 403 }),
  );
  // Electron grants every permission unless told otherwise; the editor only writes to the clipboard.
  const isAllowedPermission = (permission: string) => permission === "clipboard-sanitized-write";
  session.defaultSession.setPermissionRequestHandler((_contents, permission, callback) =>
    callback(isAllowedPermission(permission)),
  );
  session.defaultSession.setPermissionCheckHandler((_contents, permission) => isAllowedPermission(permission));
  const lastSession = beginSession(sessionFile(), app.getVersion());
  if (lastSession) crashNotice = { kind: "quit", errors: recentErrors(lastSession.startedAt) };
  // The OS ending the session quits Sequill as it should, though Electron may not get to `will-quit`.
  powerMonitor.on("shutdown", () => endSession(sessionFile()));
});
app.on("will-quit", () => endSession(sessionFile()));

const issueRepo = getGitHubRepo(repository.url);

const REPORT_SUMMARIES: Record<ReportSource, string> = {
  quit: "Sequill quit unexpectedly.",
  window: "Sequill's window crashed and reopened.",
  error: "The editor stopped with an error.",
};

const isReportSource = (value: unknown): value is ReportSource =>
  typeof value === "string" && Object.prototype.hasOwnProperty.call(REPORT_SUMMARIES, value);

/** Pre-fill the GitHub issue form with crash details; the user submits it. */
const reportProblem = (source?: ReportSource) => {
  if (!issueRepo) return;
  const errors = (source === "quit" || source === "window") && crashNotice ? crashNotice.errors : recentErrors(launchedAt);
  const os = getIssueOs(process.platform);
  const url = getIssueUrl(
    {
      repo: issueRepo,
      version: app.getVersion(),
      os,
      platform: `${os} ${process.getSystemVersion()} (${process.arch}), Electron ${process.versions.electron}`,
    },
    errors,
    source && REPORT_SUMMARIES[source],
  );
  shell.openExternal(url);
};

const showCrashReports = () => {
  const folder = app.getPath("logs");
  fs.mkdirSync(folder, { recursive: true });
  shell.openPath(folder);
};

/** The editor's process died: within this long of reopening the window last time, Sequill gives up. */
const WINDOW_REOPEN_GAP_MS = 30_000;
let lastWindowReopen = 0;
let quitting = false;
app.on("before-quit", () => {
  quitting = true;
});

let editorWindow: BrowserWindow | null = null;

/** The story file the OS last asked to open, until the renderer takes it, numbered by request. */
let fileToOpen: { filePath: string; request: number } | null = null;
/** The number of the OS's latest request to open a file, whether or not it's been taken. */
let latestOpenRequest = 0;

const chosenFiles = createChosenFiles(path.join(app.getPath("userData"), "chosen-files.json"));
const chooseFile = (filePath: string) => {
  chosenFiles.add(filePath);
  return filePath;
};
/** The resolved path for a local story or a file the user chose, such as a story on a share or an export; else null. */
const permittedPath = (filePath: unknown) => getPermittedPath(filePath, chosenFiles);
const refusedPath = () => Object.assign(new Error("Not a story file"), { code: "EPERM" });

const launchFile = findStoryPath(process.argv, process.cwd());
if (launchFile && isFirstInstance) fileToOpen = { filePath: chooseFile(launchFile), request: ++latestOpenRequest };

const requestOpenFile = (filePath: string) => {
  fileToOpen = { filePath, request: ++latestOpenRequest };
  if (!editorWindow) {
    // On macOS the app outlives its window; a new one takes the file as it starts. Before ready,
    // the first window does.
    if (app.isReady()) createWindow();
    return;
  }
  if (editorWindow.isMinimized()) editorWindow.restore();
  editorWindow.focus();
  editorWindow.webContents.send("menu-action-open-file");
};

// macOS passes files by event, at launch too (before ready), and never on the command line.
app.on("open-file", (event, filePath) => {
  event.preventDefault();
  requestOpenFile(chooseFile(filePath));
});

app.on("second-instance", (_event, argv, workingDirectory) => {
  const filePath = findStoryPath(argv, workingDirectory);
  if (filePath) requestOpenFile(chooseFile(filePath));
  else if (editorWindow) {
    if (editorWindow.isMinimized()) editorWindow.restore();
    editorWindow.focus();
  } else if (app.isReady()) createWindow();
});

/** Only the editor's own page may use the bridge, never a frame inside it or a page it was sent to. */
const isEditorFrame = ({ senderFrame }: IpcMainEvent | IpcMainInvokeEvent) =>
  !!senderFrame && senderFrame.parent === null && isSamePage(senderFrame.url, MAIN_WINDOW_WEBPACK_ENTRY);

const handleIpc = <Args extends unknown[], Result>(
  channel: string,
  listener: (event: IpcMainInvokeEvent, ...args: Args) => Result,
) =>
  ipcMain.handle(channel, (event, ...args) => {
    if (!isEditorFrame(event)) throw new Error(`Refused ${channel} from ${event.senderFrame?.url}`);
    return listener(event, ...(args as Args));
  });

const onIpc = <Args extends unknown[]>(channel: string, listener: (event: IpcMainEvent, ...args: Args) => void) =>
  ipcMain.on(channel, (event, ...args) => {
    if (isEditorFrame(event)) listener(event, ...(args as Args));
    else event.returnValue = `Refused ${channel}`;
  });

/** Hands the renderer the file the OS asked to open, with its request's number, once; null when there's none. */
handleIpc("take-file-to-open", () => {
  const taken = fileToOpen;
  fileToOpen = null;
  return taken;
});

/** Return a pending file to the next renderer unless a newer request has arrived. */
onIpc("give-back-file-to-open", (event, filePath: unknown, request: unknown) => {
  if (typeof filePath !== "string" || !permittedPath(filePath) || request !== latestOpenRequest) return;
  fileToOpen = { filePath, request };
  event.sender.send("menu-action-open-file");
});

interface MenuTemplateItem extends MenuItemConstructorOptions {
  submenu?: MenuItemConstructorOptions[];
}

const userDataFile = () => path.join(app.getPath("userData"), "userData.json");
const recoveryFile = () => path.join(app.getPath("userData"), "recovery.json");

const systemAppearance = () => ({
  dark: nativeTheme.shouldUseDarkColors,
  highContrast: nativeTheme.shouldUseHighContrastColors,
});

const readSavedUserData = (): unknown => {
  try {
    return JSON.parse(fs.readFileSync(userDataFile(), "utf-8"));
  } catch {
    return null;
  }
};

let recentStories: RecentStory[] = [];
let refreshMenu = (): void => undefined;

const setRecentStories = (userData: unknown) => {
  const stories = readRecentStories(userData, app.getPath("home"));
  if (JSON.stringify(stories) === JSON.stringify(recentStories)) return;
  recentStories = stories;
  refreshMenu();
};

const readSavedAppearance = (): { colorMode: ColorMode; uiScale: UiScale; locale: AppLocale } => {
  const systemLocale = resolveLocale("system", app.getPreferredSystemLanguages());
  try {
    const { colorMode, uiScale, language } = JSON.parse(
      fs.readFileSync(userDataFile(), "utf-8"),
    );
    return {
      colorMode: resolveSavedColorMode(colorMode, systemAppearance()),
      uiScale: isUiScale(uiScale) ? uiScale : "default",
      locale: isLanguageSetting(language)
        ? resolveLocale(language, app.getPreferredSystemLanguages())
        : systemLocale,
    };
  } catch {
    return { colorMode: "dark", uiScale: "default", locale: systemLocale };
  }
};


const titleBarOverlay = (colorMode: ColorMode) => ({
  color: COLOR_TOKENS[colorMode].canvas,
  symbolColor: COLOR_TOKENS[colorMode].text,
  height: TITLE_BAR_HEIGHT,
});

/** Generated per colour mode by scripts/generate-icons.mjs. */
const appIcon = (colorMode: ColorMode) =>
  path.join(__dirname, `public/icon-${colorMode}.png`);

const dockIcon = (colorMode: ColorMode) =>
  path.join(__dirname, `public/dock-${colorMode}.png`);

const createWindow = (): void => {
  const { colorMode, uiScale, locale } = readSavedAppearance();
  setLocale(locale);
  if (process.platform === "darwin") {
    app.dock.setIcon(dockIcon(colorMode));
  }

  const mainWindow = new BrowserWindow({
    minHeight: 600,
    minWidth: 900,
    show: false,
    titleBarStyle: "hidden",
    titleBarOverlay: titleBarOverlay(colorMode),
    trafficLightPosition: { x: 16, y: (TITLE_BAR_HEIGHT - 16) / 2 },
    icon: appIcon(colorMode),
    backgroundColor: COLOR_TOKENS[colorMode].canvas,
    webPreferences: {
      preload: MAIN_WINDOW_PRELOAD_WEBPACK_ENTRY,
      nodeIntegration: false,
      contextIsolation: true,
      sandbox: true,
      webSecurity: true,
    },
  });
  editorWindow = mainWindow;
  mainWindow.on("closed", () => {
    if (editorWindow === mainWindow) editorWindow = null;
  });
  const splash = new BrowserWindow({
    width: 800,
    height: 600,
    backgroundColor: COLOR_TOKENS[colorMode].canvas,
    transparent: true,
    frame: false,
    alwaysOnTop: true,
  });
  splash.loadURL(
    `file://${__dirname}/public/splash.html?mode=${colorMode}&version=${app.getVersion()}` +
      `&tagline=${encodeURIComponent(t("splash.tagline"))}`,
  );
  mainWindow.webContents.on("did-finish-load", () =>
    mainWindow.webContents.setZoomFactor(UI_ZOOM_FACTORS[uiScale]),
  );
  // The renderer refuses to unload while the story has unsaved changes; preventDefault lets it go.
  mainWindow.webContents.on("will-prevent-unload", (event) => {
    const choice = dialog.showMessageBoxSync(mainWindow, {
      type: "warning",
      message: t("files.discardTitle"),
      detail: t("files.discardDetail"),
      buttons: [t("files.discardChanges"), t("files.cancel")],
      defaultId: 1,
      cancelId: 1,
    });
    if (choice === 0) {
      fs.rmSync(recoveryFile(), { force: true });
      event.preventDefault();
    } else {
      // Cancelling keeps Sequill running, so the editor's process dying again is a crash.
      quitting = false;
    }
  });
  // Reopen on a renderer crash; quit without clearing the session if it crashes again immediately.
  mainWindow.webContents.on("render-process-gone", (_event, details) => {
    if (details.reason === "clean-exit" || quitting || mainWindow.isDestroyed()) return;
    logError("renderer", `Editor process gone (${details.reason}, exit code ${details.exitCode})`);
    crashNotice = { kind: "window", errors: recentErrors(launchedAt) };
    if (Date.now() - lastWindowReopen < WINDOW_REOPEN_GAP_MS) {
      dialog.showErrorBox(t("crash.windowFailed"), t("crash.windowFailedDetail"));
      app.exit(1);
      return;
    }
    lastWindowReopen = Date.now();
    mainWindow.loadURL(MAIN_WINDOW_WEBPACK_ENTRY);
  });
  // Windows ends the session without always letting Electron quit.
  mainWindow.on("session-end", () => endSession(sessionFile()));
  mainWindow.loadURL(MAIN_WINDOW_WEBPACK_ENTRY);

  const drawn = new Promise<void>((resolve) => {
    mainWindow.webContents.ipc.on("editor-drawn", (event) => {
      if (isEditorFrame(event)) resolve();
    });
  });
  const painted = new Promise<void>((resolve) => mainWindow.once("ready-to-show", resolve));
  splashDone([drawn, painted]).then(() => {
    if (!splash.isDestroyed()) splash.destroy();
    if (mainWindow.isDestroyed()) return;
    mainWindow.maximize();
    mainWindow.show();
  });

  const isMac = process.platform === "darwin";

  let undoAction = "";
  let redoAction = "";

  /** Native menu action to preload IPC channel. */
  const MENU_CHANNELS: Partial<Record<AppMenuAction, string>> = {
    about: "menu-action-about",
    settings: "menu-action-settings",
    new: "menu-action-new",
    open: "menu-action-open",
    save: "menu-action-save",
    saveAs: "menu-action-save-as",
    undo: "menu-action-undo",
    redo: "menu-action-redo",
    licenses: "menu-action-licenses",
  };

  const runMenuAction = (item: Extract<AppMenuItem, { type: "action" }>) => {
    if (item.action === "exit") app.quit();
    else if (item.action === "checkForUpdates") updateChecks.checkNow();
    else if (item.action === "docs") shell.openExternal(getDocsUrl());
    else if (item.action === "reportProblem") reportProblem();
    else if (item.action === "crashReports") showCrashReports();
    else if (item.action === "openRecent") requestOpenFile(item.value);
    else if (item.action === "openExample") mainWindow.webContents.send("menu-open-example", item.value);
    else if (MENU_CHANNELS[item.action]) mainWindow.webContents.send(MENU_CHANNELS[item.action]);
  };

  const toTemplateItem = (item: AppMenuItem): MenuTemplateItem => {
    switch (item.type) {
      case "separator":
        return { type: "separator" };
      case "role":
        return { role: item.role };
      case "submenu":
        return { label: t(item.label), enabled: item.items.length > 0, submenu: item.items.map(toTemplateItem) };
      case "action": {
        const undo = item.action === "undo";
        const redo = item.action === "redo";
        const label = undo
          ? undoAction ? t("menu.undoAction", { action: undoAction }) : t("menu.undo")
          : redo
            ? redoAction ? t("menu.redoAction", { action: redoAction }) : t("menu.redo")
            : item.text?.replace(/&/g, "&&") ?? t(item.label);
        return {
          label,
          ...(item.shortcut && { accelerator: item.shortcut.replace(/^Mod\+/, "CmdOrCtrl+") }),
          ...((undo || redo) && { enabled: !!(undo ? undoAction : redoAction) }),
          click: () => runMenuAction(item),
        };
      }
    }
  };

  const buildMenuTemplate = (): MenuTemplateItem[] =>
    getAppMenu(isMac ? "mac" : "desktop", {
      devTools: !app.isPackaged,
      updates: updatesSupported,
      recentStories,
    }).map((group) => ({
      label: group.label ? t(group.label) : app.name,
      submenu: group.items.map(toTemplateItem),
    }));

  setRecentStories(readSavedUserData());
  refreshMenu = () => {
    Menu.setApplicationMenu(Menu.buildFromTemplate(buildMenuTemplate()));
  };

  refreshMenu();

  onIpc("update-menu-undo", (_event, action: unknown) => {
    if (typeof action !== "string") return;
    undoAction = action;
    refreshMenu();
  });

  onIpc("update-menu-redo", (_event, action: unknown) => {
    if (typeof action !== "string") return;
    redoAction = action;
    refreshMenu();
  });

  onIpc("set-locale", (_event, locale: unknown) => {
    if (!isAppLocale(locale) || locale === i18n.language) return;
    setLocale(locale);
    refreshMenu();
  });

};

app.on("ready", createWindow);

const updateRepo = getGitHubRepo(repository.url);
const updatesSupported = canUpdate(process.platform, app.isPackaged) && updateRepo !== null;
let updateTimer: ReturnType<typeof setInterval> | null = null;
let firstCheck: ReturnType<typeof setTimeout> | null = null;

/** Delay the first update check until Squirrel releases its Windows installer lock. */
const FIRST_CHECK_DELAY_MS = 10_000;

let updateFeedSet = false;
let updateDialog: { closing: AbortController; answer: Promise<MessageBoxReturnValue> } | null = null;

const showUpdateNotice = async (notice: UpdateNotice) => {
  const ready = notice === "ready";
  const closing = new AbortController();
  const options: MessageBoxOptions = {
    type: notice === "failed" ? "warning" : "info",
    message: t(`updates.${notice}`),
    detail: t(`updates.${notice}Detail`, { version: app.getVersion() }),
    ...(ready && { buttons: [t("updates.restart"), t("updates.later")], defaultId: 0, cancelId: 1 }),
    signal: closing.signal,
  };
  const previous = updateDialog;
  const answer = Promise.resolve(previous?.answer).then(() =>
    editorWindow ? dialog.showMessageBox(editorWindow, options) : dialog.showMessageBox(options),
  );
  updateDialog = { closing, answer };
  previous?.closing.abort();
  const { response } = await answer;
  if (updateDialog.answer === answer) updateDialog = null;
  // Restarting closes the window as quitting does, so autosave writes first and unsaved changes are asked about.
  if (ready && response === 0) autoUpdater.quitAndInstall();
};

const updateChecks = createUpdateChecks({
  check: () => {
    if (updateFeedSet) autoUpdater.checkForUpdates();
    else updateChecks.onError();
  },
  notify: showUpdateNotice,
});

const stopChecking = () => {
  if (firstCheck) clearTimeout(firstCheck);
  if (updateTimer) clearInterval(updateTimer);
  firstCheck = null;
  updateTimer = null;
};

/** Turning updates off does not cancel an in-progress check. */
const setUpdatesOn = (on: boolean) => {
  if (!updatesSupported || updateChecks.isReady()) return;
  if (on && !updateTimer) {
    firstCheck = setTimeout(updateChecks.checkInBackground, FIRST_CHECK_DELAY_MS);
    updateTimer = setInterval(updateChecks.checkInBackground, UPDATE_INTERVAL_MS);
  } else if (!on) {
    stopChecking();
  }
};

const followUserData = (data: string | Uint8Array) => {
  try {
    const userData: unknown = JSON.parse(typeof data === "string" ? data : new TextDecoder().decode(data));
    setUpdatesOn(readUpdatesSetting(userData));
    setRecentStories(userData);
  } catch {
    // Saved data that doesn't parse leaves the checks and the menu as they were.
  }
};

if (updatesSupported) {
  // Register listeners before setting the feed URL; unsigned macOS builds can fail immediately.
  updateFeedSet = true;
  const onFeedError = () => {
    updateFeedSet = false;
  };
  autoUpdater.on("error", onFeedError);
  autoUpdater.on("error", (error) => {
    console.error("Couldn't update Sequill:", error);
    updateChecks.onError();
  });
  autoUpdater.on("update-available", updateChecks.onAvailable);
  autoUpdater.on("update-not-available", updateChecks.onNotAvailable);
  autoUpdater.on("update-downloaded", () => {
    stopChecking();
    updateChecks.onDownloaded();
  });
  autoUpdater.setFeedURL({
    url: getUpdateFeedUrl(updateRepo, process.platform, process.arch, app.getVersion()),
  });
  autoUpdater.off("error", onFeedError);
  app.whenReady().then(() => setUpdatesOn(readUpdatesSetting(readSavedUserData())));
}

// No page opens a window or leaves the app: https links go to the browser, the rest go nowhere.
app.on("web-contents-created", (_event, contents) => {
  contents.setWindowOpenHandler(({ url }) => {
    if (isExternalLink(url)) shell.openExternal(url);
    return { action: "deny" };
  });
  contents.on("will-navigate", (event, url) => {
    if (isSamePage(url, contents.getURL())) return;
    event.preventDefault();
    if (isExternalLink(url)) shell.openExternal(url);
  });
  // `will-navigate` only sees the main frame, so a story script could otherwise send the Run frame
  // to any page.
  contents.on("will-frame-navigate", (details) => {
    if (details.isMainFrame || isFrameDocument(details.url)) return;
    details.preventDefault();
    if (isExternalLink(details.url)) shell.openExternal(details.url);
  });
  contents.on("will-attach-webview", (event) => event.preventDefault());
});

app.on("window-all-closed", () => {
  if (process.platform !== "darwin") {
    app.quit();
  }
});

app.on("activate", () => {
  if (BrowserWindow.getAllWindows().length === 0) {
    createWindow();
  }
});

handleIpc("get-language-info", () => ({
  locale: i18n.language,
  systemLanguages: app.getPreferredSystemLanguages(),
}));

onIpc("open-link", (_event, link: unknown) => {
  if (isAppLink(link)) shell.openExternal(APP_LINKS[link]);
});

handleIpc("get-version", () => app.getVersion());

/** Logs an error the editor caught or didn't; at most this many each run, so a loop can't fill the log. */
const MAX_RENDERER_ERRORS = 50;
let rendererErrors = 0;
let lastRendererError = "";
onIpc("log-error", (_event, error: unknown) => {
  const report = toErrorReport(error, "renderer", app.getVersion(), app.getPath("home"));
  if (!report || rendererErrors >= MAX_RENDERER_ERRORS) return;
  const key = `${report.message}\n${report.stack ?? ""}`;
  if (key === lastRendererError) return;
  lastRendererError = key;
  rendererErrors++;
  console.error("Error in renderer:", report.message);
  appendErrorLog(errorLogFile(), report);
});

handleIpc("get-crash-notice", (): CrashNotice | null => crashNotice);
onIpc("dismiss-crash-notice", () => {
  crashNotice = null;
});
onIpc("report-problem", (_event, source: unknown) => reportProblem(isReportSource(source) ? source : undefined));
onIpc("show-crash-reports", showCrashReports);

/** Coordinates are CSS pixels; Windows and Linux use this instead of a native menu bar. */
onIpc("show-app-menu", (event, x: unknown, y: unknown) => {
  const window = BrowserWindow.fromWebContents(event.sender);
  if (!window || typeof x !== "number" || typeof y !== "number" || !isFinite(x) || !isFinite(y)) return;
  const zoom = event.sender.getZoomFactor();
  Menu.getApplicationMenu()?.popup({ window, x: Math.round(x * zoom), y: Math.round(y * zoom) });
});

onIpc("open-docs", (_event, page: unknown) => {
  if (isDocsPage(page)) shell.openExternal(getDocsUrl(page));
});

handleIpc("fetch-user-data", async (_event) => {
  try {
    const buf = await fs.promises.readFile(userDataFile(), "utf-8");
    return [buf, true];
  } catch (error) {
    console.error("Error reading user data file:", error);
    return [null, false];
  }
});

handleIpc(
  "save-user-data",
  async (_event, data: string | Uint8Array) => {
    try {
      await writeFileAtomic(userDataFile(), data);
      followUserData(data);
      return true;
    } catch (error) {
      console.error("Error writing user data file:", error);
      return false;
    }
  },
);

const storyFileFilters = () => [{ name: t("files.storyFiles"), extensions: ["sequill"] }];

/** Electron defaults to Downloads; use the last folder or Documents instead. */
let lastDialogFolder: string | undefined;

const dialogPath = (fileName?: string) => {
  const folder = lastDialogFolder ?? app.getPath("documents");
  return fileName ? path.join(folder, fileName) : folder;
};

const rememberDialogFolder = (filePath: string) => {
  lastDialogFolder = path.dirname(filePath);
};

type SaveResult = { filePath: string } | { error: string } | null;

const saveTo = async (filePath: unknown, storyJson: string): Promise<SaveResult> => {
  try {
    const target = typeof filePath === "string" && permittedPath(filePath);
    if (!target) throw refusedPath();
    await writeFileAtomic(target, storyJson);
    return { filePath };
  } catch (error) {
    console.error("Error saving story file:", error);
    return { error: describeWriteError(error) };
  }
};

const askSavePath = async (sender: WebContents, storyJson: string): Promise<string | null> => {
  const result = await dialog.showSaveDialog({
    filters: storyFileFilters(),
    defaultPath: dialogPath(getSuggestedFileName(storyJson)),
  });
  if (result.canceled || !result.filePath) return null;
  rememberDialogFolder(result.filePath);
  if (!sender.isDestroyed()) sender.send("save-path-picked");
  return chooseFile(result.filePath);
};

handleIpc(
  "save-story",
  async (event, storyJson: string, filePath?: unknown): Promise<SaveResult> => {
    const target = filePath ?? (await askSavePath(event.sender, storyJson));
    return target ? saveTo(target, storyJson) : null;
  },
);

handleIpc("save-story-as", async (event, storyJson: string): Promise<SaveResult> => {
  const target = await askSavePath(event.sender, storyJson);
  return target ? saveTo(target, storyJson) : null;
});

handleIpc(
  "autosave-story",
  async (_event, storyJson: string, filePath: unknown): Promise<string | null> => {
    const result = await saveTo(filePath, storyJson);
    return result && "error" in result ? result.error : null;
  },
);

/** Synchronous so the write completes before the renderer unloads. */
onIpc("autosave-story-on-close", (event, storyJson: string, filePath: unknown) => {
  try {
    const target = permittedPath(filePath);
    if (!target) throw refusedPath();
    writeFileAtomicSync(target, storyJson);
    fs.rmSync(recoveryFile(), { force: true });
    event.returnValue = null;
  } catch (error) {
    console.error("Error saving story file:", error);
    event.returnValue = describeWriteError(error);
  }
});

handleIpc("read-recovery", async (): Promise<string | null> => {
  try {
    return await fs.promises.readFile(recoveryFile(), "utf-8");
  } catch {
    return null;
  }
});

handleIpc("write-recovery", async (_event, json: string): Promise<string | null> => {
  try {
    await writeFileAtomic(recoveryFile(), json);
    return null;
  } catch (error) {
    console.error("Error writing recovery file:", error);
    return describeWriteError(error);
  }
});

handleIpc("clear-recovery", async (): Promise<void> => {
  await fs.promises.rm(recoveryFile(), { force: true }).catch((error) =>
    console.error("Error removing recovery file:", error),
  );
});

const reportPicked = async (sender: WebContents, channel: string, filePath: string) => {
  const size = await fs.promises.stat(filePath).then((stats) => stats.size, () => 0);
  if (!sender.isDestroyed()) sender.send(channel, path.basename(filePath), size);
};

handleIpc("open-story", async (event): Promise<StoryFileRead | null> => {
  let openedPath: string;
  try {
    const result = await dialog.showOpenDialog({
      filters: storyFileFilters(),
      properties: ["openFile"],
      defaultPath: dialogPath(),
    });
    if (result.canceled || result.filePaths.length === 0) return null;
    openedPath = result.filePaths[0];
  } catch (error) {
    console.error("Error showing the open dialog:", error);
    return null;
  }
  rememberDialogFolder(openedPath);
  await reportPicked(event.sender, "story-file-picked", openedPath);
  return readStoryFile(chooseFile(openedPath));
});

handleIpc("select-image-file", async (): Promise<ImageFile | null> => {
  try {
    const result = await dialog.showOpenDialog({
      properties: ["openFile"],
      defaultPath: dialogPath(),
      filters: [{ name: t("files.imageFiles"), extensions: IMAGE_EXTENSIONS }],
    });
    if (result.canceled || !result.filePaths.length) return null;
    const filePath = result.filePaths[0];
    rememberDialogFolder(filePath);
    return toImageFile(path.basename(filePath), await fs.promises.readFile(filePath, "base64"));
  } catch (error) {
    console.error("Error selecting image file:", error);
    return null;
  }
});

handleIpc("select-sound-file", async (event): Promise<SoundFileRead | null> => {
  try {
    const result = await dialog.showOpenDialog({
      properties: ["openFile"],
      defaultPath: dialogPath(),
      filters: [{ name: t("files.soundFiles"), extensions: SOUND_EXTENSIONS }],
    });
    if (result.canceled || !result.filePaths.length) return null;
    const filePath = result.filePaths[0];
    rememberDialogFolder(filePath);
    await reportPicked(event.sender, "sound-file-picked", filePath);
    return await readSoundFile(filePath);
  } catch (error) {
    console.error("Error selecting sound file:", error);
    return null;
  }
});

handleIpc("is-same-file", (_event, a: unknown, b: unknown) => {
  const [pathA, pathB] = [permittedPath(a), permittedPath(b)];
  return pathA && pathB ? isSameFile(pathA, pathB) : false;
});

handleIpc("open-story-by-path", async (_event, filePath: unknown): Promise<StoryFileRead> => {
  const target = typeof filePath === "string" && permittedPath(filePath);
  if (!target) return { filePath: String(filePath), error: describeReadError(refusedPath()) };
  return { ...(await readStoryFile(target)), filePath };
});

handleIpc(
  "export-story",
  async (
    _event,
    files: ExportFiles,
    title: string,
    format: ExportFormat,
    lastPath?: unknown,
  ): Promise<SaveResult> => {
    const fileName = getExportFileName(title, format);
    const lastExport = permittedPath(lastPath);
    const result = await dialog.showSaveDialog({
      filters:
        format === "zip"
          ? [{ name: t("files.zipFiles"), extensions: ["zip"] }]
          : [{ name: t("files.htmlFiles"), extensions: ["html"] }],
      defaultPath: lastExport ? path.join(path.dirname(lastExport), fileName) : dialogPath(fileName),
    });
    if (result.canceled || !result.filePath) return null;
    rememberDialogFolder(result.filePath);
    chooseFile(result.filePath);
    try {
      if (format === "zip") {
        const zip = new JSZip();
        getZipEntries(files).forEach(({ path: entry, content, base64 }) => zip.file(entry, content, { base64 }));
        await writeFileAtomic(result.filePath, await zip.generateAsync({ type: "uint8array" }));
      } else {
        await writeFileAtomic(result.filePath, files.html);
      }
      return { filePath: result.filePath };
    } catch (error) {
      console.error("Error exporting story:", error);
      return { error: describeWriteError(error) };
    }
  },
);

/** Merge bundle licence lists; missing or unreadable lists count as empty. */
handleIpc("read-third-party-licenses", async (): Promise<ThirdPartyLicense[]> => {
  const files = [
    path.join(__dirname, LICENSES_FILE),
    path.join(__dirname, "..", "renderer", LICENSES_FILE),
    path.join(__dirname, "..", "renderer", PRELOAD_LICENSES_FILE),
  ];
  const lists = await Promise.all(
    files.map(async (file) => {
      try {
        const list: unknown = JSON.parse(await fs.promises.readFile(file, "utf-8"));
        return isThirdPartyLicenses(list) ? list : [];
      } catch {
        return [];
      }
    }),
  );
  return mergeLicenses(lists);
});

/** Chromium's licences are beside Electron in development and in Resources on packaged macOS. */
handleIpc("open-chromium-licenses", async (): Promise<boolean> => {
  const executableDir = path.dirname(process.execPath);
  const file = [process.resourcesPath, executableDir, path.resolve(executableDir, "../../..")]
    .map((dir) => path.join(dir, CHROMIUM_LICENSES_FILE))
    .find((candidate) => fs.existsSync(candidate));
  return file ? (await shell.openPath(file)) === "" : false;
});

handleIpc("read-meaning-model", async (_event, id: string): Promise<Uint8Array | null> => {
  const model = MEANING_MODELS.find((m) => m.id === id);
  if (!model) return null;
  try {
    return new Uint8Array(await fs.promises.readFile(path.join(__dirname, "models", model.file)));
  } catch {
    return null;
  }
});

handleIpc("reveal-file", (_event, filePath: unknown): boolean => {
  const target = permittedPath(filePath);
  if (!target || !fs.existsSync(target)) return false;
  shell.showItemInFolder(target);
  return true;
});

onIpc("set-ui-scale", (event, uiScale: unknown) => {
  if (!isUiScale(uiScale)) return;
  event.sender.setZoomFactor(UI_ZOOM_FACTORS[uiScale]);
});

onIpc("set-color-mode", (event, colorMode: unknown) => {
  if (!isColorMode(colorMode)) return;
  const win = BrowserWindow.fromWebContents(event.sender);
  win?.setBackgroundColor(COLOR_TOKENS[colorMode].canvas);
  // The bundled icon stays dark; this only swaps the running app's icon.
  if (process.platform === "darwin") {
    app.dock.setIcon(dockIcon(colorMode));
  } else {
    win?.setIcon(appIcon(colorMode));
  }
  // setTitleBarOverlay is win32-only as of Electron 31.
  if (process.platform === "win32") {
    win?.setTitleBarOverlay(titleBarOverlay(colorMode));
  }
});
