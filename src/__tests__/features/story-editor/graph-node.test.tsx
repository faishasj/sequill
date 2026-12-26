/**
 * @jest-environment jsdom
 */
import React from "react";
import { act, fireEvent } from "@testing-library/react";
import { ReactFlow } from "@xyflow/react";
import { GraphNode } from "@features/story-editor/components/graph/graph-node/graph-node.component";
import { newPath, Path } from "@models";
import { useStore } from "@store";
import { getNodeFrameHeight, getNodeMinHeight } from "@utils";
import { node } from "../../fixtures/storyBuilder";
import { renderWithTheme } from "../../helpers/renderWithTheme";

const nodeTypes = { default: GraphNode };

beforeAll(() => {
  global.ResizeObserver = class {
    observe = jest.fn();
    unobserve = jest.fn();
    disconnect = jest.fn();
  };
  Object.assign(window, { menuAPI: { updateUndoLabel: jest.fn(), updateRedoLabel: jest.fn() } });
});

afterEach(() => jest.restoreAllMocks());

const renderNode = (bodyHeight: number, paths: Path[] = []) => {
  const computed = window.getComputedStyle.bind(window);
  jest.spyOn(window, "getComputedStyle").mockImplementation((element, pseudo) =>
    (element as HTMLElement).style.height === "max-content"
      ? ({ height: `${bodyHeight}px` } as CSSStyleDeclaration)
      : computed(element, pseudo),
  );
  const story = { ...node("hall", "Hall"), position: { x: 40, y: 80 }, width: 352, height: 425 };
  act(() =>
    useStore.getState().loadStory({
      ...useStore.getState().story,
      nodes: [story],
      paths,
      startNodeId: "hall",
    }),
  );
  const flowNode = {
    ...story,
    type: "default",
    height: getNodeFrameHeight(425, paths.length),
    measured: { width: 352, height: getNodeFrameHeight(425, paths.length) },
  };
  const { container } = renderWithTheme(<ReactFlow nodes={[flowNode]} edges={paths} nodeTypes={nodeTypes} />);
  return (edge: string) =>
    fireEvent.doubleClick(container.querySelector(`.graphNode__resizeEdge.${edge}`) as Element);
};

const hall = () => useStore.getState().story.nodes[0];

describe("double-clicking an edge", () => {
  it.each(["top", "bottom"])("fits the height to the content from the %s edge", (edge) => {
    renderNode(248.4)(edge);
    expect(hall()).toMatchObject({
      position: { x: 40, y: 80 },
      width: 352,
      height: getNodeMinHeight(0) + 249,
    });
    act(() => useStore.getState().undo());
    expect(hall().height).toBe(425);
  });

  it("stores the height without the footer rows", () => {
    renderNode(248, [{ ...newPath(), id: "loop", source: "hall", target: "hall" }])("bottom");
    expect(hall().height).toBe(getNodeMinHeight(0) + 248);
  });

  it("stops at the minimum height", () => {
    renderNode(4)("bottom");
    expect(hall().height).toBe(60);
  });

  it("leaves the height alone from a side", () => {
    renderNode(248)("right");
    expect(hall().height).toBe(425);
  });
});
