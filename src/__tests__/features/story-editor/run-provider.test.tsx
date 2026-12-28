/**
 * @jest-environment jsdom
 */
import { act, fireEvent, screen } from "@testing-library/react";
import { useStore } from "@store";
import { readMeaningModel } from "../../fixtures/meaning";
import { blocksNode, fork, image, node, paragraph, path, picture, playMusic, responseMeans, sound, textMeans, textVariable } from "../../fixtures/storyBuilder";
import { installEditorDom, openStory } from "../../helpers/editor";
import { renderRun } from "../../helpers/runFrame";

beforeAll(() => installEditorDom());

const bell = sound("bell");
const rain = sound("rain");

const open = (story: Parameters<typeof openStory>[0] = {}) =>
  openStory({
    nodes: [node("start", "Start", { onEnter: playMusic("bell") }), node("hall", "Hall")],
    paths: [path("start", "hall")],
    sounds: [bell],
    ...story,
  });

const update = (story: Partial<ReturnType<typeof useStore.getState>["story"]>) =>
  act(() => useStore.getState().updateStory(story, "change"));

describe("the Run frame", () => {
  it("may play sound but not reach the editor", () => {
    open();
    const { frame } = renderRun();
    expect(frame()).toHaveAttribute("allow", "autoplay");
    expect(frame()).toHaveAttribute("sandbox", "allow-scripts");
  });

  it("gets the sounds and mute setting before the story starts", () => {
    open();
    act(() => useStore.getState().setUserData({ runMuted: true }));
    const { load, commands } = renderRun();
    load();
    expect(commands.map((command) => command.type)).toEqual(["style", "focus", "sounds", "mute", "start"]);
    expect(commands).toContainEqual({ type: "sounds", sounds: { bell: bell.data } });
    expect(commands).toContainEqual({ type: "mute", muted: true });
  });

  it("gets the sounds again only when a file changes", () => {
    open();
    const { load, sent } = renderRun();
    load();
    update({ sounds: [{ ...bell, name: "chime", volume: 20 }] });
    expect(sent("sounds")).toHaveLength(1);
    update({ sounds: [bell, rain] });
    expect(sent("sounds").pop().sounds).toEqual({ bell: bell.data, rain: rain.data });
    update({ sounds: [{ ...bell, data: rain.data }] });
    expect(sent("sounds").pop().sounds).toEqual({ bell: rain.data });
  });

  it("shows the story's Mute label once the story has sounds", () => {
    open({ sounds: [], muteLabel: "Hush" });
    const { load, sent } = renderRun();
    load();
    expect(sent("style").pop().page.mute).toBeFalsy();
    update({ sounds: [bell] });
    expect(sent("style").pop().page.mute).toBe("Hush");
  });

  it("starts nothing without a start node", () => {
    open({ nodes: [], startNodeId: "" });
    const { load, sent } = renderRun();
    load();
    expect(sent("start")).toEqual([]);
  });

  it("ignores messages from anywhere else", () => {
    open();
    const { load, report } = renderRun();
    load();
    report({ type: "muted", muted: true }, window);
    expect(useStore.getState().userData.runMuted).toBe(false);
  });
});

describe("muting on the story page", () => {
  it("is remembered and sent back to the frame", () => {
    open();
    const { load, report, sent } = renderRun();
    load();
    report({ type: "muted", muted: true });
    expect(useStore.getState().userData.runMuted).toBe(true);
    expect(window.menuAPI.saveUserData).toHaveBeenLastCalledWith(expect.objectContaining({ runMuted: true }));
    expect(sent("mute").pop()).toEqual({ type: "mute", muted: true });
  });
});

