import { useCallback } from "react";
import { useReactFlow, XYPosition } from "@xyflow/react";
import { newDefaultNode, newForkNode, newPortalRefNode, NewNodeDefaults, Node } from "@models";
import { selectNewNodeDefaults, selectSetLayout, useStore } from "@store";
import { isContentless } from "@utils";
import { selectActivePortalId } from "@features/story-editor/store/selectors";
import { doAddNode } from "@features/story-editor/store/actions";
import { useRevealNode } from "./use-reveal-node";

export const canvasCentre = (): XYPosition => {
  const rect = document.querySelector(".react-flow")?.getBoundingClientRect();
  return rect
    ? { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 }
    : { x: window.innerWidth / 2, y: window.innerHeight / 2 };
};

export type AddNodeKind = "node" | "fork" | { portalId: string };

const createNode = (kind: AddNodeKind, defaults: NewNodeDefaults): Node => {
  if (kind === "node") return newDefaultNode(defaults);
  if (kind === "fork") return newForkNode();
  return newPortalRefNode(kind.portalId);
};

/** Optional `id` lets the caller add a path and node in one undo step. */
export const useAddNode = () => {
  const reactFlow = useReactFlow();
  const activePortalId = useStore(selectActivePortalId);
  const newNodeDefaults = useStore(selectNewNodeDefaults);
  const addNode = useStore(doAddNode);
  const setLayout = useStore(selectSetLayout);
  const revealNode = useRevealNode();

  return useCallback(
    (kind: AddNodeKind, screenPosition: XYPosition, id?: string) => {
      const created = createNode(kind, newNodeDefaults);
      const node: Node = {
        ...created,
        id: id ?? created.id,
        position: reactFlow.screenToFlowPosition(screenPosition),
        data: {
          ...created.data,
          ...(activePortalId ? { portalMembership: activePortalId } : {}),
        },
      };
      addNode(node);
      revealNode(node);
      setLayout({ inspectorTab: "content", contentFocus: isContentless(node.data) ? null : node.id });
    },
    [activePortalId, addNode, newNodeDefaults, reactFlow, revealNode, setLayout],
  );
};
