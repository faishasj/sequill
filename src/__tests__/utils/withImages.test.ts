import { createEditor, Editor, Transforms } from "slate";
import { CustomEditor, CustomElement, StoryImage } from "@models";
import { CopiedImages, IMAGE_CLIPBOARD_TYPE, ImageHandlers, insertImage, withImages } from "@utils";
import { image, picture } from "../fixtures/storyBuilder";

const copied = (...images: StoryImage[]): CopiedImages => ({ images, source: "here" });

const editorWithParagraph = (handlers: Partial<ImageHandlers> = {}): CustomEditor => {
  const base = createEditor() as CustomEditor;
  base.setFragmentData = jest.fn();
  base.insertData = () => base.insertFragment([picture("hall")]);
  const editor = withImages(base, { copyImages: () => copied(), insertFiles: jest.fn(), addCopied: jest.fn(), ...handlers });
  editor.children = [{ type: "paragraph", children: [{ text: "The lamp turns." }] }];
  Transforms.select(editor, Editor.end(editor, []));
  return editor;
};

const clipboard = (data: Record<string, string>) => ({ getData: (type: string) => data[type] ?? "" }) as DataTransfer;

const imagesIn = (editor: CustomEditor) =>
  (editor.children as CustomElement[]).filter(({ type }) => type === "image");

describe("withImages", () => {
  it("treats images as void", () => {
    const editor = editorWithParagraph();
    expect(editor.isVoid(picture("hall"))).toBe(true);
    expect(editor.isVoid({ type: "paragraph", children: [{ text: "" }] })).toBe(false);
  });

  it("copies the images the copied text shows", () => {
    const copyImages = jest.fn().mockReturnValue(copied(image("hall")));
    const editor = editorWithParagraph({ copyImages });
    editor.children = [picture("hall")];
    Transforms.select(editor, [0]);
    const setData = jest.fn();
    editor.setFragmentData({ setData } as unknown as DataTransfer);
    expect(copyImages).toHaveBeenCalledWith(["hall"]);
    expect(setData).toHaveBeenCalledWith(IMAGE_CLIPBOARD_TYPE, JSON.stringify(copied(image("hall"))));
  });

  it("points pasted text at the ids its images have here", () => {
    const addCopied: ImageHandlers["addCopied"] = jest.fn((_images, insert) => insert(new Map([["hall", "own"]])));
    const editor = editorWithParagraph({ addCopied });
    editor.insertData(clipboard({ [IMAGE_CLIPBOARD_TYPE]: JSON.stringify(copied(image("hall"))) }));
    expect(addCopied).toHaveBeenCalledWith(copied(image("hall")), expect.any(Function));
    expect(imagesIn(editor)).toEqual([picture("own")]);
    Transforms.select(editor, Editor.end(editor, [0]));
    editor.insertData(clipboard({}));
    expect(imagesIn(editor).map((element) => element.image)).toEqual(["hall", "own"]);
  });

  it("inserts a pasted address of an image", () => {
    const editor = editorWithParagraph();
    editor.insertData(clipboard({ "text/plain": "https://example.com/hall.png" }));
    expect(imagesIn(editor)).toEqual([{ ...picture(undefined), url: "https://example.com/hall.png" }]);
  });

  describe("insertImage", () => {
    it("adds the image and an empty paragraph after it", () => {
      const editor = editorWithParagraph();
      insertImage(editor, { image: "hall" });
      const [, inserted, paragraph] = editor.children as CustomElement[];
      expect(inserted).toEqual(picture("hall"));
      expect(paragraph).toMatchObject({ type: "paragraph", children: [{ text: "" }] });
    });

    it("gives the image and the paragraph their own text nodes", () => {
      const editor = editorWithParagraph();
      insertImage(editor, { image: "hall" });
      const [, inserted, paragraph] = editor.children as CustomElement[];
      expect(inserted.children[0]).not.toBe(paragraph.children[0]);
    });
  });
});
