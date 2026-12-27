import {
  useStore as useFlowStore,
  useConnection,
  BaseEdge,
  EdgeProps,
} from "@xyflow/react";
import { useTheme } from "@mui/material";
import { Node, Path, PATH_TYPE } from "@models";
import { pathHandleId } from "@utils";
import { selectAnyPathSelected, selectPathRoute } from "@features/story-editor/store";

export const GraphPath: React.FC<EdgeProps<Path>> = ({
  id,
  source,
  target,
  selected,
}) => {
  const theme = useTheme();
  const t = theme.palette.tokens;
  const route = useFlowStore(selectPathRoute(id));
  const pathSelected = useFlowStore(selectAnyPathSelected);
  const isEndSelected = useFlowStore(
    (s) => !!s.nodeLookup.get(source)?.selected || !!s.nodeLookup.get(target)?.selected,
  );
  const isAuto = useFlowStore(
    (s) => (s.nodeLookup.get(source)?.data as Node["data"] | undefined)?.pathType === PATH_TYPE.AUTO,
  );
  const isBeingRedrawn = useConnection(
    (c) => c.inProgress && c.fromHandle?.id === pathHandleId(id),
  );

  if (route === null) return null;

  const highlighted = selected || (!pathSelected && isEndSelected);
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
        path={route}
        style={{
          stroke: color,
          strokeWidth: selected ? 2.5 : 1.5,
          strokeDasharray: isBeingRedrawn
            ? "2 3"
            : isAuto
              ? "4 3"
              : undefined,
          markerEnd: `url(#${markerId})`,
        }}
      />
    </>
  );
};
