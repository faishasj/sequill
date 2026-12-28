/** Web menu events implement the desktop menu's `window.menuAPI` listener contract. */
export type MenuAction =
  | "new"
  | "open"
  | "openRecent"
  | "save"
  | "saveAs"
  | "download"
  | "undo"
  | "redo"
  | "settings"
  | "licenses"
  | "about"
  | "openExample";

type Listener = (...args: string[]) => void;

const listeners = new Map<MenuAction, Set<Listener>>();

export const onMenuAction = (action: MenuAction, listener: Listener): (() => void) => {
  const set = listeners.get(action) ?? new Set<Listener>();
  listeners.set(action, set);
  set.add(listener);
  return () => {
    set.delete(listener);
  };
};

/** Runs every listener for `action`; false when nothing listens, as before the editor mounts. */
export const fireMenuAction = (action: MenuAction, ...args: string[]): boolean => {
  const set = listeners.get(action);
  if (!set?.size) return false;
  [...set].forEach((listener) => listener(...args));
  return true;
};

export const hasMenuListener = (action: MenuAction): boolean => !!listeners.get(action)?.size;

export const undoLabels = { undo: "", redo: "" };
