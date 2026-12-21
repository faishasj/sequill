import { useTranslation } from "react-i18next";
import React, { useCallback, useEffect, useMemo } from "react";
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
import { selectLayout, selectSetLayout, useStore } from "@store";
import { getActionVariables } from "@utils";

export const ContentTab = () => {
  const { t } = useTranslation();
  const selectedNode = useStore(selectSelectedNode);
  const variables = useStore(selectVariables);
  const updateNode = useStore(doUpdateNode);
  const setLayout = useStore(selectSetLayout);
  const { contentFocus } = useStore(selectLayout);

  const { id, data } = selectedNode;

  useEffect(() => {
    if (contentFocus === id) setLayout({ contentFocus: null });
  }, [contentFocus, id, setLayout]);

  const updateNodeContent = useCallback(
    (content: CustomElement[]) => {
      if (JSON.stringify(content) === JSON.stringify(data.content?.children)) {
        return;
      }
      updateNode(id, { data: { ...data, content: { children: content } } }, t("undo.editNodeContent"));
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
        autoFocus={contentFocus === id}
      />
    </Box>
  );
};
