import { Node, StoryComment } from "@models";
import { getNodeTags } from "./nodeAttributes";

export interface ExplorerFilter {
  text: string;
  tags: string[];
}

const terms = (value: string) => value.trim().split(/\s+/).filter(Boolean);

const isTagTerm = (term: string) => term.length > 1 && term.startsWith("#");

/** Splits the filter field into `#tag` terms and text; a bare `#` is text. */
export const parseExplorerFilter = (value: string): ExplorerFilter => {
  const all = terms(value.toLowerCase());
  return {
    text: all.filter((t) => !isTagTerm(t)).join(" "),
    tags: all.filter(isTagTerm).map((t) => t.slice(1)),
  };
};

export const isExplorerFilterActive = ({ text, tags }: ExplorerFilter): boolean =>
  !!text || tags.length > 0;

export const matchesFilterText = (label: string, { text }: ExplorerFilter): boolean =>
  !text || label.toLowerCase().includes(text);

export const matchesFilterTags = (node: Node, { tags }: ExplorerFilter): boolean => {
  if (!tags.length) return true;
  const own = getNodeTags(node).map((t) => t.toLowerCase());
  return tags.every((t) => own.includes(t));
};

/** Comments have no tags, so tag filters hide them. */
export const matchesCommentFilter = (comment: StoryComment, filter: ExplorerFilter): boolean =>
  filter.tags.length === 0 && matchesFilterText(comment.text, filter);

export const toggleFilterTag = (value: string, tag: string): string => {
  const term = `#${tag}`.toLowerCase();
  const all = terms(value);
  const rest = all.filter((t) => t.toLowerCase() !== term);
  return (rest.length < all.length ? rest : [...all, `#${tag}`]).join(" ");
};
