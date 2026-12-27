/**
 * @jest-environment jsdom
 */
import React from "react";
import { act, fireEvent, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { ReactFlowProvider } from "@xyflow/react";
import { Inspector } from "@features/story-editor/components";
import { useNodeMenu } from "@features/story-editor/hooks/use-node-menu";
import { ACTION, Action, COMPARATOR, Condition, PATH_TYPE, Story, VARIABLE_TYPE } from "@models";
import { InspectorTab, useStore } from "@store";
import { ContextMenuAction } from "@ui";
import {
  link,
  linkNode,
  mapVariable,
  node,
  numberVariable,
  path,
  responseIs,
  set,
  story,
  textVariable,
} from "../../fixtures/storyBuilder";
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

describe("pasting conditions on a choice", () => {
  const goes = (id: string) =>
    pathsFrom(id).map(({ target, data }) => [target, ...data.conditions.map((c) => labelOf(id, c.value as string))]);
  const labelOf = (id: string, choiceId: string) =>
    findNode(id).data.pathOptions.buttons.find((b) => b.id === choiceId)?.label;
  const labels = (id: string) => findNode(id).data.pathOptions.buttons.map((b) => b.label);
  const rename = (id: string, index: number, label: string) =>
    act(() => {
      const { data } = findNode(id);
      const buttons = data.pathOptions.buttons.map((b, i) => (i === index ? { ...b, label } : b));
      useStore.getState().updateNode(id, { data: { ...data, pathOptions: { ...data.pathOptions, buttons } } });
    });
  const row = (target: string) => path("a", target, [responseIs("Row-id")]);

  it("adds the choice to a duplicate whose own copy was renamed", () => {
    setup("paths", { nodes: [node("a", "Shore", choices("Row")), node("b", "Boat")], paths: [row("b")] });
    pickFromNodeMenu("a", "Duplicate");
    const duplicate = current().nodes[current().nodes.length - 1].id;
    rename(duplicate, 0, "Fight");
    pickFromNodeMenu("a", "Copy paths");
    pickFromNodeMenu(duplicate, "Paste paths");
    expect(labels(duplicate)).toEqual(["Fight", "Row"]);
    expect(goes(duplicate)).toEqual([["b", "Row"]]);
  });

  it("keeps the choice when pasted back after it was renamed", () => {
    setup("paths", { nodes: [node("a", "Shore", choices("Row")), node("b", "Boat")], paths: [row("b")] });
    pickFromNodeMenu("a", "Copy paths");
    rename("a", 0, "Sail");
    pickFromNodeMenu("a", "Paste paths");
    expect(labels("a")).toEqual(["Sail"]);
    expect(goes("a")).toEqual([
      ["b", "Sail"],
      ["b", "Sail"],
    ]);
  });

  it("keeps two choices with the same label apart", () => {
    const twins = [
      { id: "go-1", label: "Go" },
      { id: "go-2", label: "Go" },
    ];
    setup("paths", {
      nodes: [
        node("a", "Shore", { pathType: PATH_TYPE.BUTTON, pathOptions: { buttons: twins } }),
        node("b", "Boat"),
        node("c", "Cave", { pathType: PATH_TYPE.BUTTON }),
      ],
      paths: [path("a", "b", [responseIs("go-1")]), path("a", "c", [responseIs("go-2")])],
    });
    pickFromNodeMenu("a", "Copy paths");
    pickFromNodeMenu("c", "Paste paths");
    const added = findNode("c").data.pathOptions.buttons;
    expect(labels("c")).toEqual(["Go", "Go"]);
    expect(pathsFrom("c").map((p) => [p.target, p.data.conditions[0].value])).toEqual([
      ["b", added[0].id],
      ["c", added[1].id],
    ]);

    pickFromNodeMenu("a", "Duplicate");
    const duplicate = current().nodes[current().nodes.length - 1].id;
    pickFromNodeMenu(duplicate, "Paste paths");
    expect(pathsFrom(duplicate).map((p) => p.data.conditions[0].value)).toEqual(["go-1", "go-2"]);
  });

  it("expects a typed reply on a Text node left with the choices it had before", () => {
    const text = { ...choices("Row"), pathType: PATH_TYPE.TEXT };
    setup("paths", {
      nodes: [
        node("a", "Shore", { pathType: PATH_TYPE.BUTTON, pathOptions: { buttons: [{ id: "a-row", label: "Row" }] } }),
        node("b", "Boat", text),
        linkNode("c", [link("c-row", "Row")], text),
      ],
      paths: [path("a", "b", [responseIs("a-row")])],
    });
    pickFromNodeMenu("a", "Copy paths");
    pickFromNodeMenu("b", "Paste paths");
    const [typed] = pathsFrom("b")[0].data.conditions;
    expect(typed).toMatchObject(responseIs("Row"));
    expect(typed).not.toHaveProperty("choice");

    pickFromNodeMenu("c", "Paste paths");
    expect(pathsFrom("c")[0].data.conditions).toMatchObject([{ ...responseIs("c-row"), choice: true }]);
  });
});

describe("pasting after a variable is renamed", () => {
  const gold = { ...numberVariable("gold"), id: "v-gold" };
  const cost = { ...numberVariable("cost"), id: "v-cost" };
  const note = { ...textVariable("note"), id: "v-note" };
  const trust = mapVariable("trust", VARIABLE_TYPE.NUMBER, {}, "v-trust");
  const variables = [gold, cost, note, trust];
  const rename = (id: string, name: string) => act(() => useStore.getState().updateVariable(id, { name }));
  const say = (value: string): Action => ({ variable: note.id, action: ACTION.SET, value });
  const is = (value: string, key?: string): Condition =>
    ({ variable: gold.id, comparator: COMPARATOR.EQUAL_TO, value, ...(key && { key }) }) as Condition;

  const pasteAction = (action: Action, between: () => void) => {
    setup("actions", {
      nodes: [node("a", "Shore", { onEnter: [{ id: "g", actions: [action], conditions: [is("{{cost}}")] }] }), node("b", "Boat")],
      variables,
    });
    pickFromNodeMenu("a", "Copy On enter actions");
    between();
    pickFromNodeMenu("b", "Paste On enter actions");
    const [{ actions, conditions }] = findNode("b").data.onEnter;
    return { ...actions[0], condition: conditions[0].value };
  };

  it("uses the new name in an action", () => {
    const pasted = pasteAction(say("You have {{gold}} coins, not {{v-gold}}"), () => rename(gold.id, "coins"));
    expect(pasted.value).toBe("You have {{coins}} coins, not {{v-gold}}");
  });

  it("follows two names being swapped", () => {
    const pasted = pasteAction(
      { variable: trust.id, action: ACTION.RANDOM, key: "{{cost}}", value: "{{gold}}", to: "{{cost}}" } as Action,
      () => {
        rename(gold.id, "temp");
        rename(cost.id, "gold");
        rename(gold.id, "cost");
      },
    );
    expect(pasted).toMatchObject({ key: "{{gold}}", value: "{{cost}}", to: "{{gold}}", condition: "{{gold}}" });
  });

  it("uses the old name again once the rename is undone", () => {
    const pasted = pasteAction(say("{{gold}}"), () => {
      rename(gold.id, "coins");
      undo();
    });
    expect(pasted.value).toBe("{{gold}}");
  });

  it("uses the new names in a path's conditions, maps included", () => {
    setup("paths", {
      nodes: [node("a", "Shore"), node("b", "Boat")],
      paths: [path("a", "b", [is("{{trust.gold}} + {{trust[gold]}}", "{{gold}}")])],
      variables,
    });
    pickFromNodeMenu("a", "Copy paths");
    rename(gold.id, "coins");
    rename(trust.id, "bond");
    pickFromNodeMenu("b", "Paste paths");
    expect(pathsFrom("b")[0].data.conditions).toMatchObject([
      { value: "{{bond.gold}} + {{bond[coins]}}", key: "{{coins}}" },
    ]);
  });

  it("still finds a link whose text has the variable in it", () => {
    const text = { pathType: PATH_TYPE.TEXT };
    setup("paths", {
      nodes: [
        linkNode("a", [link("a-pay", "Pay {{gold}}")], text),
        linkNode("b", [link("b-pay", "Pay {{gold}}")], text),
      ],
      paths: [path("a", "b", [{ ...responseIs("a-pay"), choice: true }])],
      variables,
    });
    pickFromNodeMenu("a", "Copy paths");
    rename(gold.id, "coins");
    pickFromNodeMenu("b", "Paste paths");
    expect(pathsFrom("b")[0].data.conditions).toMatchObject([{ ...responseIs("b-pay"), choice: true }]);
  });
});

describe("pasting actions that use the last or next node", () => {
  const trust = mapVariable("trust", VARIABLE_TYPE.NUMBER, {}, "v-trust");
  const nodeIs = (variable: string): Condition => ({ variable, comparator: COMPARATOR.EQUAL_TO, value: "b" });
  const open = (context: "onEnter" | "onExit", conditions: Condition[], value: string | number = 1) => {
    setup("actions", {
      nodes: [
        node("a", "Shore", { [context]: [{ id: "g", conditions, actions: [{ variable: "gold", action: ACTION.SET, value }] }] }),
        node("b", "Boat"),
      ],
      variables: [numberVariable("gold"), trust],
    });
    pickFromNodeMenu("a", context === "onEnter" ? "Copy On enter actions" : "Copy On exit actions");
    select("b");
  };
  const pasteButtons = () => screen.queryAllByRole("button", { name: "Paste" });

  it.each([
    ["last node", "onEnter", [nodeIs("lastNode")], 1],
    ["next node", "onExit", [nodeIs("nextNode")], 1],
    ["a value", "onEnter", [], "{{lastNode}}"],
    ["a map key", "onExit", [], "{{trust[nextNode]}}"],
  ] as const)("offers only the section they came from: %s", async (_, context, conditions, value) => {
    open(context, [...conditions], value);
    expect(pasteButtons()).toHaveLength(1);
    await userEvent.click(pasteButtons()[0]);
    expect(findNode("b").data[context]).toHaveLength(1);
    expect(findNode("b").data[context === "onEnter" ? "onExit" : "onEnter"] ?? []).toEqual([]);
  });

  it("offers both sections for other actions", () => {
    open("onEnter", [{ variable: "gold", comparator: COMPARATOR.EQUAL_TO, value: "1" }]);
    expect(pasteButtons()).toHaveLength(2);
  });
});
