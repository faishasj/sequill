import React, { useId } from "react";
import { Box, Dialog, Typography } from "@mui/material";
import { KeyHint, KeyHintSpec } from "../key-hint";

export interface ModalProps {
  open: boolean;
  onClose: () => void;
  /** Title strip text; omit when the first row is an input that names the dialog (the palette). */
  title?: string;
  ariaLabel?: string;
  describedBy?: string;
  /** Panel width in px; capped to the window less a 16px gutter. */
  width?: number;
  children: React.ReactNode;
}

export const MODAL_TOP = 72;

export const Modal: React.FC<ModalProps> = ({
  open,
  onClose,
  title,
  ariaLabel,
  describedBy,
  width = 400,
  children,
}) => {
  const titleId = useId();
  return (
    <Dialog
      open={open}
      onClose={onClose}
      maxWidth={false}
      aria-labelledby={title ? titleId : undefined}
      aria-label={title ? undefined : ariaLabel}
      aria-describedby={describedBy}
      PaperProps={{
        sx: {
          width: `${width}px`,
          maxWidth: "calc(100vw - 32px)",
          mt: `${MODAL_TOP}px`,
          alignSelf: "flex-start",
          backgroundColor: "background.paper",
        },
      }}
    >
      {title && (
        <Box
          sx={{
            height: "30px",
            flexShrink: 0,
            display: "flex",
            alignItems: "center",
            px: "12px",
            borderBottom: "1px solid",
            borderColor: "divider",
            backgroundColor: "tokens.raised",
          }}
        >
          <Typography
            id={titleId}
            variant="overline"
            component="h2"
            noWrap
            sx={{ lineHeight: 1, color: "text.secondary" }}
          >
            {title}
          </Typography>
        </Box>
      )}
      {children}
    </Dialog>
  );
};

export const ModalFooter: React.FC<{ hints?: KeyHintSpec[]; children?: React.ReactNode }> = ({
  hints = [],
  children,
}) => (
  <Box
    sx={{
      display: "flex",
      alignItems: "center",
      gap: "16px",
      minHeight: "28px",
      px: "12px",
      py: children ? "8px" : 0,
      borderTop: "1px solid",
      borderColor: "divider",
      color: "text.secondary",
      fontSize: "11px",
    }}
  >
    {hints.map(([keys, action]) => (
      <KeyHint key={action} keys={keys} action={action} />
    ))}
    {children && <Box sx={{ ml: "auto", display: "flex", gap: "8px" }}>{children}</Box>}
  </Box>
);
