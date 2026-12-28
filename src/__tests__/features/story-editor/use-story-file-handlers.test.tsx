/**
 * @jest-environment jsdom
 */
import React from "react";
import { act, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router";
import { Inspector } from "@features/story-editor/components/inspector/inspector.component";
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
        <Inspector width={320} />
      </MemoryRouter>,
    );
  });
};

const typeAnchor = async (anchor: string) => {
  act(() => {
    state().setSelection(["start"], []);
    state().setLayout({ inspectorTab: "properties" });
  });
  await userEvent.type(screen.getByLabelText("Anchor"), anchor);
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

  it.each([
    ["onSave", api.saveStory],
    ["onSaveAs", api.saveStoryAs],
    ["onDownload", api.downloadStory],
  ] as const)("includes an anchor that's still being typed, for %s", async (item, save) => {
    await setup();
    await typeAnchor("dawn");
    await choose(item);
    expect(JSON.parse(save.mock.calls[0][0]).nodes[0].data.anchor).toBe("dawn");
    expect(screen.getByLabelText("Anchor")).toHaveFocus();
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

describe("choosing a story while another is still opening", () => {
  const SQUALL = "/stories/squall.sequill";
  const GALE = "/stories/gale.sequill";
  const TITLES: Record<string, string> = { [SQUALL]: "Squall", [GALE]: "Gale" };
  const reads = new Map<string, (read: ReturnType<typeof file>) => void>();
  const reading = (filePath: string) => new Promise((resolve) => reads.set(filePath, resolve));
  // `choose` would wait for the read to finish.
  const start = (item: MenuItem, argument?: string) => act(async () => void menu[item](argument));
  const finishReading = (filePath: string) => act(async () => reads.get(filePath)(file(filePath, TITLES[filePath])));
  const pickInDialog = (filePath: string) => {
    api.openStory.mockImplementationOnce((onPicked: (name: string, size: number) => void) => {
      onPicked(filePath, 0);
      return reading(filePath);
    });
    return start("onOpen");
  };
  const chooseRecent = (filePath: string) => {
    api.takeFileToOpen.mockResolvedValueOnce({ filePath, request: 1 });
    return start("onOpenFile");
  };

  beforeEach(async () => {
    reads.clear();
    await setup(FILE);
    api.openStoryByPath.mockImplementation(reading);
  });

  const pickThenRecent = async () => {
    await pickInDialog(SQUALL);
    await chooseRecent(GALE);
  };
  const recentThenPick = async () => {
    await chooseRecent(SQUALL);
    await pickInDialog(GALE);
  };
  const orders: [string, () => Promise<void>][] = [
    ["a recent story chosen after a pick", pickThenRecent],
    ["a pick made after choosing a recent story", recentThenPick],
  ];

  it.each(orders)("opens %s when it's read last", async (_name, chooseBoth) => {
    await chooseBoth();
    await finishReading(SQUALL);
    expect(state().story.title).toBe("Storm");
    await finishReading(GALE);
    expect(state().story.title).toBe("Gale");
  });

  it.each(orders)("keeps %s when it's read first", async (_name, chooseBoth) => {
    await chooseBoth();
    await finishReading(GALE);
    expect(state().story.title).toBe("Gale");
    await finishReading(SQUALL);
    expect(state().story.title).toBe("Gale");
  });

  it("asks only about the later one", async () => {
    await setup();
    rename("Breeze");
    await pickThenRecent();
    await finishReading(SQUALL);
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    await finishReading(GALE);
    await discardDialog();
    await userEvent.click(screen.getByRole("button", { name: "Discard changes" }));
    expect(state().story.title).toBe("Gale");
  });

  it("drops one already asking to discard changes", async () => {
    await setup();
    rename("Breeze");
    await pickInDialog(SQUALL);
    await finishReading(SQUALL);
    await discardDialog();
    await chooseRecent(GALE);
    await userEvent.click(screen.getByRole("button", { name: "Discard changes" }));
    expect(state().story.title).toBe("Breeze");
    await finishReading(GALE);
    await discardDialog();
    await userEvent.click(screen.getByRole("button", { name: "Discard changes" }));
    expect(state().story.title).toBe("Gale");
  });

  it("opens the later one while a picked file is being kept in the browser", async () => {
    let keep: (error: string | null) => void;
    window.menuAPI.keepOpenedStory = jest.fn(() => new Promise<string | null>((resolve) => (keep = resolve)));
    await pickInDialog(SQUALL);
    await finishReading(SQUALL);
    await chooseRecent(GALE);
    await act(async () => keep(null));
    delete window.menuAPI.keepOpenedStory;
    expect(state().story.title).toBe("Storm");
    await finishReading(GALE);
    expect(state().story.title).toBe("Gale");
  });

  it("stays on the open story when that's the later choice", async () => {
    await pickInDialog(SQUALL);
    await chooseRecent(FILE);
    await finishReading(SQUALL);
    expect(state().story.title).toBe("Storm");
  });

  it("keeps an example opened after a pick", async () => {
    await pickInDialog(SQUALL);
    await start("onOpenExample", "bitquest");
    await finishReading(SQUALL);
    expect(state().story.theme).toBe("bitquest");
  });

  it("keeps asking about an example chosen after a pick", async () => {
    await setup();
    rename("Breeze");
    await pickInDialog(SQUALL);
    await start("onOpenExample", "bitquest");
    await discardDialog();
    await finishReading(SQUALL);
    await userEvent.click(screen.getByRole("button", { name: "Discard changes" }));
    expect(state().story.theme).toBe("bitquest");
  });

  it("isn't stopped by a cancelled dialog", async () => {
    await chooseRecent(GALE);
    await start("onOpen");
    await finishReading(GALE);
    expect(state().story.title).toBe("Gale");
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

  it("is refused while an anchor is still being typed", async () => {
    await setup();
    await typeAnchor("dawn");
    act(() => void expect(window.dispatchEvent(new Event("beforeunload", { cancelable: true }))).toBe(false));
  });
});
