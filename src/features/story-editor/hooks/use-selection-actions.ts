import { messageRecord, t } from "@i18n";
import { useMemo } from "react";
import { useReactFlow, XYPosition } from "@xyflow/react";
import { Node } from "@models";
import { useStore } from "@store";
import {
  AlignEdge,
  alignNodes,
  cloneNodes,
  DistributeAxis,
  distributeNodes,
  fitClipboardImages,
  getBoundingBox,
  getCanvasDeletion,
  getCommentBox,
  getNodeBox,
  getNodeClipboard,
  getPortalExtraction,
  getUsedImages,
  layoutNodes,
  moveCommentsWithNodes,
  NodeClipboard,
  Positions,
} from "@utils";
import { selectClipboardSource, selectImages } from "@features/story-editor/store";
import { canvasCentre } from "./use-add-node";
import { useCanvasZoom } from "./use-canvas-zoom";

const DUPLICATE_OFFSET: XYPosition = { x: 32, y: 32 };

const ALIGN_UNDO_NAME: Record<AlignEdge, string> = messageRecord({
  left: "undo.alignLeft",
  centre: "undo.alignCenter",
  right: "undo.alignRight",
  top: "undo.alignTop",
  middle: "undo.alignMiddle",
  bottom: "undo.alignBottom",
});

