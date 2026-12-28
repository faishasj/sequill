/**
 * @jest-environment jsdom
 */
import React from "react";
import { act, fireEvent, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Inspector } from "@features/story-editor/components/inspector/inspector.component";
import { newForkNode, newPortalRefNode, NodeData } from "@models";
import { useStore } from "@store";
import { node } from "../../fixtures/storyBuilder";
import { installEditorDom, openStory, undo } from "../../helpers/editor";
import { renderWithTheme } from "../../helpers/renderWithTheme";

beforeAll(() => installEditorDom());

const openFork = (data: Partial<NodeData> = {}) => {
  const fork = newForkNode();
  openStory({
    nodes: [node("start", "Start"), { ...fork, id: "fork", data: { ...fork.data, ...data } }],
    portals: [{ id: "inn", name: "The Inn" }],
  });
  act(() => {
    useStore.getState().setSelection(["fork"], []);
    useStore.getState().setLayout({ inspectorTab: "properties" });
  });
  renderWithTheme(<Inspector width={320} />);
};

const nameField = () => screen.getByRole("textbox", { name: "Name" });
const savedName = () => useStore.getState().story.nodes.find((n) => n.id === "fork")?.data.name;

describe("a fork's properties", () => {
  it("names a fork on the main graph, with undo", async () => {
    openFork();
    expect(nameField()).toHaveAttribute("placeholder", "Fork");
    await userEvent.type(nameField(), "W");
    expect(savedName()).toBe("W");
    undo();
    expect(savedName()).toBeUndefined();
  });

  it("clears the name when it's blank", async () => {
    openFork({ name: "Where to?" });
    expect(nameField()).toHaveValue("Where to?");
    await userEvent.clear(nameField());
    expect(savedName()).toBeUndefined();
  });

  it("offers only the name on the main graph", () => {
    openFork();
    expect(screen.queryByRole("group", { name: "Role" })).not.toBeInTheDocument();
    expect(screen.queryByLabelText("Delay")).not.toBeInTheDocument();
    expect(screen.queryByLabelText("Anchor")).not.toBeInTheDocument();
  });

  it("names a portal exit and keeps its roles", async () => {
    openFork({ portalMembership: "inn", isPortalExit: true });
    expect(nameField()).toHaveAttribute("placeholder", "Exit");
    await userEvent.type(nameField(), "B");
    expect(savedName()).toBe("B");
    expect(screen.getByRole("checkbox", { name: "Portal exit" })).toBeChecked();
  });
});

const openPortalRef = (portalId = "inn") => {
  openStory({
    nodes: [node("start", "Start"), { ...newPortalRefNode(portalId), id: "ref" }],
    portals: [
      { id: "inn", name: "The Inn" },
      { id: "mill", name: "The Mill" },
    ],
  });
  act(() => {
    useStore.getState().setSelection(["ref"], []);
    useStore.getState().setLayout({ inspectorTab: "properties" });
  });
  renderWithTheme(<Inspector width={320} />);
};

const undoNames = () => useStore.getState()._undoStack.map((command) => command.name);
const portalNames = () => useStore.getState().story.portals?.map((p) => p.name);

describe("a placed portal's properties", () => {
  it("renames the portal in one undo step", async () => {
    openPortalRef();
    expect(nameField()).toHaveValue("The Inn");
    await userEvent.clear(nameField());
    await userEvent.type(nameField(), " The Tavern {Enter}");
    expect(portalNames()).toEqual(["The Tavern", "The Mill"]);
    expect(screen.getByText("The Tavern")).toBeInTheDocument();
    undo();
    expect(portalNames()).toEqual(["The Inn", "The Mill"]);
    expect(nameField()).toHaveValue("The Inn");
  });

  it("saves the trimmed name while it's being typed", async () => {
    openPortalRef();
    await userEvent.type(nameField(), " Yard ");
    expect(nameField()).toHaveValue("The Inn Yard ");
    expect(portalNames()).toEqual(["The Inn Yard", "The Mill"]);
    await userEvent.tab();
    expect(nameField()).toHaveValue("The Inn Yard");
  });

  it("keeps the new name when the selection changes mid-edit", async () => {
    openPortalRef();
    await userEvent.type(nameField(), " Yard");
    act(() => useStore.getState().setSelection(["start"], []));
    expect(portalNames()).toEqual(["The Inn Yard", "The Mill"]);
  });

  it("undoes each rename on its own", async () => {
    openPortalRef();
    await userEvent.type(nameField(), " Yard");
    await userEvent.tab();
    await userEvent.type(nameField(), " Gate");
    undo();
    expect(nameField()).toHaveValue("The Inn Yard");
    undo();
    expect(nameField()).toHaveValue("The Inn");
    await userEvent.clear(nameField());
    expect(portalNames()).toEqual(["The Inn", "The Mill"]);
  });

  it("restores the name when it's blank", async () => {
    openPortalRef();
    await userEvent.type(nameField(), "{Backspace}");
    expect(portalNames()).toEqual(["The In", "The Mill"]);
    await userEvent.clear(nameField());
    expect(nameField()).toHaveValue("");
    expect(portalNames()).toEqual(["The Inn", "The Mill"]);
    await userEvent.tab();
    expect(nameField()).toHaveValue("The Inn");
    expect(undoNames()).toEqual([]);
  });

  it("restores the name on Escape", async () => {
    openPortalRef();
    await userEvent.type(nameField(), " Yard{Escape}");
    expect(nameField()).toHaveValue("The Inn");
    expect(portalNames()).toEqual(["The Inn", "The Mill"]);
    expect(undoNames()).toEqual([]);
  });

  it("keeps only earlier undo steps when a letter is typed then deleted", async () => {
    openPortalRef();
    act(() => useStore.getState().updateStory({ title: "Storm" }, "rename story"));
    await userEvent.type(nameField(), "s{Backspace}");
    expect(undoNames()).toEqual(["rename story"]);
    expect(window.menuAPI.updateUndoLabel).toHaveBeenLastCalledWith("rename story");
  });

  it("renames in one undo step after the field has been blank", async () => {
    openPortalRef();
    await userEvent.type(nameField(), "s");
    await userEvent.clear(nameField());
    await userEvent.type(nameField(), "The Tavern");
    expect(undoNames()).toEqual(["rename portal"]);
    undo();
    expect(portalNames()).toEqual(["The Inn", "The Mill"]);
  });

  it.each(["Enter", "Escape"])("leaves %s to an input method that's composing", async (key) => {
    openPortalRef();
    await userEvent.type(nameField(), " Yard ");
    fireEvent.keyDown(nameField(), { key, isComposing: true });
    expect(nameField()).toHaveValue("The Inn Yard ");
  });

  it("offers only the name", () => {
    openPortalRef();
    expect(screen.getAllByRole("textbox")).toHaveLength(1);
    expect(screen.queryByRole("group", { name: "Role" })).not.toBeInTheDocument();
    expect(screen.queryByLabelText("Delay")).not.toBeInTheDocument();
  });

  it("has no Properties tab when the portal is missing", () => {
    openPortalRef("gone");
    expect(screen.getByRole("tab", { name: /^Prop/ })).toBeDisabled();
  });
});
