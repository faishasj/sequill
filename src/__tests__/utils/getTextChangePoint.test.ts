import { Descendant } from "slate";
import { getTextChangePoint } from "@utils";

const paragraphs = (...texts: string[]): Descendant[] =>
  texts.map((text) => ({ type: "paragraph", children: [{ text }] }));

describe("getTextChangePoint", () => {
  it("is where text was removed", () => {
    expect(getTextChangePoint(paragraphs("Hello, world"), paragraphs("Hello"))).toEqual({ path: [0, 0], offset: 5 });
    expect(getTextChangePoint(paragraphs("Big storm. A voice"), paragraphs("A voice"))).toEqual({
      path: [0, 0],
      offset: 0,
    });
  });

  it("is the end of inserted text", () => {
    expect(getTextChangePoint(paragraphs("Hello world"), paragraphs("Hello big world"))).toEqual({
      path: [0, 0],
      offset: 10,
    });
    expect(getTextChangePoint(paragraphs("aa"), paragraphs("aaa"))).toEqual({ path: [0, 0], offset: 3 });
  });

  it("looks past unchanged paragraphs", () => {
    expect(getTextChangePoint(paragraphs("One", "Two"), paragraphs("One", "Twoo"))).toEqual({
      path: [1, 0],
      offset: 4,
    });
  });

  it("is the end of an added paragraph", () => {
    expect(getTextChangePoint(paragraphs("One"), paragraphs("One", "Two"))).toEqual({ path: [1, 0], offset: 3 });
  });

  it("is the end of the text when paragraphs were removed from the end", () => {
    expect(getTextChangePoint(paragraphs("One", "Two"), paragraphs("One"))).toEqual({ path: [0, 0], offset: 3 });
  });

  it("is the end of a text node that moved", () => {
    const before: Descendant[] = [{ type: "paragraph", children: [{ text: "Hi" }] }];
    const after: Descendant[] = [{ type: "block-quote", children: [{ type: "paragraph", children: [{ text: "Hi" }] }] }];
    expect(getTextChangePoint(before, after)).toEqual({ path: [0, 0, 0], offset: 2 });
  });

  it("is null when the text is the same", () => {
    expect(getTextChangePoint(paragraphs("Same"), paragraphs("Same"))).toBeNull();
  });
});
