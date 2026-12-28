/**
 * @jest-environment jsdom
 */
import React from "react";
import { act, fireEvent, screen } from "@testing-library/react";
import { ReactFlowProvider } from "@xyflow/react";
import { GraphEditor } from "@features/story-editor/components/graph-editor/graph-editor.component";
import { Node } from "@models";
import { PathDrop, useStore } from "@store";
import { NEW_PATH_HANDLE } from "@utils";
import { node } from "../../fixtures/storyBuilder";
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
    expect(getMenuItems()).toEqual(["Add node", "Add fork", "Add portal…", "Add comment"]);
    fireEvent.keyDown(screen.getByRole("menu"), { key: "Escape" });
    dropPath("start");
    expect(getMenuItems()).toEqual(["Add node", "Add fork"]);
  });
});
