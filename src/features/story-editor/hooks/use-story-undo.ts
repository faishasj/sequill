import { useMemo } from "react";
import { useStore } from "@store";
import { doRedo, doUndo } from "@features/story-editor/store/actions";
import { useRun } from "../components/preview";

/** Story undo and redo. A CSS or script draft still being typed becomes an undo step first. */
export const useStoryUndo = () => {
  const { commitCss, commitScript } = useRun();
  const undo = useStore(doUndo);
  const redo = useStore(doRedo);

  return useMemo(
    () => ({
      undo: () => {
        commitCss();
        commitScript();
        undo();
      },
      redo: () => {
        commitCss();
        commitScript();
        redo();
      },
    }),
    [commitCss, commitScript, undo, redo],
  );
};
