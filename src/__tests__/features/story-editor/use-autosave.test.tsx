/**
 * @jest-environment jsdom
 */
import { act, renderHook } from "@testing-library/react";
import { autosaveSettled, forgetUnkeptStory, getUnkeptStory, useAutosave } from "../../../features/story-editor/hooks/use-autosave";
import * as platform from "../../../platform";
import { useStore } from "@store";
import { sound } from "../../fixtures/storyBuilder";
import { installEditorDom, openStory, undo } from "../../helpers/editor";

const autosaveStory = jest.fn();
const autosaveStoryOnClose = jest.fn();
const writeRecovery = jest.fn();
const clearRecovery = jest.fn();

beforeAll(() => installEditorDom({ autosaveStory, autosaveStoryOnClose, writeRecovery, clearRecovery }));

beforeEach(() => {
  autosaveStory.mockReset().mockResolvedValue(null);
  autosaveStoryOnClose.mockReset().mockReturnValue(null);
  writeRecovery.mockReset().mockResolvedValue(null);
  clearRecovery.mockReset().mockResolvedValue(undefined);
});

afterEach(forgetUnkeptStory);

const FILE = "/stories/storm.json";

const setup = async (filePath: string | null = FILE) => {
  openStory({ title: "Storm" });
  act(() => useStore.getState().loadStory(useStore.getState().story, filePath));
  const hook = renderHook(() => useAutosave());
  await act(() => hook.result.current.flush());
  return hook;
};

const rename = (title: string) => act(() => useStore.getState().updateStory({ title }, "rename"));
const leaveWindow = () => act(async () => void window.dispatchEvent(new Event("blur")));
const layout = () => useStore.getState().layout;
const savedTitles = () => autosaveStory.mock.calls.map(([json]) => JSON.parse(json).title);
const unloadAllowed = () => window.dispatchEvent(new Event("beforeunload", { cancelable: true }));

describe("autosave to the story's file", () => {
  it("writes changes when the window loses focus", async () => {
    await setup();
    expect(autosaveStory).not.toHaveBeenCalled();
    rename("Gale");
    expect(layout().saveStatus).toBe("saving");
    await leaveWindow();
    expect(autosaveStory).toHaveBeenCalledWith(expect.any(String), FILE);
    expect(savedTitles()).toEqual(["Gale"]);
    expect(layout().saveStatus).toBe("saved");
  });

  it("writes the sounds with the story", async () => {
    await setup();
    act(() => useStore.getState().addSound(sound("bell")));
    await leaveWindow();
    expect(JSON.parse(autosaveStory.mock.calls[0][0]).sounds).toEqual([sound("bell")]);
  });

  it("writes nothing once the change is undone", async () => {
    await setup();
    rename("Gale");
    undo();
    await leaveWindow();
    expect(autosaveStory).not.toHaveBeenCalled();
    expect(layout().saveStatus).toBe("saved");
  });

  it("writes again when the story changes during a write", async () => {
    await setup();
    let land: (error: string | null) => void;
    autosaveStory.mockReturnValueOnce(new Promise((resolve) => (land = resolve)));
    rename("Gale");
    await leaveWindow();
    rename("Squall");
    await act(async () => land(null));
    expect(savedTitles()).toEqual(["Gale", "Squall"]);
    expect(layout().saveStatus).toBe("saved");
  });

  it("keeps a recovery copy when the write fails, reporting it once", async () => {
    await setup();
    autosaveStory.mockResolvedValue("disk full");
    rename("Gale");
    await leaveWindow();
    expect(layout()).toMatchObject({ saveStatus: "failed", errorMessage: "Couldn't save “storm.json”: disk full" });
    expect(writeRecovery.mock.calls[0][0]).toContain("Gale");
    act(() => useStore.getState().setLayout({ errorMessage: null }));
    rename("Squall");
    await leaveWindow();
    expect(layout().errorMessage).toBeNull();
  });

  it("names a browser story by its title when the write fails", async () => {
    await setup("browser:0f8e2c3a-0000-4000-8000-000000000000");
    autosaveStory.mockResolvedValue("disk full");
    rename("Gale");
    await leaveWindow();
    expect(layout().errorMessage).toBe("Couldn't save “Gale”: disk full");
  });
});

describe("a story with no file", () => {
  it("goes to the recovery copy, deleted once there's nothing to recover", async () => {
    await setup(null);
    clearRecovery.mockClear();
    rename("Gale");
    await leaveWindow();
    expect(autosaveStory).not.toHaveBeenCalled();
    expect(writeRecovery.mock.calls[0][0]).toContain("Gale");
    expect(layout().saveStatus).toBeNull();
    undo();
    await leaveWindow();
    expect(clearRecovery).toHaveBeenCalledTimes(1);
  });

  it("reports a recovery copy that can't be written", async () => {
    await setup(null);
    writeRecovery.mockRejectedValue(new Error("quota exceeded"));
    rename("Gale");
    await leaveWindow();
    expect(layout().errorMessage).toBe("Couldn't save a recovery copy: quota exceeded");
  });

  it("suggests Download on the web when a recovery copy can't be written", async () => {
    const web = jest.replaceProperty(platform, "IS_WEB", true);
    try {
      await setup(null);
      writeRecovery.mockResolvedValue("it's too large for this browser to keep");
      rename("Gale");
      await leaveWindow();
    } finally {
      web.restore();
    }
    expect(layout().errorMessage).toBe(
      "Couldn't save a recovery copy: it's too large for this browser to keep. Use Download in the menu to keep your changes.",
    );
  });
});

describe("closing the page", () => {
  it("saves in time, or says it couldn't", async () => {
    const { result } = await setup();
    expect(result.current.saveOnClose()).toBe(true);
    expect(autosaveStoryOnClose).not.toHaveBeenCalled();
    rename("Gale");
    autosaveStoryOnClose.mockReturnValueOnce("disk full");
    expect(result.current.saveOnClose()).toBe(false);
    act(() => void expect(result.current.saveOnClose()).toBe(true));
    expect(autosaveStoryOnClose).toHaveBeenLastCalledWith(expect.stringContaining("Gale"), FILE);
  });

  it("can't save a story with no file", async () => {
    const { result } = await setup(null);
    rename("Gale");
    expect(result.current.saveOnClose()).toBe(false);
  });
});

describe("closing the editor", () => {
  it("writes what's left", async () => {
    const { unmount } = await setup();
    rename("Gale");
    unmount();
    expect(unloadAllowed()).toBe(false);
    await autosaveSettled();
    expect(savedTitles()).toEqual(["Gale"]);
    expect(unloadAllowed()).toBe(true);
    expect(getUnkeptStory()).toBeNull();
  });

  it("holds on to a story that couldn't be written anywhere", async () => {
    const { unmount } = await setup();
    rename("Gale");
    autosaveStory.mockResolvedValue("disk full");
    writeRecovery.mockResolvedValue("quota exceeded");
    unmount();
    await autosaveSettled();
    expect(getUnkeptStory()).toMatchObject({ recovery: { story: { title: "Gale" }, filePath: FILE }, reason: "quota exceeded" });
    expect(unloadAllowed()).toBe(false);
    act(() => useStore.getState().loadStory(useStore.getState().story));
    expect(unloadAllowed()).toBe(true);
  });
});
