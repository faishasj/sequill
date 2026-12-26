import React from "react";
import { Box, keyframes, SxProps, Theme } from "@mui/material";

const SIZES = {
  small: { blocks: 8, width: 4, height: 6, gap: 1, padding: 2, step: 0.14 },
  medium: { blocks: 24, width: 6, height: 6, gap: 2, padding: 2, step: 0.09 },
  large: { blocks: 24, width: 8, height: 12, gap: 2, padding: 3, step: 0.09 },
};

const MARCHING_BLOCKS = 3;

const march = (blocks: number) => keyframes`
  from { transform: translateX(-100%); }
  to { transform: translateX(${(blocks / MARCHING_BLOCKS) * 100}%); }
`;

export const LoadingBar: React.FC<{
  size?: keyof typeof SIZES;
  /** 0–1; absent when unknown. */
  value?: number;
  label?: string;
  fullWidth?: boolean;
  sx?: SxProps<Theme>;
}> = ({ size = "medium", value, label, fullWidth = false, sx }) => {
  const { blocks, width, height, gap, padding, step } = SIZES[size];
  const filled = value === undefined ? 0 : Math.round(Math.min(1, Math.max(0, value)) * blocks);
  const block = (key: number) => <Box component="span" key={key} sx={{ flex: 1, backgroundColor: "currentColor" }} />;

  return (
    <Box
      component="span"
      {...(label
        ? {
            role: "progressbar",
            "aria-label": label,
            ...(value !== undefined && { "aria-valuenow": Math.round(value * 100) }),
          }
        : { "aria-hidden": true })}
      sx={{
        display: fullWidth ? "flex" : "inline-flex",
        flexShrink: 0,
        p: `${padding}px`,
        border: "1px solid currentColor",
        ...sx,
      }}
    >
      <Box
        component="span"
        sx={{
          position: "relative",
          display: "flex",
          overflow: "hidden",
          height: `${height}px`,
          width: fullWidth ? "100%" : `${blocks * (width + gap) - gap}px`,
        }}
      >
        <Box
          component="span"
          sx={{
            position: "absolute",
            inset: 0,
            right: "auto",
            display: "flex",
            width: `calc((100% + ${gap}px) * ${(value === undefined ? MARCHING_BLOCKS : filled) / blocks})`,
            "& > *": { mr: `${gap}px` },
            ...(value === undefined && {
              willChange: "transform",
              animation: `${march(blocks)} ${(blocks + MARCHING_BLOCKS) * step}s steps(${blocks + MARCHING_BLOCKS}) infinite`,
            }),
          }}
        >
          {Array.from({ length: value === undefined ? MARCHING_BLOCKS : filled }, (_, i) => block(i))}
        </Box>
      </Box>
    </Box>
  );
};
