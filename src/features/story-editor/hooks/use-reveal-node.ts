import { useCallback } from "react";
import { useReactFlow } from "@xyflow/react";
import { Node, StoryComment } from "@models";
import { selectSetLayout, useStore } from "@store";
import {
  doSelectComment,
  doSelectNode,
  doSetActivePortalId,
} from "@features/story-editor/store/actions";

const prefersReducedMotion = () =>
  window.matchMedia("(prefers-reduced-motion: reduce)").matches;

const useCenterNode = () => {
  const reactFlow = useReactFlow();

  return useCallback(
    (node: Node) => {
      // Wait two frames for the portal switch and inspector resize before centring.
      requestAnimationFrame(() =>
        requestAnimationFrame(() => {
          const height =
            reactFlow.getNode(node.id)?.measured?.height ?? node.height ?? 100;
          reactFlow.setCenter(node.position.x, node.position.y + height / 2, {
            zoom: reactFlow.getZoom(),
            duration: prefersReducedMotion() ? 0 : 200,
          });
        }),
      );
    },
    [reactFlow],
  );
};

export const useRevealNode = () => {
  const centerNode = useCenterNode();
  const selectNode = useStore(doSelectNode);
  const setActivePortalId = useStore(doSetActivePortalId);

  return useCallback(
    (node: Node) => {
      setActivePortalId(node.data.portalMembership ?? null);
      selectNode(node.id);
      centerNode(node);
    },
    [centerNode, selectNode, setActivePortalId],
  );
};

export const useRevealComment = () => {
  const reactFlow = useReactFlow();
  const selectComment = useStore(doSelectComment);
  const setActivePortalId = useStore(doSetActivePortalId);
  const setLayout = useStore(selectSetLayout);

  return useCallback(
    (comment: StoryComment) => {
      setActivePortalId(comment.portalMembership ?? null);
      setLayout({ commentsHidden: false });
      selectComment(comment.id);
      requestAnimationFrame(() =>
        requestAnimationFrame(() => {
          reactFlow.setCenter(comment.position.x, comment.position.y + comment.height / 2, {
            zoom: reactFlow.getZoom(),
            duration: prefersReducedMotion() ? 0 : 200,
          });
        }),
      );
    },
    [reactFlow, selectComment, setActivePortalId, setLayout],
  );
};

export const useEnterPortal = () => {
  const centerNode = useCenterNode();
  const setActivePortalId = useStore(doSetActivePortalId);

  return useCallback(
    (portalId: string) => {
      setActivePortalId(portalId);
      const nodes = useStore
        .getState()
        .story.nodes.filter((n) => n.data.portalMembership === portalId);
      const target = nodes.find((n) => n.data.isPortalEntry) ?? nodes[0];
      if (target) centerNode(target);
    },
    [centerNode, setActivePortalId],
  );
};
