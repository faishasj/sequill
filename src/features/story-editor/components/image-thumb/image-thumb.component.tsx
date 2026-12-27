import React from "react";
import { Box, SxProps, Theme } from "@mui/material";

export const ImageThumb: React.FC<{
  data: string;
  alt?: string;
  onLoad?: React.ReactEventHandler<HTMLImageElement>;
  sx?: SxProps<Theme>;
}> = ({ data, alt = "", onLoad, sx }) => (
  <Box
    sx={[
      {
        width: "100%",
        boxSizing: "border-box",
        aspectRatio: "2 / 1",
        border: "1px solid",
        borderColor: "divider",
        backgroundColor: "tokens.input",
        overflow: "hidden",
      },
      ...(Array.isArray(sx) ? sx : [sx]),
    ]}
  >
    <img
      src={data}
      alt={alt}
      decoding="async"
      draggable={false}
      onLoad={onLoad}
      style={{ display: "block", width: "100%", height: "100%", objectFit: "contain" }}
    />
  </Box>
);
