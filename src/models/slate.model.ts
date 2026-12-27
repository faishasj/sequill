import { BaseEditor, BaseRange, NodeEntry } from "slate";
import { HistoryEditor } from "slate-history";
import { ReactEditor } from "slate-react";
import type { Condition } from "./conditions.model";

export type CustomElementType =
  | "block-quote"
  | "bulleted-list"
  | "numbered-list"
  | "list-item"
  | "heading-one"
  | "heading-two"
  | "paragraph"
  | "image"
  | "link"
  | "conditional"
  | "branch";

export type CustomElementAlign = "left" | "center" | "right" | "justify";
export const CustomElementAligns = ["left", "center", "right", "justify"];

export type CustomElementList = "numbered-list" | "bulleted-list";
export const CustomElementLists = ["numbered-list", "bulleted-list"];

export type CustomTextMark =
  | "bold"
  | "code"
  | "italic"
  | "underline"
  | "strikethrough"
  | "variable";

export interface CustomText {
  text: string;
  bold?: boolean;
  code?: boolean;
  strikethrough?: boolean;
  italic?: boolean;
  underline?: boolean;
  variable?: boolean;
  variableBrace?: boolean;
  /** Classes on the page's `<span>` around this text; sorted, deduplicated, absent rather than empty (`setSelectionTags`). */
  tags?: string[];
}

export interface CustomElement {
  type?: CustomElementType;
  align?: CustomElementAlign;
  children: (CustomElement | CustomText)[];
  url?: string;
  /** The id of one of the story's `images`. */
  image?: string;
  /** A link's choice id, unique within its node's content; `response` holds it when the link is clicked. */
  id?: string;
  /** A branch's test, as on a path: the first branch whose conditions hold shows, and an empty list always holds. */
  conditions?: Condition[];
  /** A conditional's: show a random branch among those whose conditions hold, rather than the first. */
  random?: boolean;
  /** Classes on a text block's own page element (`TAGGABLE_BLOCKS`); sorted, deduplicated, absent rather than empty. */
  tags?: string[];
}

export interface CustomRange extends BaseRange {
  variable?: boolean;
  variableBrace?: boolean;
}

export type CustomEditor = BaseEditor &
  ReactEditor &
  HistoryEditor & { decorate: (entry: NodeEntry) => CustomRange[] };
