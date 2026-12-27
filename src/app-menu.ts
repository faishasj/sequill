/** Shared desktop and web menu definitions; no renderer-only imports. */
import type { MessageKey } from "./i18n";

/** Actions map to `window.menuAPI` listeners unless noted. */
export type AppMenuAction =
  | "about"
  /** Desktop only, on installs that can update themselves. */
  | "checkForUpdates"
  | "settings"
  | "new"
  | "open"
  | "openRecent"
  | "openExample"
  | "save"
  | "saveAs"
  | "download"
  | "undo"
  | "redo"
  | "docs"
  /** Desktop only: pre-fill the GitHub issue form. */
  | "reportProblem"
  /** Desktop only: opens the folder of crash reports. */
  | "crashReports"
  | "licenses"
  | "exit";

export type AppMenuRole = "cut" | "copy" | "paste" | "hide" | "hideOthers" | "unhide" | "quit" | "toggleDevTools";

export type AppMenuItem =
  | {
      type: "action";
      action: AppMenuAction;
      label: MessageKey;
      /** As `COMMAND_SPECS` writes it (`Mod+S`); the command with this shortcut is `native`. */
      shortcut?: string;
      /** For `openExample`: the example's theme. For `openRecent`: the story's file path. */
      value?: string;
      /** Shown as it is, in place of `label` (a story's title). */
      text?: string;
    }
  | { type: "submenu"; label: MessageKey; items: AppMenuItem[] }
  | { type: "role"; role: AppMenuRole }
  | { type: "separator" };

export interface AppMenuGroup {
  /** The menu's title; null for the app's own menu, titled with the app's name. */
  label: MessageKey | null;
  items: AppMenuItem[];
}

export type AppMenuPlatform = "mac" | "desktop" | "web";

export const APP_MENU_EXAMPLES: { theme: string; title: string }[] = [
  { theme: "inkwell", title: "The Last Light (Inkwell)" },
  { theme: "phosphor", title: "Terminal Access (Phosphor)" },
  { theme: "chatter", title: "2:17 AM (Chatter)" },
  { theme: "spotlight", title: "The Audition (Spotlight)" },
  { theme: "bitquest", title: "Dungeon of DOOM.EXE (Bitquest)" },
];

export interface RecentStory {
  filePath: string;
  title: string;
}

const MAX_RECENT_STORIES = 10;

const separator: AppMenuItem = { type: "separator" };

const action = (
  name: AppMenuAction,
  label: MessageKey,
  shortcut?: string,
): AppMenuItem => ({ type: "action", action: name, label, ...(shortcut && { shortcut }) });

/**
 * Web has no New shortcut (browser-reserved), Cut/Copy/Paste menu items or Exit; Download saves a
 * browser-stored story as a file.
 */
export const getAppMenu = (
  platform: AppMenuPlatform,
  { devTools = false, updates = false, recentStories = [] as RecentStory[] } = {},
): AppMenuGroup[] => {
  const mac = platform === "mac";
  const web = platform === "web";
  const checkForUpdates = updates ? [action("checkForUpdates", "menu.checkForUpdates")] : [];
  const app: AppMenuGroup = {
    label: null,
    items: [
      ...(mac ? [action("about", "menu.about"), ...checkForUpdates, separator] : []),
      action("settings", "menu.settings", "Mod+,"),
      ...(mac ? [] : checkForUpdates),
      ...(mac
        ? ([
            separator,
            { type: "role", role: "hide" },
            { type: "role", role: "hideOthers" },
            { type: "role", role: "unhide" },
            separator,
            { type: "role", role: "quit" },
          ] as AppMenuItem[])
        : []),
    ],
  };
  const file: AppMenuGroup = {
    label: "menu.file",
    items: [
      action("new", "menu.new", web ? undefined : "Mod+N"),
      action("open", "menu.open", "Mod+O"),
      {
        type: "submenu",
        label: "menu.openRecent",
        items: recentStories.slice(0, MAX_RECENT_STORIES).map(({ filePath, title }) => ({
          type: "action",
          action: "openRecent",
          label: "menu.openRecent",
          value: filePath,
          text: title,
        })),
      },
      {
        type: "submenu",
        label: "menu.openExample",
        items: APP_MENU_EXAMPLES.map(({ theme, title }) => ({
          type: "action",
          action: "openExample",
          label: "menu.openExample",
          value: theme,
          text: title,
        })),
      },
      separator,
      action("save", "menu.save", "Mod+S"),
      action("saveAs", "menu.saveAs", "Mod+Shift+S"),
      ...(web ? [action("download", "menu.download")] : [separator, action("exit", "menu.exit")]),
    ],
  };
  const edit: AppMenuGroup = {
    label: "menu.edit",
    items: [
      action("undo", "menu.undo", "Mod+Z"),
      action("redo", "menu.redo", "Mod+Shift+Z"),
      ...(web
        ? []
        : ([
            separator,
            { type: "role", role: "cut" },
            { type: "role", role: "copy" },
            { type: "role", role: "paste" },
          ] as AppMenuItem[])),
    ],
  };
  const help: AppMenuGroup = {
    label: "menu.help",
    items: [
      action("docs", "menu.docs"),
      ...(web
        ? []
        : [action("reportProblem", "menu.reportProblem"), action("crashReports", "menu.showCrashReports"), separator]),
      action("licenses", "menu.licenses"),
      ...(devTools ? ([separator, { type: "role", role: "toggleDevTools" }] as AppMenuItem[]) : []),
      ...(mac ? [] : [separator, action("about", "menu.about")]),
    ],
  };
  return web ? [file, edit, app, help] : [app, file, edit, help];
};

export const getAppMenuActions = (groups: AppMenuGroup[]) => {
  const walk = (items: AppMenuItem[]): Extract<AppMenuItem, { type: "action" }>[] =>
    items.flatMap((item) =>
      item.type === "action" ? [item] : item.type === "submenu" ? walk(item.items) : [],
    );
  return groups.flatMap((group) => walk(group.items));
};
