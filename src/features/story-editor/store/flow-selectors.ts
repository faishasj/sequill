import { InternalNode, ReactFlowState } from "@xyflow/react";
import { weakMapMemoize } from "reselect";
import { Node, Path } from "@models";
import { getExitActionCount, groupPathsBySource, Rect, routeOutgoingPaths } from "@utils";

const NO_PATHS: Path[] = [];

// Flow edges arrive with the flow nodes' heights; the story's paths update a render earlier.
const getFlowPaths = (state: ReactFlowState) => state.edges as Path[];

const groupFlowPaths = weakMapMemoize(groupPathsBySource);
const hasSelectedPath = weakMapMemoize((paths: Path[]) => paths.some((p) => p.selected));

const getRect = (node: InternalNode): Rect => ({
  ...node.internals.positionAbsolute,
  width: node.measured.width ?? 0,
  height: node.measured.height ?? 0,
});

// React Flow changes `nodeLookup` in place, so only the state object shows that a node moved.
const getRoutes = weakMapMemoize((state: ReactFlowState) => {
  const routes = new Map<string, string | null>();
  groupFlowPaths(getFlowPaths(state)).forEach((paths, sourceId) => {
    const source = state.nodeLookup.get(sourceId) as InternalNode<Node> | undefined;
    if (!source) return;
    const targets = paths.map((p) => {
      const target = state.nodeLookup.get(p.target);
      return target && getRect(target);
    });
    routeOutgoingPaths(getRect(source), targets, getExitActionCount(source.data)).forEach((route, i) =>
      routes.set(paths[i].id, route),
    );
  });
  return routes;
});

export const selectOutgoingPaths = (nodeId: string) => (state: ReactFlowState) =>
  groupFlowPaths(getFlowPaths(state)).get(nodeId) ?? NO_PATHS;

export const selectAnyPathSelected = (state: ReactFlowState) => hasSelectedPath(getFlowPaths(state));

export const selectPathRoute = (pathId: string) => (state: ReactFlowState) =>
  getRoutes(state).get(pathId) ?? null;
