import React, { useCallback } from "react";
import { useReactFlow } from "@xyflow/react";
import { selectSetLayout, useStore } from "@store";
import { CanvasNode, isCommentNode, Node } from "@models";
import { Direction, findNearestNode, isEditableTarget, NodePoint } from "@utils";
import {
  selectSelectedCommentIds,
  selectSelectedNodeId,
  selectSelectedNodeIds,
  selectStartNodeId,
} from "@features/story-editor/store/selectors";
import {
  doClearSelectedNode,
  doSelectComment,
  doSelectNode,
} from "@features/story-editor/store/actions";
import { useSelectionActions } from "./use-selection-actions";

const ARROWS: Record<string, Direction> = {
  ArrowUp: "up",
  ArrowDown: "down",
  ArrowLeft: "left",
  ArrowRight: "right",
};

const NUDGE: Record<Direction, { x: number; y: number }> = {
  up: { x: 0, y: -1 },
  down: { x: 0, y: 1 },
  left: { x: -1, y: 0 },
  right: { x: 1, y: 0 },
};

const NUDGE_STEP = 16;
const NUDGE_STEP_LARGE = 64;

// The canvas uses nodeOrigin [0.5, 0]: position.x is the horizontal centre.
const centreOf = (node: CanvasNode): NodePoint => ({
  id: node.id,
  x: node.position.x,
  y: node.position.y + (node.measured?.height ?? node.height ?? 0) / 2,
});

/** Restore node focus after render so arrow keys reach the canvas. */
export const focusNodeElement = (id: string) =>
  requestAnimationFrame(() =>
    document
      .querySelector<HTMLElement>(`.react-flow__node[data-id="${CSS.escape(id)}"]`)
      ?.focus({ preventScroll: true }),
  );

const prefersReducedMotion = () =>
  window.matchMedia("(prefers-reduced-motion: reduce)").matches;

export const useCanvasKeyboard = () => {
  const reactFlow = useReactFlow<CanvasNode>();
  const selectedNodeId = useStore(selectSelectedNodeId);
  const selectedNodeIds = useStore(selectSelectedNodeIds);
  const selectedCommentIds = useStore(selectSelectedCommentIds);
  const selectComment = useStore(doSelectComment);
  const setLayout = useStore(selectSetLayout);
  const startNodeId = useStore(selectStartNodeId);
  const selectNode = useStore(doSelectNode);
  const clearSelectedNode = useStore(doClearSelectedNode);
  const selection = useSelectionActions();

  const goTo = useCallback(
    (node: Node) => {
      selectNode(node.id);
      const { x, y } = centreOf(node);
      reactFlow.setCenter(x, y, {
        zoom: reactFlow.getZoom(),
        duration: prefersReducedMotion() ? 0 : 150,
      });
      focusNodeElement(node.id);
    },
    [reactFlow, selectNode],
  );

  return useCallback(
    (e: React.KeyboardEvent) => {
      // React bubbles events from portalled menus and dialogs through the canvas.
      if (!e.currentTarget.contains(e.target as globalThis.Node)) return;
      if (isEditableTarget(e.target)) return;
      // Arrows step between story nodes only; comments aren't stops, but a step can start
      // from a selected comment when no node is selected.
      const canvasNodes = reactFlow.getNodes();
      const nodes = canvasNodes.filter((n): n is Node => !isCommentNode(n));
      const lastSelectedId =
        selectedNodeIds[selectedNodeIds.length - 1] ??
        selectedCommentIds[selectedCommentIds.length - 1];
      const selected = canvasNodes.find((n) => n.id === lastSelectedId);
      const direction = ARROWS[e.key];

      if (direction) {
        e.preventDefault();
        if (!selected) {
          const first = nodes.find((n) => n.id === startNodeId) ?? nodes[0];
          if (first) goTo(first);
          return;
        }
        if (e.altKey) {
          const step = e.shiftKey ? NUDGE_STEP_LARGE : NUDGE_STEP;
          const { x, y } = NUDGE[direction];
          selection.nudge({ x: x * step, y: y * step });
          return;
        }
        const nextId = findNearestNode(centreOf(selected), nodes.map(centreOf), direction);
        const next = nodes.find((n) => n.id === nextId);
        if (next) goTo(next);
        return;
      }

      if (e.key === "Enter" || e.key === " ") {
        const focusedId = (e.target as HTMLElement)
          .closest<HTMLElement>(".react-flow__node")
          ?.dataset.id;
        if (!focusedId) return;
        e.preventDefault();
        const focused = reactFlow.getNode(focusedId);
        if (focused && isCommentNode(focused)) {
          if (focused.data.isDraft) return;
          const isOnlySelection =
            selectedCommentIds.length === 1 &&
            selectedCommentIds[0] === focusedId &&
            selectedNodeIds.length === 0;
          if (!isOnlySelection) selectComment(focusedId);
          else if (e.key === "Enter") setLayout({ editingCommentId: focusedId });
          return;
        }
        if (focusedId !== selectedNodeId) {
          selectNode(focusedId);
        } else if (e.key === "Enter") {
          document
            .querySelector<HTMLElement>('aside[data-inspector] [role="tab"][aria-selected="true"]')
            ?.focus();
        }
        return;
      }

      if (e.key === "Escape" && selectedNodeIds.length + selectedCommentIds.length > 0) {
        clearSelectedNode();
      }
    },
    [
      reactFlow,
      selectedNodeId,
      selectedNodeIds,
      selectedCommentIds,
      startNodeId,
      goTo,
      selectNode,
      selectComment,
      setLayout,
      clearSelectedNode,
      selection,
    ],
  );
};
