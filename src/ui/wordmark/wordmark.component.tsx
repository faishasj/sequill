import React from "react";

const GRID_WIDTH = 41;
const GRID_HEIGHT = 7;
export const WORDMARK_PIXELS =
  "M1 0h3v1h-3zM6 0h5v1h-5zM13 0h3v1h-3zM18 0h1v1h-1zM22 0h1v1h-1zM25 0h3v1h-3zM30 0h1v1h-1zM36 0h1v1h-1zM0 1h1v1h-1zM4 1h1v1h-1zM6 1h1v1h-1zM12 1h1v1h-1zM16 1h1v1h-1zM18 1h1v1h-1zM22 1h1v1h-1zM26 1h1v1h-1zM30 1h1v1h-1zM36 1h1v1h-1zM0 2h1v1h-1zM6 2h1v1h-1zM12 2h1v1h-1zM16 2h1v1h-1zM18 2h1v1h-1zM22 2h1v1h-1zM26 2h1v1h-1zM30 2h1v1h-1zM36 2h1v1h-1zM1 3h3v1h-3zM6 3h4v1h-4zM12 3h1v1h-1zM16 3h1v1h-1zM18 3h1v1h-1zM22 3h1v1h-1zM26 3h1v1h-1zM30 3h1v1h-1zM36 3h1v1h-1zM4 4h1v1h-1zM6 4h1v1h-1zM12 4h1v1h-1zM14 4h1v1h-1zM16 4h1v1h-1zM18 4h1v1h-1zM22 4h1v1h-1zM26 4h1v1h-1zM30 4h1v1h-1zM36 4h1v1h-1zM0 5h1v1h-1zM4 5h1v1h-1zM6 5h1v1h-1zM12 5h1v1h-1zM15 5h1v1h-1zM18 5h1v1h-1zM22 5h1v1h-1zM26 5h1v1h-1zM30 5h1v1h-1zM36 5h1v1h-1zM1 6h3v1h-3zM6 6h5v1h-5zM13 6h2v1h-2zM16 6h1v1h-1zM19 6h3v1h-3zM25 6h3v1h-3zM30 6h5v1h-5zM36 6h5v1h-5z";

/** Bitmap "SEQUILL" in `currentColor`. `scale` is CSS px per bitmap pixel; keep it an integer. */
export const Wordmark: React.FC<{ scale?: number }> = ({ scale = 2 }) => (
  <svg
    width={GRID_WIDTH * scale}
    height={GRID_HEIGHT * scale}
    viewBox={`0 0 ${GRID_WIDTH} ${GRID_HEIGHT}`}
    shapeRendering="crispEdges"
    role="img"
    aria-label="Sequill"
    style={{ display: "block" }}
  >
    <path fill="currentColor" d={WORDMARK_PIXELS} />
  </svg>
);
