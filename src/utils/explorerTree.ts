import { Node, Portal, StoryComment } from "@models";
import {
  ExplorerFilter,
  isExplorerFilterActive,
  matchesCommentFilter,
  matchesFilterTags,
  matchesFilterText,
} from "./explorerFilter";
import { getNodeLabel } from "./getNodeLabel";

export interface ExplorerGraph {
  portalId: string | null;
  nodes: Node[];
  comments: StoryComment[];
}

export interface PortalPlacements {
  /** The shallowest node that places each portal, reached from the main graph or an unused portal. */
  homes: Map<string, Node>;
  unused: Portal[];
}

export interface ExplorerBranch {
  id: string;
  portal: Portal;
  open: boolean;
  defaultOpen: boolean;
}

interface RowBase {
  key: string;
  depth: number;
}

export interface ExplorerItemRow extends RowBase {
  parentKey: string;
}

export type ExplorerRow =
  | (ExplorerItemRow & {
      kind: "node";
      node: Node;
      label: string;
      portal?: Portal;
      branch?: ExplorerBranch;
    })
  | (ExplorerItemRow & { kind: "comment"; comment: StoryComment })
  | (RowBase & { kind: "portal"; portal: Portal; branch?: ExplorerBranch })
  | (RowBase & { kind: "empty" });

export const getPortalPlacements = (
  graphs: ExplorerGraph[],
  portals: Portal[],
): PortalPlacements => {
  const known = new Set(portals.map((p) => p.id));
  const refs = new Map(
    graphs.map((graph) => [
      graph.portalId,
      graph.nodes.filter((n) => n.data.isPortalRef && !!n.data.portalId && known.has(n.data.portalId)),
    ]),
  );
  const homes = new Map<string, Node>();
  const reached = new Set<string | null>();
  const visit = (root: string | null) => {
    const queue = [root];
    reached.add(root);
    for (const graphId of queue) {
      refs.get(graphId)?.forEach((ref) => {
        const target = ref.data.portalId as string;
        if (reached.has(target)) return;
        reached.add(target);
        homes.set(target, ref);
        queue.push(target);
      });
    }
  };

  visit(null);
  const placed = new Set([...refs.values()].flat().map((ref) => ref.data.portalId));
  const unused: Portal[] = [];
  // Portals that only place each other have no unplaced root, so they come second.
  [...portals.filter((p) => !placed.has(p.id)), ...portals].forEach((portal) => {
    if (reached.has(portal.id)) return;
    unused.push(portal);
    visit(portal.id);
  });
  return { homes, unused };
};

export const getBranchesTo = (
  portalId: string | null,
  { homes }: PortalPlacements,
): string[] => {
  const ids: string[] = [];
  let graphId = portalId;
  while (graphId !== null) {
    const home = homes.get(graphId);
    if (!home) return [...ids, graphId, "unused"];
    ids.push(home.id);
    graphId = home.data.portalMembership ?? null;
  }
  return [...ids, "main"];
};

export const getExplorerRows = ({
  graphs,
  portals,
  placements: { homes, unused },
  filter,
  isOpen,
}: {
  graphs: ExplorerGraph[];
  portals: Portal[];
  placements: PortalPlacements;
  filter: ExplorerFilter;
  isOpen: (id: string, defaultOpen: boolean) => boolean;
}): { main: ExplorerRow[]; unused: ExplorerRow[] } => {
  const filtering = isExplorerFilterActive(filter);
  const portalsById = new Map(portals.map((p) => [p.id, p]));
  const nameMatches = (portal: Portal | undefined) =>
    !!portal && !!filter.text && matchesFilterText(portal.name, filter);

  const matches = new Map(
    graphs.map(({ portalId, nodes, comments }) => {
      const wholeGraph = nameMatches(portalsById.get(portalId ?? ""));
      return [
        portalId,
        {
          nodes: nodes.map((node) => {
            const label = getNodeLabel(node, portals);
            return {
              node,
              label,
              matched: matchesFilterTags(node, filter) && (wholeGraph || matchesFilterText(label, filter)),
            };
          }),
          comments: comments.filter((c) =>
            wholeGraph ? !filter.tags.length : matchesCommentFilter(c, filter),
          ),
        },
      ];
    }),
  );

  const withMatches = new Set<string | null>();
  let found: number;
  do {
    found = withMatches.size;
    matches.forEach(({ nodes, comments }, graphId) => {
      if (
        comments.length > 0 ||
        nodes.some(
          ({ node, matched }) =>
            matched || (node.data.isPortalRef && withMatches.has(node.data.portalId ?? "")),
        )
      )
        withMatches.add(graphId);
    });
  } while (withMatches.size > found);

  const getBranch = (
    id: string,
    portal: Portal,
    defaultOpen: boolean,
    ancestors: string[],
  ): ExplorerBranch | undefined =>
    ancestors.includes(portal.id) || (filtering && !withMatches.has(portal.id))
      ? undefined
      : { id, portal, defaultOpen, open: isOpen(id, defaultOpen) };

  const getRows = (
    graphId: string | null,
    parentKey: string,
    depth: number,
    ancestors: string[],
  ): ExplorerRow[] => {
    const { nodes, comments } = matches.get(graphId) ?? { nodes: [], comments: [] };
    const rows: ExplorerRow[] = [];
    nodes.forEach(({ node, label, matched }) => {
      const key = `${parentKey}/${node.id}`;
      const portal = node.data.isPortalRef ? portalsById.get(node.data.portalId ?? "") : undefined;
      const branch =
        portal && getBranch(node.id, portal, homes.get(portal.id)?.id === node.id, ancestors);
      if (!matched && !branch) return;
      rows.push({ kind: "node", key, parentKey, depth, node, label, portal, branch });
      if (branch?.open)
        rows.push(...getRows(branch.portal.id, key, depth + 1, [...ancestors, branch.portal.id]));
    });
    comments.forEach((comment) =>
      rows.push({ kind: "comment", key: `${parentKey}/${comment.id}`, parentKey, depth, comment }),
    );
    return rows.length ? rows : [{ kind: "empty", key: `${parentKey}/empty`, depth }];
  };

  return {
    main: getRows(null, "main", 1, []),
    unused: unused.flatMap((portal): ExplorerRow[] => {
      const key = `unused/${portal.id}`;
      const branch = getBranch(portal.id, portal, true, []);
      if (!branch && !(nameMatches(portal) && !filter.tags.length)) return [];
      return [
        { kind: "portal", key, depth: 1, portal, branch },
        ...(branch?.open ? getRows(portal.id, key, 2, [portal.id]) : []),
      ];
    }),
  };
};
