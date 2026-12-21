import { CustomEditor } from "@models";

export interface UndoHandlers {
  onUndo?: () => void;
  onRedo?: () => void;
}

/** Undo and redo run the current handlers, when there are any, in place of the editor's own history. */
export const withUndoHandlers = <T extends CustomEditor>(editor: T, handlers: { current: UndoHandlers }): T => {
  const { undo, redo } = editor;
  editor.undo = () => (handlers.current.onUndo ?? undo)();
  editor.redo = () => (handlers.current.onRedo ?? redo)();
  return editor;
};
