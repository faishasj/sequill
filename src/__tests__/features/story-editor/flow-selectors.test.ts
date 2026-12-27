import { InternalNode, ReactFlowState } from "@xyflow/react";
import { selectAnyPathSelected, selectOutgoingPaths, selectPathRoute } from "@features/story-editor/store";
import { NodeData, Path } from "@models";
import { node, path, stopMusic } from "../../fixtures/storyBuilder";

const placed = (id: string, x: number, y: number, data: Partial<NodeData> = {}): InternalNode => {
  const userNode = node(id, id, data);
  return {
    ...userNode,
    measured: { width: 100, height: 100 },
    internals: { positionAbsolute: { x, y }, z: 0, userNode },
  };
};

const flow = (nodes: InternalNode[], edges: Path[]) =>
  ({ nodeLookup: new Map(nodes.map((n) => [n.id, n])), edges }) as unknown as ReactFlowState;

describe("selectPathRoute", () => {
  const paths = [path("a", "b"), path("a", "c"), path("b", "c")];

  it("starts each path at its own row and gives siblings their own lanes", () => {
    const state = flow([placed("a", 0, 0), placed("b", 300, 300), placed("c", 300, 600)], paths);
    expect(paths.map((p) => selectPathRoute(p.id)(state))).toEqual([
      "M100 66 H126 V312 H300",
      "M100 88 H116 V612 H300",
      expect.stringMatching(/^M400 388 /),
    ]);
  });

  it("starts paths above On exit rows", () => {
    const state = flow([placed("a", 0, 0, { onExit: stopMusic() }), placed("b", 300, 300)], [paths[0]]);
    expect(selectPathRoute(paths[0].id)(state)).toMatch(/^M100 66 /);
  });

  it("draws nothing to or from a node that isn't on the canvas", () => {
    const state = flow([placed("a", 0, 0), placed("b", 300, 300)], paths);
    expect(selectPathRoute(paths[0].id)(state)).toMatch(/^M100 66 /);
    expect(selectPathRoute(paths[1].id)(state)).toBeNull();
    expect(selectPathRoute("gone")(state)).toBeNull();
  });

  it("follows a node moved in place", () => {
    const state = flow([placed("a", 0, 0), placed("b", 300, 300)], [paths[0]]);
    const before = selectPathRoute(paths[0].id)(state);
    state.nodeLookup.set("b", placed("b", 300, 500));
    const after = selectPathRoute(paths[0].id)({ ...state });
    expect(before).toBe("M100 88 H116 V312 H300");
    expect(after).toBe("M100 88 H116 V512 H300");
  });
});

describe("selectOutgoingPaths", () => {
  it("lists a node's paths in evaluation order", () => {
    const paths = [path("a", "c"), path("b", "c"), path("a", "b")];
    const state = flow([], paths);
    expect(selectOutgoingPaths("a")(state)).toEqual([paths[0], paths[2]]);
    expect(selectOutgoingPaths("c")(state)).toEqual([]);
  });

  it("keeps its result until the paths change", () => {
    const state = flow([], [path("a", "b")]);
    expect(selectOutgoingPaths("a")({ ...state })).toBe(selectOutgoingPaths("a")(state));
    expect(selectOutgoingPaths("b")({ ...state })).toBe(selectOutgoingPaths("b")(state));
  });
});

describe("selectAnyPathSelected", () => {
  it("is true only while a path is selected", () => {
    expect(selectAnyPathSelected(flow([], [path("a", "b")]))).toBe(false);
    expect(selectAnyPathSelected(flow([], [path("a", "b"), { ...path("b", "a"), selected: true }]))).toBe(true);
  });
});
