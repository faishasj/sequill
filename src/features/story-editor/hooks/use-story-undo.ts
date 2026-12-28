import { useMemo } from "react";
import { t } from "@i18n";
import { useStore } from "@store";
import { getStoryChange } from "@utils";
import { useRun } from "../components/preview";
import { settleDrafts } from "./use-draft-commit";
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
      settleDrafts();
      const { story, [step]: apply } = useStore.getState();
      apply();
      const next = useStore.getState();
      if (next.story === story) return;
      const stack = step === "undo" ? next._redoStack : next._undoStack;
      const { name, part } = stack[stack.length - 1];
      const change = part ? { part } : getStoryChange(story, next.story);
      if (!change) return;
      const isShown = showChange(change);
      const action = `${name.charAt(0).toUpperCase()}${name.slice(1)}`;
      next.setLayout({
        undoMessage: isShown
          ? null
          : { text: step === "undo" ? t("ui.undoMessage", { action }) : t("ui.redoMessage", { action }) },
      });
    };
    return { undo: () => run("undo"), redo: () => run("redo") };
  }, [commitCss, commitScript, showChange]);
};
