import { Condition, CustomElement, CustomText, NodeButton, NodeData, Path, PATH_TYPE, ResponseVariable } from "@models";

const plainText = (node: CustomElement | CustomText): string =>
  "text" in node ? node.text : node.children.map(plainText).join("");

/** Non-blank links in reading order, deduplicated by ID. */
export const getContentLinks = (content?: CustomElement): NodeButton[] => {
  const links: NodeButton[] = [];
  const visit = (node: CustomElement | CustomText) => {
    if ("text" in node) return;
    if (node.type === "link" && node.id) {
      const label = plainText(node).replace(/\s+/g, " ").trim();
      if (label && !links.some((l) => l.id === node.id)) links.push({ id: node.id, label });
      return;
    }
    node.children.forEach(visit);
  };
  if (content) visit(content);
  return links;
};

/** Everything a Choice node's `response` can hold: its buttons, then its links. */
export const getNodeChoices = (data: NodeData): NodeButton[] => [
  ...(data.pathOptions?.buttons ?? []),
  ...getContentLinks(data.content),
];

/** Paths with a condition selecting one of `choiceIds` (`response` equals its id). */
export const getPathsSelecting = (paths: Path[], choiceIds: string[]): Path[] => {
  const ids = new Set(choiceIds);
  return paths.filter((p) =>
    (p.data?.conditions ?? []).some(
      (c) => c.variable === ResponseVariable.id && typeof c.value === "string" && ids.has(c.value),
    ),
  );
};

/** Mark link conditions for Text/Auto, not Choice; return only changed paths. */
export const markLinkConditions = (data: NodeData, outgoing: Path[], pathType: PATH_TYPE): Path[] => {
  const linkIds = new Set(getContentLinks(data.content).map((l) => l.id));
  const mark = (c: Condition): Condition => {
    if (pathType === PATH_TYPE.BUTTON) {
      if (!c.choice) return c;
      const { choice: _choice, ...rest } = c;
      return rest;
    }
    const isLink = c.variable === ResponseVariable.id && typeof c.value === "string" && linkIds.has(c.value);
    return isLink && !c.choice && data.pathType === PATH_TYPE.BUTTON ? { ...c, choice: true } : c;
  };
  return outgoing.flatMap((p) => {
    const conditions = p.data?.conditions ?? [];
    const marked = conditions.map(mark);
    return marked.some((c, i) => c !== conditions[i]) ? [{ ...p, data: { ...p.data, conditions: marked } }] : [];
  });
};

/** Match a closing `[[label]]` with non-blank text and no nested brackets. */
export const getLinkShortcut = (textBefore: string): { start: number; label: string } | null => {
  const match = /\[\[([^[\]]+)\]\]$/.exec(textBefore);
  if (!match || !match[1].trim()) return null;
  return { start: match.index, label: match[1].trim() };
};
