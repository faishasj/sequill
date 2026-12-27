/**
 * @jest-environment jsdom
 */
import React from "react";
import { act, fireEvent, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { ReactFlowProvider } from "@xyflow/react";
import { Assets } from "@features/story-editor/components";
import { Sound } from "@models";
import { useStore } from "@store";
import { FakeAudio, installAudio, soundFile, uninstallAudio } from "../../fixtures/audio";
import { node, playSound, sound } from "../../fixtures/storyBuilder";
import { installEditorDom, openStory, undo } from "../../helpers/editor";
import { renderWithTheme } from "../../helpers/renderWithTheme";

const selectSoundFile = jest.fn();
let audio: FakeAudio;

beforeAll(() => installEditorDom({ selectSoundFile }));

beforeEach(() => {
  selectSoundFile.mockReset().mockResolvedValue(null);
  audio = installAudio();
});

afterEach(uninstallAudio);

const bell = sound("bell", { duration: 65 });
const rain = sound("rain", { volume: 40 });

const open = (sounds: Sound[], story: Parameters<typeof openStory>[0] = {}) => {
  openStory({ sounds, ...story });
  renderWithTheme(
    <ReactFlowProvider>
      <Assets />
    </ReactFlowProvider>,
  );
};

const pick = (name: string, data = soundFile(name)) => selectSoundFile.mockResolvedValueOnce({ name, data });
const pickSlowly = (name: string) => {
  let finish: () => void;
  selectSoundFile.mockImplementationOnce((onPicked) => {
    onPicked(name, 5_000_000);
    return new Promise((resolve) => (finish = () => resolve({ name, data: soundFile(name) })));
  });
  return () => act(async () => finish());
};
const button = (name: string) => screen.getByRole("button", { name });
const click = (name: string) => userEvent.click(button(name));
const storySounds = () => useStore.getState().story.sounds ?? [];
const nameField = () => screen.getByRole<HTMLInputElement>("textbox", { name: "Sound name" });
const editor = (name: string) => screen.getByRole("group", { name });
const rename = async (name: string) => {
  await userEvent.clear(nameField());
  if (name) await userEvent.type(nameField(), name);
};

describe("adding a sound", () => {
  it("opens the picked file as a new sound, saved with Enter", async () => {
    open([]);
    pick("door slam.mp3");
    await click("Add sound…");
    expect(await screen.findByRole("group", { name: "New sound" })).toHaveTextContent("door slam.mp3");
    expect(nameField()).toHaveValue("door slam");
    expect(nameField()).toHaveFocus();
    expect(storySounds()).toEqual([]);

    await userEvent.type(nameField(), "!{Enter}");
    expect(storySounds()).toEqual([
      expect.objectContaining({ name: "door slam!", file: "door slam.mp3", data: soundFile("door slam.mp3"), duration: 1 }),
    ]);
    expect(button("Edit sound door slam!")).toBeInTheDocument();
    undo();
    expect(storySounds()).toEqual([]);
  });

  it("names a large file while it's read", async () => {
    open([]);
    const finish = pickSlowly("storm.wav");
    await click("Add sound…");
    expect(screen.getByRole("status")).toHaveTextContent("Adding storm.wav…");
    expect(screen.queryByText("No sounds")).not.toBeInTheDocument();
    await finish();
    expect(await screen.findByRole("group", { name: "New sound" })).toBeInTheDocument();
    expect(screen.queryByRole("status")).not.toBeInTheDocument();
  });

  it("numbers a name that another sound has", async () => {
    open([bell]);
    pick("bell.wav");
    await click("Add sound…");
    await screen.findByRole("group", { name: "New sound" });
    expect(nameField()).toHaveValue("bell 2");
  });

  it("adds nothing when cancelled or when no file is picked", async () => {
    open([bell]);
    await click("Add sound…");
    expect(screen.queryByRole("group", { name: "New sound" })).not.toBeInTheDocument();

    pick("rain.mp3");
    await click("Add sound…");
    await screen.findByRole("group", { name: "New sound" });
    await userEvent.keyboard("{Escape}");
    expect(screen.queryByRole("group", { name: "New sound" })).not.toBeInTheDocument();
    expect(storySounds()).toEqual([bell]);
  });

  it("reports a file that can't be played", async () => {
    open([]);
    pick("broken.ogg");
    await click("Add sound…");
    await waitFor(() =>
      expect(useStore.getState().layout.errorMessage).toBe(
        "Couldn't add “broken.ogg”. Use an MP3, M4A, OGG or WAV file.",
      ),
    );
    expect(screen.queryByRole("group", { name: "New sound" })).not.toBeInTheDocument();
  });

  it("reports a file that can't be read", async () => {
    open([]);
    selectSoundFile.mockResolvedValueOnce({ name: "rain.mp3", error: "permission denied" });
    await click("Add sound…");
    await waitFor(() =>
      expect(useStore.getState().layout.errorMessage).toBe("Couldn't add “rain.mp3”: permission denied"),
    );
  });

  it("drops a file picked for a story that has since been closed", async () => {
    open([]);
    let choose: (file: { name: string; data: string }) => void;
    selectSoundFile.mockReturnValueOnce(new Promise((resolve) => (choose = resolve)));
    await click("Add sound…");
    act(() => useStore.getState().loadStory({ ...useStore.getState().story }));
    await act(async () => choose({ name: "rain.mp3", data: soundFile("rain") }));
    expect(screen.queryByRole("group", { name: "New sound" })).not.toBeInTheDocument();
    expect(storySounds()).toEqual([]);
  });
});

describe("replacing a sound's file", () => {
  it("can't be saved until the new file is read", async () => {
    open([bell]);
    await click("Edit sound bell");
    const finish = pickSlowly("storm.wav");
    await click("Replace…");
    expect(screen.getByRole("status")).toHaveTextContent("Reading storm.wav…");
    expect(screen.getByRole("button", { name: /Save$/ })).toBeDisabled();
    await userEvent.type(nameField(), "{Enter}");
    expect(editor("Edit sound bell")).toBeInTheDocument();
    await finish();
    await userEvent.type(nameField(), "{Enter}");
    expect(storySounds()[0]).toMatchObject({ name: "bell", file: "storm.wav" });
  });
});

describe("editing a sound", () => {
  it("opens with the caret in the name, without selecting it", async () => {
    open([bell]);
    await click("Edit sound bell");
    expect(editor("Edit sound bell")).toHaveTextContent("bell.mp31:05 (1 kB)");
    expect(nameField()).toHaveFocus();
    expect(nameField().selectionStart).toBe(nameField().selectionEnd);
  });

  it("saves the name and volume in one undo step", async () => {
    open([bell, rain]);
    await click("Edit sound bell");
    await rename("chime");
    fireEvent.change(screen.getByRole("slider", { name: "Volume" }), { target: { value: 30 } });
    expect(storySounds()).toEqual([bell, rain]);
    await click("↵ Save");
    expect(storySounds()[0]).toMatchObject({ id: "bell", name: "chime", volume: 30 });
    undo();
    expect(storySounds()).toEqual([bell, rain]);
  });

  it("refuses a blank name or another sound's", async () => {
    open([bell, rain]);
    await click("Edit sound bell");
    await rename("{Enter}");
    expect(screen.getByRole("alert")).toHaveTextContent("Sound name cannot be empty.");
    await rename("rain{Enter}");
    expect(screen.getByRole("alert")).toHaveTextContent("Another sound already uses this name.");
    await rename("chime");
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    expect(storySounds()).toEqual([bell, rain]);
  });

  it("replaces the file, keeping the other edits", async () => {
    open([bell]);
    await click("Edit sound bell");
    await rename("chime");
    pick("gong.wav");
    await click("Replace…");
    await waitFor(() => expect(editor("Edit sound chime")).toHaveTextContent("gong.wav0:01 (1 kB)"));
    await userEvent.type(nameField(), "{Enter}");
    expect(storySounds()).toEqual([
      expect.objectContaining({ id: "bell", name: "chime", file: "gong.wav", data: soundFile("gong.wav"), duration: 1 }),
    ]);
  });

  it("doesn't put a replacement file in another sound opened meanwhile", async () => {
    open([bell, rain]);
    await click("Edit sound bell");
    let choose: (file: { name: string; data: string }) => void;
    selectSoundFile.mockReturnValueOnce(new Promise((resolve) => (choose = resolve)));
    await click("Replace…");
    await click("Edit sound rain");
    await act(async () => choose({ name: "gong.wav", data: soundFile("gong") }));
    expect(editor("Edit sound rain")).toHaveTextContent("rain.mp3");
  });

  it("warns about a large file, with the size of an MP3 when that's much smaller", async () => {
    const large = `data:audio/wav;base64,${"A".repeat(8_000_000)}`;
    open([sound("short", { data: large, duration: 125 }), sound("long", { data: large, duration: 600 })]);
    await click("Edit sound short");
    expect(screen.getByText("Large sounds slow down saving. An MP3 would be about 2 MB.")).toBeInTheDocument();
    await click("Edit sound long");
    expect(screen.getByText("Large sounds slow down saving.")).toBeInTheDocument();
  });
});

describe("previewing a sound", () => {
  it("plays one at a time at its volume, and stops", async () => {
    open([bell, rain]);
    await click("Play bell");
    await waitFor(() => expect(audio.playing()).toEqual(["bell"]));
    await click("Play rain");
    await waitFor(() => expect(audio.playing()).toEqual(["rain"]));
    expect(audio.played[1].volume()).toBe(0.4);
    expect(button("Play bell")).toBeInTheDocument();
    await click("Stop rain");
    expect(audio.playing()).toEqual([]);
    expect(button("Play rain")).toBeInTheDocument();
  });

  it("stops when the pane is collapsed", async () => {
    open([bell]);
    await click("Play bell");
    await waitFor(() => expect(audio.playing()).toEqual(["bell"]));
    await userEvent.click(screen.getByText("Sounds"));
    expect(audio.playing()).toEqual([]);
    await userEvent.click(screen.getByText("Sounds"));
    expect(button("Play bell")).toBeInTheDocument();
  });

  it("offers Play again once the sound ends", async () => {
    open([bell]);
    await click("Play bell");
    await waitFor(() => expect(audio.playing()).toEqual(["bell"]));
    act(() => audio.played[0].finish());
    expect(button("Play bell")).toBeInTheDocument();
  });

  it("follows the volume while the sound plays in the editor", async () => {
    open([bell]);
    await click("Edit sound bell");
    await userEvent.click(within(editor("Edit sound bell")).getByRole("button", { name: "Play" }));
    await waitFor(() => expect(audio.playing()).toEqual(["bell"]));
    fireEvent.change(screen.getByRole("slider", { name: "Volume" }), { target: { value: 150 } });
    expect(audio.played[0].volume()).toBe(1.5);
    await userEvent.keyboard("{Escape}");
    expect(audio.playing()).toEqual([]);
  });

  it("leaves the volume of a sound playing from another row alone", async () => {
    open([bell, rain]);
    await click("Edit sound bell");
    await click("Play rain");
    await waitFor(() => expect(audio.playing()).toEqual(["rain"]));
    await userEvent.type(nameField(), "s");
    fireEvent.change(screen.getByRole("slider", { name: "Volume" }), { target: { value: 90 } });
    expect(audio.played[0].volume()).toBe(0.4);
  });

  it("goes back to Play when the file can't be decoded", async () => {
    open([sound("broken")]);
    await click("Play broken");
    expect(await screen.findByRole("button", { name: "Play broken" })).toBeInTheDocument();
    expect(audio.played).toEqual([]);
  });
});

describe("deleting a sound", () => {
  it("deletes an unused sound at once, stopping it", async () => {
    open([bell, rain]);
    await click("Play bell");
    await waitFor(() => expect(audio.playing()).toEqual(["bell"]));
    await click("Delete sound bell");
    expect(storySounds()).toEqual([rain]);
    expect(audio.playing()).toEqual([]);
  });

  it("asks first when an action plays it", async () => {
    open([bell], { nodes: [node("start", "Start", { onEnter: playSound("bell") })] });
    await click("Delete sound bell");
    const dialog = screen.getByRole("dialog", { name: "Delete sound bell?" });
    await userEvent.click(within(dialog).getByRole("button", { name: "Cancel" }));
    expect(storySounds()).toEqual([bell]);
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());

    await click("Delete sound bell");
    await userEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Delete sound" }));
    expect(storySounds()).toEqual([]);
  });
});

