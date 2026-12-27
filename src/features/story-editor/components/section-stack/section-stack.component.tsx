import React, { useEffect, useRef, useState } from "react";
import { Box } from "@mui/material";
import { ResizeHandle } from "@ui";

const MIN_PANE = 80;

export const SectionStack: React.FC<{
  listRef?: React.Ref<HTMLDivElement>;
  bottom: React.ReactNode;
  bottomLabel: string;
  bottomOpen: boolean;
  fraction: number;
  resizeLabel: string;
  onResize: (fraction: number) => void;
  children: React.ReactNode;
}> = ({ listRef, bottom, bottomLabel, bottomOpen, fraction, resizeLabel, onResize, children }) => {
  const bodyRef = useRef<HTMLDivElement>(null);
  const [bodyHeight, setBodyHeight] = useState(0);
  const max = Math.max(MIN_PANE, bodyHeight - MIN_PANE);

  useEffect(() => {
    const observer = new ResizeObserver(([entry]) => setBodyHeight(entry.contentRect.height));
    observer.observe(bodyRef.current);
    return () => observer.disconnect();
  }, []);

  return (
    <Box ref={bodyRef} sx={{ flex: 1, minHeight: 0, display: "flex", flexDirection: "column" }}>
      <Box ref={listRef} sx={{ flex: 1, minHeight: `${MIN_PANE}px`, overflowY: "auto", pb: "8px" }}>
        {children}
      </Box>
      {bottomOpen && (
        <ResizeHandle
          orientation="horizontal"
          label={resizeLabel}
          size={Math.min(fraction * bodyHeight, max)}
          onResize={(height) => {
            if (bodyHeight > 0) onResize(height / bodyHeight);
          }}
          min={MIN_PANE}
          max={max}
          invert
        />
      )}
      <Box
        component="section"
        aria-label={bottomLabel}
        sx={{
          flex: bottomOpen ? `0 1 ${fraction * 100}%` : "0 0 auto",
          minHeight: 0,
          display: "flex",
          flexDirection: "column",
          borderTop: bottomOpen ? 0 : "1px solid",
          borderColor: "divider",
        }}
      >
        {bottom}
      </Box>
    </Box>
  );
};
