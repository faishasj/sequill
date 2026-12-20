import { t } from "@i18n";
import { Node } from "@models";
import { getContentTags } from "./proseTags";

const CSS_IDENTIFIER = /^-?[A-Za-z_][A-Za-z0-9_-]*$/;

/** Whether `value` can follow `data-` in an attribute name and `--` in a custom property, unescaped. */
export const isCssIdentifier = (value: string): boolean => CSS_IDENTIFIER.test(value);

/** Classes the story page already puts on its own elements. */
export const RESERVED_TAGS = ["node", "link", "errorMessage", "previousResponse", "current", "typing", "caret"];

export const getAnchorError = (anchor: string, nodes: Node[], nodeId: string): string | null => {
  if (!isCssIdentifier(anchor)) {
    return t("attributes.anchorInvalid");
  }
  if (nodes.some((n) => n.id !== nodeId && n.data.anchor === anchor)) {
    return t("attributes.anchorUnique");
  }
  return null;
};

export const getTagError = (tag: string): string | null => {
  if (!isCssIdentifier(tag)) {
    return t("attributes.tagInvalid");
  }
  if (RESERVED_TAGS.includes(tag)) return t("attributes.tagReserved", { tag });
  return null;
};

/** Tags on the node and in its prose; may repeat. */
export const getNodeTags = (node: Node): string[] => [
  ...(node.data.tags ?? []),
  ...getContentTags(node.data.content),
];

export const getStoryTags = (nodes: Node[]): string[] =>
  Array.from(new Set(nodes.flatMap(getNodeTags))).sort();
