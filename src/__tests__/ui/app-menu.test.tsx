/**
 * @jest-environment jsdom
 */
import React from "react";
import { act, fireEvent, screen } from "@testing-library/react";
import { AppMenu } from "../../ui/app-menu";
import { APP_MENU_EXAMPLES } from "../../app-menu";
import { useStore } from "@store";
import { onMenuAction } from "../../web/menu-events";
import { renderWithTheme } from "../helpers/renderWithTheme";

const EXAMPLE = APP_MENU_EXAMPLES[0];

const openMenu = () => {
  const onClose = jest.fn();
  renderWithTheme(<AppMenu anchorEl={document.body} onClose={onClose} />);
  return onClose;
};

const getRow = (name: RegExp) => screen.getByRole("menuitem", { name, hidden: true });
const getTrigger = () => getRow(/^open example/i);
const isSubmenuOpen = () => getTrigger().getAttribute("aria-expanded") === "true";
const wait = (ms = 1000) => act(() => void jest.advanceTimersByTime(ms));

const hoverTrigger = () => {
  fireEvent.mouseOver(getTrigger());
  wait();
};

describe("Open recent", () => {
  const getRecentRow = () => getRow(/^open recent/i);

  afterEach(() => useStore.getState().setUserData({ recentFiles: [] }));

  it("is disabled with no recent stories", () => {
    openMenu();
    expect(getRecentRow()).toHaveAttribute("aria-disabled", "true");
  });

  it("lists recent stories and opens the one clicked", () => {
    const at = "2026-01-01T00:00:00.000Z";
    useStore.getState().setUserData({
      recentFiles: [
        { filePath: "browser:storm", title: "Storm", modifiedAt: at, createdAt: at },
        { filePath: "browser:gale", modifiedAt: at, createdAt: at },
      ],
    });
    const openRecent = jest.fn();
    const remove = onMenuAction("openRecent", openRecent);
    openMenu();
    fireEvent.click(getRecentRow());
    expect(getRow(/^untitled story$/i)).toBeInTheDocument();
    fireEvent.click(getRow(/^storm$/i));
    expect(openRecent).toHaveBeenCalledWith("browser:storm");
    remove();
  });
});

describe("AppMenu submenus", () => {
  const removeListeners: (() => void)[] = [];
  let openExample: jest.Mock;

  beforeEach(() => {
    jest.useFakeTimers();
    openExample = jest.fn();
    removeListeners.push(onMenuAction("openExample", openExample), onMenuAction("saveAs", jest.fn()));
  });

  afterEach(() => {
    removeListeners.splice(0).forEach((remove) => remove());
    jest.useRealTimers();
  });

  it("opens on hover, without picking an item", () => {
    openMenu();
    expect(isSubmenuOpen()).toBe(false);
    hoverTrigger();
    expect(isSubmenuOpen()).toBe(true);
    expect(screen.getByText(EXAMPLE.title).closest("li")).not.toHaveFocus();
  });

  it("stays closed when the pointer only passes over", () => {
    openMenu();
    fireEvent.mouseOver(getTrigger());
    fireEvent.mouseOver(getRow(/^save as/i));
    wait();
    expect(isSubmenuOpen()).toBe(false);
  });

  it("stays closed when a row is hovered as the menu closes", () => {
    const { rerender } = renderWithTheme(<AppMenu anchorEl={document.body} onClose={jest.fn()} />);
    rerender(<AppMenu anchorEl={null} onClose={jest.fn()} />);
    fireEvent.mouseOver(getTrigger());
    wait();
    expect(screen.queryByText(EXAMPLE.title)).not.toBeInTheDocument();
  });

  it("closes when another row is hovered", () => {
    const onClose = openMenu();
    hoverTrigger();
    fireEvent.mouseOver(getRow(/^save as/i));
    wait();
    expect(isSubmenuOpen()).toBe(false);
    expect(onClose).not.toHaveBeenCalled();
  });

  it("stays open when the pointer crosses other rows on the way in", () => {
    openMenu();
    hoverTrigger();
    fireEvent.mouseOver(getRow(/^save as/i));
    fireEvent.mouseEnter(screen.getByText(EXAMPLE.title).closest(".MuiPaper-root"));
    wait();
    expect(isSubmenuOpen()).toBe(true);
  });

  it("runs the item clicked in a hovered submenu", () => {
    const onClose = openMenu();
    hoverTrigger();
    fireEvent.click(screen.getByText(EXAMPLE.title));
    expect(openExample).toHaveBeenCalledWith(EXAMPLE.theme);
    expect(onClose).toHaveBeenCalled();
  });

  it("keeps focus in the submenu when the pointer goes back to its row", () => {
    openMenu();
    fireEvent.click(getTrigger());
    fireEvent.mouseOver(getTrigger());
    wait();
    expect(screen.getByText(EXAMPLE.title).closest("li")).toHaveFocus();
  });

  it("returns focus to its row when a hovered submenu closes", () => {
    openMenu();
    hoverTrigger();
    fireEvent.keyDown(document.activeElement, { key: "ArrowLeft" });
    wait();
    expect(getTrigger()).toHaveFocus();
  });

  it("still opens at once on click and Right arrow, on the first item, and closes on Left arrow", () => {
    openMenu();
    fireEvent.click(getTrigger());
    expect(isSubmenuOpen()).toBe(true);
    expect(screen.getByText(EXAMPLE.title).closest("li")).toHaveFocus();
    fireEvent.keyDown(document.activeElement, { key: "ArrowLeft" });
    expect(isSubmenuOpen()).toBe(false);
    wait();
    fireEvent.keyDown(getTrigger(), { key: "ArrowRight" });
    expect(isSubmenuOpen()).toBe(true);
    expect(screen.getByText(EXAMPLE.title).closest("li")).toHaveFocus();
  });
});
