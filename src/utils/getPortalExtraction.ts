import { t } from "@i18n";
import { newForkNode, newPath, newPortalRefNode, Node, Path } from "@models";
import { getBoundingBox, getNodeBox } from "./arrangeNodes";

const EXIT_GAP = 96;

export type PortalExtraction =
  | { error: string }
  | {
      /** The selected nodes, now members of the portal; the one paths came into is its entry. */
      nodes: Node[];
      /** Takes the selection's place in its graph. */
      ref: Node;
      /** Where paths leaving the selection now end; absent when none leave. */
      exit?: Node;
      /** Existing paths with a new target: the ref for paths coming in, the exit for paths going out. */
      retargeted: Path[];
      /** The ref's path to wherever the selection's paths used to leave for. */
      added: Path[];
    };

const unique = (ids: string[]) => [...new Set(ids)];

/**
 * Extraction preserves flow only if paths enter at most one selected node and leave for at most one
 * outside node.
 */
export const getPortalExtraction = ({
  nodes,
  paths,
  selectedIds,
  startNodeId,
  portalId,
}: {
  nodes: Node[];
  paths: Path[];
  selectedIds: string[];
  startNodeId: string | undefined;
  portalId: string;
}): PortalExtraction => {
  const inside = new Set(selectedIds);
  const selected = nodes.filter((n) => inside.has(n.id));
  if (selected.length === 0) return { error: t("portalExtraction.nothingSelected") };
  if (selected.some((n) => n.id === startNodeId))
    return {
      error: t("portalExtraction.startNode"),
    };
  if (selected.some((n) => n.data.isPortalEntry || n.data.isPortalExit))
    return { error: t("portalExtraction.entryOrExit") };

  const incoming = paths.filter((p) => !inside.has(p.source) && inside.has(p.target));
  const outgoing = paths.filter((p) => inside.has(p.source) && !inside.has(p.target));
  const entries = unique(incoming.map((p) => p.target));
  const destinations = unique(outgoing.map((p) => p.target));
  if (entries.length > 1)
    return {
      error: t("portalExtraction.manyEntries", { nodes: entries.length }),
    };
  if (destinations.length > 1)
    return {
      error: t("portalExtraction.manyDestinations", { nodes: destinations.length }),
    };
  const [entryId] = entries;
  if (entryId && selected.find((n) => n.id === entryId).data.isPortalRef)
    return { error: t("portalExtraction.portalEntry") };

  const bounds = getBoundingBox(selected.map((n) => getNodeBox(n, paths)));
  const middle = (bounds.top + bounds.bottom) / 2;

  const refNode = newPortalRefNode(portalId);
  const ref: Node = {
    ...refNode,
    position: {
      x: (bounds.left + bounds.right) / 2,
      y: middle - getNodeBox(refNode, []).height / 2,
    },
    data: { ...refNode.data, portalMembership: selected[0].data.portalMembership },
  };

  const forkNode = newForkNode();
  const exit: Node | undefined = destinations.length
    ? {
        ...forkNode,
        position: {
          x: bounds.right + EXIT_GAP + forkNode.width / 2,
          y: middle - getNodeBox(forkNode, []).height / 2,
        },
        data: { ...forkNode.data, isPortalExit: true, portalMembership: portalId },
      }
    : undefined;

  return {
    nodes: selected.map((n) => ({
      ...n,
      data: { ...n.data, portalMembership: portalId, isPortalEntry: n.id === entryId },
    })),
    ref,
    exit,
    retargeted: [
      ...incoming.map((p) => ({ ...p, target: ref.id })),
      ...outgoing.map((p) => ({ ...p, target: exit.id })),
    ],
    added: exit ? [{ ...newPath(), source: ref.id, target: destinations[0] }] : [],
  };
};