/** Read the store at call time; memoize only against selection makeup/size. */
export const useSelectionActions = () => {
  const reactFlow = useReactFlow<Node>();
  const { fit } = useCanvasZoom();
  const nodeCount = useStore((s) => s.selectedNodeIds.length);
  const commentCount = useStore((s) => s.selectedCommentIds.length);
  const count = nodeCount + commentCount;

  return useMemo(() => {
    const state = () => useStore.getState();
    const graphMembership = () => state().activePortalId ?? undefined;
    const selectedNodes = () => {
      const ids = new Set(state().selectedNodeIds);
      return state().story.nodes.filter((n) => ids.has(n.id));
    };
    const selectedComments = () => {
      const ids = new Set(state().selectedCommentIds);
      return (state().story.comments ?? []).filter((c) => ids.has(c.id));
    };
    const selectedBoxes = () => {
      const { paths } = state().story;
      return [
        ...selectedNodes().map((n) => getNodeBox(n, paths)),
        ...selectedComments().map(getCommentBox),
      ];
    };

    const insert = (clip: NodeClipboard, undoName: string) => {
      const s = state();
      const comments = clip.comments ?? [];
      s.beginBatch(undoName);
      clip.images?.forEach((image) => s.addImage(image));
      clip.nodes.forEach((n) => s.addNode(n));
      clip.paths.forEach((p) => s.addPath(p));
      comments.forEach((c) => s.addComment(c));
      s.commitBatch();
      if (comments.length > 0 && s.layout.commentsHidden) s.setLayout({ commentsHidden: false });
      s.setSelection(
        clip.nodes.map((n) => n.id),
        comments.map((c) => c.id),
      );
    };

    const move = (positions: Positions, undoName: string) => {
      if (positions.size === 0) return;
      const s = state();
      const commentIds = new Set((s.story.comments ?? []).map((c) => c.id));
      s.beginBatch(undoName);
      positions.forEach((position, id) =>
        commentIds.has(id) ? s.updateComment(id, { position }) : s.updateNode(id, { position }),
      );
      s.commitBatch();
    };

    const copy = (): NodeClipboard | null => {
      const s = state();
      if (s.selectedNodeIds.length + s.selectedCommentIds.length === 0) return null;
      const { comments, images, nodes, paths } = s.story;
      const clip = getNodeClipboard(nodes, paths, s.selectedNodeIds, comments, s.selectedCommentIds);
      return { ...clip, images: getUsedImages(clip.nodes, images), source: selectClipboardSource(s) };
    };

    const deleteSelected = () => {
      const s = state();
      const ids = new Set(s.selectedNodeIds);
      const commentIds = s.selectedCommentIds;
      const deletion = getCanvasDeletion(
        selectedNodes(),
        s.story.paths.filter((p) => ids.has(p.source) || ids.has(p.target)),
        s.story.startNodeId,
      );
      s.deselect([...deletion.nodes.map((n) => n.id), ...commentIds]);
      s.beginBatch(
        deletion.nodes.length > 1
          ? t("undo.deleteNodes")
          : deletion.nodes.length === 1
            ? t("undo.deleteNode")
            : t("undo.deleteComment"),
      );
      deletion.paths.forEach((p) => s.deletePath(p.id));
      deletion.nodes.forEach((n) => s.deleteNode(n.id));
      commentIds.forEach((id) => s.deleteComment(id));
      s.commitBatch();
      if (deletion.keepsStartNode) s.setLayout({ errorMessage: t("canvas.startNodeDeleteError") });
    };

    const extract = (portalId: string) => {
      const s = state();
      return getPortalExtraction({
        nodes: s.story.nodes,
        paths: s.story.paths,
        selectedIds: s.selectedNodeIds,
        startNodeId: s.story.startNodeId,
        portalId,
      });
    };

    return {
      count,
      nodeCount,

      selectAll: () => {
        const membership = graphMembership();
        const { story } = state();
        state().setSelection(
          story.nodes.filter((n) => n.data.portalMembership === membership).map((n) => n.id),
          // Hidden comments stay out of the selection, so nothing acts on what isn't shown.
          state().layout.commentsHidden
            ? []
            : (story.comments ?? [])
                .filter((c) => c.portalMembership === membership)
                .map((c) => c.id),
        );
      },

      copy,

      duplicate: () => {
        const clip = copy();
        if (clip) insert(cloneNodes({ ...clip, images: undefined }, DUPLICATE_OFFSET, graphMembership()), t("undo.duplicate"));
      },

      paste: (clip: NodeClipboard) => {
        const bounds = getBoundingBox([
          ...clip.nodes.map((n) => getNodeBox(n, clip.paths)),
          ...(clip.comments ?? []).map(getCommentBox),
        ]);
        const centre = reactFlow.screenToFlowPosition(canvasCentre());
        const offset = {
          x: Math.round(centre.x - (bounds.left + bounds.right) / 2),
          y: Math.round(centre.y - (bounds.top + bounds.bottom) / 2),
        };
        const s = state();
        const fitted = fitClipboardImages(clip, selectImages(s), selectClipboardSource(s));
        insert(cloneNodes(fitted, offset, graphMembership()), t("undo.paste"));
      },

      deleteSelected,

      nudge: ({ x, y }: XYPosition) =>
        move(
          new Map(
            [...selectedNodes(), ...selectedComments()].map((item) => [
              item.id,
              { x: item.position.x + x, y: item.position.y + y },
            ]),
          ),
          nodeCount > 0
            ? count > 1
              ? t("undo.moveNodes")
              : t("undo.moveNode")
            : count > 1
              ? t("undo.moveComments")
              : t("undo.moveComment"),
        ),

      align: (edge: AlignEdge) => move(alignNodes(selectedBoxes(), edge), ALIGN_UNDO_NAME[edge]),

      distribute: (axis: DistributeAxis) =>
        move(distributeNodes(selectedBoxes(), axis), axis === "horizontal" ? t("undo.distributeHorizontally") : t("undo.distributeVertically")),

      /** Lays out the selected nodes, or the whole graph when fewer than two are selected. */
      autoLayout: async () => {
        const { story, activePortalId } = state();
        const membership = graphMembership();
        const graph = story.nodes.filter((n) => n.data.portalMembership === membership);
        const selected = selectedNodes();
        const isWholeGraph = selected.length < 2;
        const firstId = activePortalId ? graph.find((n) => n.data.isPortalEntry)?.id : story.startNodeId;
        let positions: Positions;
        try {
          positions = await layoutNodes(isWholeGraph ? graph : selected, story.paths, firstId);
        } catch {
          state().setLayout({ errorMessage: t("canvas.autoLayoutError") });
          return;
        }
        if (state().story !== story) return;
        const comments = (story.comments ?? []).filter((c) => c.portalMembership === membership);
        const commentPositions = moveCommentsWithNodes(
          comments.map(getCommentBox),
          graph.map((n) => getNodeBox(n, story.paths)),
          positions,
        );
        move(new Map([...positions, ...commentPositions]), t("undo.autoLayout"));
        if (isWholeGraph && state().activePortalId === activePortalId)
          requestAnimationFrame(() => requestAnimationFrame(() => fit()));
      },

      openMoveToPortal: () => {
        const extraction = extract("");
        state().setLayout(
          "error" in extraction
            ? { errorMessage: extraction.error }
            : { moveToPortalOpen: true },
        );
      },

      moveToNewPortal: (name: string) => {
        const portalId = crypto.randomUUID();
        const extraction = extract(portalId);
        if ("error" in extraction) return;
        const s = state();
        s.beginBatch(t("undo.moveToNewPortal"));
        s.addPortal({ id: portalId, name });
        extraction.nodes.forEach((n) => s.updateNode(n.id, { data: n.data }));
        s.addNode(extraction.ref);
        if (extraction.exit) s.addNode(extraction.exit);
        extraction.retargeted.forEach((p) => s.updatePath(p.id, { target: p.target }));
        extraction.added.forEach((p) => s.addPath(p));
        s.selectedCommentIds.forEach((id) =>
          s.updateComment(id, { portalMembership: portalId }),
        );
        s.commitBatch();
        s.selectNode(extraction.ref.id);
      },
    };
  }, [reactFlow, fit, count, nodeCount]);
};

export type SelectionActions = ReturnType<typeof useSelectionActions>;
