import { useTranslation } from "react-i18next";
import { t as translate } from "@i18n";
import React from "react";
import { Box, ButtonBase, SvgIconProps, Tooltip } from "@mui/material";
import {
  selectLayout,
  selectToggleSidebarView,
  SidebarView,
  useStore,
} from "@store";
import { AssetsIcon, DownloadIcon, SettingsIcon, SitemapIcon } from "@ui";
import { formatShortcut, isMacPlatform } from "@utils";
import { CommandId, commandSpec } from "@features/commands/command-specs";

export const SIDEBAR_VIEWS: {
  view: SidebarView;
  label: string;
  Icon: React.FC<SvgIconProps>;
  command: CommandId;
}[] = [
  {
    view: "explorer",
    get label() {
      return translate("editor.views.explorer");
    },
    Icon: SitemapIcon,
    command: "view.explorer",
  },
  {
    view: "assets",
    get label() {
      return translate("editor.views.assets");
    },
    Icon: AssetsIcon,
    command: "view.assets",
  },
  {
    view: "settings",
    get label() {
      return translate("editor.views.settings");
    },
    Icon: SettingsIcon,
    command: "view.settings",
  },
  {
    view: "export",
    get label() {
      return translate("editor.views.export");
    },
    Icon: DownloadIcon,
    command: "view.export",
  },
];

const tooltip = (label: string, command: CommandId) => {
  const shortcut = commandSpec(command).shortcuts?.[0];
  return shortcut ? `${label}  ${formatShortcut(shortcut, isMacPlatform(navigator.platform))}` : label;
};

export const ActivityBar: React.FC = () => {
  const { t } = useTranslation();
  const { sidebarView } = useStore(selectLayout);
  const toggleSidebarView = useStore(selectToggleSidebarView);

  const button = ({ view, label, Icon, command }: (typeof SIDEBAR_VIEWS)[number]) => {
    const active = sidebarView === view;
    return (
      <Tooltip key={view} title={tooltip(label, command)} placement="right">
        <ButtonBase
          aria-label={label}
          aria-pressed={active}
          onClick={() => toggleSidebarView(view)}
          sx={{
            width: "44px",
            height: "40px",
            borderLeft: "2px solid",
            borderColor: active ? "primary.light" : "transparent",
            color: active ? "text.primary" : "text.secondary",
            "&:hover": { color: "text.primary" },
          }}
        >
          <Icon />
        </ButtonBase>
      </Tooltip>
    );
  };

  return (
    <Box
      component="nav"
      aria-label={t("editor.activity")}
      sx={{
        width: "44px",
        flexShrink: 0,
        display: "flex",
        flexDirection: "column",
        pt: "4px",
        backgroundColor: "tokens.chrome",
        borderRight: "1px solid",
        borderColor: "divider",
      }}
    >
      {SIDEBAR_VIEWS.map(button)}
    </Box>
  );
};
