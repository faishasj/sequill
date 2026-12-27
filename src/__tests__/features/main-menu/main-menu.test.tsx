/**
 * @jest-environment jsdom
 */
import React from "react";
import { act, fireEvent, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Navigate, Route, Routes } from "react-router";
import { useStore } from "@store";
import { MainMenu } from "../../../features/main-menu/components/main-menu/main-menu.component";
import { useStoryFileHandlers } from "../../../features/story-editor/hooks/use-story-file-handlers";
import { exampleStories } from "../../../examples";
import type { StoryFileRead } from "../../../story-files";
import { node, story as newStory } from "../../fixtures/storyBuilder";
import { installEditorDom } from "../../helpers/editor";
import { renderWithTheme } from "../../helpers/renderWithTheme";

const STORM = "/stories/storm.sequill";
const GALE = "/stories/gale.sequill";
const TITLES: Record<string, string> = { [STORM]: "Storm", [GALE]: "Gale" };

const reads = new Map<string, (read: StoryFileRead) => void>();
const api = {
  takeFileToOpen: jest.fn(),
  giveBackFileToOpen: jest.fn(),
  openStory: jest.fn(),
  openStoryByPath: jest.fn((filePath: string) => new Promise((resolve) => reads.set(filePath, resolve))),
};
let editorFails = false;
const Editor = () => <>{useStoryFileHandlers().dialogs}</>;
const Edit = () => (editorFails ? <Navigate to="/" replace /> : <Editor />);

let openPicker: (() => void) | undefined;
let openFile: (() => void) | undefined;
let openExample: ((themeId: string) => void) | undefined;

beforeAll(() =>
  installEditorDom({
    ...api,
    getCrashNotice: jest.fn().mockResolvedValue(null),
    readRecovery: jest.fn().mockResolvedValue(null),
    onNew: jest.fn(() => jest.fn()),
    onSave: jest.fn(() => jest.fn()),
    onSaveAs: jest.fn(() => jest.fn()),
    isSameFile: async (a: string, b: string) => a === b,
    autosaveStory: jest.fn().mockResolvedValue(null),
    writeRecovery: jest.fn().mockResolvedValue(null),
    clearRecovery: jest.fn().mockResolvedValue(null),
    onOpen: (callback: () => void) => {
      openPicker = callback;
      return () => { openPicker = undefined; };
    },
    onOpenFile: (callback: () => void) => {
      openFile = callback;
      return () => { openFile = undefined; };
    },
    onOpenExample: (callback: (themeId: string) => void) => {
      openExample = callback;
      return () => { openExample = undefined; };
    },
  } as unknown as Partial<typeof window.menuAPI>),
);

beforeEach(async () => {
  reads.clear();
  editorFails = false;
  api.takeFileToOpen.mockReset().mockResolvedValue(null);
  api.giveBackFileToOpen.mockReset();
  useStore.setState(useStore.getInitialState(), true);
  const at = "2026-01-01T00:00:00.000Z";
  useStore.getState().setUserData({
    recentFiles: [STORM, GALE].map((filePath) => ({ filePath, title: TITLES[filePath], modifiedAt: at, createdAt: at })),
  });
  renderWithTheme(
    <MemoryRouter>
      <Routes>
        <Route path="/" element={<MainMenu />} />
        <Route path="/edit/:storyId" element={<Edit />} />
      </Routes>
    </MemoryRouter>,
  );
  await waitFor(() => expect(openFile).toBeDefined());
});

const chooseInMenu = (filePath: string) =>
  act(async () => {
    api.takeFileToOpen.mockResolvedValueOnce({ filePath, request: 1 });
    openFile();
  });
const clickRow = (filePath: string) =>
  act(async () => void fireEvent.click(screen.getByText(TITLES[filePath])));
const finishReading = (filePath: string) =>
  act(async () =>
    reads.get(filePath)({
      filePath,
      storyJson: JSON.stringify(newStory([node("start", "Start")], [], { title: TITLES[filePath] })),
    }),
  );
const pickInDialog = (filePath: string) =>
  act(async () => {
    api.openStory.mockImplementationOnce((onPicked: (name: string, size: number) => void) => {
      onPicked(filePath, 0);
      return new Promise((resolve) => reads.set(filePath, resolve));
    });
    openPicker();
  });
const openPath = () => useStore.getState().filePath;

describe("choosing two recent stories in quick succession", () => {
  const menuThenRow = async () => {
    await chooseInMenu(STORM);
    await clickRow(GALE);
  };
  const rowThenMenu = async () => {
    await clickRow(STORM);
    await chooseInMenu(GALE);
  };

  it.each([
    ["the list after the menu", menuThenRow],
    ["the menu after the list", rowThenMenu],
  ])("opens the one chosen from %s, whichever is read first", async (_name, choose) => {
    await choose();
    await finishReading(STORM);
    expect(openPath()).toBeNull();
    await finishReading(GALE);
    expect(openPath()).toBe(GALE);
    expect(api.giveBackFileToOpen).not.toHaveBeenCalled();
  });

  it.each([
    ["the list after the menu", menuThenRow],
    ["the menu after the list", rowThenMenu],
  ])("keeps the one chosen from %s when the other is read later", async (_name, choose) => {
    await choose();
    await finishReading(GALE);
    expect(openPath()).toBe(GALE);
    await finishReading(STORM);
    expect(openPath()).toBe(GALE);
    expect(api.giveBackFileToOpen).not.toHaveBeenCalled();
  });

  it("ignores a menu choice still being handed over when the list is clicked", async () => {
    let handOver: (taken: { filePath: string; request: number }) => void;
    api.takeFileToOpen.mockReturnValueOnce(new Promise((resolve) => (handOver = resolve)));
    await act(async () => void openFile());
    await clickRow(GALE);
    await act(async () => handOver({ filePath: STORM, request: 1 }));
    expect(reads.has(STORM)).toBe(false);
    await finishReading(GALE);
    expect(openPath()).toBe(GALE);
  });
});

