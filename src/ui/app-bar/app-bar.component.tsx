import React, { useCallback, useState } from "react";
import {
  AppBar as MuiAppBar,
  AppBarProps,
  Box,
  Button,
  IconButton,
  Link,
  Typography,
} from "@mui/material";
import { styled } from "@mui/material/styles";
import { useMatch, useNavigate } from "react-router";
import { useTranslation } from "react-i18next";
import { selectStory } from "@features/story-editor/store/selectors";
import { selectRequestRun, useStore } from "@store";
import { MenuIcon, PlayIcon } from "../icons";
import { Wordmark } from "../wordmark/wordmark.component";
import { TITLE_BAR_HEIGHT } from "../../window-chrome";
import { formatShortcut, isMacPlatform } from "@utils";
import { COMMAND_SPECS } from "@features/commands/command-specs";
import { IS_WEB } from "../../platform";
import { AppMenu } from "../app-menu";
import "./app-bar.component.css";

const StyledAppBar = styled(MuiAppBar)<AppBarProps>(({ theme }) => ({
  display: "flex",
  flexDirection: "row",
  alignItems: "center",
  gap: "12px",
  height: `${TITLE_BAR_HEIGHT}px`,
  // Insets reserve space for the native window controls (Window Controls Overlay).
  paddingLeft: "calc(env(titlebar-area-x, 0px) + 12px)",
  paddingRight:
    "calc(100vw - env(titlebar-area-x, 0px) - env(titlebar-area-width, 100vw) + 8px)",
  zIndex: theme.zIndex.drawer + 1,
  backgroundColor: theme.palette.tokens.chrome,
  color: theme.palette.text.primary,
  borderBottom: `1px solid ${theme.palette.divider}`,
}));

const RUN_SHORTCUT = COMMAND_SPECS["run.start"].shortcuts[0];

/** The web always uses an in-page menu; macOS desktop uses its native menu bar. */
const IS_MAC = isMacPlatform(navigator.platform);
const HAS_MENU_BUTTON = IS_WEB || !IS_MAC;

const showAppMenu = (event: React.MouseEvent<HTMLElement>) => {
  const { left, bottom } = event.currentTarget.getBoundingClientRect();
  window.menuAPI.showAppMenu(left, bottom);
};

/** Preserve focus so native Edit menu actions target the canvas or active field. */
const keepFocus = (event: React.MouseEvent) => event.preventDefault();

/** A click the browser should handle itself, such as one that opens the link in a new tab. */
const isNewTabClick = (event: React.MouseEvent) =>
  event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey;

export const AppBar = () => {
  const { t } = useTranslation();
  const match = useMatch("/edit/:storyId");
  const storyId = match?.params?.storyId;
  const story = useStore(selectStory);
  const openingTitle = useStore((state) => state.layout.openingTitle);
  const requestRun = useStore(selectRequestRun);
  const [webMenuAnchor, setWebMenuAnchor] = useState<HTMLElement | null>(null);
  const navigate = useNavigate();

  // Replace the history entry so Back cannot reopen the departed editor while recovery is offered.
  const goHome = useCallback(
    (event: React.MouseEvent) => {
      if (isNewTabClick(event)) return;
      event.preventDefault();
      navigate("/", { replace: true });
    },
    [navigate],
  );

  return (
    <StyledAppBar className="app-bar-drag" elevation={0}>
      {HAS_MENU_BUTTON && (
        <IconButton
          className="app-bar-no-drag"
          aria-label={t("ui.appMenu")}
          title={t("ui.appMenu")}
          aria-haspopup="menu"
          onMouseDown={keepFocus}
          aria-expanded={!!webMenuAnchor}
          onClick={IS_WEB ? (e) => setWebMenuAnchor(e.currentTarget) : showAppMenu}
          sx={{ ml: "-6px", p: "4px" }}
        >
          <MenuIcon fontSize="small" />
        </IconButton>
      )}
      <Link
        href="#/"
        onClick={goHome}
        color="inherit"
        aria-label={t("ui.home")}
        className="app-bar-no-drag"
        sx={{ display: "flex" }}
      >
        <Wordmark scale={2} />
      </Link>
      {(storyId || openingTitle !== null) && (
        <>
          <Typography aria-hidden color="text.secondary">
            ▸
          </Typography>
          <Typography noWrap sx={{ fontWeight: 500, fontSize: "13px" }}>
            {(openingTitle ?? story?.title) || t("ui.untitledStory")}
          </Typography>
        </>
      )}
      <Box sx={{ flex: 1 }} />
      {storyId && openingTitle === null && (
        <Button
          className="app-bar-no-drag"
          variant="contained"
          size="small"
          startIcon={<PlayIcon sx={{ fontSize: "12px !important" }} />}
          onClick={requestRun}
          sx={{ height: "26px", px: "10px", fontWeight: 600, gap: "8px" }}
        >
          {t("ui.run")}
          <Box
            component="kbd"
            sx={{ fontFamily: "inherit", fontSize: "11px", px: "4px", border: "1px solid currentColor" }}
          >
            {formatShortcut(RUN_SHORTCUT, IS_MAC)}
          </Box>
        </Button>
      )}
      {IS_WEB && <AppMenu anchorEl={webMenuAnchor} onClose={() => setWebMenuAnchor(null)} />}
    </StyledAppBar>
  );
};
