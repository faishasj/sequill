import { t } from "@i18n";
import { useCallback } from "react";
import { Box, useTheme } from "@mui/material";
import {
  COMMENT_COLOR,
  COMMENT_COLOR_LABEL,
  COMMENT_COLORS,
  getCommentColor,
  StoryComment,
} from "@models";
import { selectSetLayout, useStore } from "@store";
import { ContextMenuAction } from "@ui";
import { COMMENT_TONES } from "@utils";
import { commandSpec } from "@features/commands/command-specs";
import {
  doSelectComment,
  doSetActivePortalId,
  doUpdateComment,
} from "@features/story-editor/store";
import { useSelectionActions } from "./use-selection-actions";

export const useCommentMenu = () => {
  const { tokens } = useTheme().palette;
  const selection = useSelectionActions();
  const setLayout = useStore(selectSetLayout);
  const selectComment = useStore(doSelectComment);
  const setActivePortalId = useStore(doSetActivePortalId);
  const updateComment = useStore(doUpdateComment);

  /** Retain an existing multi-selection; return whether to show its menu. */
  const selectCommentForMenu = useCallback(
    (comment: StoryComment): boolean => {
      const { selectedNodeIds, selectedCommentIds } = useStore.getState();
      if (selectedCommentIds.includes(comment.id))
        return selectedNodeIds.length + selectedCommentIds.length > 1;
      setActivePortalId(comment.portalMembership ?? null);
      selectComment(comment.id);
      return false;
    },
    [setActivePortalId, selectComment],
  );

  const getCommentMenu = useCallback(
    (comment: StoryComment): ContextMenuAction[] => {
      const current = getCommentColor(comment);
      return [
        { label: t("canvas.editComment"), action: () => setLayout({ editingCommentId: comment.id }) },
        ...COMMENT_COLORS.map((color, i) => ({
          label: COMMENT_COLOR_LABEL[color],
          checked: color === current,
          divider: i === 0,
          icon: (
            <Box
              component="span"
              sx={{
                width: 12,
                height: 12,
                flexShrink: 0,
                boxSizing: "border-box",
                border: `1px solid ${tokens[COMMENT_TONES[color].edge]}`,
                backgroundColor: tokens[COMMENT_TONES[color].fill],
              }}
            />
          ),
          action: () => {
            if (color !== current)
              updateComment(
                comment.id,
                { color: color === COMMENT_COLOR.YELLOW ? undefined : color },
                t("undo.setCommentColor"),
              );
          },
        })),
        { label: commandSpec("edit.duplicate").label, action: selection.duplicate, divider: true },
        { label: t("canvas.deleteComment"), action: selection.deleteSelected, divider: true },
      ];
    },
    [tokens, selection, setLayout, updateComment],
  );

  return { selectCommentForMenu, getCommentMenu };
};
