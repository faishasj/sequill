import React from "react";
import { Box } from "@mui/material";
import { SidebarView } from "@store";
import { Assets } from "../assets";
import { Explorer } from "../explorer/explorer.component";
import { SettingsTab } from "../tabs/settings-tab/settings-tab.component";
import { ExportTab } from "../tabs/export-tab/export-tab.component";
import { PanelHeader } from "../panel-header/panel-header.component";
import { SIDEBAR_VIEWS } from "../activity-bar/activity-bar.component";

const VIEWS: Record<SidebarView, React.FC> = {
  explorer: Explorer,
  assets: Assets,
  settings: SettingsTab,
  export: ExportTab,
};

export const Sidebar: React.FC<{ view: SidebarView; width: number }> = ({
  view,
  width,
}) => {
  const View = VIEWS[view];
  const label = SIDEBAR_VIEWS.find((v) => v.view === view)?.label ?? view;

  return (
    <Box
      component="aside"
      aria-label={label}
      sx={{
        width: `${width}px`,
        flexShrink: 0,
        display: "flex",
        flexDirection: "column",
        minHeight: 0,
        backgroundColor: "background.paper",
      }}
    >
      <PanelHeader title={label} />
      <Box
        sx={{
          flex: 1,
          minHeight: 0,
          display: "flex",
          flexDirection: "column",
          overflowY: view === "explorer" || view === "assets" ? "hidden" : "auto",
        }}
      >
        <View />
      </Box>
    </Box>
  );
};
