import { useCallback, useMemo } from "react";
import {
  useStore as useFlowStore,
  useConnection,
  BaseEdge,
  EdgeProps,
  InternalNode,
  ReactFlowState,
} from "@xyflow/react";
import { shallow } from "zustand/shallow";
import { useTheme } from "@mui/material";
import { Node, Path, PATH_TYPE } from "@models";
import {
  assignLanes,
  getExitActionCount,
  getPortOffsetY,
  getRunDirection,
  pathHandleId,
  Rect,
  routePath,
} from "@utils";

const nodeRect = (node: InternalNode): Rect => ({
  ...node.internals.positionAbsolute,
  width: node.measured.width ?? 0,
  height: node.measured.height ?? 0,
});

export const GraphPath: React.FC<EdgeProps<Path>> = ({
  id,
  source,
  target,
  selected,
}) => {
  const theme = useTheme();
  const t = theme.palette.tokens;
  // Flow edges arrive with the flow nodes' heights; the story's paths update a render earlier.
  const paths = useFlowStore((s) => s.edges as Path[]);
  const sourceNode = useFlowStore(
    (s) => s.nodeLookup.get(source) as InternalNode<Node> | undefined,
  );
  const targetNode = useFlowStore((s) => s.nodeLookup.get(target));
  const isBeingRedrawn = useConnection(
    (c) => c.inProgress && c.fromHandle?.id === pathHandleId(id),
  );

  const siblings = useMemo(
    () => paths.filter((p) => p.source === source),
    [paths, source],
  );
  // Flattened x, y, width, height per sibling target, so shallow equality holds between renders.
  const siblingTargetRects = useFlowStore(
    useCallback(
      (s: ReactFlowState) =>
        siblings.flatMap((p) => {
          const node = s.nodeLookup.get(p.target);
          if (!node) return [NaN, NaN, NaN, NaN];
          const r = nodeRect(node);
          return [r.x, r.y, r.width, r.height];
        }),
      [siblings],
    ),
    shallow,
  );

  const index = siblings.findIndex((p) => p.id === id);
  if (!sourceNode || !targetNode || index === -1) return null;

  const origin = sourceNode.internals.positionAbsolute;
  const frameHeight = sourceNode.measured.height ?? 0;
  const exitRows = getExitActionCount(sourceNode.data);
  const port = (i: number) => ({
    x: origin.x + (sourceNode.measured.width ?? 0),
    y: origin.y + getPortOffsetY(frameHeight, i, siblings.length, exitRows),
  });
  const lanes = assignLanes(
    siblings.map((_, i) => {
      const [x, y, width, height] = siblingTargetRects.slice(i * 4, i * 4 + 4);
      return Number.isNaN(x) ? null : getRunDirection(port(i), { x, y, width, height });
    }),
  );
  const edgePath = routePath(port(index), nodeRect(targetNode), lanes[index]);

  const pathSelected = paths.some((p) => p.selected);
  const highlighted = selected || (!pathSelected && (sourceNode.selected || targetNode.selected));
  const color = isBeingRedrawn
    ? t.border
    : highlighted
      ? t.edgeSelected
      : t.edge;
  const markerId = `arrow-${id}`;

  return (
    <>
      <svg style={{ position: "absolute", top: 0, left: 0 }}>
        <defs>
          <marker
            id={markerId}
            viewBox="0 0 8 8"
            refX="8"
            refY="4"
            markerWidth="8"
            markerHeight="8"
            markerUnits="userSpaceOnUse"
            orient="auto-start-reverse"
          >
            <path d="M0 0 L8 4 L0 8 z" fill={color} />
          </marker>
        </defs>
      </svg>
      <BaseEdge
        path={edgePath}
        style={{
          stroke: color,
          strokeWidth: selected ? 2.5 : 1.5,
          strokeDasharray: isBeingRedrawn
            ? "2 3"
            : sourceNode.data.pathType === PATH_TYPE.AUTO
              ? "4 3"
              : undefined,
          markerEnd: `url(#${markerId})`,
        }}
      />
    </>
  );
};
