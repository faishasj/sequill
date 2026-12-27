import { COMPARATOR, Condition, PATH_TYPE } from "@models";
import { CopiedFrom, getPastablePaths, pasteActions, pastePaths } from "@utils";
import { fork, link, linkNode, node, path, portalRef, responseIs, responseMeans, set } from "../fixtures/storyBuilder";

const row = { id: "row", label: "Row" };
const swim = { id: "swim", label: "Swim" };
const buttons = (...choices: { id: string; label: string }[]) => ({
  pathType: PATH_TYPE.BUTTON,
  pathOptions: { buttons: choices },
});
const from = (...copied: { id: string; label: string }[]): CopiedFrom => ({
  nodeId: "a",
  buttons: copied,
  links: [],
  variables: [],
});
const goldIs = (value: string): Condition => ({ variable: "gold", comparator: COMPARATOR.EQUAL_TO, value });
const linkIs = (value: string): Condition => ({ ...responseIs(value), choice: true });
const conditions = (pasted: ReturnType<typeof pastePaths>) => pasted.paths.map((p) => p.data.conditions);

describe("getPastablePaths", () => {
  const nodes = [
    node("a", "A"),
    node("b", "B"),
    portalRef("ref", "cave"),
    node("inside", "Inside", { portalMembership: "cave" }),
    node("deeper", "Deeper", { portalMembership: "cave" }),
  ];
  const find = (id: string) => nodes.find((n) => n.id === id);

  it("keeps paths whose target is on the node's graph", () => {
    const paths = [path("a", "b"), path("a", "ref"), path("inside", "deeper"), path("a", "deleted")];
    expect(getPastablePaths(paths, from(), find("b"), nodes, [])).toEqual([paths[0], paths[1]]);
    expect(getPastablePaths(paths, from(), find("deeper"), nodes, [])).toEqual([paths[2]]);
  });

  it("allows none on an end node or a portal exit", () => {
    const paths = [path("a", "b")];
    expect(getPastablePaths(paths, from(), node("end", "End", { isEndNode: true }), nodes, [])).toEqual([]);
    expect(getPastablePaths(paths, from(), node("exit", "Exit", { isPortalExit: true }), nodes, [])).toEqual([]);
  });
});

