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

/**
 * New positions for `nodes`, in columns that follow their paths from left to right. `paths` holds all of
 * the story's paths, as those to other nodes take up rows too.
 */
export const layoutNodes = async (nodes: Node[], paths: Path[], firstId?: string): Promise<Positions> => {
  if (nodes.length < 2) return new Map();
  const ids = new Set(nodes.map((n) => n.id));
  const pathsBySource = groupPathsBySource(paths);
  const boxes = nodes.map((n) => getNodeBox(n, pathsBySource.get(n.id) ?? []));

  const children = nodes.map((node, i): ElkNode => {
    const { id, width, height } = boxes[i];
    const outgoing = pathsBySource.get(id) ?? [];
    const rowsBelow = getExitActionCount(node.data);
    const portYs = outgoing.map((_, row) => getPortOffsetY(height, row, outgoing.length, rowsBelow));
    return {
      id,
      width,
      height,
      layoutOptions: {
        "elk.portConstraints": "FIXED_POS",
        "elk.alignment": "LEFT",
        ...(id === firstId && { "elk.layered.layering.layerConstraint": "FIRST", "elk.priority": "1" }),
      },
      ports: [
        // Level with the first path, so that a run of single paths stays straight.
        { id: inPort(id), x: 0, y: portYs[0] ?? height - ENTRY_MARGIN, layoutOptions: { "elk.port.side": "WEST" } },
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
      .filter((p) => p.source !== p.target && ids.has(p.source) && ids.has(p.target))
      .map((p) => ({ id: p.id, sources: [outPort(p.id)], targets: [inPort(p.target)] })),
  });

  const placed = layout.children.map((c) => ({ id: c.id, x: c.x + c.width / 2, y: c.y, width: c.width, height: c.height }));
  const from = getBoundingBox(placed);
  const to = getBoundingBox(boxes);
  const current = new Map(nodes.map((n) => [n.id, n.position]));
  return new Map(
    placed.flatMap(({ id, x, y }) => {
      const position = { x: Math.round(x + to.left - from.left), y: Math.round(y + to.top - from.top) };
      const { x: oldX, y: oldY } = current.get(id);
      return position.x === oldX && position.y === oldY ? [] : [[id, position] as const];
    }),
  );
};

const getGap = (a: NodeBox, b: NodeBox) =>
  Math.hypot(
    Math.max(0, Math.abs(a.x - b.x) - (a.width + b.width) / 2),
    Math.max(0, a.y - (b.y + b.height), b.y - (a.y + a.height)),
  );

/** Positions for comments whose nearest node moves, at the same distance from it as before. */
export const moveCommentsWithNodes = (comments: NodeBox[], nodes: NodeBox[], positions: Positions): Positions =>
  new Map(
    comments.flatMap((comment) => {
      const [nearest] = nodes
        .map((node) => ({ node, gap: getGap(comment, node) }))
        .sort((a, b) => a.gap - b.gap);
      const to = nearest && positions.get(nearest.node.id);
      if (!to) return [];
      return [
        [comment.id, { x: comment.x + to.x - nearest.node.x, y: comment.y + to.y - nearest.node.y }] as const,
      ];
    }),
  );
