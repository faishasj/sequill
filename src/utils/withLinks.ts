import { v4 as uuidv4 } from "uuid";
import { Editor, Element, Node, Path, Range, Transforms } from "slate";
import { CustomEditor, CustomElement } from "@models";
import { getLinkShortcut } from "./getNodeChoices";

export const isLink = (node: unknown): node is CustomElement =>
  Element.isElement(node) && node.type === "link";

/**
 * Inline `[[label]]` links: enforce unique IDs, no nesting and no empty links. Replacing selected text
 * preserves a link; deleting all text removes it.
 */
export const withLinks = <T extends CustomEditor>(editor: T): T => {
  const { isInline, insertText, normalizeNode } = editor;

  editor.isInline = (element: CustomElement) => element.type === "link" || isInline(element);

  editor.insertText = (text: string) => {
    insertText(text);
    const { selection } = editor;
    if (!text.endsWith("]") || !selection || !Range.isCollapsed(selection)) return;
    if (Editor.above(editor, { match: isLink })) return;
    const { path, offset } = selection.anchor;
    const leaf = Node.leaf(editor, path);
    const shortcut = getLinkShortcut(leaf.text.slice(0, offset));
    if (!shortcut) return;
    Transforms.delete(editor, {
      at: { anchor: { path, offset: shortcut.start }, focus: { path, offset } },
    });
    const link: CustomElement = {
      type: "link",
      id: uuidv4(),
      children: [{ ...leaf, text: shortcut.label }],
    };
    Transforms.insertNodes(editor, link);
    const inserted = Editor.above(editor, { match: isLink });
    if (inserted) Transforms.select(editor, Editor.start(editor, Path.next(inserted[1])));
  };

  editor.normalizeNode = (entry) => {
    const [node, path] = entry;
    if (isLink(node)) {
      if (Node.string(node) === "") {
        Transforms.removeNodes(editor, { at: path });
        return;
      }
      if (Editor.above(editor, { at: path, match: isLink })) {
        Transforms.unwrapNodes(editor, { at: path });
        return;
      }
      const [first] = Editor.nodes(editor, {
        at: [],
        match: (n) => isLink(n) && n.id === node.id,
      });
      if (!node.id || (first && !Path.equals(first[1], path))) {
        Transforms.setNodes(editor, { id: uuidv4() }, { at: path });
        return;
      }
    }
    normalizeNode(entry);
  };

  return editor;
};

export const isLinkActive = (editor: CustomEditor) =>
  !!editor.selection && !Editor.nodes(editor, { match: isLink }).next().done;

/** Unwraps links in the selection, or wraps a non-empty selection in a new link. */
export const toggleLink = (editor: CustomEditor) => {
  if (isLinkActive(editor)) {
    Transforms.unwrapNodes(editor, { match: isLink, split: true });
    return;
  }
  if (!editor.selection || Range.isCollapsed(editor.selection)) return;
  Transforms.wrapNodes(editor, { type: "link", id: uuidv4(), children: [] }, { split: true });
  Transforms.collapse(editor, { edge: "end" });
};

/**
 * Moves the caret one offset when its block holds a link, so it can stop just inside and just
 * outside each link's edge; returns false to leave the key to the browser.
 */
export const stepAcrossLinkEdge = (editor: CustomEditor, reverse: boolean): boolean => {
  const { selection } = editor;
  if (!selection || !Range.isCollapsed(selection)) return false;
  const block = Editor.above(editor, {
    match: (n) => Element.isElement(n) && Editor.isBlock(editor, n),
  });
  if (!block || !block[0].children.some(isLink)) return false;
  Transforms.move(editor, { unit: "offset", reverse });
  return true;
};
