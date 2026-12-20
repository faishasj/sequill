import { createEditor, Descendant, Editor, Transforms } from "slate";
import { COMPARATOR, Condition, CustomEditor, CustomElement } from "@models";
import {
  addBranch,
  escapeBranch,
  getConditionals,
  getTextBlocks,
  guardBranchStart,
  insertConditional,
  removeBranch,
  setBranchConditions,
  setConditionalRandom,
  withConditionals,
  withLinks,
} from "@utils";
import { branch, conditional, paragraph } from "../fixtures/storyBuilder";

const hasKey: Condition = { variable: "hasKey", comparator: COMPARATOR.EQUAL_TO, value: true };

const editorWith = (...children: Descendant[]): CustomEditor => {
  const editor = withConditionals(withLinks(createEditor() as CustomEditor));
  editor.children = children;
  Editor.normalize(editor, { force: true });
  return editor;
};

/** The tree as `type(children)` with text quoted, conditions left out. */
const shape = (nodes: Descendant[]): string =>
  nodes
    .map((n) => ("text" in n ? JSON.stringify(n.text) : `${(n as CustomElement).type}(${shape((n as CustomElement).children)})`))
    .join(" ");

describe("withConditionals", () => {
  describe("normalising", () => {
    it("keeps a well-formed conditional as it is", () => {
      const editor = editorWith(paragraph("a"), conditional(branch([hasKey], paragraph("b")), branch([], paragraph("c"))));
      expect(shape(editor.children)).toBe(
        'paragraph("a") conditional(branch(paragraph("b")) branch(paragraph("c")))',
      );
    });

    it("unwraps a conditional inside a block other than a branch", () => {
      const editor = editorWith({
        type: "block-quote",
        children: [conditional(branch([hasKey], paragraph("b")))],
      } as CustomElement);
      expect(shape(editor.children)).toBe('block-quote(paragraph("b"))');
    });

    it("allows a conditional nested in a branch", () => {
      const editor = editorWith(conditional(branch([hasKey], conditional(branch([], paragraph("b"))))));
      expect(shape(editor.children)).toBe("conditional(branch(conditional(branch(paragraph(\"b\")))))");
    });

    it("unwraps a branch outside a conditional", () => {
      const editor = editorWith(branch([hasKey], paragraph("b")));
      expect(shape(editor.children)).toBe('paragraph("b")');
    });

    it("moves a stray block into the branch before it", () => {
      const editor = editorWith(conditional(branch([hasKey], paragraph("b")), paragraph("stray")));
      expect(shape(editor.children)).toBe('conditional(branch(paragraph("b") paragraph("stray")))');
    });

    it("moves a stray first block into the branch after it", () => {
      const editor = editorWith(conditional(paragraph("stray"), branch([hasKey], paragraph("b"))));
      expect(shape(editor.children)).toBe('conditional(branch(paragraph("stray") paragraph("b")))');
    });

    it("removes a conditional with no branches", () => {
      const editor = editorWith(paragraph("a"), { type: "conditional", children: [] } as CustomElement);
      expect(shape(editor.children)).toBe('paragraph("a")');
    });

    it("gives a branch an empty condition list and a paragraph", () => {
      const editor = editorWith(conditional({ type: "branch", children: [{ text: "b" }] } as CustomElement));
      const [cond] = editor.children as CustomElement[];
      expect((cond.children[0] as CustomElement).conditions).toEqual([]);
      expect(shape(editor.children)).toBe('conditional(branch(paragraph("b")))');
    });
  });

  describe("inserting", () => {
    it("wraps the caret's block in a conditional testing the given conditions", () => {
      const editor = editorWith(paragraph("a"), paragraph("b"));
      Transforms.select(editor, Editor.start(editor, [1]));
      const at = insertConditional(editor, [hasKey]);
      expect(at).toEqual([1, 0]);
      expect(shape(editor.children)).toBe('paragraph("a") conditional(branch(paragraph("b")))');
      expect((getConditionals({ children: editor.children as CustomElement[] })[0].children[0] as CustomElement).conditions).toEqual([hasKey]);
    });

    it("wraps every selected block in one branch", () => {
      const editor = editorWith(paragraph("a"), paragraph("b"), paragraph("c"));
      Transforms.select(editor, { anchor: Editor.start(editor, [0]), focus: Editor.end(editor, [1]) });
      insertConditional(editor, [hasKey]);
      expect(shape(editor.children)).toBe('conditional(branch(paragraph("a") paragraph("b"))) paragraph("c")');
    });

    it("wraps a whole list, never a list item", () => {
      const editor = editorWith({
        type: "bulleted-list",
        children: [{ type: "list-item", children: [{ text: "x" }] }],
      } as CustomElement);
      Transforms.select(editor, Editor.start(editor, []));
      insertConditional(editor, [hasKey]);
      expect(shape(editor.children)).toBe('conditional(branch(bulleted-list(list-item("x"))))');
    });

    it("nests a conditional inside a branch", () => {
      const editor = editorWith(conditional(branch([hasKey], paragraph("b"))));
      Transforms.select(editor, Editor.start(editor, [0, 0, 0]));
      insertConditional(editor, []);
      expect(shape(editor.children)).toBe('conditional(branch(conditional(branch(paragraph("b")))))');
    });
  });

  describe("editing branches", () => {
    it("sets a branch's conditions", () => {
      const editor = editorWith(conditional(branch([], paragraph("b"))));
      setBranchConditions(editor, [0, 0], [hasKey]);
      expect(((editor.children[0] as CustomElement).children[0] as CustomElement).conditions).toEqual([hasKey]);
    });

    it("adds an empty branch after a branch and puts the caret in it", () => {
      const editor = editorWith(conditional(branch([hasKey], paragraph("b"))));
      addBranch(editor, [0, 0], []);
      expect(shape(editor.children)).toBe('conditional(branch(paragraph("b")) branch(paragraph("")))');
      expect(editor.selection?.anchor.path).toEqual([0, 1, 0, 0]);
    });

    it("deletes a branch and its text", () => {
      const editor = editorWith(conditional(branch([hasKey], paragraph("b")), branch([], paragraph("c"))));
      removeBranch(editor, [0, 0]);
      expect(shape(editor.children)).toBe('conditional(branch(paragraph("c")))');
    });

    it("unwraps the only branch, keeping its text", () => {
      const editor = editorWith(paragraph("a"), conditional(branch([hasKey], paragraph("b"), paragraph("c"))));
      removeBranch(editor, [1, 0]);
      expect(shape(editor.children)).toBe('paragraph("a") paragraph("b") paragraph("c")');
    });
  });

  describe("picking a random branch", () => {
    it("marks the branch's conditional random, then removes the flag", () => {
      const editor = editorWith(conditional(branch([], paragraph("a")), branch([], paragraph("b"))));
      setConditionalRandom(editor, [0, 1], true);
      expect((editor.children[0] as CustomElement).random).toBe(true);
      setConditionalRandom(editor, [0, 1], false);
      expect(editor.children[0]).not.toHaveProperty("random");
    });
  });

  describe("Enter in an empty last block", () => {
    it("moves the block below the conditional", () => {
      const editor = editorWith(conditional(branch([hasKey], paragraph("b"), paragraph(""))));
      Transforms.select(editor, Editor.start(editor, [0, 0, 1]));
      expect(escapeBranch(editor)).toBe(true);
      expect(shape(editor.children)).toBe('conditional(branch(paragraph("b"))) paragraph("")');
      expect(editor.selection?.anchor.path).toEqual([1, 0]);
    });

    it("leaves Enter alone in an earlier branch", () => {
      const editor = editorWith(conditional(branch([hasKey], paragraph("b"), paragraph("")), branch([], paragraph("c"))));
      Transforms.select(editor, Editor.start(editor, [0, 0, 1]));
      expect(escapeBranch(editor)).toBe(false);
    });

    it("leaves Enter alone in a branch's only block", () => {
      const editor = editorWith(conditional(branch([hasKey], paragraph(""))));
      Transforms.select(editor, Editor.start(editor, [0, 0, 0]));
      expect(escapeBranch(editor)).toBe(false);
    });
  });

  describe("Backspace at the start of a branch", () => {
    it("doesn't merge the branch's text into the block before", () => {
      const editor = editorWith(paragraph("a"), conditional(branch([hasKey], paragraph("b"))));
      Transforms.select(editor, Editor.start(editor, [1, 0, 0]));
      expect(guardBranchStart(editor)).toBe(true);
      expect(shape(editor.children)).toBe('paragraph("a") conditional(branch(paragraph("b")))');
    });

    it("removes an empty branch", () => {
      const editor = editorWith(conditional(branch([hasKey], paragraph("b")), branch([], paragraph(""))));
      Transforms.select(editor, Editor.start(editor, [0, 1, 0]));
      expect(guardBranchStart(editor)).toBe(true);
      expect(shape(editor.children)).toBe('conditional(branch(paragraph("b")))');
    });

    it("leaves Backspace alone past a branch's start", () => {
      const editor = editorWith(conditional(branch([hasKey], paragraph("b"))));
      Transforms.select(editor, Editor.end(editor, [0, 0, 0]));
      expect(guardBranchStart(editor)).toBe(false);
    });
  });
});

describe("getTextBlocks", () => {
  it("flattens conditionals into their branches' blocks", () => {
    const blocks = [paragraph("a"), conditional(branch([hasKey], paragraph("b")), branch([], paragraph("c")))];
    expect(shape(getTextBlocks(blocks) as Descendant[])).toBe('paragraph("a") paragraph("b") paragraph("c")');
  });
});

describe("getConditionals", () => {
  it("finds nested conditionals, outer first", () => {
    const inner = conditional(branch([], paragraph("c")));
    const outer = conditional(branch([hasKey], inner));
    expect(getConditionals({ children: [paragraph("a"), outer] })).toEqual([outer, inner]);
  });
});
