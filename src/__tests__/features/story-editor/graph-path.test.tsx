/**
 * @jest-environment jsdom
 */
import React from "react";
import { act } from "@testing-library/react";
import { ReactFlow, ReactFlowProvider, useStoreApi } from "@xyflow/react";
import { GraphPath } from "@features/story-editor/components";
import { Node, PATH_TYPE, Path } from "@models";
import { node, path } from "../../fixtures/storyBuilder";
import { installEditorDom } from "../../helpers/editor";
import { renderWithTheme } from "../../helpers/renderWithTheme";

beforeAll(() => installEditorDom());

const edgeTypes = { GraphPath };
const handles: Node["handles"] = [
  { type: "source", position: "right" as never, x: 100, y: 50, width: 1, height: 1 },
  { type: "target", position: "top" as never, x: 50, y: 0, width: 1, height: 1 },
];

const placed = (id: string, y: number, extra: Partial<Node> = {}): Node => ({
  ...node(id, id),
  position: { x: y, y },
  width: 100,
  height: 100,
  measured: { width: 100, height: 100 },
  handles,
  type: undefined,
  ...extra,
});

let flow: ReturnType<typeof useStoreApi>;
const Flow: React.FC<{ nodes: Node[]; paths: Path[] }> = ({ nodes, paths }) => {
  flow = useStoreApi();
  return <ReactFlow nodes={nodes} edges={paths.map((p) => ({ ...p, type: "GraphPath" as const }))} edgeTypes={edgeTypes} />;
};

const setup = (nodes: Node[], paths: Path[]) => renderWithTheme(<ReactFlowProvider><Flow nodes={nodes} paths={paths} /></ReactFlowProvider>);
const drawn = (id: string) => document.querySelector<SVGPathElement>(`[data-id="${id}"] .react-flow__edge-path`);

describe("GraphPath", () => {
  it("draws its route, dashed when the source continues automatically", () => {
    const paths = [path("a", "b"), path("b", "c")];
    const auto = placed("a", 0);
    auto.data = { ...auto.data, pathType: PATH_TYPE.AUTO };
    setup([auto, placed("b", 300), placed("c", 600)], paths);
    expect(drawn(paths[0].id).getAttribute("d")).toBe("M100 88 H116 V312 H300");
    expect(drawn(paths[0].id).style.strokeDasharray).toBe("4 3");
    expect(drawn(paths[1].id).style.strokeDasharray).toBe("");
  });

  const paths = [path("a", "b"), path("b", "c"), path("c", "d")];
  const colours = () => paths.map((p) => drawn(p.id).style.stroke);
  const setupSelected = (id: string) =>
    setup(["a", "b", "c", "d"].map((nodeId, i) => placed(nodeId, i * 300, { selected: nodeId === id })), paths);

  it("highlights the paths into and out of the selected node", () => {
    setupSelected("b");
    const [into, outOf, other] = colours();
    expect(into).toBe(outOf);
    expect(other).not.toBe(into);
  });

  it("highlights a selected path alone", () => {
    setupSelected("a");
    const [highlighted, plain] = colours();
    expect(highlighted).not.toBe(plain);
    act(() => flow.getState().setEdges(flow.getState().edges.map((e) => ({ ...e, selected: e.id === paths[1].id }))));
    expect(colours()).toEqual([plain, highlighted, plain]);
  });
});