describe("the row menu", () => {
  const choose = async (item: string) => {
    fireEvent.contextMenu(screen.getByText("bell"));
    await userEvent.click(await screen.findByRole("menuitem", { name: item }));
  };

  it("plays, edits and deletes the sound", async () => {
    open([bell]);
    await choose("Play");
    await waitFor(() => expect(audio.playing()).toEqual(["bell"]));
    await choose("Stop");
    expect(audio.playing()).toEqual([]);
    await choose("Edit sound");
    expect(editor("Edit sound bell")).toBeInTheDocument();
    expect(nameField()).toHaveFocus();
    await userEvent.keyboard("{Escape}");
    await choose("Delete sound");
    expect(storySounds()).toEqual([]);
  });
});

it("filters by name, keeping the sound being edited", async () => {
  open([bell, rain]);
  const filter = screen.getByRole("textbox", { name: "Filter assets" });
  await userEvent.type(filter, "RAI");
  expect(screen.queryByText("bell")).not.toBeInTheDocument();
  await click("Edit sound rain");
  await userEvent.type(filter, "x");
  expect(editor("Edit sound rain")).toBeInTheDocument();
  await click("esc Cancel");
  expect(within(screen.getByRole("region", { name: "Sounds" })).getByText("No matches")).toBeInTheDocument();
});

