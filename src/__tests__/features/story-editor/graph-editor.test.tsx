/**
 * @jest-environment jsdom
 */
import React from "react";
import { act, fireEvent, screen, waitFor } from "@testing-library/react";
import { ReactFlowProvider } from "@xyflow/react";
import { GraphEditor } from "@features/story-editor/components/graph-editor/graph-editor.component";
import { newComment, Node } from "@models";
import { PathDrop, useStore } from "@store";
import { NEW_PATH_HANDLE } from "@utils";
import { node, path } from "../../fixtures/storyBuilder";
import { installEditorDom, openStory, undo } from "../../helpers/editor";
import { renderWithTheme } from "../../helpers/renderWithTheme";

beforeAll(() => {
  installEditorDom();
  Object.assign(window, {
    DOMMatrixReadOnly: class {
      m22 = 1;
    },
  });
  jest.spyOn(HTMLElement.prototype, "offsetWidth", "get").mockReturnValue(200);
  jest.spyOn(HTMLElement.prototype, "offsetHeight", "get").mockReturnValue(100);
});

const renderEditor = () =>
  renderWithTheme(
    <ReactFlowProvider>
      <GraphEditor />
    </ReactFlowProvider>,
  );

const getMenuItems = () => screen.getAllByRole("menuitem").map((item) => item.textContent);

const getZoomLevels = (farNodeX: number) => {
  openStory({ nodes: [node("start", "Start"), { ...node("far", "Far"), position: { x: farNodeX, y: 0 } }] });
  renderEditor();
  fireEvent.click(screen.getByRole("button", { name: /^Zoom level/ }));
  return getMenuItems();
};

describe("GraphEditor", () => {
  it.each([
    [0, "50%"],
    [600, "25%"],
    [2000, "10%"],
  ])("offers zoom levels down to one that fits a node %ipx away", (farNodeX, lowest) => {
    expect(getZoomLevels(farNodeX)[0]).toBe(lowest);
  });
});

describe("adding a portal exit", () => {
  const handles: Node["handles"] = [
    { id: NEW_PATH_HANDLE, type: "source", position: "right" as never, x: 200, y: 50, width: 1, height: 1 },
  ];
  const start: Node = { ...node("start", "Start"), handles };
  const inside: Node = { ...node("inside", "Inside"), handles };
  inside.data.portalMembership = "p";

  const renderGraph = (portalId: string | null, pathDrop: PathDrop = "node") => {
    openStory({ nodes: [start, inside], portals: [{ id: "p", name: "Portal" }] });
    act(() => {
      useStore.getState().setActivePortalId(portalId);
      useStore.getState().setUserData({ pathDrop });
    });
    renderEditor();
  };

  const dropPath = (from: string) => {
    const handle = document.querySelector(`.react-flow__handle.source[data-nodeid="${from}"]`);
    document.elementFromPoint = () => handle;
    fireEvent.mouseDown(handle, { button: 0, clientX: 0, clientY: 0 });
    document.elementFromPoint = () => document.querySelector(".react-flow__pane");
    fireEvent.mouseMove(document, { clientX: 300, clientY: 300 });
    fireEvent.mouseUp(document, { clientX: 300, clientY: 300 });
  };

  const getExits = () => useStore.getState().story.nodes.filter((n) => n.data.isPortalExit);

  it("adds an exit without content from the canvas menu", () => {
    renderGraph("p");
    fireEvent.contextMenu(document.querySelector(".react-flow__pane"));
    fireEvent.click(screen.getByRole("menuitem", { name: "Add exit" }));
    const [exit] = getExits();
    expect(exit.data).toMatchObject({ isForkNode: true, portalMembership: "p" });
    expect(exit.data.content).toBeUndefined();
    undo();
    expect(getExits()).toEqual([]);
  });

  it("adds a connected exit where a path is dropped, as one undo step", () => {
    renderGraph("p", "ask");
    dropPath("inside");
    fireEvent.click(screen.getByRole("menuitem", { name: "Add exit" }));
    const [exit] = getExits();
    expect(exit.data).toMatchObject({ isForkNode: true, portalMembership: "p" });
    expect(useStore.getState().story.paths).toMatchObject([{ source: "inside", target: exit.id }]);
    undo();
    expect(getExits()).toEqual([]);
    expect(useStore.getState().story.paths).toEqual([]);
  });

  it("isn't offered on the main graph", () => {
    renderGraph(null, "ask");
    fireEvent.contextMenu(document.querySelector(".react-flow__pane"));
    expect(getMenuItems()).toEqual(["Add node", "Add fork", "Add portal…", "Add comment", "Auto-layout"]);
    fireEvent.keyDown(screen.getByRole("menu"), { key: "Escape" });
    dropPath("start");
    expect(getMenuItems()).toEqual(["Add node", "Add fork"]);
  });
});

describe("auto-layout", () => {
  const at = (id: string, x: number, y: number, portalMembership?: string): Node => ({
    ...node(id, id, { portalMembership }),
    position: { x, y },
    width: 200,
    height: 100,
  });
  const note = { ...newComment({ x: 0, y: 250 }), id: "note" };

  const renderGraph = () => {
    openStory({
      nodes: [at("start", 0, 0), at("a", 0, 400), at("b", 0, 800), at("inside", 0, 0, "p"), at("deeper", 0, 400, "p")],
      paths: [path("start", "a"), path("a", "b"), path("inside", "deeper")],
      portals: [{ id: "p", name: "Portal" }],
      comments: [note],
    });
    renderEditor();
  };

  const story = () => useStore.getState().story;
  const positionOf = (id: string) => story().nodes.find((n) => n.id === id).position;
  const autoLayout = () => fireEvent.click(screen.getByRole("menuitem", { name: "Auto-layout" }));

  it("lays out the open graph and its comments from the canvas menu, as one undo step", async () => {
    renderGraph();
    const before = story();
    fireEvent.contextMenu(document.querySelector(".react-flow__pane"));
    autoLayout();
    await waitFor(() => expect(positionOf("a").x).toBeGreaterThan(200));
    expect(positionOf("b").x).toBeGreaterThan(positionOf("a").x);
    expect(positionOf("deeper")).toEqual({ x: 0, y: 400 });
    expect(story().comments[0].position).not.toEqual(note.position);
    undo();
    expect(story().nodes).toEqual(before.nodes);
    expect(story().comments).toEqual(before.comments);
  });

  it("lays out only the selected nodes from the selection menu", async () => {
    renderGraph();
    act(() => useStore.getState().setSelection(["a", "b"], []));
    fireEvent.contextMenu(document.querySelector('.react-flow__node[data-id="a"]'));
    autoLayout();
    await waitFor(() => expect(positionOf("b").x).toBeGreaterThan(200));
    expect(positionOf("start")).toEqual({ x: 0, y: 0 });
    expect(positionOf("a")).toEqual({ x: 0, y: 400 });
  });

  it("drops the layout if the story changes first", async () => {
    renderGraph();
    fireEvent.contextMenu(document.querySelector(".react-flow__pane"));
    autoLayout();
    act(() => useStore.getState().updateNode("b", { position: { x: 5, y: 805 } }));
    await act(() => new Promise((resolve) => setTimeout(resolve, 300)));
    expect(positionOf("a")).toEqual({ x: 0, y: 400 });
    expect(positionOf("b")).toEqual({ x: 5, y: 805 });
  });
});
