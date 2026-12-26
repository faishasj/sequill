import { COMPARATOR } from "@models";
import { getMeaningPhrases, getMeaningTest, usesMeaning, usesMeaningBeforeReply } from "@utils";
import {
  add,
  blocksNode,
  branch,
  conditional,
  fork,
  node,
  paragraph,
  path,
  responseIs,
  responseMeans,
  story,
  textMeans,
} from "../fixtures/storyBuilder";

describe("usesMeaning", () => {
  it("is true when any path has a means condition", () => {
    expect(usesMeaning(story([node("a", "A"), node("b", "B")], [path("a", "b", [responseMeans("go")])]))).toBe(true);
    expect(
      usesMeaning(story([node("a", "A"), node("b", "B")], [path("a", "b", [responseIs("go")]), path("a", "b")])),
    ).toBe(false);
    expect(usesMeaning(story([node("a", "A")], []))).toBe(false);
  });

  const means = [textMeans("mood", "happy")];
  const group = add("hp", 1).map((g) => ({ ...g, conditions: means }));

  it.each([
    ["On enter", node("a", "A", { onEnter: group })],
    ["On exit", node("a", "A", { onExit: group })],
    ["conditional text", blocksNode("a", [conditional(branch(means, paragraph("Hi")))])],
    [
      "nested conditional text",
      blocksNode("a", [conditional(branch([], conditional(branch([]), branch(means, paragraph("Hi")))))]),
    ],
  ])("is true when only %s has one", (_, only) => {
    expect(usesMeaning(story([only], []))).toBe(true);
    expect(usesMeaningBeforeReply(story([only], []))).toBe(true);
  });
});

describe("usesMeaningBeforeReply", () => {
  it("is false when only Text nodes' replies are matched", () => {
    const nodes = [node("a", "A"), node("b", "B")];
    expect(usesMeaningBeforeReply(story(nodes, [path("a", "b", [responseMeans("go")])]))).toBe(false);
    expect(usesMeaningBeforeReply(story(nodes, [path("a", "b", [textMeans("mood", "happy")])]))).toBe(true);
  });

  it("is true for a condition on response anywhere else", () => {
    expect(usesMeaningBeforeReply(story([fork("f"), node("b", "B")], [path("f", "b", [responseMeans("go")])]))).toBe(true);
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
