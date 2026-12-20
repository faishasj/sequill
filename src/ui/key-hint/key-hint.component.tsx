import React from "react";
import { Box } from "@mui/material";

/** A key and what it does, as `[keys, action]`: `["esc", "cancel"]`. */
export type KeyHintSpec = [keys: string, action: string];

export interface KeycapProps {
  children: React.ReactNode;
  /**
   * `inherit` draws the cap in the text colour around it, with no fill, for a key shown on a
   * filled surface such as a contained button.
   */
  tone?: "raised" | "inherit";
}

export const Keycap: React.FC<KeycapProps> = ({ children, tone = "raised" }) => (
  <Box
    component="kbd"
    sx={{
      boxSizing: "border-box",
      minWidth: "16px",
      height: "16px",
      display: "inline-flex",
      alignItems: "center",
      justifyContent: "center",
      px: "4px",
      border: 1,
      borderColor: tone === "raised" ? "tokens.borderStrong" : "currentColor",
      backgroundColor: tone === "raised" ? "tokens.raised" : "transparent",
      color: tone === "raised" ? "text.primary" : "inherit",
      fontFamily: "inherit",
      fontSize: "inherit",
      fontWeight: 500,
      lineHeight: 1,
    }}
  >
    {children}
  </Box>
);

export const KeyHint: React.FC<{ keys: string; action: string }> = ({ keys, action }) => (
  <Box component="span" sx={{ display: "inline-flex", alignItems: "center", gap: "6px" }}>
    <Keycap>{keys}</Keycap>
    <Box component="span" sx={{ color: "text.secondary" }}>
      {action}
    </Box>
  </Box>
);
