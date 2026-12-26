/**
 * @jest-environment jsdom
 */
import React from "react";
import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { RunControls } from "@features/story-editor/components/preview";
import { useStore } from "@store";
import { node, path, sound } from "../../fixtures/storyBuilder";
import { installEditorDom, openStory } from "../../helpers/editor";
import { renderRun } from "../../helpers/runFrame";

beforeAll(() => installEditorDom());

const setup = (story: Parameters<typeof openStory>[0] = {}, controls = <RunControls />) => {
  openStory({
    nodes: [node("start", "Start"), node("hall", "Hall")],
    paths: [path("start", "hall")],
    ...story,
  });
  const run = renderRun(controls);
  run.load();
  return run;
};

const button = (name: string) => screen.getByRole("button", { name });
const currentNode = () => screen.getByRole("combobox", { name: "Go to node" });

describe("RunControls", () => {
  it("mutes and unmutes a story with sounds", async () => {
    const { sent } = setup({ sounds: [sound("bell")] });
    expect(button("Mute")).toHaveAttribute("aria-pressed", "false");
    await userEvent.click(button("Mute"));
    expect(button("Mute")).toHaveAttribute("aria-pressed", "true");
    expect(sent("mute").pop()).toEqual({ type: "mute", muted: true });
    expect(useStore.getState().userData.runMuted).toBe(true);
    await userEvent.click(button("Mute"));
    expect(sent("mute").pop()).toEqual({ type: "mute", muted: false });
  });

  it("has no Mute button for a story without sounds", () => {
    setup();
    expect(button("Restart run")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Mute" })).not.toBeInTheDocument();
  });

  it("steps back over a reply", async () => {
    const { reply } = setup();
    expect(button("Step back")).toBeDisabled();
    reply("go");
    expect(currentNode()).toHaveValue("Hall");
    await userEvent.click(button("Step back"));
    expect(currentNode()).toHaveValue("Start");
    expect(button("Step back")).toBeDisabled();
  });

  it("restarts from the start node, or from a chosen one", async () => {
    const { load, reply, sent } = setup();
    reply("go");
    await userEvent.click(button("Restart run"));
    load();
    expect(currentNode()).toHaveValue("Start");
    await userEvent.click(currentNode());
    await userEvent.click(screen.getByRole("option", { name: "Hall" }));
    load();
    expect(sent("start").pop().nodeId).toBe("hall");
    expect(currentNode()).toHaveValue("Hall");
  });

  it("opens one side pane at a time and counts script errors", async () => {
    const { report } = setup();
    const panes = within(screen.getByRole("group", { name: "Side pane" }));
    await userEvent.click(panes.getByRole("button", { name: /Style/ }));
    expect(useStore.getState().layout.runPane).toBe("style");
    await userEvent.click(panes.getByRole("button", { name: /Script/ }));
    expect(useStore.getState().layout.runPane).toBe("script");
    report({ type: "error", message: "boom" });
    expect(panes.getByRole("button", { name: /Script/ })).toHaveTextContent("Script1");
    await userEvent.click(panes.getByRole("button", { name: /Script/ }));
    expect(useStore.getState().layout.runPane).toBeNull();
  });

  it("offers only to pop out or dock while nothing runs", async () => {
    const onPopOut = jest.fn();
    const onDock = jest.fn();
    setup({ nodes: [], startNodeId: "" }, <RunControls onPopOut={onPopOut} onDock={onDock} />);
    expect(screen.getAllByRole("button")).toHaveLength(2);
    await userEvent.click(button("Pop out run window"));
    expect(onPopOut).toHaveBeenCalled();
    await userEvent.click(button("Dock run window"));
    expect(onDock).toHaveBeenCalled();
  });
});