describe("pastePaths", () => {
  it("copies targets, conditions and weights with new IDs", () => {
    const copied = { ...path("a", "b", [{ ...goldIs("5"), id: "c1" }]), selected: true };
    copied.data.weight = 3;
    const { paths, order, addedChoices } = pastePaths([copied], from(), fork("f"), [], []);
    expect(paths).toEqual([
      { id: expect.any(String), source: "f", target: "b", data: { conditions: [{ ...goldIs("5"), id: expect.any(String) }], weight: 3 } },
    ]);
    expect(paths[0].id).not.toBe(copied.id);
    expect(paths[0].data.conditions[0].id).not.toBe("c1");
    expect(order).toEqual([paths[0].id]);
    expect(addedChoices).toEqual([]);
  });

  it("puts copies with conditions above the path without any, and the rest at the end", () => {
    const first = path("f", "x", [goldIs("1")]);
    const otherwise = path("f", "y");
    const { paths, order } = pastePaths([path("a", "b"), path("a", "c", [goldIs("2")])], from(), fork("f"), [first, otherwise], []);
    expect(order).toEqual([first.id, paths[1].id, otherwise.id, paths[0].id]);
  });

  it("keeps the copied order when every path has conditions", () => {
    const first = path("f", "x", [goldIs("1")]);
    const { paths, order } = pastePaths([path("a", "b"), path("a", "c", [goldIs("2")])], from(), fork("f"), [first], []);
    expect(order).toEqual([first.id, paths[0].id, paths[1].id]);
  });

  it("uses the choice with the same label, and adds the ones a Choice node lacks once", () => {
    const target = node("t", "T", buttons({ id: "own-row", label: "Row" }));
    const pasted = pastePaths(
      [path("a", "b", [responseIs("row")]), path("a", "c", [responseIs("swim")]), path("a", "d", [responseIs("swim")])],
      from(row, swim),
      target,
      [],
      [],
    );
    const [added] = pasted.addedChoices;
    expect(pasted.addedChoices).toEqual([{ id: expect.any(String), label: "Swim" }]);
    expect(added.id).not.toBe("swim");
    expect(pasted.data.pathOptions.buttons).toEqual([{ id: "own-row", label: "Row" }, added]);
    expect(conditions(pasted)).toMatchObject([[{ value: "own-row" }], [{ value: added.id }], [{ value: added.id }]]);
  });

  it("keeps the choice when pasted into the node it came from, even if two share a label", () => {
    const target = node("t", "T", buttons({ id: "other", label: "Row" }, row));
    const pasted = pastePaths([path("t", "b", [responseIs("row")])], { ...from(row), nodeId: "t" }, target, [], []);
    expect(pasted.data).toBe(target.data);
    expect(conditions(pasted)).toMatchObject([[{ value: "row" }]]);
  });

  it("selects a Text node's link of the same label, or else expects it as a typed reply", () => {
    const target = linkNode("t", [link("own-row", "Row")], { pathType: PATH_TYPE.TEXT });
    const pasted = pastePaths([path("a", "b", [responseIs("row"), responseIs("swim")])], from(row, swim), target, [], []);
    const [[onRow, onSwim]] = conditions(pasted);
    expect(onRow).toMatchObject(linkIs("own-row"));
    expect(onSwim).toMatchObject(responseIs("Swim"));
    expect(onSwim).not.toHaveProperty("choice");
    expect(pasted.addedChoices).toEqual([]);
  });

  it("turns a link into a choice on a Choice node", () => {
    const pasted = pastePaths([path("a", "b", [linkIs("row")])], from(row), node("t", "T", buttons()), [], []);
    const [[condition]] = conditions(pasted);
    expect(pasted.addedChoices).toEqual([{ id: condition.value, label: "Row" }]);
    expect(condition).not.toHaveProperty("choice");
  });

  it("compares with the label on a fork, which reads the last response", () => {
    const pasted = pastePaths([path("a", "b", [linkIs("row")])], from(row), fork("f"), [], []);
    const [[condition]] = conditions(pasted);
    expect(condition).toEqual({ ...responseIs("Row"), id: expect.any(String) });
  });

  it("leaves typed replies as they were", () => {
    const typed = [responseIs("hello"), responseMeans("a greeting")];
    const pasted = pastePaths([path("a", "b", typed)], from(row), node("t", "T"), [], []);
    expect(conditions(pasted)).toMatchObject([typed]);
  });
});

describe("pasteActions", () => {
  const groups = [{ id: "g1", ...set("gold", 5)[0], conditions: [responseIs("row")] }, set("gold", 6)[0]];

  it("adds copies with new IDs to the end of the section", () => {
    const target = node("t", "T", { onEnter: set("hp", 1), onExit: set("hp", 2) });
    const pasted = pasteActions(groups.slice(1), from(), target, "onExit", []);
    expect(pasted.data.onEnter).toBe(target.data.onEnter);
    expect(pasted.data.onExit).toEqual([...set("hp", 2), { id: expect.any(String), ...set("gold", 6)[0] }]);
    expect(pasted.groups).toEqual(pasted.data.onExit.slice(1));
  });

  it("adds a choice an On exit condition needs, and compares with its label On enter", () => {
    const target = node("t", "T", buttons());
    const onExit = pasteActions(groups, from(row), target, "onExit", []);
    expect(onExit.data.pathOptions.buttons).toEqual([{ id: expect.any(String), label: "Row" }]);
    expect(onExit.groups[0].conditions).toMatchObject([{ value: onExit.addedChoices[0].id }]);

    const onEnter = pasteActions(groups, from(row), target, "onEnter", []);
    expect(onEnter.addedChoices).toEqual([]);
    expect(onEnter.groups[0].conditions).toMatchObject([responseIs("Row")]);
  });

  it("finds the choice for the last response's text when moved from On enter to On exit", () => {
    const copied = [{ ...set("gold", 5)[0], conditions: [responseIs("Row")] }];
    const pasted = pasteActions(copied, from(), node("t", "T", buttons(row)), "onExit", []);
    expect(pasted.groups[0].conditions).toMatchObject([responseIs("row")]);
  });
});