describe("a run in progress", () => {
  it("follows an edit without starting again", () => {
    open();
    const { load, sent } = renderRun();
    load();
    update({ title: "Renamed" });
    act(() => useStore.getState().updateNode("hall", { data: { ...node("hall", "Great hall").data } }, "edit"));
    expect(sent("style").pop().title).toBe("Renamed");
    expect(JSON.stringify(sent("story").pop().story.nodes.hall)).toContain("Great hall");
    expect(sent("start")).toHaveLength(1);
  });

  it("carries on where it was when its script changes", () => {
    open();
    const { frame, load, reply, sent } = renderRun();
    load();
    reply("go");
    const before = frame();
    update({ script: "sequill.stopMusic();" });
    expect(frame()).not.toBe(before);
    expect(frame().srcdoc).toContain("sequill.stopMusic();");
    load();
    expect(sent("start")).toHaveLength(1);
    expect(sent("resume").pop().state.currentNodeId).toBe("hall");
  });

  it("starts again when asked, on the page or in the app, or when its node is deleted", () => {
    open();
    const { load, reply, report, sent } = renderRun();
    load();
    report({ type: "restart" });
    load();
    expect(sent("start")).toHaveLength(2);
    act(() => useStore.getState().setLayout({ runRequest: useStore.getState().layout.runRequest + 1 }));
    load();
    expect(sent("start")).toHaveLength(3);
    reply("go");
    act(() => useStore.getState().deleteNode("hall"));
    load();
    expect(sent("start")).toHaveLength(4);
    expect(screen.getByTitle("Run output")).toBeInTheDocument();
  });
});

describe("the Run page's focus", () => {
  const setup = () => {
    open();
    const run = renderRun(
      <>
        <button>Elsewhere</button>
        <input aria-label="Field" />
      </>,
    );
    run.load();
    const allowed = () => run.sent("focus").pop().allowed;
    return { ...run, allowed };
  };
  const requestRun = () =>
    act(() => useStore.getState().setLayout({ runRequest: useStore.getState().layout.runRequest + 1 }));
  const elsewhere = () => screen.getByRole("button", { name: "Elsewhere" });

  it("is allowed once the author runs the story, until they turn to something else", () => {
    const { allowed, load } = setup();
    expect(allowed()).toBe(false);
    requestRun();
    load();
    expect(allowed()).toBe(true);
    act(() => elsewhere().focus());
    expect(allowed()).toBe(false);
    requestRun();
    load();
    expect(allowed()).toBe(true);
    fireEvent.pointerDown(document.body);
    expect(allowed()).toBe(false);
  });

  it("is refused before an edit reaches the page", () => {
    const { allowed, commands, load } = setup();
    requestRun();
    load();
    act(() => useStore.getState().updateNode("hall", { data: node("hall", "Great hall").data }, "edit"));
    expect(allowed()).toBe(false);
    expect(commands.slice(-2).map(({ type }) => type)).toEqual(["focus", "story"]);
  });

  it("is refused while the author types, even when they run the story", () => {
    const { allowed, load } = setup();
    act(() => screen.getByLabelText("Field").focus());
    requestRun();
    load();
    expect(allowed()).toBe(false);
  });

  it("isn't taken when an edit reloads the page", () => {
    const { allowed, load, reply } = setup();
    act(() => elsewhere().focus());
    update({ script: "sequill.stopMusic();" });
    load();
    expect(allowed()).toBe(false);
    reply("go");
    act(() => useStore.getState().deleteNode("hall"));
    load();
    expect(allowed()).toBe(false);
  });

  it("stays on the page through its own Restart, but isn't taken by a script's", () => {
    const { allowed, frame, load, report } = setup();
    act(() => elsewhere().focus());
    report({ type: "restart" });
    load();
    expect(allowed()).toBe(false);
    act(() => frame().focus());
    report({ type: "restart" });
    load();
    expect(allowed()).toBe(true);
  });

  it("is allowed when the page fills the window or docks again", () => {
    const { allowed } = setup();
    act(() => useStore.getState().setLayout({ runPoppedOut: true }));
    expect(allowed()).toBe(true);
    act(() => elsewhere().focus());
    act(() => useStore.getState().setLayout({ runPoppedOut: false }));
    expect(allowed()).toBe(true);
  });
});

