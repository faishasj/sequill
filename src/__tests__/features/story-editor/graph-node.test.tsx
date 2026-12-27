/**
 * @jest-environment jsdom
 */
import React, { useEffect } from "react";
import { act, fireEvent, screen } from "@testing-library/react";
import { ReactFlow, ReactFlowProvider, useStoreApi } from "@xyflow/react";
import { GraphNode } from "@features/story-editor/components";
import { Node, NodeData, PATH_TYPE, Story } from "@models";
import { useStore } from "@store";
import { getNodeMinHeight } from "@utils";
import { image, node, path, picture, playMusic, playSound, portalRef, set, sound, stopMusic, textVariable } from "../../fixtures/storyBuilder";
import { installEditorDom, openStory, undo } from "../../helpers/editor";
import { renderWithTheme } from "../../helpers/renderWithTheme";

beforeAll(() => {
  installEditorDom();
  Object.assign(window, {
    DOMMatrixReadOnly: class {
      m22 = 1;
    },
  });
});

const nodeTypes = { GraphNode };
const onNodeDoubleClick = jest.fn();

const Canvas = () => {
  const { nodes, paths } = useStore((state) => state.story);
  const size = { width: 200, height: 100 };
  return (
    <ReactFlow
      nodes={nodes.map((n): Node => ({ ...n, ...size, type: "GraphNode", measured: size }))}
      edges={paths}
      nodeTypes={nodeTypes}
      onNodeDoubleClick={(_, { id }) => onNodeDoubleClick(id)}
    />
  );
};

const setup = (data: Partial<NodeData> = {}, story: Partial<Story> = {}) => {
  openStory({ nodes: [node("start", "Once upon a time", data)], ...story });
  renderWithTheme(<Canvas />);
};

const canvasNode = (id = "start") => document.querySelector(`[data-id="${id}"]`) as HTMLElement;
const rows = (id?: string) => [...canvasNode(id).querySelectorAll(".graphNode__row")].map((row) => row.textContent);

describe("GraphNode", () => {
  it("lists what plays on enter and exit, by the sounds' names", () => {
    setup(
      { onEnter: [...playMusic("rain"), ...playSound("gone")], onExit: [...playSound("bell"), ...stopMusic()] },
      { sounds: [sound("rain"), sound("bell")] },
    );
    expect(rows()).toEqual([
      expect.stringMatching(/ rainENTER$/),
      expect.stringMatching(/ \?ENTER$/),
      expect.stringMatching(/ bellEXIT$/),
      expect.stringMatching(/ stop allEXIT$/),
    ]);
  });

  it("follows a sound's new name", () => {
    setup({ onEnter: playMusic("rain") }, { sounds: [sound("rain")] });
    act(() => useStore.getState().updateSound("rain", sound("rain", { name: "storm" })));
    expect(rows()).toEqual([expect.stringMatching(/ stormENTER$/)]);
  });

  it("lists variable actions, choices with no path, and paths between enter and exit", () => {
    setup(
      {},
      {
        nodes: [
          node("start", "Start", {
            pathType: PATH_TYPE.BUTTON,
            pathOptions: { buttons: [{ id: "go", label: "Go" }] },
            onEnter: set("name", "Ada"),
            onExit: stopMusic(),
          }),
          node("hall", "Hall"),
        ],
        paths: [path("start", "hall")],
        variables: [textVariable("name")],
      },
    );
    const [enter, choice, , exit] = rows();
    expect(rows()).toHaveLength(4);
    expect(enter).toMatch(/name ← .*Ada.*ENTER$/);
    expect(choice).toBe("[Go]");
    expect(exit).toMatch(/EXIT$/);
  });

  it("shows its text, name and kind", () => {
    setup({ name: "Opening", isStartNode: true });
    expect(canvasNode()).toHaveTextContent("Opening");
    expect(canvasNode()).toHaveTextContent("START");
    expect(canvasNode()).toHaveTextContent("Once upon a time");
  });

  it("pages through its images", () => {
    const image = (url: string) => ({ type: "image" as const, url, children: [{ text: "" }] });
    setup({ content: { children: [image("a.png"), image("b.png")] } });
    const shown = () => canvasNode().querySelector("img").getAttribute("src");
    expect(shown()).toBe("a.png");
    fireEvent.click(screen.getByLabelText("Next image"));
    expect(shown()).toBe("b.png");
    fireEvent.click(screen.getByLabelText("Next image"));
    expect(shown()).toBe("a.png");
    fireEvent.click(screen.getByLabelText("Previous image"));
    expect(shown()).toBe("b.png");
  });

  it("shows the story's images", () => {
    setup({ content: { children: [picture("hall")] } }, { images: [image("hall")] });
    expect(canvasNode().querySelector("img").getAttribute("src")).toBe(image("hall").data);
  });

  it("names the portal it calls, or says it's missing", () => {
    setup({}, { nodes: [portalRef("a", "inn"), portalRef("b", "gone")], portals: [{ id: "inn", name: "The Inn" }], startNodeId: "a" });
    expect(canvasNode("a")).toHaveTextContent("The Inn");
    expect(canvasNode("b")).toHaveTextContent("Missing portal");
  });
});

