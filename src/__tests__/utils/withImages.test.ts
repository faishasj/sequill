import { createEditor, Editor, Transforms } from "slate";
import { CustomEditor, CustomElement } from "@models";
import { insertImage, withImages } from "@utils";

const URL = "data:image/png;base64,AAAA";

const editorWithParagraph = (): CustomEditor => {
  const editor = withImages(createEditor() as CustomEditor);
  editor.children = [{ type: "paragraph", children: [{ text: "The lamp turns." }] }];
  Transforms.select(editor, Editor.end(editor, []));
  return editor;
};

describe("withImages", () => {
  it("treats images as void", () => {
    const editor = editorWithParagraph();
    expect(editor.isVoid({ type: "image", url: URL, children: [{ text: "" }] })).toBe(true);
    expect(editor.isVoid({ type: "paragraph", children: [{ text: "" }] })).toBe(false);
  });

  describe("insertImage", () => {
    it("adds the image and an empty paragraph after it", () => {
      const editor = editorWithParagraph();
      insertImage(editor, URL);
      const [, image, paragraph] = editor.children as CustomElement[];
      expect(image).toMatchObject({ type: "image", url: URL });
      expect(paragraph).toMatchObject({ type: "paragraph", children: [{ text: "" }] });
    });

    it("gives the image and the paragraph their own text nodes", () => {
      const editor = editorWithParagraph();
      insertImage(editor, URL);
      const [, image, paragraph] = editor.children as CustomElement[];
      expect(image.children[0]).not.toBe(paragraph.children[0]);
    });
  });
});
