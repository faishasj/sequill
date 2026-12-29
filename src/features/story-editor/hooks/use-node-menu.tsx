import { t } from "@i18n";
import React, { useCallback, useState } from "react";
import { NEW_NODE_SIZE, Node, PATH_TYPE } from "@models";
import { useStore } from "@store";
import { AlertDialog, AlertDialogProps, ContextMenuAction } from "@ui";
import { AlignEdge, getPathlessWarning, isPathless } from "@utils";
import { commandSpec, CommandId } from "@features/commands/command-specs";
import {
  doMarkNodeAsStart,
  doSelectNode,
  doSetActivePortalId,
  doSetEndNode,
  doSetPortalEntry,
  doSetPortalExit,
  doUpdateNode,
  selectStartNodeId,
} from "@features/story-editor/store";
import { useInspectorClipboard } from "./use-inspector-clipboard";
import { useSelectionActions } from "./use-selection-actions";

const ALIGN_COMMANDS: [CommandId, AlignEdge][] = [
  ["arrange.alignLeft", "left"],
  ["arrange.alignCentre", "centre"],
  ["arrange.alignRight", "right"],
  ["arrange.alignTop", "top"],
  ["arrange.alignMiddle", "middle"],
  ["arrange.alignBottom", "bottom"],
];

const hasContent = (node: Node): boolean =>
  node.data.content?.children?.some((child: any) =>
    child.children?.some((leaf: any) => leaf.text?.trim() !== ""),
  ) ?? false;

