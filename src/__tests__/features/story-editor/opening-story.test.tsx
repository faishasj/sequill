/**
 * @jest-environment jsdom
 */
import React from "react";
import { act, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router";
import { OpeningStory, StoryErrorBoundary } from "@features/story-editor";
import { pickStory, readStory, SLOW_STORY_SIZE } from "@features/story-editor/hooks/opening-story";
import { useStore } from "@store";
import { LOADING_DELAY } from "@utils";
import { installEditorDom, openStory } from "../../helpers/editor";
import { renderWithTheme } from "../../helpers/renderWithTheme";

const openStoryByPath = jest.fn();
const openStoryDialog = jest.fn();

beforeAll(() => installEditorDom({ openStoryByPath, openStory: openStoryDialog, logError: jest.fn() }));

beforeEach(() => {
  openStoryByPath.mockReset();
  openStoryDialog.mockReset();
  openStory();
});

const FILE = "/stories/storm.sequill";
const file = (size: number, filePath = FILE) => ({ filePath, storyJson: "x".repeat(size) });
const notice = () => useStore.getState().layout.openingTitle;
const load = () => act(() => useStore.getState().loadStory(useStore.getState().story));

describe("reading a story", () => {
  it("shows a notice for a large one until it's hidden", async () => {
    openStoryByPath.mockResolvedValue(file(SLOW_STORY_SIZE));
    const { opening } = await readStory(FILE, "Storm");
    expect(notice()).toBe("Storm");
    opening.hide();
    expect(notice()).toBeNull();
  });

  it("shows nothing for a small one that reads quickly", async () => {
    openStoryByPath.mockResolvedValue(file(10));
    const { opening } = await readStory(FILE);
    await opening.show();
    expect(notice()).toBeNull();
    opening.hide();
  });

  it("shows a small one that's slow to read", async () => {
    jest.useFakeTimers();
    openStoryByPath.mockReturnValue(new Promise(() => undefined));
    void readStory(FILE);
    jest.advanceTimersByTime(LOADING_DELAY);
    expect(notice()).toBe("storm");
    jest.useRealTimers();
  });

  it("hides the notice when the read fails", async () => {
    let fail: (error: Error) => void;
    openStoryByPath.mockReturnValue(new Promise((_, reject) => (fail = reject)));
    const reading = readStory(FILE);
    await waitFor(() => expect(notice()).toBe("storm"));
    fail(new Error("gone"));
    await expect(reading).rejects.toThrow("gone");
    expect(notice()).toBeNull();
  });

  it("leaves the notice to the latest story asked for", async () => {
    openStoryByPath.mockImplementation(async (path: string) => file(SLOW_STORY_SIZE, path));
    const first = await readStory("/a.sequill");
    const second = await readStory("/b.sequill");
    first.opening.hide();
    expect(notice()).toBe("b");
    second.opening.hide();
    expect(notice()).toBeNull();
  });
});

describe("picking a story", () => {
  it("shows the notice once a large file is picked, before it's read", async () => {
    let finish: (read: ReturnType<typeof file>) => void;
    openStoryDialog.mockImplementation((onPicked: (name: string, size: number) => void) => {
      onPicked("storm.sequill", SLOW_STORY_SIZE);
      return new Promise((resolve) => (finish = resolve));
    });
    const picking = pickStory();
    expect(notice()).toBe("storm");
    finish(file(SLOW_STORY_SIZE));
    (await picking).opening.hide();
    expect(notice()).toBeNull();
  });

  it("shows nothing and reports no pick when cancelled", async () => {
    openStoryDialog.mockResolvedValue(null);
    const onPicked = jest.fn();
    expect(await pickStory(onPicked)).toBeNull();
    expect(onPicked).not.toHaveBeenCalled();
    expect(notice()).toBeNull();
  });

  it("reports a pick once, whether or not the dialog names the file first", async () => {
    const onPicked = jest.fn();
    openStoryDialog.mockResolvedValueOnce(file(10));
    (await pickStory(onPicked)).opening.hide();
    expect(onPicked).toHaveBeenCalledTimes(1);
    openStoryDialog.mockImplementationOnce(async (onNamed: (name: string, size: number) => void) => {
      onNamed("storm.sequill", 10);
      return file(10);
    });
    (await pickStory(onPicked)).opening.hide();
    expect(onPicked).toHaveBeenCalledTimes(2);
  });
});

describe("the notice", () => {
  const show = (openingTitle: string) => act(() => useStore.getState().setLayout({ openingTitle }));

  it("names the story", () => {
    renderWithTheme(<OpeningStory />);
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    show("Storm");
    expect(screen.getByRole("dialog", { name: "Opening “Storm”…" })).toHaveAttribute("aria-busy", "true");
  });

  it("goes once the story is drawn, and also when Welcome replaces one that can't be", async () => {
    const Broken = (): React.ReactElement => {
      if (useStore((state) => state.loadCount) > 1) throw new Error("bad story");
      return <p>drawn</p>;
    };
    const error = jest.spyOn(console, "error").mockImplementation(() => undefined);
    renderWithTheme(
      <MemoryRouter initialEntries={["/edit/storm"]}>
        <Routes>
          <Route path="/" element={<p>welcome</p>} />
          <Route
            path="/edit/:storyId"
            element={
              <StoryErrorBoundary>
                <Broken />
              </StoryErrorBoundary>
            }
          />
        </Routes>
      </MemoryRouter>,
    );
    show("Storm");
    await waitFor(() => expect(notice()).toBeNull());
    show("Gale");
    load();
    expect(await screen.findByText("welcome")).toBeInTheDocument();
    expect(notice()).toBeNull();
    error.mockRestore();
  });
});
