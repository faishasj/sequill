import React from "react";
import { Box, SxProps, Theme, Typography } from "@mui/material";

export const FieldLabel: React.FC<{
  htmlFor?: string;
  id?: string;
  children: React.ReactNode;
}> = ({ htmlFor, id, children }) => (
  <Typography
    component={htmlFor ? "label" : "span"}
    htmlFor={htmlFor}
    id={id}
    sx={{ fontSize: "12px", lineHeight: 1.4, color: "text.primary" }}
  >
    {children}
  </Typography>
);

export const LabelledField: React.FC<{
  label: string;
  htmlFor?: string;
  labelId?: string;
  sx?: SxProps<Theme>;
  children: React.ReactNode;
}> = ({ label, htmlFor, labelId, sx, children }) => (
  <Box sx={{ display: "flex", flexDirection: "column", gap: "6px", ...sx }}>
    <FieldLabel htmlFor={htmlFor} id={labelId}>
      {label}
    </FieldLabel>
    {children}
  </Box>
);

export const FieldRow: React.FC<{
  label: React.ReactNode;
  htmlFor?: string;
  labelId?: string;
  /** The label column's width, shared by every row of a section. */
  labelWidth: number;
  below?: React.ReactNode;
  children: React.ReactNode;
}> = ({ label, htmlFor, labelId, labelWidth, below, children }) => (
  <Box sx={{ display: "flex", alignItems: "flex-start", gap: "10px" }}>
    <Box sx={{ width: labelWidth, flexShrink: 0, minHeight: "30px", display: "flex", alignItems: "center", "& > *": { minWidth: 0 } }}>
      <FieldLabel htmlFor={htmlFor} id={labelId}>
        {label}
      </FieldLabel>
    </Box>
    <Box sx={{ flex: 1, minWidth: 0, display: "flex", flexDirection: "column", gap: "4px" }}>
      <Box sx={{ minHeight: "30px", display: "flex", alignItems: "center" }}>{children}</Box>
      {below}
    </Box>
  </Box>
);