/** Render `confirmDialog` for destructive node actions. */
export const useNodeMenu = () => {
  const selection = useSelectionActions();
  const clipboard = useInspectorClipboard();
  const startNodeId = useStore(selectStartNodeId);
  const selectNode = useStore(doSelectNode);
  const setActivePortalId = useStore(doSetActivePortalId);
  const markNodeAsStart = useStore(doMarkNodeAsStart);
  const setEndNode = useStore(doSetEndNode);
  const setPortalEntry = useStore(doSetPortalEntry);
  const setPortalExit = useStore(doSetPortalExit);
  const updateNode = useStore(doUpdateNode);

  const [dialog, setDialog] = useState<AlertDialogProps | null>(null);

  /** Retain an existing multi-selection; return whether to show its menu. */
  const selectForMenu = useCallback(
    (node: Node): boolean => {
      const { selectedNodeIds, selectedCommentIds } = useStore.getState();
      if (selectedNodeIds.includes(node.id))
        return selectedNodeIds.length + selectedCommentIds.length > 1;
      setActivePortalId(node.data.portalMembership ?? null);
      selectNode(node.id);
      return false;
    },
    [setActivePortalId, selectNode],
  );

  const getSelectionMenu = useCallback(
    (): ContextMenuAction[] => [
      { label: commandSpec("edit.duplicate").label, action: selection.duplicate },
      ...(selection.nodeCount > 0
        ? [{ label: commandSpec("node.moveToPortal").label, action: selection.openMoveToPortal }]
        : []),
      ...ALIGN_COMMANDS.map(([id, edge], i) => ({
        label: commandSpec(id).label,
        action: () => selection.align(edge),
        divider: i === 0,
      })),
      ...(selection.count > 2
        ? [
            {
              label: commandSpec("arrange.distributeHorizontal").label,
              action: () => selection.distribute("horizontal"),
            },
            {
              label: commandSpec("arrange.distributeVertical").label,
              action: () => selection.distribute("vertical"),
            },
          ]
        : []),
      ...(selection.nodeCount > 1
        ? [{ label: commandSpec("arrange.autoLayout").label, action: selection.autoLayout, divider: true }]
        : []),
      {
        label:
          selection.nodeCount === selection.count
            ? t("canvas.deleteNodes")
            : selection.nodeCount === 0
              ? t("canvas.deleteComments")
              : t("canvas.deleteSelection"),
        action: selection.deleteSelected,
        divider: true,
      },
    ],
    [selection],
  );

  const getNodeMenu = useCallback(
    (node: Node): ContextMenuAction[] => {
      const { data } = node;
      const inPortal = !!data.portalMembership;
      const isStart = node.id === startNodeId;

      const outgoing = useStore.getState().story.paths.filter((p) => p.source === node.id);
      const exitActions = isPathless(data) ? [] : (data.onExit ?? []);
      const { copiedContext } = clipboard;

      const clipboardActions: ContextMenuAction[] = [
        ...(outgoing.length
          ? [{ label: t("canvas.copyPaths"), action: () => clipboard.copyPaths(node, outgoing) }]
          : []),
        ...(data.onEnter?.length
          ? [
              {
                label: t("inspector.actions.copyOnEnter"),
                action: () => clipboard.copyActions(node, "onEnter", data.onEnter),
              },
            ]
          : []),
        ...(exitActions.length
          ? [
              {
                label: t("inspector.actions.copyOnExit"),
                action: () => clipboard.copyActions(node, "onExit", exitActions),
              },
            ]
          : []),
        ...(clipboard.canPastePaths(node)
          ? [{ label: t("inspector.paths.pastePaths"), action: () => clipboard.pastePaths(node.id) }]
          : []),
        ...(copiedContext && clipboard.canPasteActions(node, copiedContext)
          ? [
              {
                label: copiedContext === "onEnter" ? t("canvas.pasteOnEnter") : t("canvas.pasteOnExit"),
                action: () => clipboard.pasteActions(node.id, copiedContext),
              },
            ]
          : []),
      ];

      const removeContent = () => {
        const convert = () =>
          updateNode(
            node.id,
            {
              height: undefined,
              data: {
                ...data,
                isForkNode: true,
                pathType: PATH_TYPE.CONDITION,
                content: undefined,
                anchor: undefined,
                tags: undefined,
              },
            },
            data.isPortalExit ? t("undo.removeContent") : t("undo.convertToFork"),
          );
        if (!hasContent(node)) {
          convert();
          return;
        }
        setDialog(
          data.isPortalExit
            ? {
                title: t("canvas.removeContentTitle"),
                content: t("canvas.removeContentBody"),
                confirmLabel: t("canvas.removeContent"),
                onConfirm: convert,
              }
            : {
                title: t("canvas.convertToForkTitle"),
                content: t("canvas.convertToForkBody"),
                confirmLabel: t("canvas.convert"),
                onConfirm: convert,
              },
        );
      };

      const markPathless = (role: "end" | "portal exit", mark: () => void) => {
        const warning = getPathlessWarning(outgoing);
        if (!warning) {
          mark();
          return;
        }
        setDialog({
          title:
            role === "end"
              ? t("inspector.properties.markAsEndTitle")
              : t("inspector.properties.markAsPortalExitTitle"),
          content: warning,
          confirmLabel:
            role === "end" ? t("inspector.properties.markAsEnd") : t("inspector.properties.markAsPortalExit"),
          onConfirm: mark,
        });
      };

      return [
        ...(data.isPortalRef
          ? [{ label: t("canvas.enterPortal"), action: () => setActivePortalId(data.portalId) }]
          : []),
        ...(!isStart && !data.isEndNode && !data.isForkNode && !data.isPortalRef && !inPortal
          ? [{ label: t("canvas.markAsStart"), action: () => markNodeAsStart(node.id) }]
          : []),
        ...(data.isEndNode
          ? [{ label: t("canvas.unmarkAsEnd"), action: () => setEndNode(node.id, false) }]
          : []),
        ...(data.isForkNode
          ? [
              {
                label: t("canvas.convertToNode"),
                action: () =>
                  updateNode(
                    node.id,
                    {
                      height: NEW_NODE_SIZE.height,
                      data: { ...data, isForkNode: false, random: undefined, pathType: PATH_TYPE.TEXT },
                    },
                    t("undo.convertToNode"),
                  ),
              },
            ]
          : []),
        ...(!isStart && !data.isEndNode && !data.isForkNode && !data.isPortalRef && !data.isPortalExit
          ? [
              {
                label: t("canvas.markAsEnd"),
                action: () => markPathless("end", () => setEndNode(node.id, true)),
              },
            ]
          : []),
        ...(!isStart && !data.isForkNode && !data.isEndNode && !data.isPortalRef
          ? [
              {
                label: data.isPortalExit ? t("canvas.removeContent") : t("canvas.convertToFork"),
                action: removeContent,
              },
            ]
          : []),
        ...(inPortal && !data.isPortalRef
          ? [
              data.isPortalEntry
                ? { label: t("canvas.unmarkAsPortalEntry"), action: () => setPortalEntry(node.id, false) }
                : { label: t("canvas.markAsPortalEntry"), action: () => setPortalEntry(node.id, true) },
            ]
          : []),
        ...(inPortal && !data.isPortalRef && !data.isEndNode
          ? [
              data.isPortalExit
                ? { label: t("canvas.unmarkAsPortalExit"), action: () => setPortalExit(node.id, false) }
                : {
                    label: t("canvas.markAsPortalExit"),
                    action: () => markPathless("portal exit", () => setPortalExit(node.id, true)),
                  },
            ]
          : []),
        { label: commandSpec("edit.duplicate").label, action: selection.duplicate, divider: true },
        ...(data.anchor
          ? [
              {
                label: t("canvas.copySelector"),
                action: () => navigator.clipboard.writeText(`[data-anchor="${data.anchor}"]`),
              },
            ]
          : []),
        { label: commandSpec("node.moveToPortal").label, action: selection.openMoveToPortal },
        ...clipboardActions.map((item, i) => ({ ...item, divider: i === 0 })),
        { label: t("canvas.deleteNode"), action: selection.deleteSelected, divider: true },
      ];
    },
    [
      selection,
      clipboard,
      startNodeId,
      setActivePortalId,
      markNodeAsStart,
      setEndNode,
      setPortalEntry,
      setPortalExit,
      updateNode,
    ],
  );

  return {
    selectForMenu,
    getSelectionMenu,
    getNodeMenu,
    confirmDialog: (
      <AlertDialog open={!!dialog} dialog={dialog} onClose={() => setDialog(null)} />
    ),
  };
};
