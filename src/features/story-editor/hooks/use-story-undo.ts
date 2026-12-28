import { useMemo } from "react";
import { t } from "@i18n";
import { useStore } from "@store";
import { getStoryChange } from "@utils";
import { useRun } from "../components/preview";
import { commitDrafts } from "./use-draft-commit";
import { useShowChange } from "./use-show-change";

const endCommentEdit = () => {
  if (useStore.getState().layout.editingCommentId) (document.activeElement as HTMLElement | null)?.blur();
};

/** Story undo and redo, showing what changed. Drafts still being typed become undo steps first. */
export const useStoryUndo = () => {
  const { commitCss, commitScript } = useRun();
  const showChange = useShowChange();

  return useMemo(() => {
    const run = (step: "undo" | "redo") => {
      endCommentEdit();
      commitCss();
      commitScript();
      commitDrafts();
      const { story, [step]: apply } = useStore.getState();
      apply();
      const next = useStore.getState();
      const change = getStoryChange(story, next.story);
      if (!change) return;
      const stack = step === "undo" ? next._redoStack : next._undoStack;
      const action = stack[stack.length - 1].name;
      const isShown = showChange(change);
      next.setLayout({
        undoMessage: isShown
          ? null
          : { text: step === "undo" ? t("ui.undoMessage", { action }) : t("ui.redoMessage", { action }) },
      });
    };
    return { undo: () => run("undo"), redo: () => run("redo") };
  }, [commitCss, commitScript, showChange]);
};
