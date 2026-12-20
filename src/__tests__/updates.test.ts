import { canUpdate, getGitHubRepo, getUpdateFeedUrl, readUpdatesSetting, updatesOnPlatform } from "../updates";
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
