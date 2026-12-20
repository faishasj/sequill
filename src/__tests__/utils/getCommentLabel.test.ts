import { newComment, StoryComment } from "@models";
import { getCommentLabel } from "@utils";

const withText = (text: string): StoryComment => ({ ...newComment(), text });

describe("getCommentLabel", () => {
  it("is the first line", () => {
    expect(getCommentLabel(withText("TODO: hint at the name\nsecond line"))).toBe(
      "TODO: hint at the name",
    );
  });

  it("skips blank lines and trims", () => {
    expect(getCommentLabel(withText("\n   \n  Ada is the daughter  \nmore"))).toBe(
      "Ada is the daughter",
    );
  });

  it("is empty for a comment with no text", () => {
    expect(getCommentLabel(withText(""))).toBe("");
    expect(getCommentLabel(withText(" \n\t\n"))).toBe("");
  });
});
