import { Editor, Element, Node, NodeEntry, Path, Range, Text, Transforms } from "slate";
import { Condition, CustomEditor, CustomElement, CustomText } from "@models";

export const isConditional = (node: unknown): node is CustomElement =>
  Element.isElement(node) && node.type === "conditional";

export const isBranch = (node: unknown): node is CustomElement =>
  Element.isElement(node) && node.type === "branch";

/** Where a conditional may sit: the top level of the content, or directly inside a branch. */
const hostsConditional = (parent: Node): boolean => Editor.isEditor(parent) || isBranch(parent);

export const getConditionals = (content?: CustomElement): CustomElement[] => {
  const found: CustomElement[] = [];
  const visit = (node: CustomElement | CustomText) => {
    if ("text" in node) return;
    if (isConditional(node)) found.push(node);
    node.children.forEach(visit);
  };
  if (content) visit(content);
  return found;
};

export const getTextBlocks = (blocks: (CustomElement | CustomText)[]): (CustomElement | CustomText)[] =>
  blocks.flatMap((b) => (isConditional(b) || isBranch(b) ? getTextBlocks(b.children) : [b]));

/**
 * Normalize conditionals to top-level/branch positions with only branches as children; each branch has
 * conditions and at least one block. Remove empty conditionals.
 */
export const withConditionals = <T extends CustomEditor>(editor: T): T => {
  const { normalizeNode } = editor;

  editor.normalizeNode = (entry: NodeEntry) => {
    const [node, path] = entry;

    if (isConditional(node)) {
      if (!hostsConditional(Node.parent(editor, path))) {
        Transforms.unwrapNodes(editor, { at: path });
        return;
      }
      if (!node.children.some(isBranch)) {
        if (node.children.some((c) => Element.isElement(c))) Transforms.unwrapNodes(editor, { at: path });
        else Transforms.removeNodes(editor, { at: path });
        return;
      }
      const loose = node.children.findIndex((c) => Text.isText(c) || editor.isInline(c as CustomElement));
      if (loose >= 0) {
        Transforms.removeNodes(editor, { at: [...path, loose] });
        return;
      }
      const stray = node.children.findIndex((c) => !isBranch(c));
      if (stray >= 0) {
        const at = [...path, stray];
        if (stray > 0) {
          const previous = node.children[stray - 1] as CustomElement;
          Transforms.moveNodes(editor, { at, to: [...path, stray - 1, previous.children.length] });
        } else {
          const next = node.children.findIndex(isBranch);
          const block = node.children[stray];
          Transforms.removeNodes(editor, { at });
          Transforms.insertNodes(editor, block, { at: [...path, next - 1, 0] });
        }
        return;
      }
    }

    if (isBranch(node)) {
      if (!isConditional(Node.parent(editor, path))) {
        Transforms.unwrapNodes(editor, { at: path });
        return;
      }
      if (!Array.isArray(node.conditions)) {
        Transforms.setNodes(editor, { conditions: [] }, { at: path });
        return;
      }
      if (node.children.every((c) => Text.isText(c) || editor.isInline(c as CustomElement))) {
        Transforms.wrapNodes(
          editor,
          { type: "paragraph", children: [] },
          { at: path, match: (_, p) => p.length === path.length + 1 },
        );
        return;
      }
    }

    normalizeNode(entry);
  };

  return editor;
};

/** Wrap selection blocks (or caret block); return the new branch path. */
export const insertConditional = (editor: CustomEditor, conditions: Condition[]): Path | undefined => {
  if (!editor.selection) Transforms.select(editor, Editor.end(editor, []));
  let branchPath: Path | undefined;
  Editor.withoutNormalizing(editor, () => {
    Transforms.wrapNodes(
      editor,
      { type: "branch", conditions, children: [] },
      {
        match: (n, p) =>
          Element.isElement(n) &&
          Editor.isBlock(editor, n) &&
          !isBranch(n) &&
          p.length > 0 &&
          hostsConditional(Node.parent(editor, p)),
      },
    );
    const branch = Editor.above(editor, { match: isBranch });
    if (!branch) return;
    Transforms.wrapNodes(editor, { type: "conditional", children: [] }, { at: branch[1] });
    branchPath = [...branch[1], 0];
  });
  return branchPath;
};

export const setBranchConditions = (editor: CustomEditor, branchPath: Path, conditions: Condition[]) =>
  Transforms.setNodes(editor, { conditions }, { at: branchPath });

/** Makes the branch's conditional show a random matching branch, or the first again; `random` is absent when off. */
export const setConditionalRandom = (editor: CustomEditor, branchPath: Path, random: boolean) => {
  const at = Path.parent(branchPath);
  if (random) Transforms.setNodes(editor, { random: true }, { at });
  else Transforms.unsetNodes(editor, "random", { at });
};

export const addBranch = (editor: CustomEditor, branchPath: Path, conditions: Condition[]) => {
  const at = Path.next(branchPath);
  Transforms.insertNodes(
    editor,
    { type: "branch", conditions, children: [{ type: "paragraph", children: [{ text: "" }] }] },
    { at, select: true },
  );
};

/** Deletes the branch and its text; the only branch is unwrapped instead, keeping its text. */
export const removeBranch = (editor: CustomEditor, branchPath: Path) => {
  const conditionalPath = Path.parent(branchPath);
  const conditional = Node.get(editor, conditionalPath) as CustomElement;
  if (conditional.children.length > 1) {
    Transforms.removeNodes(editor, { at: branchPath });
    return;
  }
  Editor.withoutNormalizing(editor, () => {
    Transforms.unwrapNodes(editor, { at: branchPath });
    Transforms.unwrapNodes(editor, { at: conditionalPath });
  });
};

const caretBlockInBranch = (editor: CustomEditor) => {
  const { selection } = editor;
  if (!selection || !Range.isCollapsed(selection)) return undefined;
  const block = Editor.above(editor, {
    match: (n, p) => Element.isElement(n) && Editor.isBlock(editor, n) && isBranch(Node.parent(editor, p)),
  });
  if (!block) return undefined;
  const branchPath = Path.parent(block[1]);
  return { block, branchPath, branch: Node.get(editor, branchPath) as CustomElement };
};

/**
 * Enter in an empty last block of a conditional's last branch moves that block out, below the
 * conditional; returns false to leave the key to the editor.
 */
export const escapeBranch = (editor: CustomEditor): boolean => {
  const found = caretBlockInBranch(editor);
  if (!found) return false;
  const { block, branchPath, branch } = found;
  const [blockNode, blockPath] = block;
  const conditionalPath = Path.parent(branchPath);
  const conditional = Node.get(editor, conditionalPath) as CustomElement;
  const isLastBlock = blockPath[blockPath.length - 1] === branch.children.length - 1;
  const isLastBranch = branchPath[branchPath.length - 1] === conditional.children.length - 1;
  if (!isLastBlock || !isLastBranch || branch.children.length < 2 || Node.string(blockNode) !== "") return false;
  Transforms.moveNodes(editor, { at: blockPath, to: Path.next(conditionalPath) });
  return true;
};

/**
 * Backspace at the start of a branch never merges its text into the block before: an empty
 * branch is removed, otherwise nothing happens. Returns false to leave the key to the editor.
 */
export const guardBranchStart = (editor: CustomEditor): boolean => {
  const found = caretBlockInBranch(editor);
  if (!found || !editor.selection) return false;
  const { branchPath, branch } = found;
  if (!Editor.isStart(editor, editor.selection.anchor, branchPath)) return false;
  if (branch.children.length === 1 && Node.string(branch) === "") removeBranch(editor, branchPath);
  return true;
};
