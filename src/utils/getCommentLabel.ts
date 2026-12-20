import { StoryComment } from "@models";

/** A comment's first line with text, trimmed; `""` for a comment with no text. */
export const getCommentLabel = (comment: StoryComment): string =>
  comment.text
    .split("\n")
    .map((line) => line.trim())
    .find((line) => line.length > 0) ?? "";
