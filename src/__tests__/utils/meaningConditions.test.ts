import { COMPARATOR } from "@models";
import { getMeaningPhrases, getMeaningTest, usesMeaning } from "@utils";
import { node, path, responseIs, responseMeans, story } from "../fixtures/storyBuilder";

describe("usesMeaning", () => {
  it("is true when any path has a means condition", () => {
    expect(usesMeaning(story([node("a", "A"), node("b", "B")], [path("a", "b", [responseMeans("go")])]))).toBe(true);
    expect(
      usesMeaning(story([node("a", "A"), node("b", "B")], [path("a", "b", [responseIs("go")]), path("a", "b")])),
    ).toBe(false);
    expect(usesMeaning(story([node("a", "A")], []))).toBe(false);
  });
});

describe("getMeaningPhrases", () => {
  it("lists distinct means phrases on response in path order, whitespace collapsed, blanks and links left out", () => {
    const paths = [
      path("a", "b", [responseMeans(" go  north "), responseIs("north")]),
      path("a", "c", [responseMeans("go north"), responseMeans(""), responseMeans("open the door")]),
      path("a", "d", [{ ...responseMeans("l1"), choice: true }]),
      path("a", "e", [{ variable: "name", comparator: COMPARATOR.MEANS, value: "ada" }]),
    ];
    expect(getMeaningPhrases(paths)).toEqual(["go north", "open the door"]);
  });
});

describe("getMeaningTest", () => {
  it("marks the closest phrase that reaches the threshold, the first of equals", () => {
    expect(getMeaningTest(["a", "b", "c"], [0.3, 0.62, 0.62], 25)).toEqual([
      { phrase: "a", percent: 30, passes: true, wins: false },
      { phrase: "b", percent: 62, passes: true, wins: true },
      { phrase: "c", percent: 62, passes: true, wins: false },
    ]);
  });

  it("marks none when no phrase reaches it", () => {
    expect(getMeaningTest(["a", "b"], [0.1, -0.051], 25)).toEqual([
      { phrase: "a", percent: 10, passes: false, wins: false },
      { phrase: "b", percent: -5, passes: false, wins: false },
    ]);
  });
});
