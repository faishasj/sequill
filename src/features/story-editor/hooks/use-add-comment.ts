import { useCallback } from "react";
import { useReactFlow, XYPosition } from "@xyflow/react";
import { newComment } from "@models";
import { selectSetLayout, useStore } from "@store";
import { selectActivePortalId } from "@features/story-editor/store/selectors";
import { doClearSelectedNode } from "@features/story-editor/store/actions";

/** Keep a new comment outside the story and undo history until its first edit ends. */
export const useAddComment = () => {
  const reactFlow = useReactFlow();
  const activePortalId = useStore(selectActivePortalId);
  const setLayout = useStore(selectSetLayout);
  const clearSelection = useStore(doClearSelectedNode);

  return useCallback(
    (screenPosition: XYPosition) => {
      const draft = newComment(
        reactFlow.screenToFlowPosition(screenPosition),
        activePortalId ?? undefined,
      );
      clearSelection();
      setLayout({ commentDraft: draft, editingCommentId: draft.id, commentsHidden: false });
    },
    [reactFlow, activePortalId, setLayout, clearSelection],
  );
};