describe("remeasuring", () => {
  const nextFrame = () => act(() => new Promise((resolve) => requestAnimationFrame(resolve)));
  const updateNodeInternals = jest.fn();
  const requests = () => updateNodeInternals.mock.calls.map(([updates]) => [...updates.keys()]);

  const Spy = (): null => {
    const flow = useStoreApi();
    useEffect(() => flow.setState({ updateNodeInternals }), [flow]);
    return null;
  };

  const setupRemeasured = async () => {
    openStory({ nodes: [node("start", "Start"), node("hall", "Hall")] });
    renderWithTheme(
      <ReactFlowProvider>
        <Canvas />
        <Spy />
      </ReactFlowProvider>,
    );
    await nextFrame();
    updateNodeInternals.mockReset();
  };

  it("measures a node again when it gains a path", async () => {
    await setupRemeasured();
    act(() => useStore.getState().addPath(path("start", "hall")));
    await nextFrame();
    expect(requests()).toEqual([["start"]]);
  });

  it("measures a node again when an On enter action moves its paths", async () => {
    await setupRemeasured();
    const { data } = useStore.getState().story.nodes[0];
    act(() => useStore.getState().updateNode("start", { data: { ...data, onEnter: playMusic("rain") } }));
    await nextFrame();
    expect(requests()).toEqual([["start"]]);
  });
});

describe("double-clicking an edge", () => {
  let contentHeight: number;

  beforeEach(() => {
    contentHeight = 248;
    onNodeDoubleClick.mockReset();
    const computed = window.getComputedStyle.bind(window);
    jest.spyOn(window, "getComputedStyle").mockImplementation((element, pseudo) =>
      (element as HTMLElement).style.height === "max-content"
        ? ({ height: `${contentHeight}px` } as CSSStyleDeclaration)
        : computed(element, pseudo),
    );
  });

  afterEach(() => jest.restoreAllMocks());

  const doubleClick = (edge: string) =>
    fireEvent.doubleClick(canvasNode().querySelector(`.graphNode__resizeEdge.${edge}`));
  const start = () => useStore.getState().story.nodes[0];

  it.each(["top", "bottom"])("fits the height to the content from the %s edge", (edge) => {
    contentHeight = 248.4;
    setup();
    const before = start();
    doubleClick(edge);
    expect(start()).toEqual({ ...before, height: getNodeMinHeight(0) + 249 });
    undo();
    expect(start()).toEqual(before);
  });

  it("stores the height without the footer rows", () => {
    setup({ onExit: stopMusic() }, { paths: [path("start", "start")] });
    expect(rows()).toHaveLength(2);
    doubleClick("bottom");
    expect(start().height).toBe(getNodeMinHeight(0) + 248);
  });

  it("stops at the minimum height", () => {
    contentHeight = 4;
    setup();
    doubleClick("bottom");
    expect(start().height).toBe(60);
  });

  it("leaves the height alone from a side", () => {
    setup();
    const before = start();
    doubleClick("right");
    expect(start()).toEqual(before);
  });

  it("doesn't count as double-clicking the node", () => {
    setup();
    doubleClick("bottom");
    expect(onNodeDoubleClick).not.toHaveBeenCalled();
    doubleClick("right");
    expect(onNodeDoubleClick).toHaveBeenCalledWith("start");
  });

  it("adds no undo step when the node already fits", () => {
    contentHeight = 100 - getNodeMinHeight(0);
    setup();
    doubleClick("bottom");
    expect(useStore.getState()._undoStack).toEqual([]);
  });
});

describe("dragging an edge", () => {
  const drag = (edge: string, distance: number) => {
    const handle = canvasNode().querySelector(`.graphNode__resizeEdge.${edge}`);
    const at = (clientY: number) => ({ view: window, clientX: 50, clientY });
    fireEvent.mouseDown(handle, at(100));
    fireEvent.mouseMove(window, at(100 + distance));
    fireEvent.mouseUp(window, at(100 + distance));
  };
  const start = () => useStore.getState().story.nodes[0];

  it.each(["top", "bottom"])("ignores a tiny move of the %s edge", (edge) => {
    setup();
    const before = start();
    drag(edge, 2);
    expect(start()).toEqual(before);
    expect(useStore.getState()._undoStack).toEqual([]);
  });

  it("resizes the node, in one undo step", () => {
    setup();
    const before = start();
    drag("bottom", 40);
    expect(start()).toMatchObject({ position: before.position, height: 140 });
    undo();
    expect(start()).toEqual(before);
  });
});
