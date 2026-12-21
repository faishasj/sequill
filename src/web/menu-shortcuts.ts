import { useEffect } from "react";
import { getAppMenu, getAppMenuActions } from "../app-menu";
import { isEditableTarget, isMacPlatform, KeyChord, matchesShortcut } from "@utils";
import { fireMenuAction, MenuAction } from "./menu-events";

const SHORTCUT_ITEMS = getAppMenuActions(getAppMenu("web")).filter((item) => item.shortcut);

/** Text fields keep local undo; a node's text sends undo to the story itself, and CodeEditor uses this story undo. */
export const keepsOwnUndo = (target: EventTarget | null): boolean =>
  isEditableTarget(target) && !(target as Element).closest?.(".cm-editor");

/** Return false if no enabled listener matches, or an editable field owns undo/redo. */
export const runMenuShortcut = (
  event: KeyChord & { target?: EventTarget | null },
  mac = isMacPlatform(navigator.platform),
): boolean => {
  const item = SHORTCUT_ITEMS.find((candidate) => matchesShortcut(event, candidate.shortcut as string, mac));
  if (!item) return false;
  if ((item.action === "undo" || item.action === "redo") && keepsOwnUndo(event.target ?? null)) return false;
  return fireMenuAction(item.action as MenuAction);
};

/** Capture menu shortcuts before canvas, input and browser defaults; preserve local undo/redo. */
export const useMenuShortcuts = (enabled: boolean) => {
  useEffect(() => {
    if (!enabled) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (runMenuShortcut(e)) e.preventDefault();
    };
    window.addEventListener("keydown", onKeyDown, true);
    return () => window.removeEventListener("keydown", onKeyDown, true);
  }, [enabled]);
};
