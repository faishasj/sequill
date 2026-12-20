import { t } from "@i18n";
import { CustomElement, CustomText, Node, Portal } from "@models";
import { getTextBlocks } from "./withConditionals";

const MAX_LABEL_LENGTH = 48;

const plainText = (node: CustomElement | CustomText): string =>
  "text" in node ? node.text : node.children.map(plainText).join("");

const truncate = (text: string): string =>
  text.length > MAX_LABEL_LENGTH
    ? `${text.slice(0, MAX_LABEL_LENGTH - 1).trimEnd()}…`
    : text;

/** The node's first non-empty block of text, in any branch, or "Untitled node". Ignores `name`. */
export const getContentLabel = (node: Node): string => {
  const blocks = getTextBlocks(node.data.content?.children ?? []);
  const text = blocks
    .map((block) => plainText(block).replace(/\s+/g, " ").trim())
    .find((line) => line.length > 0);
  return text ? truncate(text) : t("nodes.untitledNode");
};

/** One-line label for lists and headers: "Fork" (or "Exit" for a silent portal exit), the called portal's name, else the name, else the content's first line. */
export const getNodeLabel = (node: Node, portals: Portal[] = []): string => {
  if (node.data.isForkNode) return node.data.isPortalExit ? t("nodes.exit") : t("nodes.fork");
  if (node.data.isPortalRef) {
    const portal = portals.find((p) => p.id === node.data.portalId);
    return portal ? portal.name : t("nodes.missingPortal");
  }

  const name = node.data.name?.replace(/\s+/g, " ").trim();
  return name ? truncate(name) : getContentLabel(node);
};