describe("picking a file while another story is chosen", () => {
  it.each([
    ["from the system or the menu", chooseInMenu],
    ["from the list", clickRow],
  ])("opens the one chosen %s after the pick, whichever is read first", async (_name, choose) => {
    await pickInDialog(STORM);
    await choose(GALE);
    await finishReading(STORM);
    expect(openPath()).toBeNull();
    await finishReading(GALE);
    expect(openPath()).toBe(GALE);
  });

  it.each([
    ["from the system or the menu", chooseInMenu],
    ["from the list", clickRow],
  ])("opens the picked file over one chosen earlier %s", async (_name, choose) => {
    await choose(STORM);
    await pickInDialog(GALE);
    await finishReading(STORM);
    expect(openPath()).toBeNull();
    await finishReading(GALE);
    expect(openPath()).toBe(GALE);
  });

  it("opens the later choice while a picked file is being kept in the browser", async () => {
    let keep: (error: string | null) => void;
    window.menuAPI.keepOpenedStory = jest.fn(() => new Promise<string | null>((resolve) => (keep = resolve)));
    await pickInDialog("browser:imported");
    await finishReading("browser:imported");
    await chooseInMenu(GALE);
    await act(async () => keep(null));
    delete window.menuAPI.keepOpenedStory;
    expect(openPath()).toBeNull();
    await finishReading(GALE);
    expect(openPath()).toBe(GALE);
  });

  it("doesn't let a cancelled dialog cancel a story being read", async () => {
    await clickRow(GALE);
    api.openStory.mockResolvedValueOnce(null);
    await act(async () => openPicker());
    await finishReading(GALE);
    expect(openPath()).toBe(GALE);
  });
});

describe("picking a file once another story has opened behind the dialog", () => {
  const openBehindDialog = async () => {
    let pick: (filePath: string) => void;
    api.openStory.mockImplementationOnce(
      (onPicked: (name: string, size: number) => void) =>
        new Promise((resolve) => {
          pick = (filePath) => {
            onPicked(filePath, 0);
            reads.set(filePath, resolve);
          };
        }),
    );
    await clickRow(STORM);
    await act(async () => void openPicker());
    await finishReading(STORM);
    return (filePath: string) => act(async () => pick(filePath));
  };

  it("opens the picked file", async () => {
    const pick = await openBehindDialog();
    expect(openPath()).toBe(STORM);
    await pick(GALE);
    await finishReading(GALE);
    expect(openPath()).toBe(GALE);
  });

  it("asks before discarding changes made meanwhile", async () => {
    const pick = await openBehindDialog();
    act(() => {
      useStore.getState().setFilePath(null);
      useStore.getState().updateStory({ title: "Breeze" }, "rename");
    });
    await pick(GALE);
    await finishReading(GALE);
    expect(useStore.getState().story.title).toBe("Breeze");
    fireEvent.click(await screen.findByRole("button", { name: "Discard changes" }));
    await waitFor(() => expect(openPath()).toBe(GALE));
  });

  it("gives way to a story chosen later in the editor", async () => {
    const pick = await openBehindDialog();
    await pick(GALE);
    await act(async () => openExample("bitquest"));
    await finishReading(GALE);
    expect(useStore.getState().story.theme).toBe("bitquest");
  });

  it("opens the picked file when the first story couldn't be shown", async () => {
    editorFails = true;
    const pick = await openBehindDialog();
    await waitFor(() => expect(openPicker).toBeDefined());
    editorFails = false;
    await pick(GALE);
    await finishReading(GALE);
    expect(openPath()).toBe(GALE);
  });
});

it("keeps an example opened after a menu choice that's still being read", async () => {
  await chooseInMenu(STORM);
  await act(async () => openExample("bitquest"));
  await finishReading(STORM);
  expect(useStore.getState().story.title).toBe(exampleStories.find((story) => story.theme === "bitquest").title);
  expect(api.giveBackFileToOpen).not.toHaveBeenCalled();
});

it("gives a file back to the editor when a story opened before it was handed over", async () => {
  let handOver: (taken: { filePath: string; request: number }) => void;
  await clickRow(GALE);
  api.takeFileToOpen.mockReturnValueOnce(new Promise((resolve) => (handOver = resolve)));
  await act(async () => void openFile());
  await finishReading(GALE);
  await act(async () => handOver({ filePath: STORM, request: 4 }));
  expect(api.giveBackFileToOpen).toHaveBeenCalledWith(STORM, 4);
});

it("doesn't let a request with no file cancel a story being read", async () => {
  await clickRow(GALE);
  await act(async () => void openFile());
  await finishReading(GALE);
  expect(openPath()).toBe(GALE);
});
