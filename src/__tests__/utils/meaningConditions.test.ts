import { ButtonResponseVariable, COMPARATOR, LastNodeVariable, ResponseVariable, VARIABLE_TYPE } from "@models";
import { getMeaningPhrases, getMeaningTargets, getMeaningTest, usesMeaning, usesMeaningBeforeReply } from "@utils";
import { buildRunStory } from "../../lib/engine";
import { createRuntimeScope } from "../../lib/runtime";
import {
  add,
  blocksNode,
  branch,
  conditional,
  fork,
  mapVariable,
  node,
  numberVariable,
  paragraph,
  path,
  responseIs,
  responseMeans,
  story,
  textMeans,
  textVariable,
} from "../fixtures/storyBuilder";

const { getPhrases } = createRuntimeScope();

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
    expect(getMeaningPhrases(paths, [])).toEqual(["go north", "open the door"]);
  });

  it("fills in variables' initial values", () => {
    const paths = [path("a", "b", [responseMeans("attack the {{foe}}")]), path("a", "c", [responseMeans("{{blank}}")])];
    expect(getMeaningPhrases(paths, [textVariable("foe", "troll"), textVariable("blank")])).toEqual(["attack the troll"]);
  });
});

describe("getMeaningTargets", () => {
  const mood = textVariable("mood");
  const plan = textVariable("plan");
  const notes = mapVariable("notes", VARIABLE_TYPE.TEXT);

  it("groups distinct phrases by variable, whitespace collapsed and blanks left out", () => {
    const conditions = [
      textMeans("mood", " very  happy "),
      textMeans("plan", "run away"),
      textMeans("mood", "sad"),
      textMeans("mood", "very happy"),
      textMeans("mood", " "),
      { ...textMeans("mood", "angry"), comparator: COMPARATOR.EQUAL_TO },
    ];
    expect(getMeaningTargets(conditions, [mood, plan])).toEqual([
      { variable: mood, key: undefined, phrases: ["very happy", "sad"] },
      { variable: plan, key: undefined, phrases: ["run away"] },
    ]);
  });

  it("keeps a map's entries apart", () => {
    const conditions = [
      { ...textMeans("notes", "a warning"), key: "door" },
      { ...textMeans("notes", "a joke"), key: "wall" },
    ];
    expect(getMeaningTargets(conditions, [notes])).toEqual([
      { variable: notes, key: "door", phrases: ["a warning"] },
      { variable: notes, key: "wall", phrases: ["a joke"] },
    ]);
  });

  it("adds the rivals' phrases for the variables the conditions test", () => {
    const own = [textMeans("mood", "happy")];
    const rivals = [textMeans("mood", "sad"), ...own, textMeans("plan", "run away")];
    expect(getMeaningTargets(own, [mood, plan], rivals)).toEqual([
      { variable: mood, key: undefined, phrases: ["sad", "happy"] },
    ]);
  });

  it("fills in initial values as the engine does", () => {
    const foe = { ...textVariable("foe", "troll"), id: "foe-id" };
    const door = { ...textVariable("door", "north"), id: "door-id" };
    const rooms = mapVariable("rooms", VARIABLE_TYPE.TEXT, { north: "cold  hall", south: "cellar" }, "rooms-id");
    const variables = [ResponseVariable, plan, foe, door, rooms, textVariable("blank")];
    const phrases = [
      "attack {{foe-id}}",
      "attack {{foe}}",
      "enter the {{rooms[door]}}",
      "enter the {{rooms.south}}",
      "wait {{blank}}",
      "{{blank}}",
      "find {{nothing}}",
    ];
    const conditions = phrases.map((phrase) => textMeans("plan", phrase));
    const expected = ["attack troll", "enter the cold hall", "enter the cellar", "wait", "find {{nothing}}"];
    expect(getMeaningTargets(conditions, variables)).toEqual([{ variable: plan, key: undefined, phrases: expected }]);

    const run = buildRunStory({
      ...story([fork("f"), node("b", "B")], [path("f", "b", conditions)]),
      variables: variables.filter((v) => !v.isMagic),
    });
    expect(getPhrases(run.nodes.f.transitions[0].requires, run.variables)).toEqual(expected);
  });

  it("leaves out conditions that never hold", () => {
    const variables = [ButtonResponseVariable, LastNodeVariable, numberVariable("gold"), mapVariable("stats", VARIABLE_TYPE.NUMBER)];
    const conditions = [
      responseMeans("go north"),
      textMeans("lastNode", "the hall"),
      textMeans("gold", "rich"),
      { ...textMeans("stats", "strong"), key: "hp" },
      textMeans("deleted", "happy"),
    ];
    expect(getMeaningTargets(conditions, variables)).toEqual([]);
    expect(getMeaningTargets([{ ...responseMeans("l1"), choice: true }], [ResponseVariable])).toEqual([]);
  });
});

describe("getMeaningTest", () => {
  it("lists the closest first, and marks it as the winner, the first of equals", () => {
    expect(getMeaningTest(["a", "b", "c", "d"], [0.3, 0.62, 0.62, 0.1], 25)).toEqual([
      { phrase: "b", percent: 62, passes: true, wins: true },
      { phrase: "c", percent: 62, passes: true, wins: false },
      { phrase: "a", percent: 30, passes: true, wins: false },
      { phrase: "d", percent: 10, passes: false, wins: false },
    ]);
  });

  it("marks none when no phrase reaches it", () => {
    expect(getMeaningTest(["b", "a"], [-0.051, 0.1], 25)).toEqual([
      { phrase: "a", percent: 10, passes: false, wins: false },
      { phrase: "b", percent: -5, passes: false, wins: false },
    ]);
  });
});
