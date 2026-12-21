import { useTranslation } from "react-i18next";
import React, { useCallback, useMemo } from "react";
import { Box } from "@mui/material";
import { TextEditor } from "@features/story-editor/components";
import {
  selectSelectedNode,
  selectVariables,
  doUpdateNode,
} from "@features/story-editor/store";
import {
  ButtonResponseVariable,
  CustomElement,
  PATH_TYPE,
  ResponseVariable,
} from "@models";
import { useStore } from "@store";
import { getActionVariables } from "@utils";
import { useStoryUndo } from "../../../hooks/use-story-undo";

export const ContentTab = () => {
  const { t } = useTranslation();
  const selectedNode = useStore(selectSelectedNode);
  const variables = useStore(selectVariables);
  const updateNode = useStore(doUpdateNode);
  const { undo, redo } = useStoryUndo();

  const { id, data } = selectedNode;

  const updateNodeContent = useCallback(
    (content: CustomElement[], editKey: object | undefined) => {
      if (JSON.stringify(content) === JSON.stringify(data.content?.children)) {
        return;
      }
      updateNode(id, { data: { ...data, content: { children: content } } }, t("undo.editNodeContent"), editKey);
    },
    [id, data, updateNode, t],
  );

  const insertableVariables = useMemo(
    () => [
      data.pathType === PATH_TYPE.BUTTON ? ButtonResponseVariable : ResponseVariable,
      ...variables.filter((v) => v.name),
    ],
    [data.pathType, variables],
  );

  const conditionVariables = useMemo(
    () => getActionVariables("enter", data.pathType, variables),
    [data.pathType, variables],
  );

  return (
    <Box
      sx={{
        flex: 1,
        minHeight: "240px",
        display: "flex",
        flexDirection: "column",
        padding: "14px 12px",
      }}
    >
      <TextEditor
        key={id}
        initialValue={data.content?.children || []}
        onChange={updateNodeContent}
        variables={insertableVariables}
        conditionVariables={conditionVariables}
        onUndo={undo}
        onRedo={redo}
      />
    </Box>
  );
};
