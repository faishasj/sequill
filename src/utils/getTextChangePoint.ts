import { Descendant, Node, NodeEntry, Path, Point, Text } from "slate";

const getTexts = (children: Descendant[]): NodeEntry<Text>[] => [
  ...Node.texts({ children } as unknown as Node),
];

/** In the first text node that differs between `before` and `after`, the end of its changed part, as a point in `after`; null if none differs. */
export const getTextChangePoint = (before: Descendant[], after: Descendant[]): Point | null => {
  const oldTexts = getTexts(before);
  const newTexts = getTexts(after);
  for (let i = 0; i < Math.max(oldTexts.length, newTexts.length); i++) {
    const entry = newTexts[i];
    if (!entry) {
      const last = newTexts[newTexts.length - 1];
      return last ? { path: last[1], offset: last[0].text.length } : null;
    }
    const [{ text }, path] = entry;
    const old = oldTexts[i] && Path.equals(oldTexts[i][1], path) ? oldTexts[i][0].text : null;
    if (old === text) continue;
    if (old === null) return { path, offset: text.length };
    let prefix = 0;
    while (prefix < Math.min(text.length, old.length) && text[prefix] === old[prefix]) prefix++;
    let suffix = 0;
    while (
      suffix < Math.min(text.length, old.length) - prefix &&
      text[text.length - 1 - suffix] === old[old.length - 1 - suffix]
    )
      suffix++;
    return { path, offset: text.length - suffix };
  }
  return null;
};
