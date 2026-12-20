import React from "react";
import { Box, Typography } from "@mui/material";

export const PanelHeader: React.FC<{
  title: React.ReactNode;
  active?: boolean;
  /** Section-label caps; turn off for user text such as node labels. */
  caps?: boolean;
  children?: React.ReactNode;
}> = ({ title, active = false, caps = true, children }) => (
  <Box
    sx={{
      height: "30px",
      flexShrink: 0,
      display: "flex",
      alignItems: "center",
      gap: "8px",
      pl: "12px",
      pr: "4px",
      borderBottom: "1px solid",
      borderColor: "divider",
      backgroundColor: active ? "primary.main" : "transparent",
      color: active ? "primary.contrastText" : "text.secondary",
    }}
  >
    <Typography
      variant="overline"
      component="h2"
      noWrap
      sx={{
        flex: 1,
        lineHeight: 1,
        color: "inherit",
        ...(caps ? {} : { textTransform: "none", letterSpacing: 0, fontSize: "12px" }),
      }}
    >
      {title}
    </Typography>
    {children}
  </Box>
);
