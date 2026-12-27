import React from "react";
import { Box, ButtonBase, SxProps, Theme, Typography } from "@mui/material";
import { ContextMenuPosition, rowMenuProps } from "../context-menu/context-menu.component";
import { CountBadge } from "../count-badge/count-badge.component";

const stripSx: SxProps<Theme> = {
  height: "26px",
  flexShrink: 0,
  display: "flex",
  alignItems: "center",
  gap: "6px",
  backgroundColor: "tokens.raised",
  borderBottom: "1px solid",
  borderColor: "divider",
  color: "text.primary",
};

export const Section: React.FC<{
  title: string;
  titleId?: string;
  count?: number;
  open?: boolean;
  onToggle?: () => void;
  actions?: React.ReactNode;
  onMenu?: (position: ContextMenuPosition) => void;
  gutter?: number;
  bodySx?: SxProps<Theme>;
  children?: React.ReactNode;
}> = ({ title, titleId, count, open = true, onToggle, actions, onMenu, gutter = 12, bodySx, children }) => {
  const heading = (
    <>
      {onToggle && (
        <Typography variant="overline" component="span" aria-hidden sx={{ lineHeight: 1 }}>
          {open ? "▾" : "▸"}
        </Typography>
      )}
      <Typography variant="overline" component="span" noWrap sx={{ minWidth: 0, lineHeight: 1 }}>
        {title}
      </Typography>
      {count !== undefined && (
        <Typography variant="overline" component="span" sx={{ ml: "2px", flexShrink: 0, lineHeight: 1 }}>
          <CountBadge count={count} />
        </Typography>
      )}
    </>
  );
  return (
    <Box
      component="section"
      aria-labelledby={titleId}
      sx={{ "&:not(:first-of-type)": { borderTop: "1px solid", borderColor: "divider" } }}
    >
      <Box
        {...(onMenu && rowMenuProps(onMenu))}
        sx={{ ...stripSx, pr: actions ? "4px" : `${gutter}px`, pl: onToggle ? 0 : `${gutter}px` } as SxProps<Theme>}
      >
        <Box component="h3" id={titleId} sx={{ m: 0, flex: 1, minWidth: 0, display: "flex", height: "100%" }}>
          {onToggle ? (
            <ButtonBase
              onClick={onToggle}
              aria-expanded={open}
              sx={{ flex: 1, minWidth: 0, height: "100%", px: `${gutter}px`, gap: "6px", justifyContent: "flex-start" }}
            >
              {heading}
            </ButtonBase>
          ) : (
            <Box component="span" sx={{ display: "flex", alignItems: "center", gap: "6px", minWidth: 0 }}>
              {heading}
            </Box>
          )}
        </Box>
        {actions}
      </Box>
      {open && children !== undefined && (
        <Box sx={{ display: "flex", flexDirection: "column", gap: "12px", p: `12px ${gutter}px 16px`, ...bodySx } as SxProps<Theme>}>
          {children}
        </Box>
      )}
    </Box>
  );
};
