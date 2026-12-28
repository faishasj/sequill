import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Box, Divider, Menu, MenuItem } from "@mui/material";
import { useTranslation } from "react-i18next";
import { AppMenuItem, getAppMenu } from "../../app-menu";
import { fireMenuAction, hasMenuListener, MenuAction, undoLabels } from "../../web/menu-events";
import { selectUserData, useStore } from "@store";
import { formatShortcut, isMacPlatform, storyTitle } from "@utils";
import { ChevronRightIcon } from "../icons";

const MAC = isMacPlatform(navigator.platform);
const SUBMENU_KEY = "submenu";
const SUBMENU_HOVER_MS = 200;

type ActionItem = Extract<AppMenuItem, { type: "action" }>;

interface Submenu {
  anchor: HTMLElement;
  items: AppMenuItem[];
  byHover: boolean;
}

export interface AppMenuProps {
  anchorEl: HTMLElement | null;
  onClose: () => void;
}

/** Use shared menu definitions; disable actions without listeners. */
export const AppMenu: React.FC<AppMenuProps> = ({ anchorEl, onClose }) => {
  const { t } = useTranslation();
  const { recentFiles } = useStore(selectUserData);
  const groups = useMemo(
    () =>
      getAppMenu("web", {
        recentStories: recentFiles.map((file) => ({ filePath: file.filePath, title: storyTitle(file) })),
      }),
    [recentFiles],
  );
  const [submenu, setSubmenu] = useState<Submenu | null>(null);
  const hoverTimer = useRef<ReturnType<typeof setTimeout>>();

  const cancelHover = useCallback(() => clearTimeout(hoverTimer.current), []);

  const showSubmenu = useCallback(
    (next: Submenu | null) => {
      cancelHover();
      setSubmenu((current) => (current && current.items === next?.items ? current : next));
    },
    [cancelHover],
  );

  const showSubmenuOnHover = useCallback(
    (next: Submenu | null) => {
      cancelHover();
      if (!anchorEl) return;
      hoverTimer.current = setTimeout(() => {
        next?.anchor.focus();
        showSubmenu(next);
      }, SUBMENU_HOVER_MS);
    },
    [anchorEl, cancelHover, showSubmenu],
  );

  const closeAll = useCallback(() => {
    showSubmenu(null);
    onClose();
  }, [showSubmenu, onClose]);

  const run = useCallback(
    (item: ActionItem) => {
      closeAll();
      if (item.action === "docs") window.menuAPI.openDocs("home");
      else fireMenuAction(item.action as MenuAction, ...(item.value ? [item.value] : []));
    },
    [closeAll],
  );

  const labelOf = useCallback(
    (item: ActionItem) => {
      if (item.action === "undo") return undoLabels.undo ? t("menu.undoAction", { action: undoLabels.undo }) : t("menu.undo");
      if (item.action === "redo") return undoLabels.redo ? t("menu.redoAction", { action: undoLabels.redo }) : t("menu.redo");
      return item.text ?? t(item.label);
    },
    [t],
  );

  const isEnabled = (item: ActionItem) => {
    if (item.action === "docs") return true;
    if (item.action === "undo" && !undoLabels.undo) return false;
    if (item.action === "redo" && !undoLabels.redo) return false;
    return hasMenuListener(item.action as MenuAction);
  };

  useEffect(() => cancelHover, [cancelHover]);

  const renderItems = (items: AppMenuItem[], key: string) =>
    items.map((item, index) => {
      const id = `${key}-${index}`;
      if (item.type === "separator") return <Divider key={id} />;
      if (item.type === "role") return null;
      if (item.type === "submenu") {
        const open = (e: React.SyntheticEvent<HTMLElement>) =>
          showSubmenu({ anchor: e.currentTarget, items: item.items, byHover: false });
        return (
          <MenuItem
            key={id}
            disabled={item.items.length === 0}
            aria-haspopup="menu"
            aria-expanded={submenu?.items === item.items}
            onClick={open}
            onKeyDown={(e) => e.key === "ArrowRight" && open(e)}
            onMouseOver={(e) => {
              e.stopPropagation();
              if (submenu?.items === item.items) cancelHover();
              else showSubmenuOnHover({ anchor: e.currentTarget, items: item.items, byHover: true });
            }}
            sx={{ "&[aria-expanded=true]": { backgroundColor: "tokens.hover" } }}
          >
            <Box sx={{ flex: 1 }}>{t(item.label)}</Box>
            <ChevronRightIcon sx={{ fontSize: "12px", ml: "24px" }} />
          </MenuItem>
        );
      }
      return (
        <MenuItem key={id} disabled={!isEnabled(item)} onClick={() => run(item)}>
          <Box sx={{ flex: 1 }}>{labelOf(item)}</Box>
          {item.shortcut && (
            <Box component="span" sx={{ ml: "24px", color: "text.secondary" }}>
              {formatShortcut(item.shortcut, MAC)}
            </Box>
          )}
        </MenuItem>
      );
    });

  // Read translated labels and enabled states each time the menu opens.
  const items = groups.flatMap((group, index) => [
    ...(index > 0 ? [<Divider key={`group-${index}`} />] : []),
    ...renderItems(group.items, `group-${index}`),
  ]);

  return (
    <>
      <Menu
        anchorEl={anchorEl}
        open={!!anchorEl}
        onClose={closeAll}
        MenuListProps={{ onMouseOver: () => showSubmenuOnHover(null), onMouseLeave: cancelHover }}
        anchorOrigin={{ vertical: "bottom", horizontal: "left" }}
        transformOrigin={{ vertical: "top", horizontal: "left" }}
      >
        {items}
      </Menu>
      <Menu
        anchorEl={submenu?.anchor}
        open={!!submenu}
        onClose={() => showSubmenu(null)}
        onKeyDown={(e) => e.key === "ArrowLeft" && showSubmenu(null)}
        disableAutoFocusItem={submenu?.byHover}
        hideBackdrop
        // The modal covers the page, so it must let the pointer reach the menu behind it.
        sx={{ pointerEvents: "none" }}
        slotProps={{ paper: { onMouseEnter: cancelHover, sx: { pointerEvents: "auto" } } }}
        anchorOrigin={{ vertical: "top", horizontal: "right" }}
        transformOrigin={{ vertical: "top", horizontal: "left" }}
      >
        {submenu && renderItems(submenu.items, SUBMENU_KEY)}
      </Menu>
    </>
  );
};
