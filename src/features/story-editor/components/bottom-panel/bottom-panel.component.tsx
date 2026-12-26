import { Trans, useTranslation } from "react-i18next";
import React, { useCallback } from "react";
import {
  Box,
  IconButton,
  Link,
  Tab,
  Tabs,
  Tooltip,
  Typography,
} from "@mui/material";
import { PanelTab, selectLayout, selectSetLayout, useStore } from "@store";
import { CloseIcon, CountBadge, MnemonicLabel } from "@ui";
import { PreviewPanel, RunControls } from "../preview";
import { ProblemFilters, ProblemsPanel } from "../problems";
import { mnemonicOf } from "@features/commands/command-specs";
import { selectProblemCounts } from "@features/story-editor/store";

export const BottomPanel: React.FC<{ height: number }> = ({ height }) => {
  const { t } = useTranslation();
  const { panelTab, runPoppedOut } = useStore(selectLayout);
  const setLayout = useStore(selectSetLayout);
  const { errors, warnings } = useStore(selectProblemCounts);

  const showRunControls = panelTab === "run" && !runPoppedOut;

  const handlePopOut = useCallback(
    () => setLayout({ runPoppedOut: true, panelOpen: false }),
    [setLayout],
  );

  return (
    <Box
      component="section"
      aria-label={t("editor.panel")}
      sx={{
        height: `${height}px`,
        flexShrink: 0,
        display: "flex",
        flexDirection: "column",
        minHeight: 0,
        backgroundColor: "background.paper",
      }}
    >
      <Box
        sx={{
          display: "flex",
          alignItems: "center",
          borderBottom: "1px solid",
          borderColor: "divider",
          backgroundColor: "tokens.raised",
        }}
      >
        <Tabs
          value={panelTab}
          onChange={(_, value: PanelTab) => setLayout({ panelTab: value })}
          sx={{ flex: showRunControls ? "0 1 auto" : 1, borderBottom: 0 }}
        >
          <Tab label={<MnemonicLabel label={t("editor.run")} letter={mnemonicOf("panel.run")} />} value="run" />
          <Tab
            label={
              <span>
                <MnemonicLabel label={t("editor.problems")} letter={mnemonicOf("panel.problems")} />
                {errors + warnings > 0 && (
                  <Box component="span" sx={{ ml: "8px" }}>
                    <CountBadge count={errors + warnings} />
                  </Box>
                )}
              </span>
            }
            value="problems"
          />
        </Tabs>
        {panelTab === "problems" && <ProblemFilters />}
        {showRunControls && <RunControls onPopOut={handlePopOut} />}
        <Tooltip title={t("editor.hidePanel")}>
          <IconButton
            aria-label={t("editor.hidePanel")}
            onClick={() => setLayout({ panelOpen: false })}
            sx={{ width: "28px", height: "26px", p: 0, mr: "4px", color: "text.secondary" }}
          >
            <CloseIcon sx={{ fontSize: "18px" }} />
          </IconButton>
        </Tooltip>
      </Box>
      <Box sx={{ flex: 1, minHeight: 0 }}>
        {panelTab === "run" ? (
          runPoppedOut ? (
            <Typography variant="body2" color="text.secondary" sx={{ p: "12px 16px" }}>
              <Trans
                i18nKey="editor.runPoppedOut"
                components={{
                  dock: <Link component="button" onClick={() => setLayout({ runPoppedOut: false })} />,
                }}
              />
            </Typography>
          ) : (
            <PreviewPanel />
          )
        ) : (
          <ProblemsPanel />
        )}
      </Box>
    </Box>
  );
};
