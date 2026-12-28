import { useTranslation } from "react-i18next";
import { Box, IconButton, Snackbar, SnackbarCloseReason } from "@mui/material";
import {
  CircleAlertSolidIcon,
  CircleCheckSolidIcon,
  CircleInfoSolidIcon,
  CloseIcon,
} from "../icons";
import { MODAL_TOP } from "../modal/modal.component";

export type SnackbarSeverity = "error" | "success" | "info";

const SEVERITY = {
  error: { Icon: CircleAlertSolidIcon, colour: "tokens.red", role: "alert" },
  success: { Icon: CircleCheckSolidIcon, colour: "tokens.green", role: "status" },
  info: { Icon: CircleInfoSolidIcon, colour: "tokens.accentText", role: "status" },
} as const;

export const AlertSnackbar: React.FC<{
  open: boolean;
  onClose: (event?: unknown, reason?: SnackbarCloseReason) => void;
  message: string;
  severity: SnackbarSeverity;
  autoHideDuration?: number | null;
}> = ({ open, onClose, message, severity, autoHideDuration = 5000 }) => {
  const { t } = useTranslation();
  const { Icon, colour, role } = SEVERITY[severity];
  const label = t(`ui.severity.${severity}`);
  return (
    <Snackbar
      anchorOrigin={{ vertical: "top", horizontal: "center" }}
      open={open}
      autoHideDuration={autoHideDuration}
      onClose={onClose}
      // MUI sets its own `top` from the `sm` breakpoint up, so the offset is repeated there.
      sx={(theme) => ({
        top: `${MODAL_TOP}px`,
        [theme.breakpoints.up("sm")]: { top: `${MODAL_TOP}px` },
      })}
    >
      <Box
        role={role}
        sx={{
          display: "flex",
          alignItems: "flex-start",
          gap: "10px",
          minHeight: "32px",
          maxWidth: "min(560px, calc(100vw - 32px))",
          boxSizing: "border-box",
          pl: "7px",
          pr: "4px",
          border: "1px solid",
          borderColor: colour,
          backgroundColor: "background.paper",
          color: "text.primary",
          fontSize: "12px",
        }}
      >
        <Icon titleAccess={label} sx={{ fontSize: "18px", mt: "6px", flexShrink: 0, color: colour }} />
        <Box component="span" sx={{ py: "6px", lineHeight: 1.5 }}>
          {message}
        </Box>
        <IconButton
          aria-label={t("ui.dismiss")}
          onClick={() => onClose()}
          sx={{ width: "24px", height: "24px", p: 0, mt: "3px", flexShrink: 0, color: "text.secondary" }}
        >
          <CloseIcon sx={{ fontSize: "12px" }} />
        </IconButton>
      </Box>
    </Snackbar>
  );
};
