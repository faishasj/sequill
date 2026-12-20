import { t } from "@i18n";
import { Editor, Element, Node, Range, Text, Transforms } from "slate";
import { CustomEditor, CustomElement, CustomElementType, CustomText } from "@models";

export type TagTarget = "text" | "block";

/** Blocks that hold text directly, so Paragraph tags them; lists, conditionals and branches are containers. */
export const TAGGABLE_BLOCKS: CustomElementType[] = [
  "paragraph",
  "heading-one",
  "heading-two",
  "block-quote",
  "list-item",
];

const isTaggableBlock = (node: Node): node is CustomElement =>
  Element.isElement(node) && TAGGABLE_BLOCKS.includes((node as CustomElement).type);

/** Sorted and deduplicated, so equal tag sets compare equal and neighbouring text merges; undefined when empty. */
export const normalizeTags = (tags: string[]): string[] | undefined => {
  const unique = Array.from(new Set(tags)).sort();
  return unique.length ? unique : undefined;
};

const intersect = (lists: string[][]): string[] =>
  lists.length ? lists.reduce((common, tags) => common.filter((t) => tags.includes(t))) : [];

/** Text overlapping `at` by at least a character, so a range ending at a text's start doesn't count it. */
const textsIn = (editor: CustomEditor, at: Range) =>
  Array.from(Editor.nodes(editor, { at, match: Text.isText })).filter(([, path]) => {
    const overlap = Range.intersection(at, Editor.range(editor, path));
    return overlap && !Range.isCollapsed(overlap);
  });

export const getSelectionTags = (editor: CustomEditor, target: TagTarget, at: Range): string[] => {
  if (target === "block") {
    const blocks = Array.from(Editor.nodes(editor, { at, match: isTaggableBlock, mode: "lowest" }));
    return intersect(blocks.map(([block]) => (block as CustomElement).tags ?? []));
  }
  if (Range.isCollapsed(at)) return [];
  return intersect(textsIn(editor, at).map(([text]) => (text as CustomText).tags ?? []));
};

/** Replaces the tags of the target in `at`, splitting text at its edges; text needs an expanded range. */
export const setSelectionTags = (editor: CustomEditor, target: TagTarget, tags: string[], at: Range) => {
  const next = normalizeTags(tags);
  if (target === "text" && Range.isCollapsed(at)) return;
  const options =
    target === "text"
      ? { at, match: Text.isText, split: true }
      : { at, match: isTaggableBlock, mode: "lowest" as const };
  if (next) Transforms.setNodes(editor, { tags: next }, options);
  else Transforms.unsetNodes(editor, "tags", options);
};

export const getContentTags = (content?: CustomElement | CustomText): string[] => {
  if (!content) return [];
  const own = content.tags ?? [];
  if (Text.isText(content)) return own;
  return own.concat(...content.children.map(getContentTags));
};

export interface TagHintRow {
  label: string;
  tags: string;
}

export const getTagHintRows = (textTags: string[] = [], blockTags: string[] = []): TagHintRow[] => {
  const rows: TagHintRow[] = [];
  const terms = (tags: string[]) => tags.map((tag) => `#${tag}`).join(" ");
  if (textTags.length) rows.push({ label: t("textEditor.tagHint.text"), tags: terms(textTags) });
  if (blockTags.length) rows.push({ label: t("textEditor.tagHint.paragraph"), tags: terms(blockTags) });
  return rows;
};
