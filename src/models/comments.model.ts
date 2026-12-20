import { MessageKey, messageRecord } from "@i18n";
import { v4 as uuidv4 } from "uuid";
import { Node as FlowNode, XYPosition } from "@xyflow/react";
import { Node } from "@models";

/** A comment's colour. Persisted, so values equal their member names. */
export enum COMMENT_COLOR {
  YELLOW = "YELLOW",
  GREEN = "GREEN",
  BLUE = "BLUE",
  PINK = "PINK",
}

/** In menu order; the first is the default. */
export const COMMENT_COLORS: COMMENT_COLOR[] = [
  COMMENT_COLOR.YELLOW,
  COMMENT_COLOR.GREEN,
  COMMENT_COLOR.BLUE,
  COMMENT_COLOR.PINK,
];

export const COMMENT_COLOR_LABEL = messageRecord(
  Object.fromEntries(Object.values(COMMENT_COLOR).map((c) => [c, `labels.commentColors.${c}`])) as Record<
    COMMENT_COLOR,
    MessageKey
  >,
);

/** Author-only canvas note, saved with its graph and never exported. */
export interface StoryComment {
  id: string;
  text: string;
  /** Same origin as nodes on the canvas: `x` is the horizontal centre, `y` the top. */
  position: XYPosition;
  width: number;
  height: number;
  /** Absent for yellow, the default. */
  color?: COMMENT_COLOR;
  portalMembership?: string;
}

export const NEW_COMMENT_SIZE = { width: 200, height: 80 };
export const MIN_COMMENT_SIZE = { width: 120, height: 48 };

export const newComment = (
  position: XYPosition = { x: 0, y: 0 },
  portalMembership?: string,
): StoryComment => ({
  id: uuidv4(),
  text: "",
  position,
  ...NEW_COMMENT_SIZE,
  ...(portalMembership ? { portalMembership } : {}),
});

export const getCommentColor = (comment: StoryComment): COMMENT_COLOR =>
  comment.color ?? COMMENT_COLOR.YELLOW;

/** `isDraft`: not yet committed to the story. */
export type CommentNode = FlowNode<{ comment: StoryComment; isDraft?: boolean }, "GraphComment">;

export type CanvasNode = Node | CommentNode;

export const isCommentNode = (node: { type?: string }): node is CommentNode =>
  node.type === "GraphComment";