describe("the page on screen", () => {
  const frames = () => [...document.querySelectorAll("iframe")];
  const shown = () => frames().filter((f) => f.style.opacity === "1");

  it("appears once the run is drawn", () => {
    open();
    const { frame, load, report } = renderRun();
    load();
    expect(shown()).toEqual([]);
    report({ type: "drawn" });
    expect(shown()).toEqual([frame()]);
  });

  it("stays, stopped, through a restart until the new one is drawn", () => {
    open();
    const { frame, load, report, sent } = renderRun();
    load();
    report({ type: "drawn" });
    const before = frame();
    report({ type: "restart" });
    expect(sent("stop")).toHaveLength(1);
    expect(frame()).not.toBe(before);
    expect(shown()).toEqual([before]);
    load();
    report({ type: "drawn" }, before.contentWindow);
    expect(shown()).toEqual([before]);
    report({ type: "drawn" });
    expect(frames()).toEqual([frame()]);
    expect(shown()).toEqual([frame()]);
  });

  it("keeps its own document when the script changes", () => {
    open({ script: "sequill.stopMusic();" });
    const { frame, load, report } = renderRun();
    load();
    report({ type: "drawn" });
    const before = frame();
    update({ script: "sequill.restart();" });
    expect(before.srcdoc).toContain("sequill.stopMusic();");
    expect(frame().srcdoc).toContain("sequill.restart();");
  });

  it("is the last one drawn when restarted twice in a row", () => {
    open();
    const { frame, load, report } = renderRun();
    load();
    report({ type: "drawn" });
    const before = frame();
    report({ type: "restart" });
    load();
    report({ type: "restart" });
    expect(frames()).toEqual([before, frame()]);
    expect(shown()).toEqual([before]);
  });
});

