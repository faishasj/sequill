import { APP_MENU_EXAMPLES, getAppMenu, getAppMenuActions } from "../app-menu";
import { COMMAND_SPECS, CommandSpec } from "../features/commands/command-specs";
import { exampleStories } from "../examples";
import { t } from "../i18n";

/** Chords a browser keeps for itself: a page can't take them over. */
const BROWSER_RESERVED = ["Mod+N", "Mod+T", "Mod+W", "Mod+Shift+N", "Mod+Shift+T", "Mod+Shift+W"];

const actionsOf = (platform: Parameters<typeof getAppMenu>[0]) =>
  getAppMenuActions(getAppMenu(platform)).map((item) => item.action);

const shortcutsOf = (platform: Parameters<typeof getAppMenu>[0]) =>
  getAppMenuActions(getAppMenu(platform)).flatMap((item) => (item.shortcut ? [item.shortcut] : []));

const rolesOf = (platform: Parameters<typeof getAppMenu>[0]) =>
  getAppMenu(platform).flatMap((group) => group.items.flatMap((item) => (item.type === "role" ? [item.role] : [])));

describe("getAppMenu", () => {
  it("keeps About in the app menu on macOS and in Help elsewhere", () => {
    const [app, , , help] = getAppMenu("mac");
    expect(app.label).toBeNull();
    expect(getAppMenuActions([app]).map((item) => item.action)).toEqual(["about", "settings"]);
    expect(getAppMenuActions([help]).map((item) => item.action)).toEqual([
      "docs",
      "reportProblem",
      "crashReports",
      "licenses",
    ]);
    const desktop = getAppMenu("desktop");
    expect(getAppMenuActions([desktop[0]]).map((item) => item.action)).toEqual(["settings"]);
    expect(getAppMenuActions([desktop[3]]).map((item) => item.action)).toEqual([
      "docs",
      "reportProblem",
      "crashReports",
      "licenses",
      "about",
    ]);
  });

  it("lists crash reports and Report a problem only on the desktop", () => {
    expect(actionsOf("web")).not.toContain("reportProblem");
    expect(actionsOf("web")).not.toContain("crashReports");
  });

  it("lists Check for updates in the app menu only where Sequill can update itself", () => {
    const appActions = (platform: "mac" | "desktop") =>
      getAppMenuActions([getAppMenu(platform, { updates: true })[0]]).map((item) => item.action);
    expect(appActions("mac")).toEqual(["about", "checkForUpdates", "settings"]);
    expect(appActions("desktop")).toEqual(["settings", "checkForUpdates"]);
    for (const platform of ["mac", "desktop", "web"] as const) {
      expect(actionsOf(platform)).not.toContain("checkForUpdates");
    }
  });

  it("gives the desktop app Exit and the native roles, and the web neither", () => {
    expect(actionsOf("desktop")).toContain("exit");
    expect(rolesOf("mac")).toEqual(expect.arrayContaining(["hide", "quit", "cut", "copy", "paste"]));
    expect(actionsOf("web")).not.toContain("exit");
    expect(rolesOf("web")).toEqual([]);
  });

  it("offers Download only on the web", () => {
    expect(actionsOf("web")).toContain("download");
    expect(actionsOf("mac")).not.toContain("download");
    expect(actionsOf("desktop")).not.toContain("download");
  });

  it("lists developer tools only when asked", () => {
    expect(rolesOf("desktop")).not.toContain("toggleDevTools");
    const help = getAppMenu("desktop", { devTools: true })[3];
    expect(help.items).toContainEqual({ type: "role", role: "toggleDevTools" });
  });

  it("gives each menu shortcut to the native command with it", () => {
    const native = (Object.values(COMMAND_SPECS) as CommandSpec[])
      .filter((spec) => spec.native)
      .flatMap((spec) => spec.shortcuts ?? []);
    expect([...new Set(shortcutsOf("desktop"))].sort()).toEqual([...native].sort());
    expect([...new Set(shortcutsOf("mac"))].sort()).toEqual([...native].sort());
  });

  it("gives the web no shortcut a browser keeps", () => {
    expect(shortcutsOf("web").filter((s) => BROWSER_RESERVED.includes(s))).toEqual([]);
    const commands = (Object.values(COMMAND_SPECS) as CommandSpec[])
      .filter((spec) => !spec.native)
      .flatMap((spec) => spec.shortcuts ?? []);
    expect(commands.filter((s) => BROWSER_RESERVED.includes(s))).toEqual([]);
    expect(shortcutsOf("web")).not.toContain("Mod+N");
  });

  it("lists the ten latest recent stories under Open recent", () => {
    const recentStories = Array.from({ length: 12 }, (_, i) => ({ filePath: `/${i}.sequill`, title: `Story ${i}` }));
    for (const platform of ["mac", "desktop", "web"] as const) {
      const items = getAppMenuActions(getAppMenu(platform, { recentStories })).filter(
        (item) => item.action === "openRecent",
      );
      expect(items).toHaveLength(10);
      expect(items[0]).toMatchObject({ value: "/0.sequill", text: "Story 0" });
    }
  });

  it("gives no submenu label an ellipsis", () => {
    for (const platform of ["mac", "desktop", "web"] as const) {
      const labels = getAppMenu(platform)
        .flatMap((group) => group.items)
        .flatMap((item) => (item.type === "submenu" ? [t(item.label)] : []));
      expect(labels).toHaveLength(2);
      expect(labels.filter((label) => label.endsWith("…"))).toEqual([]);
    }
  });

  it("lists every example story under Open example", () => {
    expect(APP_MENU_EXAMPLES.map((example) => example.theme).sort()).toEqual(
      exampleStories.map((story) => story.theme).sort(),
    );
    for (const example of APP_MENU_EXAMPLES) {
      const story = exampleStories.find((s) => s.theme === example.theme);
      expect(example.title.startsWith(`${story?.title} (`)).toBe(true);
    }
  });
});
