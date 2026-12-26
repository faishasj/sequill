import { create } from "zustand";
import { DEFAULT_NEW_NODE, PATH_TYPE } from "@models";
import {
  createUserDataSlice,
  normalizeUserData,
  UserData,
  UserDataSlice,
} from "../../store/slices/user-data-slice";

const makeStore = () =>
  create<UserDataSlice>()((...a) => createUserDataSlice(...a));

const legacyUserData = {
  recentFiles: [],
  defaultFilePath: null,
  libraryViewMode: "list",
} as Omit<
  UserData,
  "colorMode" | "uiScale" | "language" | "autosave" | "checkForUpdates" | "imagePosition" | "pathDrop" | "newStories" | "newNodes" | "exportFormat" | "runMuted"
>;

describe("colorMode", () => {
  it("defaults to dark", () => {
    expect(makeStore().getState().userData.colorMode).toBe("dark");
  });

  it("updates without touching other user data", () => {
    const store = makeStore();
    store.getState().setUserData({ libraryViewMode: "grid" });
    store.getState().setUserData({ colorMode: "high-contrast" });

    expect(store.getState().userData).toMatchObject({
      colorMode: "high-contrast",
      libraryViewMode: "grid",
    });
  });

  it("keeps the default when loaded user data predates the field", () => {
    const store = makeStore();
    store.getState().setUserData(legacyUserData);

    expect(store.getState().userData.colorMode).toBe("dark");
  });
});

describe("uiScale", () => {
  it("defaults to the default size", () => {
    expect(makeStore().getState().userData.uiScale).toBe("default");
  });

  it("updates independently of colorMode", () => {
    const store = makeStore();
    store.getState().setUserData({ colorMode: "light" });
    store.getState().setUserData({ uiScale: "large" });

    expect(store.getState().userData).toMatchObject({
      colorMode: "light",
      uiScale: "large",
    });
  });
});

describe("normalizeUserData", () => {
  it("lists a recent story whose title isn't text as untitled", () => {
    const file = { filePath: "browser:a", modifiedAt: "2026-01-01", createdAt: "2026-01-01" };
    const recentFiles = [
      { ...file, title: { text: "Odd" } },
      { ...file, filePath: "browser:b", title: "The Lighthouse" },
    ] as unknown as UserData["recentFiles"];
    expect(normalizeUserData({ recentFiles }).recentFiles).toEqual([
      file,
      { ...file, filePath: "browser:b", title: "The Lighthouse" },
    ]);
  });

  it("fills appearance defaults for data saved before they existed", () => {
    expect(normalizeUserData(legacyUserData)).toEqual({
      ...legacyUserData,
      colorMode: "dark",
      uiScale: "default",
      language: "system",
      autosave: true,
      checkForUpdates: true,
      imagePosition: "above",
      pathDrop: "node",
      newStories: {},
      newNodes: DEFAULT_NEW_NODE,
      exportFormat: "html",
      runMuted: false,
    });
  });

  it("replaces unrecognised appearance values with defaults", () => {
    const corrupt = {
      ...legacyUserData,
      colorMode: "sepia",
      uiScale: "huge",
    } as unknown as UserData;

    expect(normalizeUserData(corrupt)).toMatchObject({
      colorMode: "dark",
      uiScale: "default",
    });
  });

  it("replaces unrecognised canvas, new node and export values with defaults", () => {
    const corrupt = {
      ...legacyUserData,
      imagePosition: "behind",
      pathDrop: "portal",
      newNodes: { pathType: "CONDITION", width: 20, height: 1.5, ignoreCapitalisation: "yes" },
      exportFormat: "pdf",
      runMuted: "yes",
    } as unknown as UserData;

    expect(normalizeUserData(corrupt)).toMatchObject({
      imagePosition: "above",
      pathDrop: "node",
      newNodes: DEFAULT_NEW_NODE,
      exportFormat: "html",
      runMuted: false,
    });
  });

  it("keeps each valid New nodes field beside invalid ones", () => {
    const saved = { ...legacyUserData, newNodes: { pathType: PATH_TYPE.AUTO, width: 9000 } };
    expect(normalizeUserData(saved as unknown as UserData).newNodes).toEqual({
      ...DEFAULT_NEW_NODE,
      pathType: PATH_TYPE.AUTO,
    });
  });

  it("drops a New stories model this build doesn't have, the default model and a minimum out of range", () => {
    for (const newStories of [
      { meaningModel: "gpt-9", meaningThreshold: 101 },
      { meaningModel: "potion-base-8M", meaningThreshold: 12.5 },
      { meaningModel: 3, meaningThreshold: "40" },
      // Typewriter is stored only when on, Remember progress only when off.
      { typewriter: false, rememberProgress: true },
      { typewriter: "on", rememberProgress: 0 },
      { typewriterSpeed: 0 },
      { typewriterSpeed: 1001 },
      { typewriterSpeed: "40" },
      "Large",
    ]) {
      expect(normalizeUserData({ ...legacyUserData, newStories } as unknown as UserData).newStories).toEqual({});
    }
  });

  it("keeps the New stories settings this build reads", () => {
    const newStories = {
      meaningModel: "mdbr-leaf-mt",
      meaningThreshold: 0,
      typewriter: true as const,
      typewriterSpeed: 40,
      rememberProgress: false as const,
    };
    expect(normalizeUserData({ ...legacyUserData, newStories }).newStories).toEqual(newStories);
  });

  it("keeps System as the color mode", () => {
    expect(normalizeUserData({ ...legacyUserData, colorMode: "system" }).colorMode).toBe("system");
  });

  it("keeps valid appearance values and every other field", () => {
    const saved: UserData = {
      ...legacyUserData,
      libraryViewMode: "grid",
      colorMode: "high-contrast",
      uiScale: "small",
      language: "en-GB",
      autosave: false,
      checkForUpdates: false,
      imagePosition: "below",
      pathDrop: "ask",
      newStories: { meaningModel: "mdbr-leaf-mt", meaningThreshold: 70 },
      newNodes: {
        pathType: PATH_TYPE.BUTTON,
        width: 240,
        height: 140,
        ignoreCapitalisation: true,
        ignorePunctuation: false,
      },
      exportFormat: "zip",
      runMuted: true,
    };

    expect(normalizeUserData(saved)).toEqual(saved);
  });
});

