import React, { useId } from "react";
import { Box, Button, Typography } from "@mui/material";
import { useTranslation } from "react-i18next";
import { Hint, Modal, ModalFooter } from "@ui";
import type { CrashNotice as Notice } from "../../../../crash-reports";

export interface CrashNoticeProps {
  notice: Notice | null;
  onClose: () => void;
}

export const CrashNotice: React.FC<CrashNoticeProps> = ({ notice, onClose }) => {
  const { t } = useTranslation();
  const contentId = useId();
  const lastError = notice?.errors[notice.errors.length - 1];
  const kind = notice?.kind ?? "quit";

  const handleReport = () => {
    window.menuAPI.reportProblem(kind);
    onClose();
  };

  return (
    <Modal
      open={!!notice}
      onClose={onClose}
      title={kind === "window" ? t("crash.windowTitle") : t("crash.quitTitle")}
      describedBy={contentId}
      width={440}
    >
      <Box id={contentId} sx={{ p: "14px 12px", display: "flex", flexDirection: "column", gap: "10px" }}>
        <Typography sx={{ fontSize: "12px", lineHeight: 1.5 }}>
          {kind === "window" ? t("crash.windowBody") : t("crash.quitBody")}
        </Typography>
        {lastError && (
          <Box
            component="pre"
            aria-label={t("crash.lastError")}
            sx={{
              m: 0,
              p: "6px 8px",
              maxHeight: "96px",
              overflow: "auto",
              whiteSpace: "pre-wrap",
              wordBreak: "break-word",
              fontSize: "12px",
              color: "text.secondary",
              backgroundColor: "tokens.raised",
              border: "1px solid",
              borderColor: "divider",
            }}
          >
            {lastError.message}
          </Box>
        )}
        <Hint>{t("crash.privacy")}</Hint>
      </Box>
      <ModalFooter>
        <Button size="small" onClick={() => window.menuAPI.showCrashReports()}>
          {t("crash.showReports")}
        </Button>
        <Button size="small" onClick={onClose}>
          {t("crash.close")}
        </Button>
        <Button size="small" variant="contained" disableElevation autoFocus onClick={handleReport}>
          {t("crash.report")}
        </Button>
      </ModalFooter>
    </Modal>
  );
};
