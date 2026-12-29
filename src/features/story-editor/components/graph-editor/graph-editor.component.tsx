import { useTranslation } from "react-i18next";
import { useTheme } from "@mui/material";
import {
  RefObject,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  ReactFlow,
  Background,
  useNodesState,
  useEdgesState,
  BackgroundVariant,
  NodeChange,
  XYPosition,
  useStore as useFlowStore,
  applyNodeChanges,
  applyEdgeChanges,
  EdgeChange,
  ConnectionState,
} from "@xyflow/react";

import {
  CanvasControls,
  GraphComment,
  GraphConnectionLine,
  GraphNode,
  GraphPath,
  AddPortalDialog,
  PortalBreadcrumb,
  PortalNameDialog,
} from "@features/story-editor/components";
import {
  selectPaths,
  selectNodes,
  selectSelectedNodeId,
  selectSelectedNodeIds,
  selectStartNodeId,
  selectPortals,
  selectActivePortalId,
  selectActiveGraphComments,
  selectSelectedCommentIds,
  doAddPath,
  doAddPortal,
  doClearSelectedNode,
  doDeleteComment,
  doDeleteNode,
  doDeletePath,
  doDeselect,
  doSelectComment,
  doSelectNode,
  doSetActivePortalId,
  doSetSelection,
  doToggleCommentSelection,
  doToggleNodeSelection,
  doUpdateComment,
  doUpdateNode,
  doUpdatePath,
  doBeginBatch,
  doCommitBatch,
} from "@features/story-editor/store";
import {
  CanvasNode,
  CommentNode,
  isCommentNode,
  newChoiceCondition,
  newPath,
  Node,
  Path,
  PATH_TYPE,
} from "@models";
import {
  getCanvasDeletion,
  getNodeBox,
  groupPathsBySource,
  isMacPlatform,
  isModClick,
  keepUnchanged,
  NODE_CLIPBOARD_TYPE,
  parseNodeClipboard,
  parseSourceHandle,
} from "@utils";
import {
  AlertSnackbar,
  ContextMenu,
  ContextMenuState,
} from "@ui";
import { useStore, selectPathDrop, selectSetLayout } from "@store";
import { commandSpec } from "@features/commands/command-specs";

import "@xyflow/react/dist/style.css";
import "./graph-editor.component.css";
import { focusNodeElement, useCanvasKeyboard } from "../../hooks/use-canvas-keyboard";
import { useAddNode } from "../../hooks/use-add-node";
import { useAddComment } from "../../hooks/use-add-comment";
import {
  useSelectionActions,
} from "../../hooks/use-selection-actions";
import { useNodeMenu } from "../../hooks/use-node-menu";
import { useCommentMenu } from "../../hooks/use-comment-menu";
import { selectCanvasMinZoom } from "../../hooks/use-canvas-zoom";

const getFrameHeight = (node: Node, paths: Path[]) => getNodeBox(node, paths).height;

const IS_MAC = isMacPlatform(navigator.platform);

const isToggleClick = (e: React.MouseEvent) => e.shiftKey || isModClick(e, IS_MAC);

const NODE_TYPES = { GraphNode, GraphComment };
const PATH_TYPES = { GraphPath };
const NODE_ORIGIN: [number, number] = [0.5, 0];
const PRO_OPTIONS = { hideAttribution: true };
const MULTI_SELECTION_KEYS = ["Shift", IS_MAC ? "Meta" : "Control"];

/**
 * Offset selected comments by -1000 to cancel React Flow's elevation; bring the editing comment above
 * nodes.
 */
const COMMENT_Z = -1;
const SELECTED_Z_LIFT = 1000;
const EDITING_COMMENT_Z = 2 * SELECTED_Z_LIFT;

const getCommentZ = (selected: boolean, editing: boolean) =>
  editing ? EDITING_COMMENT_Z : COMMENT_Z - (selected ? SELECTED_Z_LIFT : 0);

/** React Flow updates selection before the store; sync z-index to avoid a one-frame flash. */
const withCommentZ = (items: CanvasNode[]): CanvasNode[] =>
  items.map((n) => {
    if (!isCommentNode(n) || n.zIndex === EDITING_COMMENT_Z) return n;
    const zIndex = getCommentZ(!!n.selected, false);
    return n.zIndex === zIndex ? n : { ...n, zIndex };
  });

