import { useMemo } from "react";
import { getNodesBounds, getViewportForBounds, ReactFlowState, useReactFlow } from "@xyflow/react";

const prefersReducedMotion = () =>
  window.matchMedia("(prefers-reduced-motion: reduce)").matches;

export const ZOOM_PRESETS = [0.1, 0.25, 0.5, 0.75, 1, 1.25, 1.5, 2];

const DEFAULT_MIN_ZOOM = 0.5;
const FIT_PADDING = 0.2;

export const selectCanvasMinZoom = ({ nodeLookup, nodeOrigin, width, height, transform }: ReactFlowState) => {
  const nodes = [...nodeLookup.values()].filter((n) => n.measured.width && n.measured.height);
  if (!nodes.length || !width || !height) return DEFAULT_MIN_ZOOM;
  const bounds = getNodesBounds(nodes, { nodeLookup, nodeOrigin });
  const fit = getViewportForBounds(bounds, width, height, 0, DEFAULT_MIN_ZOOM, FIT_PADDING);
  const [, , currentZoom] = transform;
  return Math.min(fit.zoom, currentZoom);
};

/** Zoom steps are instant; animations would lose repeated key presses. */
export const useCanvasZoom = () => {
  const reactFlow = useReactFlow();

  return useMemo(
    () => ({
      zoomIn: () => reactFlow.zoomIn(),
      zoomOut: () => reactFlow.zoomOut(),
      zoomTo: (level: number) =>
        reactFlow.zoomTo(level, { duration: prefersReducedMotion() ? 0 : 150 }),
      fit: () =>
        reactFlow.fitView({
          padding: FIT_PADDING,
          maxZoom: 1,
          duration: prefersReducedMotion() ? 0 : 150,
        }),
    }),
    [reactFlow],
  );
};
