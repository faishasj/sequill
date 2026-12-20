import React, { useCallback, useRef } from "react";
import { Box } from "@mui/material";
import { PaneBounds, resizePane } from "@utils";

const KEYBOARD_STEP = 16;

export interface ResizeHandleProps extends PaneBounds {
  /** `vertical` sits between side-by-side panes; `horizontal` between stacked panes. */
  orientation: "vertical" | "horizontal";
  size: number;
  onResize: (size: number) => void;
  label: string;
}

export const ResizeHandle: React.FC<ResizeHandleProps> = ({
  orientation,
  size,
  onResize,
  label,
  min,
  max,
  invert,
}) => {
  const drag = useRef<{ start: number; startSize: number } | null>(null);
  const axis = orientation === "vertical" ? "clientX" : "clientY";

  const handlePointerDown = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      e.currentTarget.setPointerCapture(e.pointerId);
      drag.current = { start: e[axis], startSize: size };
    },
    [axis, size],
  );

  const handlePointerMove = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      if (!drag.current) return;
      onResize(
        resizePane(drag.current.startSize, e[axis] - drag.current.start, {
          min,
          max,
          invert,
        }),
      );
    },
    [axis, onResize, min, max, invert],
  );

  const handlePointerUp = useCallback(() => {
    drag.current = null;
  }, []);

  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent<HTMLDivElement>) => {
      const back = orientation === "vertical" ? "ArrowLeft" : "ArrowUp";
      const forward = orientation === "vertical" ? "ArrowRight" : "ArrowDown";
      if (e.key !== back && e.key !== forward) return;
      e.preventDefault();
      onResize(
        resizePane(size, e.key === forward ? KEYBOARD_STEP : -KEYBOARD_STEP, {
          min,
          max,
          invert,
        }),
      );
    },
    [orientation, size, onResize, min, max, invert],
  );

  const vertical = orientation === "vertical";

  return (
    <Box
      role="separator"
      aria-label={label}
      aria-orientation={vertical ? "vertical" : "horizontal"}
      aria-valuenow={Math.round(size)}
      aria-valuemin={min}
      aria-valuemax={max}
      tabIndex={0}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onKeyDown={handleKeyDown}
      sx={{
        flexShrink: 0,
        position: "relative",
        zIndex: 5,
        ...(vertical
          ? { width: "1px", cursor: "ew-resize", mx: "-2px", px: "2px" }
          : { height: "1px", cursor: "ns-resize", my: "-2px", py: "2px" }),
        backgroundClip: "content-box",
        backgroundColor: "divider",
        "&:hover, &:focus-visible, &:active": { backgroundColor: "primary.light" },
        "&:focus-visible": { outline: "none" },
      }}
    />
  );
};