describe("the meaning model", () => {
  const reads: Record<string, (bytes: Uint8Array | null) => void> = {};
  const finishReading = (id: string, bytes: Uint8Array | null) => act(async () => reads[id]?.(bytes));

  beforeEach(() => {
    window.menuAPI.readMeaningModel = (id) => new Promise((resolve) => (reads[id] = resolve));
  });

  const nodes = [fork("fork"), node("happy", "Happy"), node("else", "Else")];
  const onVariable = {
    nodes,
    paths: [path("fork", "happy", [textMeans("mood", "happy")]), path("fork", "else")],
    variables: [textVariable("mood", "glad")],
    startNodeId: "fork",
  };
  const run = () => {
    const view = renderRun();
    const types = () =>
      view.commands.map((command) => command.type).filter((type) => type === "meaning" || type === "start");
    return { ...view, types };
  };

  it("is waited for when a variable needs it, and the story starts anyway if it can't be read", async () => {
    open(onVariable);
    const { load, types } = run();
    load();
    expect(types()).toEqual([]);
    await finishReading("potion-base-8M", null);
    expect(types()).toEqual(["start"]);
  });

  it("holds up the story for the one last picked", async () => {
    open(onVariable);
    const { load, types } = run();
    load();
    act(() => useStore.getState().setMeaningModel("mdbr-leaf-mt"));
    await finishReading("potion-base-8M", null);
    expect(types()).toEqual([]);
    await finishReading("mdbr-leaf-mt", null);
    expect(types()).toEqual(["start"]);
  });

  it("is the one last picked when an earlier pick loads after it", async () => {
    const large = readMeaningModel("mdbr-leaf-mt.bin");
    open(onVariable);
    const { load, sent, types } = run();
    load();
    act(() => useStore.getState().setMeaningModel("mdbr-leaf-mt"));
    await finishReading("mdbr-leaf-mt", large);
    await finishReading("potion-base-8M", readMeaningModel());
    expect(types()).toEqual(["meaning", "start"]);
    expect(sent("meaning")[0].model === large).toBe(true);
    expect(sent("start")[0].story.meaningThreshold).toBe(65);
  });

  it("is sent once to each frame, before a story whose variables need it", async () => {
    open(onVariable);
    const { load, report, types } = run();
    load();
    await finishReading("potion-base-8M", readMeaningModel());
    expect(types()).toEqual(["meaning", "start"]);
    report({ type: "restart" });
    load();
    expect(types()).toEqual(["meaning", "start", "meaning", "start"]);
  });

  it("doesn't hold up a story that only matches replies", async () => {
    open({
      nodes,
      paths: [path("fork", "happy"), path("happy", "else", [responseMeans("go")])],
      startNodeId: "fork",
      meaningModel: "mdbr-leaf-mt",
    });
    const { load, types } = run();
    load();
    expect(types()).toEqual(["start"]);
    await finishReading("mdbr-leaf-mt", readMeaningModel());
    expect(types()).toEqual(["start", "meaning"]);
  });

  it("has the frame hold replies until it's loaded or can't be", async () => {
    open({ nodes, paths: [path("fork", "happy"), path("happy", "else", [responseMeans("go")])], startNodeId: "fork" });
    const { load, commands, sent } = run();
    load();
    expect(sent("meaningLoading")).toEqual([{ type: "meaningLoading", loading: true }]);
    await finishReading("potion-base-8M", null);
    expect(commands.pop()).toEqual({ type: "meaningLoading", loading: false });

    act(() => useStore.getState().setMeaningModel("mdbr-leaf-mt"));
    expect(commands.pop()).toEqual({ type: "meaningLoading", loading: true });
    await finishReading("mdbr-leaf-mt", readMeaningModel());
    expect(commands.slice(-2).map(({ type }) => type)).toEqual(["meaning", "meaningLoading"]);
  });

  it("is waited for by the new run, not the stopped one, after a restart", async () => {
    open({ nodes, paths: [path("fork", "happy"), path("happy", "else", [responseMeans("go")])], startNodeId: "fork" });
    const { frame, load, report, sent } = run();
    load();
    report({ type: "drawn" });
    const stopped = jest.fn();
    frame().contentWindow.postMessage = stopped;
    report({ type: "restart" });
    expect(stopped.mock.calls.map(([command]) => command.type)).toEqual(["stop"]);
    load();
    expect(sent("meaningLoading")).toEqual([
      { type: "meaningLoading", loading: true },
      { type: "meaningLoading", loading: true },
    ]);
    await finishReading("potion-base-8M", readMeaningModel());
    expect(sent("meaningLoading").pop()).toEqual({ type: "meaningLoading", loading: false });
    expect(stopped).toHaveBeenCalledTimes(1);
  });
});

describe("images shown in earlier steps", () => {
  const hall = image("hall");
  const attic = image("attic");
  const start = () => {
    open({
      nodes: [blocksNode("start", [picture("hall"), paragraph("Start")]), blocksNode("cellar", [picture("attic")])],
      paths: [path("start", "cellar")],
      sounds: [],
      images: [hall, attic],
    });
    const run = renderRun();
    run.load();
    run.reply("go");
    return run;
  };
  const drawn = ({ sent }: ReturnType<typeof renderRun>) => Object.values(sent("story").pop().story.images).sort();

  it("stay when the image is replaced", () => {
    const run = start();
    act(() => useStore.getState().updateImage("hall", { data: image("porch").data }));
    expect(drawn(run)).toEqual([hall.data, attic.data, image("porch").data].sort());
  });

  it("stay when the image is deleted, through a reload and a step back", () => {
    const run = start();
    act(() => useStore.getState().deleteImage("hall"));
    expect(drawn(run)).toEqual([hall.data, attic.data].sort());
    update({ script: "// changed" });
    run.load();
    expect(Object.values(run.sent("resume").pop().story.images)).toContain(hall.data);
  });

  it("go once the story restarts", () => {
    const run = start();
    act(() => useStore.getState().deleteImage("hall"));
    act(() => useStore.getState().setLayout({ runRequest: useStore.getState().layout.runRequest + 1 }));
    run.load();
    update({ title: "Next" });
    expect(drawn(run)).toEqual([attic.data]);
  });
});