const splitCanvasNodes = (items: CanvasNode[]) => ({
  nodes: items.filter((n): n is Node => !isCommentNode(n)),
  comments: items.filter((n): n is CommentNode => isCommentNode(n)),
});

const prefersReducedMotion = () =>
  window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/** Update --canvas-zoom directly to preserve minimum hit areas without rerendering on zoom. */
const CanvasZoomVar: React.FC<{ target: RefObject<HTMLElement> }> = ({ target }) => {
  const zoom = useFlowStore((s) => s.transform[2]);
  useEffect(() => {
    target.current?.style.setProperty("--canvas-zoom", String(zoom));
  }, [target, zoom]);
  return null;
};

const CanvasMinZoom: React.FC = () => {
  const minZoom = useFlowStore(selectCanvasMinZoom);
  const setMinZoom = useFlowStore((s) => s.setMinZoom);
  useEffect(() => setMinZoom(minZoom), [setMinZoom, minZoom]);
  return null;
};

export const GraphEditor = () => {
  const { t } = useTranslation();
  const theme = useTheme();
  const onCanvasKeyDown = useCanvasKeyboard();
  const addNodeAt = useAddNode();
  const pathDrop = useStore(selectPathDrop);
  const addCommentAt = useAddComment();
  const selection = useSelectionActions();
  const { selectForMenu, getSelectionMenu, getNodeMenu, confirmDialog } = useNodeMenu();
  const { selectCommentForMenu, getCommentMenu } = useCommentMenu();
  const savedNodes = useStore(selectNodes);
  const savedPaths = useStore(selectPaths);
  const selectedNodeId = useStore(selectSelectedNodeId);
  const selectedNodeIds = useStore(selectSelectedNodeIds);
  const selectedCommentIds = useStore(selectSelectedCommentIds);
  const graphComments = useStore(selectActiveGraphComments);
  const commentsHidden = useStore((s) => s.layout.commentsHidden);
  const commentDraft = useStore((s) => s.layout.commentDraft);
  const editingCommentId = useStore((s) => s.layout.editingCommentId);
  const startNodeId = useStore(selectStartNodeId);
  const portals = useStore(selectPortals);
  const activePortalId = useStore(selectActivePortalId);
  const setActivePortalId = useStore(doSetActivePortalId);
  const addPortal = useStore(doAddPortal);

  const updateNode = useStore(doUpdateNode);
  const deleteNode = useStore(doDeleteNode);
  const selectNode = useStore(doSelectNode);
  const setSelection = useStore(doSetSelection);
  const toggleNodeSelection = useStore(doToggleNodeSelection);
  const selectComment = useStore(doSelectComment);
  const toggleCommentSelection = useStore(doToggleCommentSelection);
  const deselect = useStore(doDeselect);
  const updateComment = useStore(doUpdateComment);
  const deleteComment = useStore(doDeleteComment);
  const clearSelectedNode = useStore(doClearSelectedNode);
  const setLayout = useStore(selectSetLayout);
  const moveToPortalOpen = useStore((s) => s.layout.moveToPortalOpen);
  const errorMessage = useStore((s) => s.layout.errorMessage);

  const addPath = useStore(doAddPath);
  const updatePath = useStore(doUpdatePath);
  const deletePath = useStore(doDeletePath);
  const beginBatch = useStore(doBeginBatch);
  const commitBatch = useStore(doCommitBatch);

  const [contextMenu, setContextMenu] = useState<ContextMenuState | null>(null);
  const [nodes, setNodes] = useNodesState<CanvasNode>(savedNodes);
  const [paths, setPaths] = useEdgesState(savedPaths);
  const [addPortalAt, setAddPortalAt] = useState<XYPosition | null>(null);
  const timeoutRef = useRef<NodeJS.Timeout>();
  const canvasRef = useRef<HTMLDivElement>(null);
  const preDragPositionsRef = useRef<Map<string, { x: number; y: number }>>(
    new Map(),
  );
  const boxSelectionRef = useRef<Set<string> | null>(null);

  const activePortal = useMemo(
    () => portals.find((p) => p.id === activePortalId) ?? null,
    [portals, activePortalId],
  );

  const displayedNodes = useMemo(
    () =>
      activePortalId
        ? savedNodes.filter((n) => n.data.portalMembership === activePortalId)
        : savedNodes.filter((n) => !n.data.portalMembership),
    [savedNodes, activePortalId],
  );

  const displayedPaths = useMemo(() => {
    if (activePortalId) {
      const ids = new Set(
        savedNodes
          .filter((n) => n.data.portalMembership === activePortalId)
          .map((n) => n.id),
      );
      return savedPaths.filter((p) => ids.has(p.source) && ids.has(p.target));
    }
    const mainIds = new Set(
      savedNodes.filter((n) => !n.data.portalMembership).map((n) => n.id),
    );
    return savedPaths.filter(
      (p) => mainIds.has(p.source) && mainIds.has(p.target),
    );
  }, [savedNodes, savedPaths, activePortalId]);

  const displayedComments = useMemo(() => {
    if (commentsHidden) return [];
    return commentDraft && (commentDraft.portalMembership ?? null) === activePortalId
      ? [...graphComments, commentDraft]
      : graphComments;
  }, [graphComments, commentsHidden, commentDraft, activePortalId]);

  // Read once: the fitView prop only acts on mount.
  const [opensOnStart] = useState(() => displayedNodes.some((n) => n.id === startNodeId));

  const onAddNode = useCallback(
    (position: XYPosition, id?: string) => addNodeAt("node", position, id),
    [addNodeAt],
  );

  const onAddForkNode = useCallback(
    (position: XYPosition) => addNodeAt("fork", position),
    [addNodeAt],
  );

  const onAddPortalRefNode = useCallback(
    (position: XYPosition, portalId: string) => addNodeAt({ portalId }, position),
    [addNodeAt],
  );

  const onNodesChange = useCallback(
    (changes: NodeChange<CanvasNode>[]) => {
      const box = boxSelectionRef.current;
      if (box)
        changes.forEach((c) => {
          if (c.type !== "select") return;
          if (c.selected) box.add(c.id);
          else box.delete(c.id);
        });
      setNodes((prev) =>
        withCommentZ(
          applyNodeChanges(
            changes.filter((c) => c.type !== "remove"),
            prev,
          ),
        ),
      );
    },
    [setNodes],
  );

  const onNodeDragStart = useCallback(
    (_: React.MouseEvent, _node: CanvasNode, draggedNodes: CanvasNode[]) => {
      preDragPositionsRef.current = new Map(
        draggedNodes.map((n) => [n.id, { ...n.position }]),
      );
    },
    [],
  );

  const onSelectionStart = useCallback(() => {
    boxSelectionRef.current = new Set();
  }, []);

  const onSelectionEnd = useCallback(() => {
    const box = boxSelectionRef.current;
    boxSelectionRef.current = null;
    if (!box) return;
    const commentIds = new Set(displayedComments.map((c) => c.id));
    const ids = [...box];
    setSelection(
      ids.filter((id) => !commentIds.has(id)),
      ids.filter((id) => commentIds.has(id)),
    );
  }, [displayedComments, setSelection]);

  const onCommentClick = useCallback(
    (e: React.MouseEvent, id: string) => {
      if (isToggleClick(e)) toggleCommentSelection(id);
      else selectComment(id);
    },
    [toggleCommentSelection, selectComment],
  );

  const onNodeClick = useCallback(
    (e: React.MouseEvent, node: CanvasNode) => {
      if (isCommentNode(node)) onCommentClick(e, node.id);
      else if (isToggleClick(e)) toggleNodeSelection(node.id);
      else selectNode(node.id);
      focusNodeElement(node.id);
    },
    [onCommentClick, toggleNodeSelection, selectNode],
  );

  const onNodeDoubleClick = useCallback(
    (_: React.MouseEvent, node: CanvasNode) => {
      if (isCommentNode(node)) {
        if (!node.data.isDraft) selectComment(node.id);
        setLayout({ editingCommentId: node.id });
      } else if (node.data.isPortalRef) {
        setActivePortalId(node.data.portalId);
      } else {
        selectNode(node.id);
        setLayout({ inspectorTab: "content" });
      }
    },
    [selectComment, setLayout, setActivePortalId, selectNode],
  );

  const onPathClick = useCallback(
    (_: React.MouseEvent, path: Path) => {
      selectNode(path.source);
      setLayout({ inspectorTab: "paths" });
    },
    [selectNode, setLayout],
  );

  const onNodeDragStop = useCallback(
    (e: React.MouseEvent, node: CanvasNode, draggedNodes: CanvasNode[]) => {
      // A drag swallows the click, so grabbing an unselected node selects it here.
      if (isCommentNode(node)) {
        if (!selectedCommentIds.includes(node.id)) onCommentClick(e, node.id);
      } else if (!selectedNodeIds.includes(node.id)) {
        if (isToggleClick(e)) toggleNodeSelection(node.id);
        else selectNode(node.id);
      }
      const preDrag = preDragPositionsRef.current;
      preDragPositionsRef.current = new Map();
      const moved = draggedNodes.filter((n) => {
        const before = preDrag.get(n.id);
        return (
          before && (before.x !== n.position.x || before.y !== n.position.y)
        );
      });
      if (moved.length === 0) return;
      const { nodes: movedNodes, comments: movedComments } = splitCanvasNodes(moved);
      // A draft isn't in the story yet: it keeps its new place in the layout.
      const draft = movedComments.find((c) => c.data.isDraft);
      if (draft) setLayout({ commentDraft: { ...draft.data.comment, position: draft.position } });
      const storyComments = movedComments.filter((c) => !c.data.isDraft);
      const count = movedNodes.length + storyComments.length;
      if (count === 0) return;
      if (count > 1) beginBatch(movedNodes.length > 0 ? t("undo.moveNodes") : t("undo.moveComments"));
      movedNodes.forEach((n) => updateNode(n.id, { position: n.position }, t("undo.moveNode")));
      storyComments.forEach((c) =>
        updateComment(c.id, { position: c.position }, t("undo.moveComment")),
      );
      if (count > 1) commitBatch();
    },
    [
      selectedNodeIds,
      selectedCommentIds,
      onCommentClick,
      toggleNodeSelection,
      selectNode,
      setLayout,
      updateNode,
      updateComment,
      beginBatch,
      commitBatch, t
    ],
  );

  const onBeforeDelete = useCallback(
    async ({ nodes: items, edges }: { nodes: CanvasNode[]; edges: Path[] }) => {
      const { nodes, comments } = splitCanvasNodes(items);
      const deletion = getCanvasDeletion(nodes, edges, startNodeId);
      if (deletion.keepsStartNode) setLayout({ errorMessage: t("canvas.startNodeDeleteError") });
      return {
        nodes: [...deletion.nodes, ...comments.filter((c) => !c.data.isDraft)],
        edges: deletion.paths,
      };
    },
    [startNodeId, setLayout, t],
  );

  /**
   * Return focus to the canvas before removing nodes or opening menus that may delete them. Otherwise
   * focus can fall to body and lose keyboard handling.
   */
  const keepCanvasFocus = useCallback(() => {
    if (canvasRef.current?.contains(document.activeElement))
      canvasRef.current.focus({ preventScroll: true });
  }, []);

  const onDelete = useCallback(
    ({ nodes: items, edges }: { nodes: CanvasNode[]; edges: Path[] }) => {
      const { nodes, comments } = splitCanvasNodes(items);
      keepCanvasFocus();
      deselect(items.map((n) => n.id));
      beginBatch(
        nodes.length > 0 ? t("undo.deleteNode") : comments.length > 0 ? t("undo.deleteComment") : t("undo.deletePath"),
      );
      edges.forEach((p) => deletePath(p.id));
      nodes.forEach((n) => deleteNode(n.id));
      comments.forEach((c) => deleteComment(c.id));
      commitBatch();
    },
    [keepCanvasFocus, deselect, beginBatch, deletePath, deleteNode, deleteComment, commitBatch, t],
  );

  const onPathsChange = useCallback(
    (changes: EdgeChange<Path>[]) => {
      setPaths((prev) =>
        applyEdgeChanges(
          changes.filter((c) => c.type !== "remove"),
          prev,
        ),
      );
    },
    [setPaths],
  );

  const onConnectNodes = useCallback(
    (connection: { source: string; target: string; sourceHandle?: string | null }) => {
      const handle = parseSourceHandle(connection.sourceHandle);
      if (handle.kind === "path") {
        const path = savedPaths.find((p) => p.id === handle.pathId);
        if (path && path.target !== connection.target)
          updatePath(path.id, { target: connection.target }, t("undo.retargetPath"));
        return;
      }
      if (handle.kind === "button") {
        const source = savedNodes.find((n) => n.id === connection.source);
        const path = newPath();
        addPath({
          ...path,
          source: connection.source,
          target: connection.target,
          data: {
            conditions: [newChoiceCondition(handle.buttonId, source?.data.pathType ?? PATH_TYPE.BUTTON)],
          },
        });
        return;
      }
      const isAlreadyConnected = savedPaths.some(
        (p) => p.source === connection.source && p.target === connection.target,
      );
      if (!isAlreadyConnected)
        addPath({
          id: crypto.randomUUID(),
          source: connection.source,
          target: connection.target,
          data: {
            conditions: [],
          },
        });
    },
    [savedNodes, savedPaths, addPath, updatePath, t],
  );

  const addConnectedNode = useCallback(
    (kind: "node" | "fork" | "exit", position: XYPosition, source: string, sourceHandle: string | null) => {
      const target = crypto.randomUUID();
      beginBatch(t("undo.addConnectedNode"));
      addNodeAt(kind, position, target);
      onConnectNodes({ source, sourceHandle, target });
      commitBatch();
      timeoutRef.current = setTimeout(() => selectNode(target), 200);
    },
    [addNodeAt, onConnectNodes, selectNode, beginBatch, commitBatch, t],
  );

  const onConnectEnd = useCallback(
    (e: MouseEvent | TouchEvent, connectionState: ConnectionState) => {
      if (connectionState.isValid || connectionState.fromHandle?.type !== "source") return;
      const source = connectionState.fromNode.id;
      const sourceHandle = connectionState.fromHandle.id ?? null;
      const point = "changedTouches" in e ? e.changedTouches[0] : e;
      const position = { x: point.clientX, y: point.clientY };
      if (pathDrop !== "ask") {
        addConnectedNode(pathDrop, position, source, sourceHandle);
        return;
      }
      // Ask: the new node goes where the path was dropped, not where the menu item is.
      setContextMenu({
        mouseX: position.x + 2,
        mouseY: position.y - 6,
        actions: [
          {
            label: t("canvas.addNode"),
            action: () => addConnectedNode("node", position, source, sourceHandle),
          },
          {
            label: t("canvas.addFork"),
            action: () => addConnectedNode("fork", position, source, sourceHandle),
          },
          ...(activePortalId
            ? [
                {
                  label: t("canvas.addExit"),
                  action: () => addConnectedNode("exit", position, source, sourceHandle),
                },
              ]
            : []),
        ],
      });
    },
    [activePortalId, addConnectedNode, pathDrop, t],
  );

  const onNodeContextMenu = useCallback(
    (event: React.MouseEvent, node: CanvasNode) => {
      event.preventDefault();
      event.stopPropagation();
      keepCanvasFocus();
      if (isCommentNode(node)) {
        if (node.data.isDraft) return;
        const { comment } = node.data;
        setContextMenu({
          mouseX: event.clientX + 2,
          mouseY: event.clientY - 6,
          actions: selectCommentForMenu(comment) ? getSelectionMenu() : getCommentMenu(comment),
        });
        return;
      }
      setContextMenu({
        mouseX: event.clientX + 2,
        mouseY: event.clientY - 6,
        actions: selectForMenu(node) ? getSelectionMenu() : getNodeMenu(node),
      });
    },
    [keepCanvasFocus, selectForMenu, getSelectionMenu, getNodeMenu, selectCommentForMenu, getCommentMenu],
  );

  const onPathContextMenu = useCallback(
    (event: React.MouseEvent, path: Path) => {
      event.preventDefault();
      event.stopPropagation();
      keepCanvasFocus();
      setContextMenu({
        mouseX: event.clientX + 2,
        mouseY: event.clientY - 6,
        actions: [
          {
            label: t("canvas.deletePath"),
            action: () => deletePath(path.id),
          },
        ],
      });
    },
    [keepCanvasFocus, deletePath, t],
  );

  const onGraphContextMenu = useCallback(
    (event: React.MouseEvent) => {
      event.preventDefault();
      event.stopPropagation();
      keepCanvasFocus();
      setContextMenu({
        mouseX: event.clientX + 2,
        mouseY: event.clientY - 6,
        actions: [
          {
            label: t("canvas.addNode"),
            action: (e) => onAddNode({ x: e.clientX, y: e.clientY }),
          },
          {
            label: t("canvas.addFork"),
            action: (e) => onAddForkNode({ x: e.clientX, y: e.clientY }),
          },
          ...(activePortalId
            ? [
                {
                  label: t("canvas.addExit"),
                  action: (e: React.MouseEvent) => addNodeAt("exit", { x: e.clientX, y: e.clientY }),
                },
              ]
            : []),
          {
            label: t("canvas.addPortal"),
            action: (e: React.MouseEvent) =>
              setAddPortalAt({ x: e.clientX, y: e.clientY }),
          },
          {
            label: t("canvas.addComment"),
            action: (e) => addCommentAt({ x: e.clientX, y: e.clientY }),
            divider: true,
          },
          { label: commandSpec("arrange.autoLayout").label, action: selection.autoLayout, divider: true },
        ],
      });
    },
    [activePortalId, keepCanvasFocus, addNodeAt, onAddNode, onAddForkNode, addCommentAt, selection, t],
  );

  const onCloseContextMenu = () => {
    setContextMenu(null);
  };

  const onCreatePortal = useCallback(
    (name: string) => {
      if (!addPortalAt) return;
      const id = crypto.randomUUID();
      beginBatch(t("undo.newPortal"));
      addPortal({ id, name });
      onAddPortalRefNode(addPortalAt, id);
      commitBatch();
      setActivePortalId(id);
    },
    [
      addPortal,
      beginBatch,
      commitBatch,
      setActivePortalId,
      addPortalAt,
      onAddPortalRefNode, t
    ],
  );

  const onSelectPortal = useCallback(
    (portalId: string) => {
      if (addPortalAt) onAddPortalRefNode(addPortalAt, portalId);
    },
    [addPortalAt, onAddPortalRefNode],
  );

  useEffect(() => {
    const selectedIds = new Set(selectedNodeIds);
    const selectedComments = new Set(selectedCommentIds);
    const outgoing = groupPathsBySource(displayedPaths);
    setNodes((prev) => {
      const measured = new Map(prev.map((n) => [n.id, n.measured]));
      const comments = displayedComments.map((c): CommentNode => {
        const selected = selectedComments.has(c.id);
        return {
          id: c.id,
          type: "GraphComment",
          position: c.position,
          width: c.width,
          height: c.height,
          measured: { width: c.width, height: c.height },
          zIndex: getCommentZ(selected, c.id === editingCommentId),
          selected,
          data: { comment: c, isDraft: c === commentDraft },
        };
      });
      return keepUnchanged<CanvasNode>(prev, [...comments, ...displayedNodes.map((n): Node => {
        const height = getFrameHeight(n, outgoing.get(n.id) ?? []);
        // React Flow prefers `measured`; omitting it drops handle bounds until remeasure.
        const previous = measured.get(n.id);
        return {
          ...n,
          height,
          measured: previous && { ...previous, height },
          type: "GraphNode",
          selected: selectedIds.has(n.id),
          data: { ...n.data, isStartNode: n.id === startNodeId },
        };
      })]);
    });
    // Kept in evaluation order: GraphNode lists its footer rows from these. A path stays
    // selected only while its source is the selected node.
    setPaths((prev) => {
      const selected = new Set(prev.filter((p) => p.selected).map((p) => p.id));
      return keepUnchanged(prev, displayedPaths.map((p) => ({
        ...p,
        type: "GraphPath",
        selected: selected.has(p.id) && p.source === selectedNodeId,
      })));
    });
  }, [
    displayedNodes,
    displayedPaths,
    displayedComments,
    commentDraft,
    editingCommentId,
    selectedNodeId,
    selectedNodeIds,
    selectedCommentIds,
    setNodes,
    setPaths,
    startNodeId,
  ]);

  // Native Edit menu roles dispatch to the focused element; handle only canvas focus.
  useEffect(() => {
    const onCanvas = () => !!canvasRef.current?.contains(document.activeElement);
    const onCopy = (e: ClipboardEvent) => {
      if (!onCanvas()) return;
      const clip = selection.copy();
      if (!clip) return;
      e.preventDefault();
      e.clipboardData?.setData(NODE_CLIPBOARD_TYPE, JSON.stringify(clip));
      if (e.type !== "cut") return;
      keepCanvasFocus();
      selection.deleteSelected();
    };
    const onPaste = (e: ClipboardEvent) => {
      if (!onCanvas()) return;
      const clip = parseNodeClipboard(e.clipboardData?.getData(NODE_CLIPBOARD_TYPE) ?? "");
      if (!clip) return;
      e.preventDefault();
      selection.paste(clip);
    };
    document.addEventListener("copy", onCopy);
    document.addEventListener("cut", onCopy);
    document.addEventListener("paste", onPaste);
    return () => {
      document.removeEventListener("copy", onCopy);
      document.removeEventListener("cut", onCopy);
      document.removeEventListener("paste", onPaste);
    };
  }, [selection, keepCanvasFocus]);


  useEffect(() => {
    return () => {
      if (timeoutRef.current) {
        clearTimeout(timeoutRef.current);
      }
    };
  }, []);

  // A draft or an open edit belongs to this canvas; a story loaded in its place starts without.
  useEffect(
    () => () => useStore.getState().setLayout({ commentDraft: null, editingCommentId: null }),
    [],
  );

  return (
    <div
      ref={canvasRef}
      // React Flow suppresses focus on pane/node clicks.
      tabIndex={-1}
      onContextMenu={onGraphContextMenu}
      onKeyDown={onCanvasKeyDown}
      style={{ width: "100%", height: "100%", position: "relative", outline: "none" }}
    >
      {activePortal && (
        <PortalBreadcrumb
          portal={activePortal}
          onBack={() => setActivePortalId(null)}
        />
      )}
      <ReactFlow
        colorMode={theme.palette.mode}
        disableKeyboardA11y
        connectionLineComponent={GraphConnectionLine}
        elevateEdgesOnSelect
        proOptions={PRO_OPTIONS}
        nodeOrigin={NODE_ORIGIN}
        nodeTypes={NODE_TYPES}
        edgeTypes={PATH_TYPES}
        nodes={nodes}
        edges={paths}
        onNodeContextMenu={onNodeContextMenu}
        onEdgeContextMenu={onPathContextMenu}
        onNodesChange={onNodesChange}
        onNodeDragStart={onNodeDragStart}
        onNodeDragStop={onNodeDragStop}
        onEdgesChange={onPathsChange}
        onNodeClick={onNodeClick}
        onNodeDoubleClick={onNodeDoubleClick}
        onEdgeClick={onPathClick}
        multiSelectionKeyCode={MULTI_SELECTION_KEYS}
        onSelectionStart={onSelectionStart}
        onSelectionEnd={onSelectionEnd}
        onBeforeDelete={onBeforeDelete}
        onDelete={onDelete}
        onPaneClick={() => {
          clearSelectedNode();
          canvasRef.current?.focus({ preventScroll: true });
        }}
        onConnectEnd={onConnectEnd}
        onConnect={onConnectNodes}
        onInit={(flow) => {
          const start = displayedNodes.find((n) => n.id === startNodeId);
          if (!start) return;
          flow.setCenter(
            start.position.x,
            start.position.y + getFrameHeight(start, displayedPaths) / 2,
            { zoom: 1, duration: prefersReducedMotion() ? 0 : 1000 },
          );
        }}
        fitView={!opensOnStart}
        fitViewOptions={{
          minZoom: 1,
          maxZoom: 1,
          duration: prefersReducedMotion() ? 0 : 1000,
        }}
      >
        <CanvasZoomVar target={canvasRef} />
        <CanvasMinZoom />
        <CanvasControls />
        <Background
          variant={BackgroundVariant.Dots}
          gap={16}
          size={2}
        />
        <ContextMenu contextMenu={contextMenu} onClose={onCloseContextMenu} />
      </ReactFlow>
      <AlertSnackbar
        open={!!errorMessage}
        severity={"error"}
        message={errorMessage ?? ""}
        onClose={() => setLayout({ errorMessage: null })}
      />
      {confirmDialog}
      <PortalNameDialog
        open={moveToPortalOpen}
        onClose={() => setLayout({ moveToPortalOpen: false })}
        onSubmit={selection.moveToNewPortal}
        title={t("canvas.moveToNewPortal")}
        submitLabel={t("canvas.move")}
        description={t("canvas.moveToNewPortalHint")}
      />
      <AddPortalDialog
        open={!!addPortalAt}
        onClose={() => setAddPortalAt(null)}
        portals={portals}
        onSelect={onSelectPortal}
        onCreate={onCreatePortal}
      />
    </div>
  );
};
