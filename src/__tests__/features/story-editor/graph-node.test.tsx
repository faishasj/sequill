/**
 * @jest-environment jsdom
 */
import React from "react";
import { act, fireEvent, screen } from "@testing-library/react";
import { ReactFlow } from "@xyflow/react";
import { GraphNode } from "@features/story-editor/components";
import { Node, NodeData, PATH_TYPE, Story } from "@models";
import { useStore } from "@store";
import { node, path, playMusic, playSound, portalRef, set, sound, stopMusic, textVariable } from "../../fixtures/storyBuilder";
import { installEditorDom, openStory } from "../../helpers/editor";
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

const Canvas = () => {
  const { nodes, paths } = useStore((state) => state.story);
  const size = { width: 200, height: 100 };
  return (
    <ReactFlow
      nodes={nodes.map((n): Node => ({ ...n, ...size, type: "GraphNode", measured: size }))}
      edges={paths}
      nodeTypes={nodeTypes}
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

  it("names the portal it calls, or says it's missing", () => {
    setup({}, { nodes: [portalRef("a", "inn"), portalRef("b", "gone")], portals: [{ id: "inn", name: "The Inn" }], startNodeId: "a" });
    expect(canvasNode("a")).toHaveTextContent("The Inn");
    expect(canvasNode("b")).toHaveTextContent("Missing portal");
  });
});
