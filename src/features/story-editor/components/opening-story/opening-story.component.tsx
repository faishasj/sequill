import { useTranslation } from "react-i18next";
import React from "react";
import { Box, Modal, Typography } from "@mui/material";
import { selectLayout, useStore } from "@store";
import { LoadingBar } from "@ui";
import { TITLE_BAR_HEIGHT } from "../../../../window-chrome";
import { ActivityBar, SIDEBAR_VIEWS } from "../activity-bar/activity-bar.component";
import { PanelHeader } from "../panel-header/panel-header.component";

export const OpeningStory: React.FC = () => {
  const { t } = useTranslation();
  const { openingTitle, sidebarView, sidebarWidth } = useStore(selectLayout);

  if (openingTitle === null) return null;

  return (
    <Modal open hideBackdrop disableScrollLock sx={{ top: `${TITLE_BAR_HEIGHT}px` }}>
      <Box
        role="dialog"
        aria-modal
        aria-labelledby="opening-story"
        aria-busy
        onKeyDown={(e) => e.stopPropagation()}
        sx={{
          height: "100%",
          display: "flex",
          flexDirection: "column",
          backgroundColor: "background.default",
          "&:focus-visible": { outline: "none" },
        }}
      >
        <Box sx={{ flex: 1, minHeight: 0, display: "flex" }}>
          <ActivityBar />
          {sidebarView && (
            <Box
              sx={{
                width: `${sidebarWidth}px`,
                flexShrink: 0,
                backgroundColor: "background.paper",
                borderRight: "1px solid",
                borderColor: "divider",
              }}
            >
              <PanelHeader title={SIDEBAR_VIEWS.find(({ view }) => view === sidebarView)?.label} />
            </Box>
          )}
          <Box
            sx={{
              flex: 1,
              minWidth: 0,
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              justifyContent: "center",
              gap: "14px",
              px: "24px",
              backgroundImage: "radial-gradient(var(--sq-grid-dot) 1px, transparent 1px)",
              backgroundSize: "16px 16px",
              "& > *": { backgroundColor: "background.default" },
            }}
          >
            <Typography id="opening-story" noWrap sx={{ maxWidth: "100%", px: "8px", fontSize: "13px" }}>
              {t("editor.opening", { title: openingTitle })}
            </Typography>
            <LoadingBar size="large" />
          </Box>
        </Box>
        <Box
          sx={{
            height: "24px",
            flexShrink: 0,
            borderTop: "1px solid",
            borderColor: "divider",
            backgroundColor: "tokens.chrome",
          }}
        />
      </Box>
    </Modal>
  );
};
