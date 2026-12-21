import { createEditor, Editor, Transforms } from "slate";
import { withHistory } from "slate-history";
import { CustomEditor } from "@models";
import { UndoHandlers, withUndoHandlers } from "@utils";

const editorWith = (handlers: { current: UndoHandlers }) => {
  const editor = withUndoHandlers(withHistory(createEditor() as CustomEditor), handlers);
  editor.children = [{ type: "paragraph", children: [{ text: "Hi" }] }];
  Transforms.select(editor, Editor.end(editor, []));
  Editor.insertText(editor, "!");
  return editor;
};

describe("withUndoHandlers", () => {
  it("runs the handlers instead of the editor's own undo and redo", () => {
    const handlers = { current: { onUndo: jest.fn(), onRedo: jest.fn() } };
    const editor = editorWith(handlers);
    editor.undo();
    editor.redo();
    expect(handlers.current.onUndo).toHaveBeenCalledTimes(1);
    expect(handlers.current.onRedo).toHaveBeenCalledTimes(1);
    expect(Editor.string(editor, [])).toBe("Hi!");
  });

  it("runs the latest handlers", () => {
    const handlers: { current: UndoHandlers } = { current: {} };
    const editor = editorWith(handlers);
    const onUndo = jest.fn();
    handlers.current = { onUndo };
    editor.undo();
    expect(onUndo).toHaveBeenCalledTimes(1);
  });

  it("keeps the editor's own history without handlers", () => {
    const editor = editorWith({ current: {} });
    editor.undo();
    expect(Editor.string(editor, [])).toBe("Hi");
    editor.redo();
    expect(Editor.string(editor, [])).toBe("Hi!");
  });
});
