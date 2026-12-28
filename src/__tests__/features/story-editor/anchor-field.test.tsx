/**
 * @jest-environment jsdom
 */
import React from "react";
import { act, fireEvent, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Inspector } from "@features/story-editor/components/inspector/inspector.component";
import { useStore } from "@store";
import { node } from "../../fixtures/storyBuilder";
import { installEditorDom, openStory, undo } from "../../helpers/editor";
import { renderWithTheme } from "../../helpers/renderWithTheme";

beforeAll(() => installEditorDom());

const state = () => useStore.getState();
const field = () => screen.getByRole("textbox", { name: "Anchor" });
const anchorOf = (id: string) => state().story.nodes.find((n) => n.id === id)?.data.anchor;
const select = (id: string) => act(() => state().setSelection([id], []));

const openCave = (customCss?: string) => {
  const cave = node("cave", "Cave");
  const lake = node("lake", "Lake");
  openStory({
    nodes: [
      node("start", "Start"),
      { ...cave, data: { ...cave.data, anchor: "cave" } },
      { ...lake, data: { ...lake.data, anchor: "lake" } },
    ],
    customCss,
  });
  select("cave");
  act(() => state().setLayout({ inspectorTab: "properties" }));
  renderWithTheme(<Inspector width={320} />);
};

const retype = async (text: string) => {
  await userEvent.clear(field());
  await userEvent.type(field(), text);
};

describe("the Anchor field", () => {
  it("saves on Enter and renames the anchor in custom CSS once", async () => {
    openCave('[data-anchor="cave"] p {}');
    await retype("grotto");
    expect(state()._undoStack).toHaveLength(0);
    await userEvent.type(field(), "{Enter}");
    expect(anchorOf("cave")).toBe("grotto");
    expect(state().story.customCss).toBe('[data-anchor="grotto"] p {}');
    expect(field()).toHaveFocus();
    select("start");
    expect(state()._undoStack).toHaveLength(1);
  });

  it("saves when the selection or tab changes", async () => {
    openCave();
    await retype("grotto");
    select("start");
    expect(anchorOf("cave")).toBe("grotto");
    expect(anchorOf("start")).toBeUndefined();

    await retype("dawn");
    act(() => state().setLayout({ inspectorTab: "paths" }));
    expect(anchorOf("start")).toBe("dawn");
  });

  it("drops an anchor that isn't valid when the selection changes", async () => {
    openCave();
    await retype("lake");
    select("start");
    expect(anchorOf("cave")).toBe("cave");
  });

  it("shows why an anchor can't be saved until it's reverted", async () => {
    openCave();
    await retype("lake{Enter}");
    expect(field()).toHaveValue("lake");
    expect(screen.getByText("Another node already uses this anchor.")).toBeInTheDocument();
    await userEvent.type(field(), "{Escape}");
    expect(field()).toHaveValue("cave");
    expect(screen.queryByText("Another node already uses this anchor.")).not.toBeInTheDocument();
    select("start");
    expect(state()._undoStack).toHaveLength(0);
  });

  it("follows undo without saving the draft again", async () => {
    openCave();
    await retype("grotto{Enter}");
    await userEvent.type(field(), "es");
    undo();
    expect(field()).toHaveValue("cave");
    select("start");
    expect(anchorOf("cave")).toBe("cave");
  });

  it("follows redo without bringing the draft back", async () => {
    openCave('[data-anchor="cave"] p {}');
    await retype("grotto{Enter}");
    await userEvent.type(field(), "es");
    undo();
    act(() => state().redo());
    expect(field()).toHaveValue("grotto");
    select("start");
    expect(anchorOf("cave")).toBe("grotto");
    expect(state().story.customCss).toBe('[data-anchor="grotto"] p {}');
    expect(state()._undoStack).toHaveLength(1);
  });

  it("leaves another story alone when it replaces the open one", async () => {
    openCave();
    await retype("grotto");
    act(() => state().loadStory({ ...state().story, title: "Another" }, null));
    expect(anchorOf("cave")).toBe("cave");
  });

  it.each(["Enter", "Escape"])("leaves %s to an input method that's composing", async (key) => {
    openCave();
    await retype("grotto");
    fireEvent.keyDown(field(), { key, isComposing: true });
    expect(field()).toHaveValue("grotto");
    expect(anchorOf("cave")).toBe("cave");
  });
});
