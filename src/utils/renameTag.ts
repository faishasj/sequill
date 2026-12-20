import { CustomElement, CustomText, Story } from "@models";
import { dedupeCssTag, renameClassValues, renameCssHook } from "./getCssHooks";
import { normalizeTags } from "./proseTags";
import { getStoryTags } from "./nodeAttributes";

/** `tags` with `from` as `to`, once; `tags` itself when it doesn't hold `from`. */
const renameIn = (tags: string[] | undefined, from: string, to: string): string[] | undefined =>
  tags?.includes(from) ? Array.from(new Set(tags.map((tag) => (tag === from ? to : tag)))) : tags;

const renameInContent = <T extends CustomElement | CustomText>(node: T, from: string, to: string): T => {
  const tags = node.tags?.includes(from) ? normalizeTags(renameIn(node.tags, from, to) ?? []) : node.tags;
  const children =
    "children" in node ? node.children.map((child) => renameInContent(child, from, to)) : undefined;
  const childrenChanged = children?.some((child, i) => child !== (node as CustomElement).children[i]);
  if (tags === node.tags && !childrenChanged) return node;
  return { ...node, ...(tags !== node.tags && { tags }), ...(childrenChanged && { children }) };
};

/**
 * Rename tags in nodes, prose and CSS; preserve normalized class order and merge duplicates. Unchanged
 * nodes retain identity.
 */
export const renameTag = (
  story: Pick<Story, "nodes" | "customCss">,
  from: string,
  to: string,
): Pick<Story, "nodes" | "customCss"> => {
  if (from === to) return story;
  const nodes = story.nodes.map((node) => {
    const tags = renameIn(node.data.tags, from, to);
    const content = node.data.content && renameInContent(node.data.content, from, to);
    if (tags === node.data.tags && content === node.data.content) return node;
    return {
      ...node,
      data: {
        ...node.data,
        ...(tags !== node.data.tags && { tags }),
        ...(content !== node.data.content && { content }),
      },
    };
  });
  const changed = nodes.some((node, i) => node !== story.nodes[i]);
  return {
    nodes: changed ? nodes : story.nodes,
    ...(story.customCss !== undefined && {
      customCss: dedupeCssTag(
        renameCssHook(renameClassValues(story.customCss, from, to, getStoryTags(story.nodes)), ["class", "tag"], from, to),
        to,
        getStoryTags(nodes),
      ),
    }),
  };
};
