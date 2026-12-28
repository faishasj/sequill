import { useTranslation } from "react-i18next";
import { ConnectionLineComponentProps } from "@xyflow/react";
import { useTheme } from "@mui/material";
import { NEW_NODE_SIZE, Node } from "@models";
import { selectNewNodeDefaults, selectPathDrop, useStore } from "@store";
import { selectActivePortalId } from "@features/story-editor/store/selectors";
import { getNodeMinHeight, NEW_PATH_HANDLE, routePath } from "@utils";

/** Route the provisional path to a hovered node or a ghost drop target. */
export const GraphConnectionLine: React.FC<ConnectionLineComponentProps<Node>> = ({
  fromX,
  fromY,
  toX,
  toY,
  toNode,
  fromHandle,
  connectionStatus,
}) => {
  const { t: translate } = useTranslation();
  const t = useTheme().palette.tokens;
  // xyflow starts from the handle's centre; the "+ path" slot's port is its right edge.
  const startX =
    fromHandle?.id === NEW_PATH_HANDLE ? fromX + (fromHandle.width ?? 0) / 2 : fromX;
  const connects = connectionStatus === "valid" && !!toNode;
  const pathDrop = useStore(selectPathDrop);
  const inPortal = !!useStore(selectActivePortalId);
  const newNodeDefaults = useStore(selectNewNodeDefaults);
  // A fork is as tall as its title strip; Ask may add any kind, so it shows a node.
  const { width, height } =
    pathDrop === "fork"
      ? { width: NEW_NODE_SIZE.width, height: getNodeMinHeight(0) }
      : newNodeDefaults;
  const label = translate(
    pathDrop === "fork"
      ? "canvas.newFork"
      : pathDrop === "node"
        ? "canvas.newNode"
        : inPortal
          ? "canvas.newNodeForkOrExit"
          : "canvas.newNodeOrFork",
  );
  const target = connects
    ? {
        ...toNode.internals.positionAbsolute,
        width: toNode.measured.width ?? 0,
        height: toNode.measured.height ?? 0,
      }
    : { x: toX - width / 2, y: toY, width, height };

  return (
    <g pointerEvents="none">
      <defs>
        <marker
          id="connection-arrow"
          viewBox="0 0 8 8"
          refX="8"
          refY="4"
          markerWidth="8"
          markerHeight="8"
          markerUnits="userSpaceOnUse"
          orient="auto-start-reverse"
        >
          <path d="M0 0 L8 4 L0 8 z" fill={t.accentText} />
        </marker>
      </defs>
      <path
        d={routePath({ x: startX, y: fromY }, target, 0)}
        fill="none"
        stroke={t.accentText}
        strokeWidth={1.5}
        markerEnd="url(#connection-arrow)"
      />
      {!connects && (
        <g>
          <rect
            x={toX - width / 2}
            y={toY}
            width={width}
            height={height}
            fill={t.panel}
            stroke={t.accentText}
            strokeWidth={1}
            strokeDasharray="4 3"
          />
          {pathDrop === "fork" ? (
            <text
              x={toX}
              y={toY + height / 2}
              textAnchor="middle"
              dominantBaseline="central"
              fill={t.accentText}
              style={{ fontFamily: "var(--sq-font-mono)", fontSize: 10, letterSpacing: "0.08em" }}
            >
              + {label}
            </text>
          ) : (
            <>
              <text
                x={toX}
                y={toY + height / 2 - 6}
                textAnchor="middle"
                dominantBaseline="central"
                fill={t.accentText}
                style={{ fontFamily: "var(--sq-font-mono)", fontSize: 28 }}
              >
                +
              </text>
              <text
                x={toX}
                y={toY + height / 2 + 18}
                textAnchor="middle"
                dominantBaseline="central"
                fill={t.accentText}
                style={{ fontFamily: "var(--sq-font-mono)", fontSize: 10, letterSpacing: "0.08em" }}
              >
                {label}
              </text>
            </>
          )}
        </g>
      )}
    </g>
  );
};
