import {
  canUpdate,
  createUpdateChecks,
  getGitHubRepo,
  getUpdateFeedUrl,
  readUpdatesSetting,
  updatesOnPlatform,
} from "../updates";
import { repository } from "../../package.json";

describe("canUpdate", () => {
  it("updates packaged builds on macOS and Windows", () => {
    expect(canUpdate("darwin", true)).toBe(true);
    expect(canUpdate("win32", true)).toBe(true);
  });

  it("leaves Linux packages and development builds alone", () => {
    expect(canUpdate("linux", true)).toBe(false);
    expect(canUpdate("darwin", false)).toBe(false);
  });
});

describe("getGitHubRepo", () => {
  it("reads owner and name from the URLs package.json can hold", () => {
    expect(getGitHubRepo("git+https://github.com/faishasj/sequill.git")).toBe("faishasj/sequill");
    expect(getGitHubRepo("https://github.com/faishasj/sequill")).toBe("faishasj/sequill");
    expect(getGitHubRepo("git@github.com:faishasj/sequill.git")).toBe("faishasj/sequill");
  });

  it("finds the repo in this package.json", () => {
    expect(getGitHubRepo(repository.url)).toMatch(/^faishasj\/[\w.-]+$/);
  });

  it("is null for another host", () => {
    expect(getGitHubRepo("https://gitlab.com/faishasj/sequill.git")).toBeNull();
  });
});

describe("getUpdateFeedUrl", () => {
  it("asks update.electronjs.org for this platform and version", () => {
    expect(getUpdateFeedUrl("faishasj/sequill", "darwin", "arm64", "1.0.0")).toBe(
      "https://update.electronjs.org/faishasj/sequill/darwin-arm64/1.0.0",
    );
  });
});

describe("readUpdatesSetting", () => {
  it("is on unless the saved setting is off", () => {
    expect(readUpdatesSetting({ checkForUpdates: false })).toBe(false);
    expect(readUpdatesSetting({ checkForUpdates: true })).toBe(true);
    expect(readUpdatesSetting({})).toBe(true);
    expect(readUpdatesSetting(null)).toBe(true);
  });
});

describe("updatesOnPlatform", () => {
  it("shows the Updates setting on macOS and Windows only", () => {
    expect(updatesOnPlatform("MacIntel")).toBe(true);
    expect(updatesOnPlatform("Win32")).toBe(true);
    expect(updatesOnPlatform("Linux x86_64")).toBe(false);
    expect(updatesOnPlatform("")).toBe(false);
  });
});

describe("createUpdateChecks", () => {
  const setUp = () => {
    const check = jest.fn();
    const notify = jest.fn();
    return { check, notify, checks: createUpdateChecks({ check, notify }) };
  };

  it("keeps background checks quiet until an update is ready", () => {
    const { check, notify, checks } = setUp();
    checks.checkInBackground();
    checks.onNotAvailable();
    checks.checkInBackground();
    checks.onError();
    checks.checkInBackground();
    checks.onAvailable();
    expect(check).toHaveBeenCalledTimes(3);
    expect(notify).not.toHaveBeenCalled();
    checks.onDownloaded();
    expect(notify.mock.calls).toEqual([["ready"]]);
  });

  it("answers a check the user asks for, once", () => {
    const { notify, checks } = setUp();
    checks.checkNow();
    checks.onNotAvailable();
    expect(notify.mock.calls).toEqual([["upToDate"]]);
    checks.checkInBackground();
    checks.onNotAvailable();
    expect(notify).toHaveBeenCalledTimes(1);
    checks.checkNow();
    checks.onError();
    expect(notify).toHaveBeenLastCalledWith("failed");
  });

  it("says an update is downloading, then that it's ready", () => {
    const { notify, checks } = setUp();
    checks.checkNow();
    checks.onAvailable();
    checks.onDownloaded();
    expect(notify.mock.calls).toEqual([["downloading"], ["ready"]]);
  });

  it("reports a download that fails after the user asked", () => {
    const { check, notify, checks } = setUp();
    checks.checkNow();
    checks.onAvailable();
    checks.onError();
    expect(notify.mock.calls).toEqual([["downloading"], ["failed"]]);
    checks.checkNow();
    expect(check).toHaveBeenCalledTimes(2);
  });

  it("joins a background check that's already running", () => {
    const { check, notify, checks } = setUp();
    checks.checkInBackground();
    checks.checkNow();
    expect(check).toHaveBeenCalledTimes(1);
    checks.onNotAvailable();
    expect(notify.mock.calls).toEqual([["upToDate"]]);
  });

  it("answers straight away while a background download runs", () => {
    const { check, notify, checks } = setUp();
    checks.checkInBackground();
    checks.onAvailable();
    checks.checkNow();
    expect(check).toHaveBeenCalledTimes(1);
    expect(notify.mock.calls).toEqual([["downloading"]]);
  });

  it("offers the restart again instead of checking once an update is ready", () => {
    const { check, notify, checks } = setUp();
    checks.checkInBackground();
    checks.onAvailable();
    checks.onDownloaded();
    checks.checkNow();
    checks.checkInBackground();
    expect(check).toHaveBeenCalledTimes(1);
    expect(notify.mock.calls).toEqual([["ready"], ["ready"]]);
  });

  it("answers when a check fails before it returns", () => {
    const notify = jest.fn();
    const checks = createUpdateChecks({ check: () => checks.onError(), notify });
    checks.checkNow();
    expect(notify.mock.calls).toEqual([["failed"]]);
  });
});
