/**
 * @jest-environment jsdom
 */
import React from "react";
import { act, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Inspector } from "@features/story-editor/components/inspector/inspector.component";
import { newForkNode, NodeData } from "@models";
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
