export interface PaneBounds {
  min: number;
  max: number;
  /** Pane grows as the pointer moves toward the start edge (right- or bottom-anchored panes). */
  invert?: boolean;
}

export const resizePane = (
  startSize: number,
  delta: number,
  { min, max, invert = false }: PaneBounds,
): number => Math.min(max, Math.max(min, startSize + (invert ? -delta : delta)));
