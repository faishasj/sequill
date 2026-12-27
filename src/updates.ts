/** Packaged macOS/Windows builds use update.electronjs.org; Linux uses its package manager. */

export const UPDATE_HOST = "https://update.electronjs.org";

export const UPDATE_INTERVAL_MS = 4 * 60 * 60 * 1000;

export const canUpdate = (platform: string, isPackaged: boolean): boolean =>
  isPackaged && (platform === "darwin" || platform === "win32");

export const updatesOnPlatform = (navigatorPlatform: string): boolean => /^(Mac|Win)/i.test(navigatorPlatform);

/** `owner/name` of a GitHub repo URL as package.json's `repository` gives it, or null for another host. */
export const getGitHubRepo = (repositoryUrl: string): string | null => {
  const match = /github\.com[/:]([\w.-]+)\/([\w.-]+?)(?:\.git)?\/?$/.exec(repositoryUrl);
  return match ? `${match[1]}/${match[2]}` : null;
};

export const getUpdateFeedUrl = (repo: string, platform: string, arch: string, version: string): string =>
  `${UPDATE_HOST}/${repo}/${platform}-${arch}/${version}`;

/** The Updates setting in saved user data: on unless it's `false`, since it defaults to on. */
export const readUpdatesSetting = (userData: unknown): boolean =>
  !(typeof userData === "object" && userData !== null && (userData as { checkForUpdates?: unknown }).checkForUpdates === false);

export type UpdateNotice = "upToDate" | "downloading" | "ready" | "failed";

interface UpdateChecksOptions {
  /** Starts a check, which also downloads any update it finds. */
  check: () => void;
  notify: (notice: UpdateNotice) => void;
}

/** Background checks only notify when an update is ready; one the user asks for always gets an answer. */
export const createUpdateChecks = ({ check, notify }: UpdateChecksOptions) => {
  let state: "idle" | "checking" | "downloading" | "ready" = "idle";
  let asked = false;

  const start = () => {
    if (state !== "idle") return;
    state = "checking";
    check();
  };
  const finish = (notice: UpdateNotice) => {
    state = "idle";
    if (asked) notify(notice);
    asked = false;
  };

  return {
    isReady: () => state === "ready",
    checkInBackground: start,
    checkNow: () => {
      if (state === "ready") {
        notify("ready");
        return;
      }
      asked = true;
      if (state === "downloading") notify("downloading");
      else start();
    },
    onAvailable: () => {
      state = "downloading";
      if (asked) notify("downloading");
    },
    onNotAvailable: () => finish("upToDate"),
    onError: () => finish("failed"),
    onDownloaded: () => {
      state = "ready";
      asked = false;
      notify("ready");
    },
  };
};
