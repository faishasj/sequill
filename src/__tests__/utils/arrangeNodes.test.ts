import { newComment, newForkNode, newNode, newPath, Node } from "@models";
import {
  alignNodes,
  distributeNodes,
  getBoundingBox,
  getCommentBox,
  getFixedNodeHeight,
  getNodeBox,
  getNodeFrameHeight,
  NodeBox,
} from "@utils";

const box = (id: string, x: number, y: number, width = 100, height = 50): NodeBox => ({
  id,
  x,
  y,
  width,
  height,
});

const asObject = (positions: Map<string, { x: number; y: number }>) =>
  Object.fromEntries(positions);

describe("getNodeBox", () => {
  it("takes a content node's stored height plus its footer rows", () => {
    const node: Node = { ...newNode(), id: "a", position: { x: 10, y: 20 }, height: 100 };
    const path = { ...newPath(), source: "a", target: "b" };
    expect(getNodeBox(node, [path])).toEqual({
      id: "a",
      x: 10,
      y: 20,
      width: node.width,
      height: getNodeFrameHeight(100, 1),
    });
  });

  it("derives a fork's height instead of reading one", () => {
    const fork = newForkNode();
    expect(getNodeBox(fork, []).height).toBe(
      getNodeFrameHeight(getFixedNodeHeight(fork.data), 0),
    );
  });
});

describe("getBoundingBox", () => {
  it("spans every box, with x as each box's centre", () => {
    expect(getBoundingBox([box("a", 50, 0), box("b", 300, 100, 200, 80)])).toEqual({
      left: 0,
      right: 400,
      top: 0,
      bottom: 180,
    });
  });
});

describe("alignNodes", () => {
  const boxes = [box("a", 50, 0, 100, 50), box("b", 300, 100, 200, 80)];

  it.each([
    ["left", { a: { x: 50, y: 0 }, b: { x: 100, y: 100 } }],
    ["centre", { a: { x: 200, y: 0 }, b: { x: 200, y: 100 } }],
    ["right", { a: { x: 350, y: 0 }, b: { x: 300, y: 100 } }],
    ["top", { a: { x: 50, y: 0 }, b: { x: 300, y: 0 } }],
    ["middle", { a: { x: 50, y: 65 }, b: { x: 300, y: 50 } }],
    ["bottom", { a: { x: 50, y: 130 }, b: { x: 300, y: 100 } }],
  ] as const)("aligns %s edges, returning only the boxes that move", (edge, expected) => {
    const moved = Object.fromEntries(
      Object.entries(expected).filter(([id, p]) => {
        const b = boxes.find((x) => x.id === id);
        return p.x !== b.x || p.y !== b.y;
      }),
    );
    expect(asObject(alignNodes(boxes, edge))).toEqual(moved);
  });

  it("does nothing for fewer than two boxes", () => {
    expect(alignNodes([box("a", 10, 10)], "left").size).toBe(0);
  });
});

describe("distributeNodes", () => {
  it("evens the horizontal gaps, keeping the outer boxes", () => {
    // Edges: a 0–100, b 120–220, c 400–500. Span 500, widths 300 → gaps of 100.
    const positions = distributeNodes(
      [box("c", 450, 0), box("a", 50, 0), box("b", 170, 0)],
      "horizontal",
    );
    expect(asObject(positions)).toEqual({ b: { x: 250, y: 0 } });
  });

  it("evens the vertical gaps using each box's height", () => {
    // Tops 0 (h 50), 60 (h 100), 300 (h 50): span 350, heights 200 → gaps of 75.
    const positions = distributeNodes(
      [box("a", 0, 0, 100, 50), box("b", 0, 60, 100, 100), box("c", 0, 300, 100, 50)],
      "vertical",
    );
    expect(asObject(positions)).toEqual({ b: { x: 0, y: 125 } });
  });

  it("does nothing for fewer than three boxes", () => {
    expect(distributeNodes([box("a", 0, 0), box("b", 500, 0)], "horizontal").size).toBe(0);
  });
});

describe("getCommentBox", () => {
  it("is the comment's position and size, in the frame nodes use", () => {
    const comment = { ...newComment({ x: 100, y: 40 }), width: 240, height: 90 };
    expect(getCommentBox(comment)).toEqual({ id: comment.id, x: 100, y: 40, width: 240, height: 90 });
  });
});
