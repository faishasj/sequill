/**
 * @jest-environment jsdom
 */
import React from "react";
import { act, fireEvent, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { ReactFlowProvider } from "@xyflow/react";
import { Inspector } from "@features/story-editor/components";
import { useNodeMenu } from "@features/story-editor/hooks/use-node-menu";
import { PATH_TYPE, Story } from "@models";
import { InspectorTab, useStore } from "@store";
import { ContextMenuAction } from "@ui";
import { node, numberVariable, path, responseIs, set, story } from "../../fixtures/storyBuilder";
import { installEditorDom, openStory, undo } from "../../helpers/editor";
import { renderWithTheme } from "../../helpers/renderWithTheme";

beforeAll(() => installEditorDom());

let getMenu: (id: string) => ContextMenuAction[];
const NodeMenu: React.FC = () => {
  const { getNodeMenu } = useNodeMenu();
  getMenu = (id) => getNodeMenu(findNode(id));
  return null;
};

const current = () => useStore.getState().story;
const findNode = (id: string) => current().nodes.find((n) => n.id === id);
const pathsFrom = (id: string) => current().paths.filter((p) => p.source === id);
const select = (id: string) => act(() => useStore.getState().setSelection([id], []));
const button = (name: string, index = 0) => screen.getAllByRole("button", { name })[index];
const noButton = (name: string) => expect(screen.queryByRole("button", { name })).not.toBeInTheDocument();
const nodeMenu = (id: string) => getMenu(id).map(({ label }) => label);
const pickFromNodeMenu = (id: string, label: string) =>
  act(() => getMenu(id).find((item) => item.label === label).action(null));
const menuItems = () => screen.getAllByRole("menuitem").map((item) => item.textContent);
const pick = async (label: string) => {
  await userEvent.click(screen.getByRole("menuitem", { name: label }));
  await waitFor(() => expect(screen.queryByRole("menu")).not.toBeInTheDocument());
};

const setup = (tab: InspectorTab, data: Partial<Story>) => {
  openStory(data);
  act(() => useStore.getState().setLayout({ inspectorTab: tab }));
  select("a");
  renderWithTheme(
    <ReactFlowProvider>
      <Inspector width={420} />
      <NodeMenu />
    </ReactFlowProvider>,
  );
};

const choices = (...labels: string[]) => ({
  pathType: PATH_TYPE.BUTTON,
  pathOptions: { buttons: labels.map((label) => ({ id: `${label}-id`, label })) },
});

describe("copying paths", () => {
  const nodes = [
    node("a", "Shore", choices("Row", "Swim")),
    node("b", "Boat", { pathType: PATH_TYPE.BUTTON }),
    node("c", "Island"),
    node("inside", "Cave", { portalMembership: "cave" }),
  ];
  const open = () =>
    setup("paths", {
      nodes,
      paths: [path("a", "b", [responseIs("Row-id")]), path("a", "c", [responseIs("Swim-id")]), path("b", "a")],
      portals: [{ id: "cave", name: "Cave" }],
    });

  it("pastes one path into another node, with its choice, as one undo step", async () => {
    open();
    noButton("Paste");
    await userEvent.click(button("Copy path", 1));
    expect(button("Copied")).toBeInTheDocument();

    select("b");
    const before = current();
    await userEvent.click(button("Paste"));
    const [pasted, existing] = pathsFrom("b");
    const [choice] = findNode("b").data.pathOptions.buttons;
    expect(pathsFrom("b")).toHaveLength(2);
    expect(existing.target).toBe("a");
    expect(pasted).toMatchObject({ target: "c", data: { conditions: [responseIs(choice.id)] } });
    expect(choice.label).toBe("Swim");
    expect(useStore.getState().layout.pastedIds).toEqual([pasted.id, choice.id]);

    await userEvent.click(screen.getByText("Links"));
    expect(useStore.getState().layout.pastedIds).toEqual([]);

    undo();
    expect(current().paths).toEqual(before.paths);
    expect(current().nodes).toEqual(before.nodes);
  });

  it("copies every path on the node", async () => {
    open();
    await userEvent.click(button("Copy all"));
    expect(screen.getAllByRole("button", { name: "Copied" })).toHaveLength(2);
    select("c");
    await userEvent.click(button("Paste"));
    expect(pathsFrom("c").map((p) => p.target)).toEqual(["b", "c"]);
  });

  it("offers the same from the card's and heading's context menus", async () => {
    open();
    fireEvent.contextMenu(screen.getByRole("button", { name: "Reorder path 1" }));
    expect(menuItems()).toEqual(["Copy path", "Copy all paths", "Delete path"]);
    await pick("Copy path");
    fireEvent.contextMenu(within(screen.getByRole("heading", { name: /^Paths/ })).getByText("Paths"));
    expect(menuItems()).toEqual(["Copy all paths", "Paste paths"]);
    await pick("Paste paths");
    expect(pathsFrom("a").map((p) => p.target)).toEqual(["b", "c", "b"]);
  });

  it("doesn't offer to paste onto another graph or into another story", async () => {
    open();
    await userEvent.click(button("Copy all"));
    select("inside");
    noButton("Paste");
    expect(nodeMenu("inside")).not.toContain("Paste paths");
    select("b");
    expect(button("Paste")).toBeInTheDocument();
    act(() => useStore.getState().loadStory(story(nodes, [])));
    select("b");
    noButton("Paste");
  });
});

describe("copying actions", () => {
  const open = () =>
    setup("actions", {
      nodes: [
        node("a", "Shore", { onEnter: [...set("gold", 1), ...set("gold", 2)], onExit: set("gold", 3) }),
        node("b", "Boat"),
        node("end", "End", { isEndNode: true }),
      ],
      variables: [numberVariable("gold")],
    });
  const values = (id: string, context: "onEnter" | "onExit") =>
    (findNode(id).data[context] ?? []).map((group) => group.actions[0].value);

  it("copies On enter and On exit separately, and pastes into either", async () => {
    open();
    await userEvent.click(button("Copy all", 0));
    expect(screen.getAllByRole("button", { name: "Copied" })).toHaveLength(2);
    select("b");
    await userEvent.click(button("Paste", 1));
    expect(values("b", "onEnter")).toEqual([]);
    expect(values("b", "onExit")).toEqual([1, 2]);
    undo();
    expect(values("b", "onExit")).toEqual([]);
  });

  it("names the section in the context menu", async () => {
    open();
    fireEvent.contextMenu(screen.getAllByRole("button", { name: "Reorder action 1" })[1]);
    expect(menuItems()).toEqual(["Copy action", "Copy On exit actions", "Delete action"]);
    await pick("Copy action");
    fireEvent.contextMenu(screen.getByRole("button", { name: "Reorder action 2" }));
    expect(menuItems()).toEqual(["Copy action", "Copy On enter actions", "Paste actions", "Delete action"]);
    await pick("Paste actions");
    expect(values("a", "onEnter")).toEqual([1, 2, 3]);
  });

  it("leaves a field's own context menu alone", () => {
    open();
    expect(fireEvent.contextMenu(screen.getByDisplayValue("1"))).toBe(true);
    expect(screen.queryByRole("menu")).not.toBeInTheDocument();
  });
});

describe("a node's context menu", () => {
  it("copies and pastes paths and each section's actions", () => {
    setup("paths", {
      nodes: [
        node("a", "Shore", { onEnter: set("gold", 1), onExit: set("gold", 2) }),
        node("b", "Boat"),
        node("end", "End", { isEndNode: true }),
      ],
      paths: [path("a", "b")],
    });
    const copies = ["Copy paths", "Copy On enter actions", "Copy On exit actions"];
    expect(nodeMenu("a").filter((label) => /^(Copy|Paste)/.test(label))).toEqual(copies);
    expect(nodeMenu("b").filter((label) => /^(Copy|Paste)/.test(label))).toEqual([]);

    pickFromNodeMenu("a", "Copy paths");
    expect(nodeMenu("end")).not.toContain("Paste paths");
    pickFromNodeMenu("b", "Paste paths");
    expect(pathsFrom("b").map((p) => p.target)).toEqual(["b"]);

    pickFromNodeMenu("a", "Copy On exit actions");
    expect(nodeMenu("b")).not.toContain("Paste paths");
    expect(nodeMenu("end")).not.toContain("Paste On exit actions");
    pickFromNodeMenu("b", "Paste On exit actions");
    expect(findNode("b").data.onExit).toMatchObject(set("gold", 2));

    pickFromNodeMenu("a", "Copy On enter actions");
    pickFromNodeMenu("end", "Paste On enter actions");
    expect(findNode("end").data.onEnter).toMatchObject(set("gold", 1));
  });
});
