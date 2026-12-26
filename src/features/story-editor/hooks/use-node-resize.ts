import React, { useCallback, useRef } from "react";
import { useTranslation } from "react-i18next";
import { NodeProps, ResizeParams } from "@xyflow/react";
import { NEW_NODE_SIZE_LIMITS, Node } from "@models";
import { useStore } from "@store";
import { getNodeFooterHeight, getNodeMinHeight, getNodeResizeUpdate } from "@utils";
import { doUpdateNode } from "@features/story-editor/store";

const measureContentHeight = (body: HTMLElement) => {
  const { flex, height } = body.style;
  body.style.flex = "none";
  body.style.height = "max-content";
  const contentHeight = Math.ceil(parseFloat(getComputedStyle(body).height));
  body.style.flex = flex;
  body.style.height = height;
  return contentHeight;
};

export const useNodeResize = (
  { id, data, height }: Pick<NodeProps<Node>, "id" | "data" | "height">,
  rowCount: number,
) => {
  const { t: translate } = useTranslation();
  const updateNode = useStore(doUpdateNode);
  const bodyRef = useRef<HTMLDivElement>(null);
  const resizeStartRef = useRef<ResizeParams | null>(null);
  const minHeight = Math.max(NEW_NODE_SIZE_LIMITS.height.min, getNodeMinHeight(rowCount));

  const onResizeStart = useCallback((_: unknown, params: ResizeParams) => {
    resizeStartRef.current = params;
  }, []);

  const onResizeEnd = useCallback(
    (_: unknown, params: ResizeParams) => {
      const start = resizeStartRef.current;
      const update = start && getNodeResizeUpdate(data, rowCount, start, params);
      if (update) updateNode(id, update, translate("undo.resizeNode"));
    },
    [id, data, rowCount, updateNode, translate],
  );

  const fitHeight = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (!bodyRef.current) return;
    const contentHeight = measureContentHeight(bodyRef.current);
    const fitted = Math.max(minHeight, getNodeMinHeight(rowCount) + contentHeight);
    if (fitted === height) return;
    updateNode(id, { height: fitted - getNodeFooterHeight(rowCount) }, translate("undo.resizeNode"));
  };

  return { bodyRef, minHeight, onResizeStart, onResizeEnd, fitHeight };
};
