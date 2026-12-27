import { Node, NodeButton, NodeData, Path, PATH_TYPE } from "@models";
import { getContentLinks, getNodeChoices } from "./getNodeChoices";
import { isContentless, isPathless } from "./nodeRoles";

/** Heights in canvas px; `GraphNode` lays out its frame with these. */
export const NODE_TITLE_HEIGHT = 22;
export const NODE_ROW_HEIGHT = 22;

export const LANE_OFFSET = 16;
export const LANE_GAP = 10;
export const APPROACH_HEIGHT = 20;

/** The frame's border in layout; a selected node's thicker border is drawn outside it. */
export const NODE_BORDER_WIDTH = 1;

export const getNodeFooterHeight = (rowCount: number) =>
  rowCount > 0 ? 1 + rowCount * NODE_ROW_HEIGHT : 0;

export const getNodeMinHeight = (rowCount: number) =>
  2 * NODE_BORDER_WIDTH + NODE_TITLE_HEIGHT + getNodeFooterHeight(rowCount);

/** Title strip and body height of a fork (no body) or portal ref (one line); `undefined` for nodes whose body resizes. */
export const getFixedNodeHeight = (data: NodeData): number | undefined =>
  data.isForkNode
    ? getNodeMinHeight(0)
    : data.isPortalRef
      ? getNodeMinHeight(0) + NODE_ROW_HEIGHT
      : undefined;

/** Full frame height; a node's stored `height` covers the title strip and body, and the footer adds to it. */
export const getNodeFrameHeight = (height: number, rowCount: number) =>
  Math.max(height, getNodeMinHeight(0)) + getNodeFooterHeight(rowCount);

interface NodeFrame {
  x: number;
  y: number;
  width: number;
  height: number;
}

export const getNodeResizeUpdate = (
  data: NodeData,
  rowCount: number,
  from: NodeFrame,
  to: NodeFrame,
): Pick<Node, "position" | "width" | "height"> | null => {
  if (from.width === to.width && from.height === to.height) return null;
  return {
    position: { x: to.x, y: to.y },
    width: to.width,
    ...(getFixedNodeHeight(data) === undefined && {
      height: to.height - getNodeFooterHeight(rowCount),
    }),
  };
};

/** Unwired choice/link rows above paths. */
export const getUnwiredButtons = (
  data: NodeData,
  outgoing: Path[],
): NodeButton[] => {
  if (data.isEndNode || data.isPortalExit || isContentless(data)) return [];
  if (data.pathType !== PATH_TYPE.BUTTON && data.pathType !== PATH_TYPE.TEXT) return [];
  const wired = new Set(
    outgoing.flatMap((p) =>
      (p.data?.conditions ?? [])
        .filter((c) => c.variable === "response")
        .map((c) => c.value),
    ),
  );
  const choices = data.pathType === PATH_TYPE.BUTTON ? getNodeChoices(data) : getContentLinks(data.content);
  return choices.filter((b) => !wired.has(b.id));
};

/** Footer rows: on-enter actions, unwired choices, outgoing paths, then on-exit actions. */
export const getNodeRowCount = (data: NodeData, outgoing: Path[]) =>
  getActionCount(data) + getUnwiredButtons(data, outgoing).length + outgoing.length;

const countActions = (groups: NodeData["onEnter"]) =>
  (groups ?? []).reduce((n, g) => n + g.actions.length, 0);

/** No On exit rows for an end node or portal exit. */
export const getExitActionCount = (data: NodeData) =>
  isPathless(data) ? 0 : countActions(data.onExit);

export const getActionCount = (data: NodeData) =>
  countActions(data.onEnter) + getExitActionCount(data);

/** Vertical centre of path row, above On exit rows; measured from frame top. */
export const getPortOffsetY = (
  frameHeight: number,
  index: number,
  pathCount: number,
  rowsBelow = 0,
) => frameHeight - NODE_BORDER_WIDTH - (rowsBelow + pathCount - index - 0.5) * NODE_ROW_HEIGHT;

export interface XY {
  x: number;
  y: number;
}

export interface Rect extends XY {
  width: number;
  height: number;
}

/** Entry points stay this far from a target's corners. */
export const ENTRY_MARGIN = 12;
/** Shortest final leg into a left edge: room for the arrowhead plus a visible run. */
export const MIN_RUN = 16;

export type RunDirection = "up" | "down" | null;

const clampEntry = (value: number, start: number, size: number) =>
  size < 2 * ENTRY_MARGIN
    ? start + size / 2
    : Math.min(Math.max(value, start + ENTRY_MARGIN), start + size - ENTRY_MARGIN);

/** A path enters the target's left edge when the target starts clear of the source's first lane, else its top edge. */
export const getEntrySide = (from: XY, target: Rect): "left" | "top" =>
  target.x >= from.x + LANE_OFFSET + MIN_RUN ? "left" : "top";

/** Which way the path's lane run goes; null when it enters a left edge level with the port and needs no lane. */
export const getRunDirection = (from: XY, target: Rect): RunDirection => {
  const end =
    getEntrySide(from, target) === "left"
      ? clampEntry(from.y, target.y, target.height)
      : target.y - APPROACH_HEIGHT;
  if (end === from.y) return null;
  return end < from.y ? "up" : "down";
};

/** Keep vertical runs disjoint: rising paths use inner lanes, falling paths use outer lanes. */
export const assignLanes = (runs: RunDirection[]): number[] => {
  let inner = 0;
  let outer = runs.filter((r) => r !== null).length;
  return runs.map((run) => {
    if (run === "up") return inner++;
    if (run === "down") return --outer;
    return 0;
  });
};

/** Orthogonal route to the nearest left or top entry point. */
export const routePath = (from: XY, target: Rect, lane: number) => {
  const start = `M${from.x} ${from.y}`;
  const laneX = from.x + LANE_OFFSET + lane * LANE_GAP;
  if (getEntrySide(from, target) === "left") {
    const entryY = clampEntry(from.y, target.y, target.height);
    if (entryY === from.y) return `${start} H${target.x}`;
    return `${start} H${Math.min(laneX, target.x - MIN_RUN)} V${entryY} H${target.x}`;
  }
  const rises = target.y - APPROACH_HEIGHT < from.y;
  // A rising lane within the target's span would cut through it; pass to its right instead.
  const runX =
    rises && laneX >= target.x && laneX <= target.x + target.width
      ? target.x + target.width + LANE_OFFSET + lane * LANE_GAP
      : laneX;
  const entryX = clampEntry(runX, target.x, target.width);
  if (entryX === runX && !rises) return `${start} H${runX} V${target.y}`;
  return `${start} H${runX} V${target.y - APPROACH_HEIGHT} H${entryX} V${target.y}`;
};

export const groupPathsBySource = (paths: Path[]) => {
  const groups = new Map<string, Path[]>();
  paths.forEach((p) => {
    const group = groups.get(p.source);
    if (group) group.push(p);
    else groups.set(p.source, [p]);
  });
  return groups;
};

export const routeOutgoingPaths = (source: Rect, targets: (Rect | undefined)[], rowsBelow = 0) => {
  const ports = targets.map((_, i) => ({
    x: source.x + source.width,
    y: source.y + getPortOffsetY(source.height, i, targets.length, rowsBelow),
  }));
  const lanes = assignLanes(targets.map((target, i) => (target ? getRunDirection(ports[i], target) : null)));
  return targets.map((target, i) => (target ? routePath(ports[i], target, lanes[i]) : null));
};
