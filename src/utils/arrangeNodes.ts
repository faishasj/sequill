import { XYPosition } from "@xyflow/react";
import { Node, Path, StoryComment } from "@models";
import { getFixedNodeHeight, getNodeFrameHeight, getNodeRowCount } from "./routePath";

/** A node's window on the canvas. `x` is the horizontal centre (nodeOrigin [0.5, 0]), `y` the top. */
export interface NodeBox {
  id: string;
  x: number;
  y: number;
  width: number;
  height: number;
}

export type AlignEdge = "left" | "centre" | "right" | "top" | "middle" | "bottom";
export type DistributeAxis = "horizontal" | "vertical";

export const getNodeBox = (node: Node, paths: Path[]): NodeBox => ({
  id: node.id,
  x: node.position.x,
  y: node.position.y,
  width: node.width ?? 0,
  height: getNodeFrameHeight(
    getFixedNodeHeight(node.data) ?? node.height ?? 0,
    getNodeRowCount(
      node.data,
      paths.filter((p) => p.source === node.id),
    ),
  ),
});

export const getCommentBox = (comment: StoryComment): NodeBox => ({
  id: comment.id,
  x: comment.position.x,
  y: comment.position.y,
  width: comment.width,
  height: comment.height,
});

export const getBoundingBox = (boxes: NodeBox[]) => {
  const left = Math.min(...boxes.map((b) => b.x - b.width / 2));
  const right = Math.max(...boxes.map((b) => b.x + b.width / 2));
  const top = Math.min(...boxes.map((b) => b.y));
  const bottom = Math.max(...boxes.map((b) => b.y + b.height));
  return { left, right, top, bottom };
};

export type Positions = Map<string, XYPosition>;

const changed = (boxes: NodeBox[], place: (b: NodeBox) => XYPosition): Positions =>
  new Map(
    boxes.flatMap((b) => {
      const p = place(b);
      return p.x === b.x && p.y === b.y ? [] : [[b.id, p] as const];
    }),
  );

export const alignNodes = (boxes: NodeBox[], edge: AlignEdge): Positions => {
  if (boxes.length < 2) return new Map();
  const bounds = getBoundingBox(boxes);
  const centreX = (bounds.left + bounds.right) / 2;
  const middleY = (bounds.top + bounds.bottom) / 2;
  return changed(boxes, (b) => {
    switch (edge) {
      case "left":
        return { x: bounds.left + b.width / 2, y: b.y };
      case "centre":
        return { x: centreX, y: b.y };
      case "right":
        return { x: bounds.right - b.width / 2, y: b.y };
      case "top":
        return { x: b.x, y: bounds.top };
      case "middle":
        return { x: b.x, y: middleY - b.height / 2 };
      case "bottom":
        return { x: b.x, y: bounds.bottom - b.height };
    }
  });
};

/** Equal edge-to-edge gaps within the original extent; gaps can be negative. */
export const distributeNodes = (boxes: NodeBox[], axis: DistributeAxis): Positions => {
  if (boxes.length < 3) return new Map();
  const horizontal = axis === "horizontal";
  const start = (b: NodeBox) => (horizontal ? b.x - b.width / 2 : b.y);
  const size = (b: NodeBox) => (horizontal ? b.width : b.height);
  const sorted = [...boxes].sort((a, b) => start(a) - start(b));
  const first = sorted[0];
  const span =
    Math.max(...sorted.map((b) => start(b) + size(b))) - start(first);
  const gap = (span - sorted.reduce((sum, b) => sum + size(b), 0)) / (sorted.length - 1);

  const starts = new Map<string, number>();
  let cursor = start(first);
  for (const b of sorted) {
    starts.set(b.id, cursor);
    cursor += size(b) + gap;
  }
  return changed(sorted, (b) =>
    horizontal
      ? { x: starts.get(b.id) + b.width / 2, y: b.y }
      : { x: b.x, y: starts.get(b.id) },
  );
};
