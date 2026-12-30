import type { ElkNode, LayoutOptions } from "elkjs/lib/elk-api";
import { Node, Path } from "@models";
import { getBoundingBox, getNodeBox, NodeBox, Positions } from "./arrangeNodes";
import { loadElk } from "./loadElk";
import {
  ENTRY_MARGIN,
  getExitActionCount,
  getPortOffsetY,
  groupPathsBySource,
  LANE_GAP,
  LANE_OFFSET,
  MIN_RUN,
} from "./routePath";

const NODE_GAP = 40;
const COLUMN_GAP = 60;

const LAYOUT_OPTIONS: LayoutOptions = {
  "elk.algorithm": "layered",
  "elk.direction": "RIGHT",
  "elk.edgeRouting": "ORTHOGONAL",
  "elk.spacing.nodeNode": `${NODE_GAP}`,
  "elk.spacing.componentComponent": `${NODE_GAP}`,
  "elk.spacing.edgeNode": `${NODE_GAP / 2}`,
  "elk.spacing.edgeEdge": `${LANE_GAP}`,
  "elk.layered.spacing.nodeNodeBetweenLayers": `${COLUMN_GAP}`,
  "elk.layered.spacing.edgeNodeBetweenLayers": `${Math.max(LANE_OFFSET, MIN_RUN)}`,
  "elk.layered.spacing.edgeEdgeBetweenLayers": `${LANE_GAP}`,
  "elk.layered.nodePlacement.strategy": "BRANDES_KOEPF",
  "elk.layered.nodePlacement.bk.fixedAlignment": "BALANCED",
  "elk.layered.considerModelOrder.strategy": "PREFER_EDGES",
};

const inPort = (nodeId: string) => `in:${nodeId}`;
const outPort = (pathId: string) => `out:${pathId}`;

const getGap = (a: NodeBox, b: NodeBox) =>
  Math.hypot(
    Math.max(0, Math.abs(a.x - b.x) - (a.width + b.width) / 2),
    Math.max(0, a.y - (b.y + b.height), b.y - (a.y + a.height)),
  );

/** Each comment goes with the node nearest to it. */
export const groupCommentsByNode = (comments: NodeBox[], nodes: NodeBox[]): Map<string, NodeBox[]> => {
  const groups = new Map<string, NodeBox[]>();
  if (nodes.length === 0) return groups;
  comments.forEach((comment) => {
    const { id } = nodes.reduce((a, b) => (getGap(comment, b) < getGap(comment, a) ? b : a));
    groups.set(id, [...(groups.get(id) ?? []), comment]);
  });
  return groups;
};

const COMMENT_GAP = 20;

/** Stacks a node's comments above it, clear of the paths at its sides. */
const stackComments = (node: NodeBox, comments: NodeBox[]): NodeBox[] => {
  let top = node.y;
  return [...comments]
    .sort((a, b) => b.y - a.y || a.x - b.x)
    .map((comment) => {
      top -= comment.height + COMMENT_GAP;
      return { ...comment, x: node.x + (node.width - comment.width) / 2, y: top };
    });
};

/**
 * New positions for `nodes` and their `comments`, in columns that follow paths from left to right. `paths`
 * holds all of the story's paths, as those to other nodes take up rows too.
 */
export const layoutNodes = async (
  nodes: Node[],
  paths: Path[],
  { firstId, comments = new Map() }: { firstId?: string; comments?: Map<string, NodeBox[]> } = {},
): Promise<Positions> => {
  if (nodes.length < 2) return new Map();
  const pathsBySource = groupPathsBySource(paths);
  const groups = new Map(
    nodes.map((data) => {
      const node = getNodeBox(data, pathsBySource.get(data.id) ?? []);
      const boxes = [node, ...stackComments(node, comments.get(node.id) ?? [])];
      return [node.id, { node, boxes, bounds: getBoundingBox(boxes) }] as const;
    }),
  );

  const children = nodes.map(({ id, data }): ElkNode => {
    const { node, bounds } = groups.get(id);
    const outgoing = pathsBySource.get(id) ?? [];
    const width = bounds.right - bounds.left;
    const rowsBelow = getExitActionCount(data);
    const portYs = outgoing.map(
      (_, row) => node.y - bounds.top + getPortOffsetY(node.height, row, outgoing.length, rowsBelow),
    );
    return {
      id,
      width,
      height: bounds.bottom - bounds.top,
      layoutOptions: {
        "elk.portConstraints": "FIXED_POS",
        "elk.alignment": "LEFT",
        ...(id === firstId && { "elk.layered.layering.layerConstraint": "FIRST", "elk.priority": "1" }),
      },
      ports: [
        {
          id: inPort(id),
          x: 0,
          // Level with the first path, so that a run of single paths stays straight.
          y: portYs[0] ?? node.y - bounds.top + node.height - ENTRY_MARGIN,
          layoutOptions: { "elk.port.side": "WEST" },
        },
        ...outgoing.map((p, row) => ({
          id: outPort(p.id),
          x: width,
          y: portYs[row],
          layoutOptions: { "elk.port.side": "EAST" },
        })),
      ],
    };
  });

  const { default: ELK } = await loadElk();
  const layout = await new ELK().layout({
    id: "root",
    layoutOptions: LAYOUT_OPTIONS,
    children,
    edges: paths
      .filter((p) => p.source !== p.target && groups.has(p.source) && groups.has(p.target))
      .map((p) => ({ id: p.id, sources: [outPort(p.id)], targets: [inPort(p.target)] })),
  });

  const placed = layout.children.flatMap(({ id, x, y }) => {
    const { boxes, bounds } = groups.get(id);
    return boxes.map((box) => ({ ...box, x: box.x + x - bounds.left, y: box.y + y - bounds.top }));
  });
  const before = [...groups.values()].flatMap(({ node }) => [node, ...(comments.get(node.id) ?? [])]);
  const from = getBoundingBox(placed.filter((box) => groups.has(box.id)));
  const to = getBoundingBox([...groups.values()].map(({ node }) => node));
  const current = new Map(before.map((box) => [box.id, box]));
  return new Map(
    placed.flatMap(({ id, x, y }) => {
      const position = { x: Math.round(x + to.left - from.left), y: Math.round(y + to.top - from.top) };
      const { x: oldX, y: oldY } = current.get(id);
      return position.x === oldX && position.y === oldY ? [] : [[id, position] as const];
    }),
  );
};
