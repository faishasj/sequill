import React from "react";
import { ButtonBase, Tooltip } from "@mui/material";

export interface StripToggleProps {
  pressed: boolean;
  title: string;
  onClick: () => void;
  "aria-label"?: string;
  children: React.ReactNode;
}

export const StripToggle: React.FC<StripToggleProps> = ({
  pressed,
  title,
  onClick,
  "aria-label": ariaLabel,
  children,
}) => (
  <Tooltip title={title}>
    <ButtonBase
      aria-pressed={pressed}
      aria-label={ariaLabel}
      onClick={onClick}
      sx={{
        height: "22px",
        px: "8px",
        gap: "6px",
        border: 1,
        borderColor: pressed ? "tokens.borderStrong" : "divider",
        backgroundColor: pressed ? "background.paper" : "transparent",
        color: pressed ? "text.primary" : "text.secondary",
        fontSize: "11px",
        "&:hover": { backgroundColor: "tokens.hover" },
      }}
    >
      {children}
    </ButtonBase>
  </Tooltip>
);
