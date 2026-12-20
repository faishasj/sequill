import { Node, Path } from "@models";

export interface CanvasDeletion {
  nodes: Node[];
  paths: Path[];
  /** The start node was asked for and withheld. */
  keepsStartNode: boolean;
}

/**
 * Delete selected paths alone (clicking one also selects its source). Protect the start node; delete
 * its paths only if selected or attached to another deleted node.
 */
export const getCanvasDeletion = (
  nodes: Node[],
  paths: Path[],
  startNodeId: string | undefined,
): CanvasDeletion => {
  const selectedPaths = paths.filter((p) => p.selected);
  if (selectedPaths.length > 0)
    return { nodes: [], paths: selectedPaths, keepsStartNode: false };

  const keepsStartNode = nodes.some((n) => n.id === startNodeId);
  if (!keepsStartNode) return { nodes, paths, keepsStartNode };

  const deletedNodes = nodes.filter((n) => n.id !== startNodeId);
  const deletedIds = new Set(deletedNodes.map((n) => n.id));
  return {
    nodes: deletedNodes,
    paths: paths.filter((p) => deletedIds.has(p.source) || deletedIds.has(p.target)),
    keepsStartNode,
  };
};
