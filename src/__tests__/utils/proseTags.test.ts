import { createEditor, Descendant, Editor, Range } from "slate";
import { CustomEditor, CustomElement, CustomText } from "@models";
import {
  getContentTags,
  getSelectionTags,
  getTagHintRows,
  normalizeTags,
  setSelectionTags,
  withConditionals,
  withLinks,
} from "@utils";
import { branch, conditional } from "../fixtures/storyBuilder";

const editorWith = (...children: Descendant[]): CustomEditor => {
  const editor = withConditionals(withLinks(createEditor() as CustomEditor));
  editor.children = children;
  Editor.normalize(editor, { force: true });
  return editor;
};

/** `[path, offset]` to `[path, offset]` within the editor. */
const range = (anchor: [number[], number], focus: [number[], number]): Range => ({
  anchor: { path: anchor[0], offset: anchor[1] },
  focus: { path: focus[0], offset: focus[1] },
});

const para = (...children: CustomText[]): CustomElement => ({ type: "paragraph", children });
const leaves = (editor: CustomEditor, block = 0) => (editor.children[block] as CustomElement).children as CustomText[];

describe("normalizeTags", () => {
  it("sorts and deduplicates", () => {
    expect(normalizeTags(["shake", "loud", "shake"])).toEqual(["loud", "shake"]);
  });

  it("is undefined when empty", () => {
    expect(normalizeTags([])).toBeUndefined();
  });
});

describe("text tags", () => {
  it("tag part of a text, splitting it at the selection's edges, sorted", () => {
    const editor = editorWith(para({ text: "Run now!" }));
    setSelectionTags(editor, "text", ["shake", "loud"], range([[0, 0], 4], [[0, 0], 7]));
    expect(leaves(editor)).toEqual([{ text: "Run " }, { text: "now", tags: ["loud", "shake"] }, { text: "!" }]);
  });

  it("merges the text back when its tags are cleared", () => {
    const editor = editorWith(para({ text: "Run " }, { text: "now", tags: ["loud"] }, { text: "!" }));
    setSelectionTags(editor, "text", [], range([[0, 1], 0], [[0, 1], 3]));
    expect(leaves(editor)).toEqual([{ text: "Run now!" }]);
  });

  it("merges neighbouring text given the same tags in another order", () => {
    const editor = editorWith(para({ text: "a", tags: ["x", "y"] }, { text: "b" }));
    setSelectionTags(editor, "text", ["y", "x"], range([[0, 1], 0], [[0, 1], 1]));
    expect(leaves(editor)).toEqual([{ text: "ab", tags: ["x", "y"] }]);
  });

  it("does nothing for a collapsed selection", () => {
    const editor = editorWith(para({ text: "abc" }));
    setSelectionTags(editor, "text", ["x"], range([[0, 0], 1], [[0, 0], 1]));
    expect(leaves(editor)).toEqual([{ text: "abc" }]);
  });

  it("reads only the tags every selected text carries", () => {
    const editor = editorWith(para({ text: "a", tags: ["x", "y"] }, { text: "b", tags: ["y"] }));
    expect(getSelectionTags(editor, "text", range([[0, 0], 0], [[0, 1], 1]))).toEqual(["y"]);
  });

  it("ignores a text the selection only touches at its edge", () => {
    const editor = editorWith(para({ text: "a", tags: ["x"] }, { text: "b" }));
    expect(getSelectionTags(editor, "text", range([[0, 0], 0], [[0, 1], 0]))).toEqual(["x"]);
  });
});

describe("block tags", () => {
  it("tags every block the selection touches", () => {
    const editor = editorWith(para({ text: "a" }), para({ text: "b" }), para({ text: "c" }));
    setSelectionTags(editor, "block", ["letter"], range([[0, 0], 0], [[1, 0], 1]));
    expect(editor.children.map((b) => (b as CustomElement).tags)).toEqual([["letter"], ["letter"], undefined]);
  });

  it("tags the paragraphs inside a branch, not the conditional or branch", () => {
    const editor = editorWith(conditional(branch([], para({ text: "a" }))));
    setSelectionTags(editor, "block", ["dim"], range([[0, 0, 0, 0], 0], [[0, 0, 0, 0], 1]));
    const cond = editor.children[0] as CustomElement;
    const br = cond.children[0] as CustomElement;
    expect([cond.tags, br.tags, (br.children[0] as CustomElement).tags]).toEqual([undefined, undefined, ["dim"]]);
  });

  it("removes the tags when cleared", () => {
    const editor = editorWith({ type: "paragraph", tags: ["letter"], children: [{ text: "a" }] });
    setSelectionTags(editor, "block", [], range([[0, 0], 0], [[0, 0], 0]));
    expect("tags" in (editor.children[0] as CustomElement)).toBe(false);
  });

  it("reads only the tags every selected block carries", () => {
    const editor = editorWith(
      { type: "paragraph", tags: ["a", "b"], children: [{ text: "x" }] },
      { type: "paragraph", tags: ["b"], children: [{ text: "y" }] },
    );
    expect(getSelectionTags(editor, "block", range([[0, 0], 0], [[1, 0], 0]))).toEqual(["b"]);
  });
});

describe("getContentTags", () => {
  it("collects tags on blocks and text, in order of appearance", () => {
    const content: CustomElement = {
      children: [{ type: "paragraph", tags: ["letter"], children: [{ text: "a", tags: ["shout"] }] }],
    };
    expect(getContentTags(content)).toEqual(["letter", "shout"]);
  });

  it("is empty without content", () => {
    expect(getContentTags(undefined)).toEqual([]);
  });
});

describe("getTagHintRows", () => {
  it("lists the text's tags, then its paragraph's, as #tag terms", () => {
    expect(getTagHintRows(["glow", "warm"], ["intro"])).toEqual([
      { label: "Text", tags: "#glow #warm" },
      { label: "Paragraph", tags: "#intro" },
    ]);
  });

  it("leaves out whichever has no tags", () => {
    expect(getTagHintRows(["glow"], [])).toEqual([{ label: "Text", tags: "#glow" }]);
    expect(getTagHintRows(undefined, ["intro"])).toEqual([{ label: "Paragraph", tags: "#intro" }]);
    expect(getTagHintRows()).toEqual([]);
  });
});
