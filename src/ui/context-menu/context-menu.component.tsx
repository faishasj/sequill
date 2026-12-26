import React, { useCallback, useState } from "react";
import { flushSync } from "react-dom";
import Menu from "@mui/material/Menu";
import MenuItem from "@mui/material/MenuItem";
import Divider from "@mui/material/Divider";
import { CheckIcon } from "../icons";

export interface ContextMenuAction {
  label: string;
  action: (e: React.MouseEvent) => void;
  /** Draws a divider above the item, unless it's first. */
  divider?: boolean;
  icon?: React.ReactNode;
  /** Makes the item one of a set of radios; the checked one shows a check after its label. */
  checked?: boolean;
}

/** Viewport coordinates of the menu's top-left corner. */
export interface ContextMenuPosition {
  mouseX: number;
  mouseY: number;
}

export interface ContextMenuState extends ContextMenuPosition {
  actions: ContextMenuAction[];
}

export const ContextMenu: React.FC<{
  onClose: () => void;
  contextMenu: ContextMenuState | null;
}> = ({ onClose, contextMenu }) => {
  const withCloseMenu =
    (action: (e: React.MouseEvent) => void) => (e: React.MouseEvent) => {
      // While open, the menu takes focus back from a field the action focuses.
      flushSync(onClose);
      action(e);
    };

  return (
    <Menu
      open={contextMenu !== null}
      onClose={onClose}
      anchorReference="anchorPosition"
      anchorPosition={
        contextMenu !== null
          ? { top: contextMenu.mouseY, left: contextMenu.mouseX }
          : undefined
      }
    >
      {contextMenu?.actions.flatMap((item, i) => [
        ...(item.divider && i > 0 ? [<Divider key={`divider-${i}`} />] : []),
        <MenuItem
          key={i}
          onClick={withCloseMenu((e) => item.action(e))}
          {...(item.checked !== undefined && {
            role: "menuitemradio",
            "aria-checked": item.checked,
          })}
          sx={item.icon || item.checked !== undefined ? { gap: "8px" } : undefined}
        >
          {item.icon}
          <span>{item.label}</span>
          {item.checked && (
            <span style={{ display: "flex", marginLeft: "auto", paddingLeft: "12px" }}>
              <CheckIcon sx={{ fontSize: 12 }} />
            </span>
          )}
        </MenuItem>,
      ])}
    </Menu>
  );
};

/** Spread context-menu handlers on the outermost row element. */
export const rowMenuProps = (onMenu: (position: ContextMenuPosition) => void) => ({
  onContextMenu: (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    onMenu({ mouseX: e.clientX + 2, mouseY: e.clientY - 6 });
  },
  onKeyDown: (e: React.KeyboardEvent<HTMLElement>) => {
    if (e.key !== "ContextMenu" && !(e.shiftKey && e.key === "F10")) return;
    e.preventDefault();
    const rect = e.currentTarget.getBoundingClientRect();
    onMenu({ mouseX: rect.left + 16, mouseY: rect.bottom });
  },
});

/** One context menu for a list of rows. Render `element` once. */
export const useRowMenu = () => {
  const [menu, setMenu] = useState<ContextMenuState | null>(null);
  const open = useCallback(
    (actions: ContextMenuAction[], position: ContextMenuPosition) =>
      setMenu({ ...position, actions }),
    [],
  );
  return {
    open,
    element: <ContextMenu contextMenu={menu} onClose={() => setMenu(null)} />,
  };
};