describe("language", () => {
  it("follows the system by default", () => {
    expect(makeStore().getState().userData.language).toBe("system");
  });

  it("follows the system for user data saved before the setting existed", () => {
    expect(normalizeUserData(legacyUserData).language).toBe("system");
  });

  it("replaces a language this build doesn't ship with the default", () => {
    const corrupt = { ...legacyUserData, language: "fr-FR" } as unknown as UserData;
    expect(normalizeUserData(corrupt).language).toBe("system");
  });

  it("never loads the pseudo-locale as a setting", () => {
    const corrupt = { ...legacyUserData, language: "en-XA" } as unknown as UserData;
    expect(normalizeUserData(corrupt).language).toBe("system");
  });
});

describe("autosave", () => {
  it("is on by default", () => {
    expect(makeStore().getState().userData.autosave).toBe(true);
  });

  it("stays on for user data saved before the setting existed", () => {
    expect(normalizeUserData(legacyUserData).autosave).toBe(true);
  });

  it("replaces a value that isn't a boolean with the default", () => {
    const corrupt = { ...legacyUserData, autosave: "no" } as unknown as UserData;
    expect(normalizeUserData(corrupt).autosave).toBe(true);
  });

  it("keeps the off switch", () => {
    expect(normalizeUserData({ ...legacyUserData, autosave: false }).autosave).toBe(false);
  });
});

describe("checkForUpdates", () => {
  it("is on by default", () => {
    expect(makeStore().getState().userData.checkForUpdates).toBe(true);
  });

  it("stays on for user data saved before the setting existed", () => {
    expect(normalizeUserData(legacyUserData).checkForUpdates).toBe(true);
  });

  it("replaces a value that isn't a boolean with the default", () => {
    const corrupt = { ...legacyUserData, checkForUpdates: "no" } as unknown as UserData;
    expect(normalizeUserData(corrupt).checkForUpdates).toBe(true);
  });

  it("keeps the off switch", () => {
    expect(normalizeUserData({ ...legacyUserData, checkForUpdates: false }).checkForUpdates).toBe(false);
  });
});

describe("storyExports", () => {
  it("is absent when loaded user data predates it", () => {
    expect(normalizeUserData(legacyUserData).storyExports).toBeUndefined();
  });

  it("keeps each story's format, last export path and time", () => {
    const storyExports = {
      "/stories/a.sequill": { format: "zip" as const, filePath: "/out/a.zip", exportedAt: "2026-11-29T10:58:00Z" },
      "/stories/b.sequill": { format: "html" as const },
    };
    expect(normalizeUserData({ ...legacyUserData, storyExports }).storyExports).toEqual(storyExports);
  });

  it("drops records with a format this build doesn't know, and fields of the wrong type", () => {
    const storyExports = {
      "/stories/a.sequill": { format: "pdf", filePath: "/out/a.pdf" },
      "/stories/b.sequill": { format: "html", filePath: 42, exportedAt: "2026-11-29T10:58:00Z" },
    } as unknown as UserData["storyExports"];
    expect(normalizeUserData({ ...legacyUserData, storyExports }).storyExports).toEqual({
      "/stories/b.sequill": { format: "html", exportedAt: "2026-11-29T10:58:00Z" },
    });
  });

  it("is absent when no record survives", () => {
    const storyExports = { "/a": null } as unknown as UserData["storyExports"];
    expect(normalizeUserData({ ...legacyUserData, storyExports }).storyExports).toBeUndefined();
  });
});
