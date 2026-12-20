import React from "react";
import { FormHelperText, SxProps, Theme } from "@mui/material";

export const Hint: React.FC<{
  id?: string;
  error?: boolean;
  sx?: SxProps<Theme>;
  children: React.ReactNode;
}> = ({ id, error, sx, children }) => (
  <FormHelperText id={id} error={error} sx={{ m: 0, fontSize: "11px", lineHeight: 1.45, ...sx }}>
    {children}
  </FormHelperText>
);
