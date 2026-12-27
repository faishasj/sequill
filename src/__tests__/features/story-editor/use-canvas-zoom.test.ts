/**
 * @jest-environment jsdom
 */
import { ReactFlowState } from "@xyflow/react";
import { selectCanvasMinZoom } from "@features/story-editor/hooks/use-canvas-zoom";

const internalNode = (id: string, x: number, y: number, measured = { width: 200, height: 100 }) => ({
  id,
  position: { x, y },
  measured,
  internals: { positionAbsolute: { x, y } },
});

const canvas = (nodes: ReturnType<typeof internalNode>[], zoom = 1) =>
  ({
    nodeLookup: new Map(nodes.map((n) => [n.id, n])),
    nodeOrigin: [0, 0],
    width: 1200,
    height: 600,
    transform: [0, 0, zoom],
  }) as unknown as ReactFlowState;

describe("selectCanvasMinZoom", () => {
  it("allows 50% when the graph already fits at that zoom", () => {
    expect(selectCanvasMinZoom(canvas([internalNode("a", 0, 0)]))).toBe(0.5);
  });

  it("allows 50% on an empty or unmeasured canvas", () => {
    expect(selectCanvasMinZoom(canvas([]))).toBe(0.5);
    expect(selectCanvasMinZoom(canvas([internalNode("a", 0, 0, { width: undefined, height: undefined })]))).toBe(0.5);
    expect(selectCanvasMinZoom({ ...canvas([internalNode("a", 0, 0)]), width: 0 })).toBe(0.5);
  });

  it.each([
    ["wide", internalNode("b", 9800, 0), 0.1],
    ["tall", internalNode("b", 0, 9900), 0.05],
    ["enormous", internalNode("b", 999800, 0), 0.001],
  ])("falls far enough to fit a %s graph", (_, farNode, expected) => {
    expect(selectCanvasMinZoom(canvas([internalNode("a", 0, 0), farNode]))).toBeCloseTo(expected, 6);
  });

  it("stays at the current zoom when the graph shrinks below it", () => {
    expect(selectCanvasMinZoom(canvas([internalNode("a", 0, 0)], 0.08))).toBe(0.08);
  });
});
