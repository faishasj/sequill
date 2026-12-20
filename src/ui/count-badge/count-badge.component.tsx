import React from "react";
import { Box } from "@mui/material";

export const CountBadge: React.FC<{ count: number }> = ({ count }) => (
  <Box
    component="span"
    sx={{
      display: "inline-block",
      px: "4px",
      border: 1,
      borderColor: "tokens.borderStrong",
      color: "text.secondary",
      fontWeight: 400,
      letterSpacing: 0,
      lineHeight: "14px",
    }}
  >
    {count}
  </Box>
);
