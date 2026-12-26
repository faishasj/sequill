import { Trans, useTranslation } from "react-i18next";
import { messageRecord } from "@i18n";
import {
  ControlPosition,
  Handle,
  NodeResizeControl,
  Position,
  NodeProps,
  ResizeParams,
  useConnection,
  useStore as useFlowStore,
  useUpdateNodeInternals,
} from "@xyflow/react";
import { Box, IconButton, Typography, useTheme } from "@mui/material";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { CustomElement, NEW_NODE_SIZE_LIMITS, Node, Path, PATH_TYPE } from "@models";
import {
  ActionRow,
  buttonHandleId,
  generateNodePreview,
  getProseResolver,
  getActionRows,
  PathLabelPart,
  getFixedNodeHeight,
  getNodeFooterHeight,
  getNodeKind,
  getNodeMinHeight,
  getNodeResizeUpdate,
  getPathChances,
  getPathLabel,
  getUnwiredButtons,
  hasPathWeights,
  isPathless,
  isRandomFork,
  NODE_BORDER_WIDTH,
  NODE_ROW_HEIGHT,
  NODE_TITLE_HEIGHT,
  NEW_PATH_HANDLE,
  pathHandleId,
} from "@utils";
import { selectImagePosition, useStore } from "@store";
import { useShallow } from "zustand/react/shallow";
import {
  selectNodeLabels,
  selectPortals,
  selectSelectedNodeIds,
  selectVariables,
  doUpdateNode,
} from "@features/story-editor/store";
import { ChevronLeftIcon, ChevronRightIcon, NodeKindIcon } from "@ui";
import "./graph-node.component.css";

/** Drawn outside the frame by a negative margin, so selecting a node never moves its contents. */
const SELECTED_BORDER_WIDTH = 3;
const SELECTED_RING = SELECTED_BORDER_WIDTH - NODE_BORDER_WIDTH;

/** Corners come last so they sit over the ends of the sides. */
const RESIZE_EDGES: ControlPosition[] = [
  "top",
  "right",
  "bottom",
  "left",
  "top-left",
  "top-right",
  "bottom-left",
  "bottom-right",
];
const WIDTH_RESIZE_EDGES: ControlPosition[] = ["left", "right"];

const measureContentHeight = (body: HTMLElement) => {
  const { flex, height } = body.style;
  body.style.flex = "none";
  body.style.height = "max-content";
  const contentHeight = Math.ceil(parseFloat(getComputedStyle(body).height));
  body.style.flex = flex;
  body.style.height = height;
  return contentHeight;
};

const PATH_TYPE_TAG: Partial<Record<PATH_TYPE, string>> = messageRecord({
  [PATH_TYPE.TEXT]: "nodes.kinds.TEXT",
  [PATH_TYPE.BUTTON]: "nodes.kinds.CHOICE",
  [PATH_TYPE.AUTO]: "nodes.kinds.AUTO",
});

const ACTION_PHASE_TAG = messageRecord({ enter: "canvas.enterTag", exit: "canvas.exitTag" });

const extractImageUrls = (element: CustomElement): string[] =>
  (element.children ?? []).flatMap((child) => {
    if (!("children" in child)) return [];
    const el = child as CustomElement;
    return [
      ...(el.type === "image" && el.url ? [el.url] : []),
      ...extractImageUrls(el),
    ];
  });

