/**
 * @jest-environment jsdom
 */
import React from "react";
import { act, fireEvent, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router";
import { useStore } from "@store";
import { MainMenu } from "../../../features/main-menu/components/main-menu/main-menu.component";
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
  openStoryByPath: jest.fn((filePath: string) => new Promise((resolve) => reads.set(filePath, resolve))),
};
let openFile: (() => void) | undefined;
let openExample: ((themeId: string) => void) | undefined;

beforeAll(() =>
  installEditorDom({
    ...api,
    getCrashNotice: jest.fn().mockResolvedValue(null),
    readRecovery: jest.fn().mockResolvedValue(null),
    onNew: jest.fn(() => jest.fn()),
    onOpen: jest.fn(() => jest.fn()),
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
        <Route path="/edit/:storyId" element={<div>Editor</div>} />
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