describe("the Sounds pane", () => {
  const toggle = (name: string) => screen.getByRole("button", { name });
  const load = (sounds: Sound[]) =>
    act(() => useStore.getState().loadStory({ ...useStore.getState().story, sounds }));

  it("starts expanded in a story with no sounds", () => {
    open([]);
    expect(toggle("▾ Sounds 0")).toBeInTheDocument();
    expect(screen.getByText("No sounds")).toBeInTheDocument();
  });

  it("opens for the story's first sound, wherever it was added", async () => {
    open([]);
    await userEvent.click(toggle("▾ Sounds 0"));
    expect(toggle("▸ Sounds 0")).toBeInTheDocument();
    act(() => useStore.getState().addSound(bell));
    expect(toggle("▾ Sounds 1")).toBeInTheDocument();
  });

  it("opens when something links to it", async () => {
    open([bell]);
    await userEvent.click(toggle("▾ Sounds 1"));
    expect(toggle("▸ Sounds 1")).toBeInTheDocument();
    act(() => useStore.getState().setLayout({ assetsFocus: "sounds" }));
    expect(toggle("▾ Sounds 1")).toBeInTheDocument();
    await userEvent.click(toggle("▾ Sounds 1"));
    expect(toggle("▸ Sounds 1")).toBeInTheDocument();
  });

  it("expands again when another story is opened", async () => {
    open([bell]);
    await userEvent.click(toggle("▾ Sounds 1"));
    load([]);
    expect(toggle("▾ Sounds 0")).toBeInTheDocument();
  });

  it("stays as it is when the last sound is deleted", () => {
    open([bell]);
    act(() => useStore.getState().deleteSound("bell"));
    expect(toggle("▾ Sounds 0")).toBeInTheDocument();
  });
});