export const GraphNode: React.FC<NodeProps<Node>> = ({
  id,
  data,
  selected,
  width,
  height,
}) => {
  const { t: translate } = useTranslation();
  const theme = useTheme();
  const t = theme.palette.tokens;
  const updateNode = useStore(doUpdateNode);
  // Flow edges arrive with the flow nodes' heights; the story's paths update a render earlier.
  const paths = useFlowStore((s) => s.edges as Path[]);
  const portals = useStore(selectPortals);
  const variables = useStore(selectVariables);
  const nodeLabels = useStore(useShallow(selectNodeLabels));
  const selectedNodeIds = useStore(selectSelectedNodeIds);
  const imagePosition = useStore(selectImagePosition);
  const updateNodeInternals = useUpdateNodeInternals();
  const isDropTarget = useConnection(
    (c) => c.inProgress && !!c.isValid && c.toNode?.id === id,
  );
  const isDrawingNewPath = useConnection(
    (c) => c.inProgress && c.fromNode?.id === id && c.fromHandle?.id === NEW_PATH_HANDLE,
  );

  const [imageIndex, setImageIndex] = useState(0);

  const outgoing = useMemo(
    () => paths.filter((p) => p.source === id),
    [paths, id],
  );
  // A path selects its source for inspection, but Delete removes only the path.
  const selectedPathIds = useMemo(
    () => new Set(outgoing.filter((p) => p.selected).map((p) => p.id)),
    [outgoing],
  );
  const framed = selected && selectedPathIds.size === 0;
  const anyPathSelected = useMemo(() => paths.some((p) => p.selected), [paths]);

  const imageUrls = useMemo(
    () => (data.content ? extractImageUrls(data.content) : []),
    [data.content],
  );

  const resolveVariable = useMemo(() => getProseResolver(variables), [variables]);

  const preview = useMemo(() => {
    if (data.isForkNode || data.isPortalRef) return null;
    const html = generateNodePreview(data.content, { resolveVariable, variables, nodeLabels });
    return html && imageUrls.length > 0
      ? { __html: html.__html.replace(/<img[^>]*\/?>/gi, "") }
      : html;
    // Branch labels are in the editor's language, so a switch rebuilds the preview.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data.isForkNode, data.isPortalRef, data.content, resolveVariable, variables, nodeLabels, imageUrls.length, translate]);

  const kind = getNodeKind({ data });
  const kindColor = t[kind.tone];
  const portalName = data.isPortalRef
    ? (portals.find((p) => p.id === data.portalId)?.name ?? translate("nodes.missingPortal"))
    : null;

  const actionRows = useMemo(
    () => getActionRows(data, variables, nodeLabels),
    // Rows are labelled in the editor's language, so a switch rebuilds them.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [data, variables, nodeLabels, translate],
  );
  const enterRows = actionRows.filter((row) => row.phase === "enter");
  const exitRows = actionRows.filter((row) => row.phase === "exit");
  const chances = useMemo(
    () => (isRandomFork(data) && hasPathWeights(outgoing) ? getPathChances(outgoing) : null),
    [data, outgoing],
  );
  const unwiredButtons = getUnwiredButtons(data, outgoing);
  const portRowCount = unwiredButtons.length + outgoing.length;
  const rowCount = actionRows.length + portRowCount;
  const isFixedHeight = getFixedNodeHeight(data) !== undefined;
  const minHeight = Math.max(NEW_NODE_SIZE_LIMITS.height.min, getNodeMinHeight(rowCount));

  const resizeStartRef = useRef<ResizeParams | null>(null);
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

  const bodyRef = useRef<HTMLDivElement>(null);
  const fitHeight = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (!bodyRef.current) return;
    const contentHeight = measureContentHeight(bodyRef.current);
    const fitted = Math.max(minHeight, getNodeMinHeight(rowCount) + contentHeight);
    if (fitted === height) return;
    updateNode(id, { height: fitted - getNodeFooterHeight(rowCount) }, translate("undo.resizeNode"));
  };

  const portBorder = (color: string) => `1px solid ${color}`;
  /** `plain` drops the variable colours, which don't hold their contrast on the selection fill. */
  const renderParts = (parts: PathLabelPart[], plain = false) =>
    parts.map((part, j) => (
      <span
        key={j}
        style={
          part.variableType && !plain
            ? { color: theme.palette.variables[part.variableType].main }
            : undefined
        }
      >
        {part.text}
      </span>
    ));
  /** A divider between footer sections is drawn inside the row's height, so footer geometry stays a whole number of rows. */
  const renderActionRow = (row: ActionRow, key: number, divider?: "top" | "bottom") => (
    <Box
      key={key}
      className="graphNode__row"
      sx={{
        height: `${NODE_ROW_HEIGHT}px`,
        boxSizing: "border-box",
        gap: "6px",
        color: t.textMuted,
        ...(divider === "top" && { borderTop: `1px solid ${t.border}` }),
        ...(divider === "bottom" && { borderBottom: `1px solid ${t.border}` }),
      }}
    >
      <span className="graphNode__rowLabel" style={{ flex: 1 }}>
        <span aria-hidden>{"\u26A1\uFE0E "}</span>
        {renderParts(row.parts)}
      </span>
      <span style={{ flexShrink: 0, fontSize: "10px" }}>{ACTION_PHASE_TAG[row.phase]}</span>
    </Box>
  );
  const portKey = [
    ...unwiredButtons.map((b) => buttonHandleId(b.id)),
    ...outgoing.map((p) => pathHandleId(p.id)),
  ].join();

  // GraphEditor supplies `measured`, so React Flow needs an explicit handle remeasure after ports move.
  useEffect(
    () => updateNodeInternals(id),
    [id, portKey, enterRows.length, height, framed, updateNodeInternals],
  );
  const portRight = `${-(NODE_BORDER_WIDTH + 4)}px`;
  /** Frame border past the padding edge, where absolutely positioned children measure from. */
  const outerBorder = NODE_BORDER_WIDTH + (framed ? SELECTED_RING : 0);

  const titleTag =
    kind.tag ?? (data.isEndNode ? undefined : PATH_TYPE_TAG[data.pathType]);
  const title = portalName ?? data.name?.trim();
  const hasRole = kind.tone !== "textMuted";
  const selectionColor = hasRole ? kindColor : t.edgeSelected;
  const titleFill = isDropTarget
    ? { background: t.accent, color: t.onAccent }
    : framed
      ? hasRole
        ? { background: kindColor, color: t.panel }
        : { background: t.selection, color: t.onSelection }
      : null;

  return (
    <>
      <Box
        className="graphNode"
        sx={{
          position: "relative",
          width: `${(width ?? 0) + (framed ? 2 * SELECTED_RING : 0)}px`,
          height: `${(height ?? 0) + (framed ? 2 * SELECTED_RING : 0)}px`,
          margin: framed ? `${-SELECTED_RING}px` : 0,
          boxSizing: "border-box",
          display: "flex",
          flexDirection: "column",
          backgroundColor: t.panel,
          border: `${framed ? SELECTED_BORDER_WIDTH : NODE_BORDER_WIDTH}px ${framed ? "double" : "solid"} ${
            framed ? selectionColor : t.borderStrong
          }`,
          outline: isDropTarget ? `2px solid ${t.accentText}` : undefined,
          outlineOffset: "2px",
        }}
      >
        <Box
          className="graphNode__title"
          sx={{
            height: `${NODE_TITLE_HEIGHT}px`,
            boxSizing: "border-box",
            flexShrink: 0,
            overflow: "hidden",
            display: "flex",
            alignItems: "center",
            gap: "6px",
            px: "6px",
            fontSize: "11px",
            fontWeight: 600,
            backgroundColor: titleFill?.background ?? t.raised,
            color: titleFill?.color ?? t.textMuted,
            borderBottom: `1px solid ${t.border}`,
          }}
        >
          <NodeKindIcon glyph={kind.glyph} sx={{ color: titleFill ? "inherit" : kindColor }} />
          <Box
            component="span"
            sx={{
              flex: 1,
              minWidth: 0,
              overflow: "hidden",
              textOverflow: "ellipsis",
              whiteSpace: "nowrap",
              color: titleFill ? "inherit" : t.text,
            }}
          >
            {title}
          </Box>
          <Box
            component="span"
            sx={{
              flexShrink: 0,
              fontSize: "10px",
              color: titleFill || !kind.tag ? "inherit" : kindColor,
            }}
          >
            {titleTag}
          </Box>
        </Box>

        <Handle
          id="target"
          type="target"
          position={Position.Top}
          className="graphNode__target"
          isConnectableStart={false}
        />

        <Box
          ref={bodyRef}
          className="graphNode__body"
          data-image-position={imagePosition}
          sx={{ flex: 1, minHeight: 0, display: "flex", overflow: "hidden" }}
        >
          {data.isForkNode ? null : data.isPortalRef ? (
            <Typography
              sx={{
                my: "auto",
                px: "8px",
                display: "flex",
                alignItems: "center",
                gap: "4px",
                fontSize: "11px",
                color: t.cyan,
              }}
            >
              <Trans
                i18nKey="canvas.calls"
                components={{ icon: <NodeKindIcon glyph="portal" />, portal: <>{portalName}</> }}
              />
            </Typography>
          ) : (
            <>
              <div
                className="graphNode__content"
                dangerouslySetInnerHTML={preview ?? undefined}
              />
              {imageUrls.length > 0 && (
                <Box className="imagePreview">
                  <img src={imageUrls[imageIndex]} className="imagePreviewImg" />
                  {imageUrls.length > 1 && (
                    <Box className="imagePreviewNav">
                      <IconButton
                        size="small"
                        aria-label={translate("canvas.previousImage")}
                        onClick={(e) => {
                          e.stopPropagation();
                          setImageIndex(
                            (i) => (i - 1 + imageUrls.length) % imageUrls.length,
                          );
                        }}
                      >
                        <ChevronLeftIcon sx={{ fontSize: 12 }} />
                      </IconButton>
                      <Typography variant="caption" sx={{ fontSize: "9px" }}>
                        {imageIndex + 1}/{imageUrls.length}
                      </Typography>
                      <IconButton
                        size="small"
                        aria-label={translate("canvas.nextImage")}
                        onClick={(e) => {
                          e.stopPropagation();
                          setImageIndex((i) => (i + 1) % imageUrls.length);
                        }}
                      >
                        <ChevronRightIcon sx={{ fontSize: 12 }} />
                      </IconButton>
                    </Box>
                  )}
                </Box>
              )}
            </>
          )}
        </Box>

        {rowCount > 0 && (
          <Box
            sx={{
              flexShrink: 0,
              borderTop: `1px dashed ${t.border}`,
              fontSize: "11px",
            }}
          >
            {enterRows.map((row, i) =>
              renderActionRow(row, i, i === enterRows.length - 1 && portRowCount > 0 ? "bottom" : undefined),
            )}
            {unwiredButtons.map((b) => (
              <Box
                key={b.id}
                className="graphNode__row"
                sx={{ height: `${NODE_ROW_HEIGHT}px`, color: t.textMuted }}
              >
                <span className="graphNode__rowLabel">[{b.label}]</span>
                <Handle
                  id={buttonHandleId(b.id)}
                  type="source"
                  position={Position.Right}
                  isConnectableEnd={false}
                  className="graphNode__port"
                  title={translate("canvas.dragChoice")}
                  style={{ right: portRight, border: portBorder(t.border) }}
                />
              </Box>
            ))}
            {outgoing.map((path, i) => {
              const label = getPathLabel(path, data, variables, i === 0, nodeLabels);
              const isSelectedPath = selectedPathIds.has(path.id);
              return (
                <Box
                  key={path.id}
                  className="graphNode__row"
                  sx={{
                    height: `${NODE_ROW_HEIGHT}px`,
                    ...(isSelectedPath
                      ? { backgroundColor: t.selection, color: t.onSelection }
                      : { color: label.isFallback ? t.textMuted : t.text }),
                  }}
                >
                  <span className="graphNode__rowLabel">{renderParts(label.parts, isSelectedPath)}</span>
                  {chances && (
                    <Box
                      component="span"
                      className="graphNode__rowChance"
                      sx={{ color: isSelectedPath ? undefined : t.textMuted }}
                    >
                      {chances[i]}%
                    </Box>
                  )}
                  <Handle
                    id={pathHandleId(path.id)}
                    type="source"
                    position={Position.Right}
                    isConnectableEnd={false}
                    className="graphNode__port"
                    title={translate("canvas.dragRetarget")}
                    style={{
                      right: portRight,
                      border: portBorder(
                        (anyPathSelected ? isSelectedPath : selected || selectedNodeIds.includes(path.target))
                          ? t.edgeSelected
                          : t.edge,
                      ),
                    }}
                  />
                </Box>
              );
            })}
            {exitRows.map((row, i) =>
              renderActionRow(row, i, i === 0 && enterRows.length + portRowCount > 0 ? "top" : undefined),
            )}
          </Box>
        )}


        {!isPathless(data) && (
          <Handle
            id={NEW_PATH_HANDLE}
            type="source"
            position={Position.Right}
            isConnectableEnd={false}
            className={`graphNode__addPath${isDrawingNewPath ? " graphNode__addPath--active" : ""}`}
            title={translate("canvas.dragAddPath")}
            style={{
              bottom: `${-(NODE_ROW_HEIGHT + outerBorder)}px`,
              right: `${-outerBorder}px`,
              height: `${NODE_ROW_HEIGHT}px`,
              color: t.accentText,
              backgroundColor: t.panel,
            }}
          >
            {translate("canvas.addPath")}
            <span
              className="graphNode__addPathPort"
              style={{ border: `1px dashed ${t.accentText}` }}
            />
          </Handle>
        )}
      </Box>
      {(isFixedHeight ? WIDTH_RESIZE_EDGES : RESIZE_EDGES).map((position) => (
        <div
          key={position}
          style={{ display: "contents" }}
          onDoubleClick={position === "top" || position === "bottom" ? fitHeight : undefined}
        >
          <NodeResizeControl
            position={position}
            className="graphNode__resizeEdge"
            // xyflow applies both bounds whichever side is dragged, so a side passes only its own.
            minWidth={position === "top" || position === "bottom" ? 0 : NEW_NODE_SIZE_LIMITS.width.min}
            minHeight={position === "left" || position === "right" ? 0 : minHeight}
            onResizeStart={onResizeStart}
            onResizeEnd={onResizeEnd}
          />
        </div>
      ))}
    </>
  );
};
