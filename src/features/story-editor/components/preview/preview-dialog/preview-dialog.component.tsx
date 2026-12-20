import React, { useCallback } from "react";
import { useTranslation } from "react-i18next";
import { Box } from "@mui/material";
import { selectLayout, selectSetLayout, useStore } from "@store";
import { PreviewPanel } from "../preview-panel/preview-panel.component";
import { RunControls } from "../run-controls";
import { PanelHeader } from "../../panel-header/panel-header.component";
import { TITLE_BAR_HEIGHT } from "../../../../../window-chrome";

/** Not an MUI Dialog: its modal would aria-hide the title bar, disabling Run. */
export const PreviewDialog: React.FC = () => {
  const { t } = useTranslation();
  const { runPoppedOut } = useStore(selectLayout);
  const setLayout = useStore(selectSetLayout);

  const handleDock = useCallback(
    () => setLayout({ runPoppedOut: false, panelOpen: true, panelTab: "run" }),
    [setLayout],
  );

  if (!runPoppedOut) return null;

  return (
    <Box
      component="section"
      aria-label={t("run.run")}
      onKeyDown={(e) => e.key === "Escape" && handleDock()}
      sx={{
        position: "fixed",
        top: `${TITLE_BAR_HEIGHT}px`,
        right: 0,
        bottom: 0,
        left: 0,
        zIndex: (theme) => theme.zIndex.modal,
        display: "flex",
        flexDirection: "column",
        backgroundColor: "background.default",
      }}
    >
      <PanelHeader title={t("run.run")}>
        <RunControls onDock={handleDock} />
      </PanelHeader>
      <Box sx={{ flex: 1, minHeight: 0 }}>
        <PreviewPanel />
      </Box>
    </Box>
  );
};
