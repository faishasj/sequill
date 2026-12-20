import { useCallback } from "react";
import { selectSetLayout, useStore } from "@store";
import { doDeselect } from "@features/story-editor/store/actions";

/** Deselect hidden comments so selection actions cannot affect them. */
export const useToggleComments = () => {
  const setLayout = useStore(selectSetLayout);
  const deselect = useStore(doDeselect);

  return useCallback(() => {
    const { layout, selectedCommentIds } = useStore.getState();
    const hidden = !layout.commentsHidden;
    if (hidden && selectedCommentIds.length > 0) deselect(selectedCommentIds);
    setLayout({ commentsHidden: hidden });
  }, [setLayout, deselect]);
};
