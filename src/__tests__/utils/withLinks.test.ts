import { createEditor, Descendant, Editor, Transforms } from "slate";
import { CustomEditor, CustomElement } from "@models";
import { getContentLinks, toggleLink, withLinks } from "@utils";
import { link } from "../fixtures/storyBuilder";

/** An editor over one paragraph, normalised, with the caret at the end. */
const editorWith = (...children: Descendant[]): CustomEditor => {
  const editor = withLinks(createEditor() as CustomEditor);
  editor.children = [{ type: "paragraph", children }];
  Editor.normalize(editor, { force: true });
  Transforms.select(editor, Editor.end(editor, []));
  return editor;
};

const type = (editor: CustomEditor, text: string) =>
  [...text].forEach((ch) => Editor.insertText(editor, ch));

const hasLinkElement = (editor: CustomEditor) =>
  (editor.children[0] as CustomElement).children.some((n) => "type" in n);

const links = (editor: CustomEditor) => getContentLinks({ children: editor.children as CustomElement[] });

describe("withLinks", () => {
  describe("typing [[label]]", () => {
    it("turns the brackets into a link as the second ] is typed", () => {
      const editor = editorWith({ text: "" });
      type(editor, "Go [[north]");
      expect(links(editor)).toEqual([]);
      type(editor, "]");
      expect(links(editor).map((l) => l.label)).toEqual(["north"]);
      expect(Editor.string(editor, [])).toBe("Go north");
    });

    it("leaves the caret after the link, so the next text is outside it", () => {
      const editor = editorWith({ text: "" });
      type(editor, "[[Test]] [[link]] now");
      expect(links(editor).map((l) => l.label)).toEqual(["Test", "link"]);
      expect(Editor.string(editor, [])).toBe("Test link now");
    });

    it("keeps the typed text's marks on the link", () => {
      const editor = editorWith({ text: "", bold: true });
      type(editor, "[[go]]");
      const [, linkNode] = (editor.children[0] as CustomElement).children;
      expect((linkNode as CustomElement).children[0]).toEqual({ text: "go", bold: true });
    });

    it("doesn't nest a link typed inside a link", () => {
      const editor = editorWith({ text: "" }, link("l", "open"), { text: "" });
      Transforms.select(editor, { path: [0, 1, 0], offset: 2 });
      type(editor, "[[x]]");
      expect(links(editor)).toEqual([{ id: "l", label: "op[[x]]en" }]);
    });
  });

  describe("normalising", () => {
    it("removes a link once all its text is deleted", () => {
      const editor = editorWith({ text: "" });
      type(editor, "[[oops]]");
      for (let i = 0; i < 4; i++) Editor.deleteBackward(editor);
      expect(hasLinkElement(editor)).toBe(false);
      expect(Editor.string(editor, [])).toBe("");
    });

    it("removes an empty link from loaded content", () => {
      const editor = editorWith({ text: "a" }, { type: "link", id: "l", children: [{ text: "" }] }, { text: "b" });
      expect(hasLinkElement(editor)).toBe(false);
    });

    it("keeps the link and its id when its text is typed over", () => {
      const editor = editorWith({ text: "Go " }, link("l", "north"), { text: "" });
      Transforms.select(editor, { anchor: { path: [0, 1, 0], offset: 0 }, focus: { path: [0, 1, 0], offset: 5 } });
      Editor.insertText(editor, "south");
      expect(links(editor)).toEqual([{ id: "l", label: "south" }]);
    });

    it("gives a repeated id to the later link a new id", () => {
      const editor = editorWith({ text: "" }, link("l", "one"), { text: " " }, link("l", "two"), { text: "" });
      const [first, second] = links(editor);
      expect(first).toEqual({ id: "l", label: "one" });
      expect(second.label).toBe("two");
      expect(second.id).not.toBe("l");
    });

    it("unwraps a link nested in another", () => {
      const nested = { type: "link" as const, id: "outer", children: [{ text: "a" }, link("inner", "b"), { text: "c" }] };
      const editor = editorWith({ text: "" }, nested, { text: "" });
      expect(links(editor)).toEqual([{ id: "outer", label: "abc" }]);
    });
  });

  describe("toggleLink", () => {
    it("wraps the selected text in a new link", () => {
      const editor = editorWith({ text: "Alpha beta" });
      Transforms.select(editor, { anchor: { path: [0, 0], offset: 6 }, focus: { path: [0, 0], offset: 10 } });
      toggleLink(editor);
      expect(links(editor).map((l) => l.label)).toEqual(["beta"]);
    });

    it("does nothing with a collapsed selection outside a link", () => {
      const editor = editorWith({ text: "Alpha" });
      toggleLink(editor);
      expect(links(editor)).toEqual([]);
    });

    it("unwraps the link under the caret", () => {
      const editor = editorWith({ text: "" }, link("l", "go"), { text: "" });
      Transforms.select(editor, { path: [0, 1, 0], offset: 1 });
      toggleLink(editor);
      expect(links(editor)).toEqual([]);
      expect(Editor.string(editor, [])).toBe("go");
    });
  });
});
