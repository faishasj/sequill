import React, { useCallback, useState } from "react";
import { Box, Divider, Menu, MenuItem } from "@mui/material";
import { useTranslation } from "react-i18next";
import { AppMenuItem, getAppMenu } from "../../app-menu";
import { fireMenuAction, hasMenuListener, MenuAction, undoLabels } from "../../web/menu-events";
import { formatShortcut, isMacPlatform } from "@utils";
import { ChevronRightIcon } from "../icons";

const MAC = isMacPlatform(navigator.platform);
const GROUPS = getAppMenu("web");
const SUBMENU_KEY = "submenu";

type ActionItem = Extract<AppMenuItem, { type: "action" }>;

export interface AppMenuProps {
  anchorEl: HTMLElement | null;
  onClose: () => void;
}

/** Use shared menu definitions; disable actions without listeners. */
export const AppMenu: React.FC<AppMenuProps> = ({ anchorEl, onClose }) => {
  const { t } = useTranslation();
  const [submenu, setSubmenu] = useState<{ anchor: HTMLElement; items: AppMenuItem[] } | null>(null);

  const closeAll = useCallback(() => {
    setSubmenu(null);
    onClose();
  }, [onClose]);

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

  const renderItems = (items: AppMenuItem[], key: string) =>
    items.map((item, index) => {
      const id = `${key}-${index}`;
      if (item.type === "separator") return <Divider key={id} />;
      if (item.type === "role") return null;
      if (item.type === "submenu") {
        const open = (e: React.SyntheticEvent<HTMLElement>) => setSubmenu({ anchor: e.currentTarget, items: item.items });
        return (
          <MenuItem
            key={id}
            aria-haspopup="menu"
            aria-expanded={submenu?.items === item.items}
            onClick={open}
            onKeyDown={(e) => e.key === "ArrowRight" && open(e)}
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
  const items = GROUPS.flatMap((group, index) => [
    ...(index > 0 ? [<Divider key={`group-${index}`} />] : []),
    ...renderItems(group.items, `group-${index}`),
  ]);

  return (
    <>
      <Menu
        anchorEl={anchorEl}
        open={!!anchorEl}
        onClose={closeAll}
        anchorOrigin={{ vertical: "bottom", horizontal: "left" }}
        transformOrigin={{ vertical: "top", horizontal: "left" }}
      >
        {items}
      </Menu>
      <Menu
        anchorEl={submenu?.anchor}
        open={!!submenu}
        onClose={() => setSubmenu(null)}
        onKeyDown={(e) => e.key === "ArrowLeft" && setSubmenu(null)}
        anchorOrigin={{ vertical: "top", horizontal: "right" }}
        transformOrigin={{ vertical: "top", horizontal: "left" }}
      >
        {submenu && renderItems(submenu.items, SUBMENU_KEY)}
      </Menu>
    </>
  );
};
