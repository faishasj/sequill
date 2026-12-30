import React from "react";
import { Box } from "@mui/material";
import { SeverityIcon } from "../severity-icon";
import { Hint } from "./hint.component";

export const WarningHint: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <Box sx={{ display: "flex", gap: "6px" }}>
    <SeverityIcon severity="warning" sx={{ mt: "2px" }} />
    <Hint>{children}</Hint>
  </Box>
);
