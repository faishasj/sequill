/**
 * @jest-environment jsdom
 */
import React from "react";
import { act, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { ActionsTab } from "@features/story-editor/components";
import { ACTION, NodeData, PATH_TYPE, Story, VARIABLE_TYPE } from "@models";
import { useStore } from "@store";
import { installAudio, soundFile, uninstallAudio } from "../../fixtures/audio";
import { mapVariable, node, numberVariable, playMusic, set, setMusicVolume, sound, stopMusic, textVariable } from "../../fixtures/storyBuilder";
import { installEditorDom, openStory, undo } from "../../helpers/editor";
import { renderWithTheme } from "../../helpers/renderWithTheme";

const selectSoundFile = jest.fn();

beforeAll(() => installEditorDom({ selectSoundFile }));

beforeEach(() => {
  selectSoundFile.mockReset().mockResolvedValue(null);
  installAudio();
});

afterEach(uninstallAudio);

const setup = (data: Partial<NodeData> = {}, story: Partial<Story> = {}) => {
  openStory({
    nodes: [node("start", "Start", data)],
    variables: [textVariable("name"), numberVariable("gold")],
    sounds: [sound("bell"), sound("rain")],
    ...story,
  });
  act(() => useStore.getState().setSelection(["start"], []));
  renderWithTheme(<ActionsTab />);
};

const data = () => useStore.getState().story.nodes[0].data;
const enterActions = () => data().onEnter.map((group) => group.actions);
const fields = () => screen.queryAllByRole("combobox");
const addAction = (section = 0) => userEvent.click(screen.getAllByRole("button", { name: "+ Action" })[section]);
const choose = async (field: HTMLElement, option: string | RegExp) => {
  await userEvent.click(field);
  await userEvent.click(await screen.findByRole("option", { name: option }));
  await waitFor(() => expect(screen.queryByRole("listbox")).not.toBeInTheDocument());
};

describe("a new action", () => {
  it("starts with one field that lists sound actions and variables", async () => {
    setup();
    expect(screen.getByText(/Runs when the story reaches this node/)).toBeInTheDocument();
    await addAction();
    expect(screen.queryByText(/Runs when the story reaches this node/)).not.toBeInTheDocument();
    expect(fields()).toHaveLength(1);
    expect(fields()[0]).toHaveTextContent("Variable or sound");
    undo();
    expect(fields()).toHaveLength(0);
  });

  it("goes in the section it was added to", async () => {
    setup();
    await addAction(1);
    expect(data().onEnter ?? []).toEqual([]);
    expect(data().onExit).toHaveLength(1);
  });

  it("asks for an action, then a value, once a variable is picked", async () => {
    setup();
    await addAction();
    await choose(fields()[0], "gold");
    const [, action, value] = fields();
    expect(value).toBeDisabled();
    await choose(action, /add$/);
    await userEvent.type(fields()[2], "5");
    await userEvent.tab();
    expect(enterActions()).toEqual([[expect.objectContaining({ variable: "gold", action: ACTION.ADD, value: "5" })]]);
  });
});

describe("a sound action", () => {
  it("asks which sound to play", async () => {
    setup();
    await addAction();
    await choose(fields()[0], "Play music");
    expect(fields()).toHaveLength(2);
    await choose(screen.getByRole("combobox", { name: "Sound" }), "rain");
    expect(enterActions()).toEqual([[expect.objectContaining({ action: ACTION.PLAY_MUSIC, sound: "rain" })]]);
  });

  it("stops one sound's music, or all of it", async () => {
    setup();
    await addAction();
    await choose(fields()[0], "Stop music");
    expect(enterActions()).toEqual(stopMusic("").map((group) => group.actions));
    const which = screen.getByRole("combobox", { name: "Sound" });
    await choose(which, "All music");
    expect(which).toHaveTextContent("All music");
    expect(enterActions()).toEqual(stopMusic().map((group) => group.actions));
    await choose(which, "rain");
    expect(which).toHaveTextContent("rain");
    expect(enterActions()).toEqual(stopMusic("rain").map((group) => group.actions));
  });

  it("sets the volume of music to a number or an expression", async () => {
    setup();
    await addAction();
    await choose(fields()[0], "Set volume");
    await choose(screen.getByRole("combobox", { name: "Sound" }), "rain");
    await userEvent.type(screen.getByPlaceholderText("0–100"), "40");
    expect(enterActions()).toEqual(setMusicVolume("rain", "40").map((group) => group.actions));
    await userEvent.clear(fields()[2]);
    await userEvent.click(await screen.findByRole("option", { name: /gold/ }));
    expect(enterActions()).toEqual(setMusicVolume("rain", "{{gold}}").map((group) => group.actions));
  });

  it("keeps the sound between sound actions, and drops the volume", async () => {
    setup({ onEnter: setMusicVolume("rain", "40") });
    await choose(fields()[0], "Play sound");
    expect(enterActions()).toEqual([[expect.objectContaining({ action: ACTION.PLAY_SOUND, sound: "rain", value: "" })]]);
  });

  it("drops the sound when changed to a variable, and the variable when changed back", async () => {
    setup({ onEnter: playMusic("rain") });
    await choose(fields()[0], "name");
    expect(fields()).toHaveLength(3);
    expect(enterActions()[0][0]).toMatchObject({ variable: "name", sound: undefined });
    await choose(fields()[0], "Play music");
    expect(enterActions()[0][0]).toMatchObject({ variable: "", action: ACTION.PLAY_MUSIC });
    expect(screen.getByRole("combobox", { name: "Sound" })).toHaveTextContent("Sound");
  });
});

describe("adding a sound from an action", () => {
  const picked = { name: "gong.wav", data: soundFile("gong") };
  const addSound = () => choose(screen.getByRole("combobox", { name: "Sound" }), "Add sound…");
  const soundNames = () => useStore.getState().story.sounds.map((s) => s.name);

  it("names a large file while it's read", async () => {
    let finish: () => void;
    selectSoundFile.mockImplementationOnce((onPicked) => {
      onPicked("gong.wav", 5_000_000);
      return new Promise((resolve) => (finish = () => resolve(picked)));
    });
    setup({ onEnter: playMusic("rain") });
    await addSound();
    expect(screen.getByRole("combobox", { name: "Sound" })).toHaveTextContent("Adding gong.wav…");
    await act(async () => finish());
    await waitFor(() => expect(screen.getByRole("combobox", { name: "Sound" })).toHaveTextContent("gong"));
    expect(screen.getByRole("combobox", { name: "Sound" })).not.toHaveTextContent("Adding");
  });

  const addSoundLater = async () => {
    let finish: (file: typeof picked) => void;
    selectSoundFile.mockReturnValueOnce(new Promise((resolve) => (finish = resolve)));
    await addSound();
    return () => act(async () => finish(picked));
  };

  it("adds it to the story and plays it, in one undo step", async () => {
    setup({ onEnter: playMusic("rain") });
    selectSoundFile.mockResolvedValueOnce(picked);
    await addSound();
    await waitFor(() => expect(screen.getByRole("combobox", { name: "Sound" })).toHaveTextContent("gong"));
    expect(soundNames()).toEqual(["bell", "rain", "gong"]);
    expect(enterActions()[0][0].sound).toBe(useStore.getState().story.sounds[2].id);
    undo();
    expect(soundNames()).toEqual(["bell", "rain"]);
    expect(enterActions()[0][0].sound).toBe("rain");
  });

  it("changes nothing when no file is picked", async () => {
    setup({ onEnter: playMusic("rain") });
    await addSound();
    expect(soundNames()).toEqual(["bell", "rain"]);
    expect(enterActions()[0][0].sound).toBe("rain");
  });

  it("leaves an action changed meanwhile as it is", async () => {
    setup({ onEnter: playMusic("rain") });
    const finish = await addSoundLater();
    await choose(fields()[0], "Stop music");
    await finish();
    await waitFor(() => expect(soundNames()).toContain("gong"));
    expect(enterActions()).toEqual(stopMusic("rain").map((group) => group.actions));
  });

  it("doesn't bring back an action deleted meanwhile", async () => {
    setup({ onEnter: playMusic("rain") });
    const finish = await addSoundLater();
    await userEvent.click(screen.getByRole("button", { name: "Delete action" }));
    await finish();
    await waitFor(() => expect(soundNames()).toContain("gong"));
    expect(data().onEnter).toEqual([]);
  });
});

describe("a variable action", () => {
  it("asks for a key of a map", async () => {
    setup({}, { variables: [mapVariable("scores", VARIABLE_TYPE.NUMBER)] });
    await addAction();
    await choose(fields()[0], "scores");
    expect(fields()).toHaveLength(4);
  });

  it("asks for both ends of a random number", async () => {
    setup({ onEnter: set("gold", 1) });
    await choose(fields()[1], /set to random$/);
    expect(screen.getByPlaceholderText("From")).toBeInTheDocument();
    await userEvent.type(screen.getByPlaceholderText("To"), "6");
    await userEvent.tab();
    expect(enterActions()[0][0]).toMatchObject({ action: ACTION.RANDOM, to: "6" });
    await choose(fields()[1], /set to$/);
    expect(screen.queryByPlaceholderText("To")).not.toBeInTheDocument();
    expect(enterActions()[0][0].to).toBeUndefined();
  });

  it("calls a function from the script, dropping the value", async () => {
    setup(
      { onEnter: set("gold", 1) },
      { script: 'sequill.define("double", (value) => value * 2);' },
    );
    await choose(fields()[1], /set by function$/);
    expect(enterActions()[0][0]).toMatchObject({ action: ACTION.CALL, value: "" });
    await choose(fields()[2], "ƒ double");
    expect(enterActions()[0][0].value).toBe("double");
  });
});

describe("the list of actions", () => {
  it("deletes an action, and one row of an action with several", async () => {
    const [music] = playMusic("rain");
    const [gold] = set("gold", 1);
    setup({ onEnter: [{ actions: [...music.actions, ...gold.actions] }, ...stopMusic()] });
    await userEvent.click(screen.getAllByRole("button", { name: "Delete row" })[0]);
    expect(enterActions()).toEqual([gold.actions, stopMusic()[0].actions]);
    await userEvent.click(screen.getAllByRole("button", { name: "Delete action" })[0]);
    expect(enterActions()).toEqual([stopMusic()[0].actions]);
  });

  it("runs an action only under its conditions", async () => {
    setup({ onEnter: playMusic("rain") });
    await userEvent.click(screen.getByRole("button", { name: "+ Condition" }));
    expect(data().onEnter[0].conditions).toHaveLength(1);
    await userEvent.click(fields()[2]);
    const list = within(await screen.findByRole("listbox"));
    expect(list.queryByRole("option", { name: "Play music" })).not.toBeInTheDocument();
    await userEvent.click(list.getByRole("option", { name: "gold" }));
    expect(data().onEnter[0].conditions[0].variable).toBe("gold");
    await userEvent.click(await screen.findByRole("button", { name: "Delete condition" }));
    expect(data().onEnter[0].conditions).toEqual([]);
  });

  it("has no On exit section for a node that nothing leaves", () => {
    setup({ isEndNode: true, pathType: PATH_TYPE.TEXT });
    expect(screen.getByText("On enter")).toBeInTheDocument();
    expect(screen.queryByText("On exit")).not.toBeInTheDocument();
  });
});
