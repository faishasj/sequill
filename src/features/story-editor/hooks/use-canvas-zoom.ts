import { useMemo } from "react";
import { useReactFlow } from "@xyflow/react";

const prefersReducedMotion = () =>
  window.matchMedia("(prefers-reduced-motion: reduce)").matches;

export const ZOOM_PRESETS = [0.5, 0.75, 1, 1.25, 1.5, 2];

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
          padding: 0.2,
          maxZoom: 1,
          duration: prefersReducedMotion() ? 0 : 150,
        }),
    }),
    [reactFlow],
  );
};
