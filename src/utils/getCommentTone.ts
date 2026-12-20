import { COMMENT_COLOR, getCommentColor, StoryComment } from "@models";

/** `ColorTokens` keys for a comment colour: the fill behind its text, and its edge. */
export interface CommentTone {
  fill: "commentYellow" | "commentGreen" | "commentBlue" | "commentPink";
  edge: "commentYellowEdge" | "commentGreenEdge" | "commentBlueEdge" | "commentPinkEdge";
}

export const COMMENT_TONES: Record<COMMENT_COLOR, CommentTone> = {
  [COMMENT_COLOR.YELLOW]: { fill: "commentYellow", edge: "commentYellowEdge" },
  [COMMENT_COLOR.GREEN]: { fill: "commentGreen", edge: "commentGreenEdge" },
  [COMMENT_COLOR.BLUE]: { fill: "commentBlue", edge: "commentBlueEdge" },
  [COMMENT_COLOR.PINK]: { fill: "commentPink", edge: "commentPinkEdge" },
};

export const getCommentTone = (comment: StoryComment): CommentTone =>
  COMMENT_TONES[getCommentColor(comment)];
