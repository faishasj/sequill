/**
 * @jest-environment jsdom
 */
import React from "react";
import { act, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router";
import { Story } from "@models";
import { useStore } from "@store";
import { useStoryFileHandlers } from "../../../features/story-editor/hooks/use-story-file-handlers";
import { SLOW_STORY_SIZE } from "../../../features/story-editor/hooks/opening-story";
import { node, sound, story as newStory } from "../../fixtures/storyBuilder";
import { installEditorDom, openStory } from "../../helpers/editor";
import { renderWithTheme } from "../../helpers/renderWithTheme";

type MenuItem = "onNew" | "onOpen" | "onOpenFile" | "onSave" | "onSaveAs" | "onOpenExample" | "onDownload";

const menu: Partial<Record<MenuItem, (argument?: string) => void>> = {};
const listen = (item: MenuItem) => (run: (argument?: string) => void) => {
  menu[item] = run;
  return () => delete menu[item];
};

const api = {
  autosaveStory: jest.fn(),
  saveStory: jest.fn(),
  saveStoryAs: jest.fn(),
  downloadStory: jest.fn(),
  openStory: jest.fn(),
  openStoryByPath: jest.fn(),
  takeFileToOpen: jest.fn(),
  isSameFile: jest.fn(),
  writeRecovery: jest.fn(),
  clearRecovery: jest.fn(),
};

beforeAll(() =>
  installEditorDom({
    ...api,
    onNew: listen("onNew"),
    onOpen: listen("onOpen"),
    onOpenFile: listen("onOpenFile"),
    onSave: listen("onSave"),
    onSaveAs: listen("onSaveAs"),
    onOpenExample: listen("onOpenExample"),
    onDownload: listen("onDownload"),
  } as unknown as Partial<typeof window.menuAPI>),
);

beforeEach(() => {
  Object.values(api).forEach((mock) => mock.mockReset().mockResolvedValue(null));
  api.isSameFile.mockImplementation(async (a: string, b: string) => a === b);
});

const Editor = () => <>{useStoryFileHandlers().dialogs}</>;

const FILE = "/stories/storm.json";
const state = () => useStore.getState();
const choose = (item: MenuItem, argument?: string) => act(async () => menu[item](argument));
const rename = (title: string) => act(() => state().updateStory({ title }, "rename"));
const discardDialog = () => screen.findByRole("dialog", { name: "Discard unsaved changes?" });

const setup = async (filePath: string | null = null, story: Partial<Story> = {}) => {
  openStory({ title: "Storm", ...story });
  act(() => state().loadStory(state().story, filePath));
  await act(async () => {
    renderWithTheme(
      <MemoryRouter>
        <Editor />
      </MemoryRouter>,
    );
  });
};

const file = (filePath: string, title: string, extra: Partial<Story> = {}) => ({
  filePath,
  storyJson: JSON.stringify(newStory([node("start", "Start")], [], { title, ...extra })),
});

describe("saving", () => {
  it("asks where to save a new story, then saves there", async () => {
    await setup(null, { sounds: [sound("bell")] });
    api.saveStory.mockResolvedValue({ filePath: FILE });
    rename("Gale");
    await choose("onSave");
    expect(api.saveStory).toHaveBeenCalledWith(expect.any(String), undefined, expect.any(Function));
    expect(JSON.parse(api.saveStory.mock.calls[0][0])).toMatchObject({ title: "Gale", sounds: [{ id: "bell" }] });
    expect(state().filePath).toBe(FILE);
    expect(state().userData.recentFiles[0]).toMatchObject({ filePath: FILE });
    expect(document.title).toContain("Gale");

    await choose("onSave");
    expect(api.saveStory).toHaveBeenLastCalledWith(expect.any(String), FILE);
  });

  it("saves a copy under another name", async () => {
    await setup(FILE);
    api.saveStoryAs.mockResolvedValue({ filePath: "/stories/copy.json" });
    await choose("onSaveAs");
    expect(state().filePath).toBe("/stories/copy.json");
  });

  it("changes nothing when cancelled, and reports a failure", async () => {
    await setup();
    await choose("onSave");
    expect(state().filePath).toBeNull();
    api.saveStory.mockResolvedValue({ error: "disk full" });
    await choose("onSave");
    expect(state().filePath).toBeNull();
    expect(state().layout.errorMessage).toBe("Couldn't save the story: disk full");
  });

  it("says it's saving until the file is written", async () => {
    await setup(FILE);
    let finish: (result: { filePath: string }) => void;
    api.saveStory.mockReturnValue(new Promise((resolve) => (finish = resolve)));
    act(() => void menu.onSave());
    await waitFor(() => expect(api.saveStory).toHaveBeenCalled());
    expect(state().layout.savingFile).toBe(true);
    await act(async () => finish({ filePath: FILE }));
    expect(state().layout.savingFile).toBe(false);
  });

  it.each(["onSave", "onSaveAs"] as const)("says it's saving only once %s has a place to save", async (item) => {
    await setup();
    let pick: () => void;
    let finish: (result: { filePath: string } | null) => void;
    const ask = (onPicked: () => void) => {
      pick = onPicked;
      return new Promise((resolve) => (finish = resolve));
    };
    api.saveStory.mockImplementation((_json, _path, onPicked) => ask(onPicked));
    api.saveStoryAs.mockImplementation((_json, onPicked) => ask(onPicked));
    act(() => void menu[item]());
    await waitFor(() => expect(pick).toBeDefined());
    expect(state().layout.savingFile).toBe(false);
    act(() => pick());
    expect(state().layout.savingFile).toBe(true);
    await act(async () => finish({ filePath: FILE }));
    expect(state().layout.savingFile).toBe(false);
  });

  it("stops saying it's saving when a save fails", async () => {
    await setup();
    api.saveStoryAs.mockImplementation((_json, onPicked) => {
      onPicked();
      return Promise.reject(new Error("gone"));
    });
    await act(async () => {
      await expect(menu.onSaveAs() as unknown as Promise<void>).rejects.toThrow("gone");
    });
    expect(state().layout.savingFile).toBe(false);
  });

  it("downloads the story", async () => {
    await setup();
    await choose("onDownload");
    expect(api.downloadStory).toHaveBeenCalledWith(expect.stringContaining("Storm"), "Storm");
  });
});

describe("opening", () => {
  it("opens the chosen file with its sounds", async () => {
    await setup();
    api.openStory.mockResolvedValue(file("/stories/gale.json", "Gale", { sounds: [sound("bell")] }));
    await choose("onOpen");
    expect(state()).toMatchObject({ filePath: "/stories/gale.json", story: { title: "Gale", sounds: [sound("bell")] } });
    expect(state().userData.recentFiles[0]).toMatchObject({ filePath: "/stories/gale.json" });
  });

  it("asks before discarding changes that weren't saved", async () => {
    await setup();
    rename("Gale");
    api.openStory.mockResolvedValue(file("/stories/squall.json", "Squall"));
    await choose("onOpen");
    await discardDialog();
    await userEvent.click(screen.getByRole("button", { name: "Cancel" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    expect(state().story.title).toBe("Gale");

    await choose("onOpen");
    await discardDialog();
    await userEvent.click(screen.getByRole("button", { name: "Discard changes" }));
    expect(state().story.title).toBe("Squall");
  });

  it("shows no opening notice behind a question or after a file that can't be opened", async () => {
    await setup();
    rename("Gale");
    const large = { script: "x".repeat(SLOW_STORY_SIZE) };
    api.openStory.mockResolvedValue(file("/stories/squall.sequill", "Squall", large));
    await choose("onOpen");
    await discardDialog();
    expect(state().layout.openingTitle).toBeNull();
    await userEvent.click(screen.getByRole("button", { name: "Discard changes" }));
    expect(state().layout.openingTitle).toBe("squall");
    await waitFor(() => expect(state().story.title).toBe("Squall"));

    act(() => state().setLayout({ openingTitle: null }));
    api.openStory.mockResolvedValue({ filePath: "/stories/notes.json", storyJson: `"${large.script}"` });
    await choose("onOpen");
    await waitFor(() => expect(state().layout.errorMessage).toContain("notes"));
    expect(state().layout.openingTitle).toBeNull();
  });

  it("saves changes to the story's file instead of asking", async () => {
    await setup(FILE);
    rename("Gale");
    api.openStory.mockResolvedValue(file("/stories/squall.json", "Squall"));
    await choose("onOpen");
    await waitFor(() => expect(state().story.title).toBe("Squall"));
    expect(api.autosaveStory).toHaveBeenCalledWith(expect.stringContaining("Gale"), FILE);
  });

  it("reports a file that isn't a story", async () => {
    await setup();
    api.openStory.mockResolvedValue({ filePath: "/stories/notes.json", storyJson: "[]" });
    await choose("onOpen");
    expect(state().layout.errorMessage).toContain("notes");
    expect(state().story.title).toBe("Storm");
  });

  it("opens a file the system hands over, unless it's already open", async () => {
    await setup(FILE);
    api.openStoryByPath.mockResolvedValue(file("/stories/gale.json", "Gale"));
    api.takeFileToOpen.mockResolvedValue({ filePath: FILE });
    await choose("onOpenFile");
    expect(api.openStoryByPath).not.toHaveBeenCalled();
    api.takeFileToOpen.mockResolvedValue({ filePath: "/stories/gale.json" });
    await choose("onOpenFile");
    await waitFor(() => expect(state().story.title).toBe("Gale"));
  });

  describe("a story kept in the browser, from Recent", () => {
    const KEY = "browser:gale";
    const keepOpenedStory = jest.fn();

    beforeEach(async () => {
      window.menuAPI.keepOpenedStory = keepOpenedStory.mockReset().mockResolvedValue("no longer waiting");
      await setup(FILE);
      const at = "2026-01-01T00:00:00.000Z";
      act(() => state().setUserData({ recentFiles: [{ filePath: KEY, title: "Gale", modifiedAt: at, createdAt: at }] }));
      api.takeFileToOpen.mockResolvedValue({ filePath: KEY, request: 1 });
    });
    afterEach(() => {
      delete window.menuAPI.keepOpenedStory;
      state().setUserData({ recentFiles: [] });
    });

    it("opens as saved, without importing it again", async () => {
      api.openStoryByPath.mockResolvedValue(file(KEY, "Gale"));
      await choose("onOpenFile");
      await waitFor(() => expect(state().story.title).toBe("Gale"));
      expect(state().filePath).toBe(KEY);
      expect(keepOpenedStory).not.toHaveBeenCalled();
    });

    it("is named by its title when it's gone", async () => {
      api.openStoryByPath.mockResolvedValue({ filePath: KEY, missing: true });
      await choose("onOpenFile");
      await waitFor(() => expect(state().layout.errorMessage).toContain("Gale"));
      expect(state().story.title).toBe("Storm");
    });
  });

  it("opens an example as an unsaved story", async () => {
    await setup(FILE);
    await choose("onOpenExample", "bitquest");
    await waitFor(() => expect(state().story.theme).toBe("bitquest"));
    expect(state().filePath).toBeNull();
  });
});

describe("a new story", () => {
  it("replaces the open one once created", async () => {
    await setup(FILE);
    await choose("onNew");
    await userEvent.type(await screen.findByLabelText("Title"), "Gale");
    expect(state().story.title).toBe("Storm");
    await userEvent.click(screen.getByRole("button", { name: "Create story" }));
    await waitFor(() => expect(state().story.title).toBe("Gale"));
    expect(state().filePath).toBeNull();
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
  });
});

describe("leaving the page", () => {
  it("is refused while changes aren't saved", async () => {
    await setup();
    const leave = () => window.dispatchEvent(new Event("beforeunload", { cancelable: true }));
    expect(leave()).toBe(true);
    rename("Gale");
    expect(leave()).toBe(false);
  });
});
