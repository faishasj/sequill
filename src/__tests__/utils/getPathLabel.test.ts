import {
  COMPARATOR,
  Condition,
  CONNECTIVE,
  LastNodeVariable,
  newNode,
  newPath,
  newPortalRefNode,
  NextNodeVariable,
  NodeData,
  Path,
  PATH_TYPE,
  ThisNodeVariable,
  Variable,
  VARIABLE_TYPE,
  VisitsVariable,
} from "@models";
import { getActionVariables, getBranchLabel, getPathChances, getPathLabel, hasPathWeights } from "@utils";
import { link, linkedProse } from "../fixtures/storyBuilder";

const variables: Variable[] = [
  { id: "v-key", name: "hasKey", type: VARIABLE_TYPE.BOOLEAN, initialValue: false },
  { id: "v-gold", name: "gold", type: VARIABLE_TYPE.NUMBER, initialValue: 0 },
  { id: "v-name", name: "name", type: VARIABLE_TYPE.TEXT, initialValue: "" },
  { id: "v-bag", name: "bag", type: VARIABLE_TYPE.LIST, initialValue: [] },
  { id: "v-trust", name: "trust", type: VARIABLE_TYPE.MAP, valueType: VARIABLE_TYPE.NUMBER, initialValue: {} },
  { id: "v-tiles", name: "tiles", type: VARIABLE_TYPE.MAP, valueType: VARIABLE_TYPE.TEXT, initialValue: {} },
];

const pathWith = (...conditions: Condition[]): Path => {
  const path = newPath();
  path.data.conditions = conditions;
  return path;
};

const cond = (
  variable: string,
  comparator: COMPARATOR,
  value: Condition["value"],
  connective?: CONNECTIVE,
): Condition => ({ variable, comparator, value, connective });

const text = (path: Path, source: NodeData, isFirst = true) =>
  getPathLabel(path, source, variables, isFirst)
    .parts.map((p) => p.text)
    .join("");

const textNode = newNode(PATH_TYPE.TEXT).data;

describe("getPathLabel", () => {
  describe("unconditional paths", () => {
    it.each<[string, NodeData, boolean, string]>([
      ["first on a text node", textNode, true, "* always"],
      ["after another path", textNode, false, "* otherwise"],
      ["from an auto node", newNode(PATH_TYPE.AUTO).data, false, "→ continue"],
      ["from a portal reference", newPortalRefNode("p").data, true, "↩ on return"],
    ])("labels a path %s", (_case, source, isFirst, expected) => {
      const label = getPathLabel(newPath(), source, variables, isFirst);
      expect(label).toEqual({ parts: [{ text: expected }], isFallback: true });
    });

    it("labels a random fork's paths random, none of them a fallback", () => {
      const randomFork = { ...newNode().data, isForkNode: true, random: true, pathType: PATH_TYPE.CONDITION };
      expect(getPathLabel(newPath(), randomFork, variables, false)).toEqual({
        parts: [{ text: "⚄ random" }],
        isFallback: false,
      });
    });
  });

  it("labels a function condition with the function's name", () => {
    expect(text(pathWith({ function: "canCraft" }, cond("v-gold", COMPARATOR.GEQ_TO, 3)), textNode)).toBe(
      "ƒ canCraft and gold ≥ 3",
    );
    expect(text(pathWith({ function: "" }), textNode)).toBe("ƒ ?");
  });

  describe("response conditions", () => {
    const buttonNode: NodeData = {
      ...newNode(PATH_TYPE.BUTTON).data,
      pathOptions: { buttons: [{ id: "b1", label: "Walk north" }] },
    };

    it("names the selected button", () => {
      expect(text(pathWith(cond("response", COMPARATOR.EQUAL_TO, "b1")), buttonNode)).toBe(
        "[Walk north]",
      );
    });

    it("negates a button", () => {
      expect(text(pathWith(cond("response", COMPARATOR.NOT_EQUAL_TO, "b1")), buttonNode)).toBe(
        "≠ [Walk north]",
      );
    });

    it("names a selected link by its text", () => {
      const linkNode: NodeData = {
        ...buttonNode,
        content: linkedProse("Go ", link("l1", "Open the door")),
      };
      expect(text(pathWith(cond("response", COMPARATOR.EQUAL_TO, "l1")), linkNode)).toBe(
        "[Open the door]",
      );
    });

    it("names a Text node's link by its text, beside its text paths", () => {
      const linkedText: NodeData = { ...textNode, content: linkedProse("Go ", link("l1", "Open the door")) };
      const linkIs = (id: string): Condition => ({ ...cond("response", COMPARATOR.EQUAL_TO, id), choice: true });
      expect(text(pathWith(linkIs("l1")), linkedText)).toBe("[Open the door]");
      expect(text(pathWith(linkIs("gone")), linkedText)).toBe("[?]");
      expect(text(pathWith(cond("response", COMPARATOR.EQUAL_TO, "l1")), linkedText)).toBe('response = "l1"');
    });

    it("marks a deleted button", () => {
      expect(text(pathWith(cond("response", COMPARATOR.EQUAL_TO, "gone")), buttonNode)).toBe("[?]");
    });

    it("quotes a typed response", () => {
      expect(text(pathWith(cond("response", COMPARATOR.EQUAL_TO, "ada")), textNode)).toBe('response = "ada"');
    });

    it("tags the button with the choice response type", () => {
      const label = getPathLabel(pathWith(cond("response", COMPARATOR.NOT_EQUAL_TO, "b1")), buttonNode, [], true);
      expect(label.parts).toEqual([
        { text: "≠ " },
        { text: "[Walk north]", variableType: VARIABLE_TYPE.BUTTON },
      ]);
    });

    it("names a typed response with the text response type", () => {
      const label = getPathLabel(pathWith(cond("response", COMPARATOR.EQUAL_TO, "ada")), textNode, [], true);
      expect(label.parts[0]).toEqual({ text: "response", variableType: VARIABLE_TYPE.TEXT });
    });

    it("joins a choice with other variables", () => {
      const path = pathWith(
        cond("response", COMPARATOR.EQUAL_TO, "b1"),
        cond("v-key", COMPARATOR.EQUAL_TO, true, CONNECTIVE.AND),
      );
      expect(text(path, buttonNode)).toBe("[Walk north] and hasKey = true");
    });

    it("shows a forgiving match as approximate", () => {
      const lenient = { ...textNode, pathOptions: { ignoreCapitalisation: true } };
      expect(text(pathWith(cond("response", COMPARATOR.EQUAL_TO, "ada")), lenient)).toBe('response ≈ "ada"');
      expect(text(pathWith(cond("response", COMPARATOR.STARTS_WITH, "a")), lenient)).toBe(
        'response starts with "a"',
      );
    });
  });

  describe("variable conditions", () => {
    it("shows a magic variable by its label", () => {
      const label = getPathLabel(
        pathWith(cond(NextNodeVariable.id, COMPARATOR.EQUAL_TO, "n2")),
        textNode,
        [...variables, NextNodeVariable],
        true,
      );
      expect(label.parts[0]).toEqual({ text: "next node", variableType: VARIABLE_TYPE.NODE });
    });

    it("tags the variable part with its type", () => {
      const label = getPathLabel(
        pathWith(cond("v-key", COMPARATOR.EQUAL_TO, true)),
        textNode,
        variables,
        true,
      );
      expect(label).toEqual({
        parts: [
          { text: "hasKey", variableType: VARIABLE_TYPE.BOOLEAN },
          { text: " = true" },
        ],
        isFallback: false,
      });
    });

    it.each<[string, Condition, string]>([
      ["a number", cond("v-gold", COMPARATOR.GEQ_TO, 10), "gold ≥ 10"],
      ["a text value", cond("v-name", COMPARATOR.CONTAINS, "Ada"), 'name contains "Ada"'],
      ["a list", cond("v-bag", COMPARATOR.EQUAL_TO, ["key", "map"]), "bag = [key, map]"],
      ["a list item", cond("v-bag", COMPARATOR.CONTAINS, "key"), 'bag contains "key"'],
      ["a text value over lines, on one", cond("v-name", COMPARATOR.EQUAL_TO, "Ada\nLovelace"), 'name = "Ada↵Lovelace"'],
      ["a list item over lines, on one", cond("v-bag", COMPARATOR.EQUAL_TO, ["a\nb", "c"]), "bag = [a↵b, c]"],
      ["a deleted variable", cond("v-missing", COMPARATOR.EQUAL_TO, 1), "? = 1"],
    ])("formats %s", (_case, condition, expected) => {
      expect(text(pathWith(condition), textNode)).toBe(expected);
    });

    const key = (connective?: CONNECTIVE) => cond("v-key", COMPARATOR.EQUAL_TO, true, connective);
    const gold = (connective?: CONNECTIVE) => cond("v-gold", COMPARATOR.GREATER_THAN, 5, connective);
    const name = (connective?: CONNECTIVE) => cond("v-name", COMPARATOR.EQUAL_TO, "Ada", connective);

    it.each([
      ["only and", [key(), gold(CONNECTIVE.AND), name(CONNECTIVE.AND)], 'hasKey = true and gold > 5 and name = "Ada"'],
      ["only or", [key(), gold(CONNECTIVE.OR), name(CONNECTIVE.OR)], 'hasKey = true or gold > 5 or name = "Ada"'],
      ["a leading and group", [key(), gold(CONNECTIVE.AND), name(CONNECTIVE.OR)], '(hasKey = true and gold > 5) or name = "Ada"'],
      ["a trailing and group", [key(), gold(CONNECTIVE.OR), name(CONNECTIVE.AND)], 'hasKey = true or (gold > 5 and name = "Ada")'],
      [
        "two and groups",
        [key(), gold(CONNECTIVE.AND), name(CONNECTIVE.OR), key(CONNECTIVE.AND)],
        '(hasKey = true and gold > 5) or (name = "Ada" and hasKey = true)',
      ],
      ["a missing connective as and", [key(), gold(), name(CONNECTIVE.OR)], '(hasKey = true and gold > 5) or name = "Ada"'],
    ])("joins %s", (_case, conditions, expected) => {
      expect(text(pathWith(...conditions), textNode)).toBe(expected);
    });
  });

  describe("incomplete conditions", () => {
    const unset = "" as COMPARATOR;
    const buttonNode = newNode(PATH_TYPE.BUTTON).data;

    it.each<[string, Condition, NodeData, string]>([
      ["a typed response without a comparator", cond("response", unset, ""), textNode, "response ?"],
      ["a choice response without a comparator", cond("response", unset, ""), buttonNode, "?"],
      ["a variable without a comparator", cond("v-key", unset, ""), textNode, "hasKey ?"],
      ["a condition without a variable", cond("", unset, ""), textNode, "?"],
    ])("marks %s with ?", (_case, condition, source, expected) => {
      expect(text(pathWith(condition), source)).toBe(expected);
    });
  });
});

describe("path weights", () => {
  const weighted = (weight?: number): Path => {
    const path = newPath();
    if (weight !== undefined) path.data.weight = weight;
    return path;
  };

  it("gives each path its percentage of the total weight", () => {
    expect(getPathChances([weighted(70), weighted(30)])).toEqual([70, 30]);
  });

  it("counts a path without a weight as 1", () => {
    expect(getPathChances([weighted(3), weighted()])).toEqual([75, 25]);
    expect(getPathChances([weighted(), weighted()])).toEqual([50, 50]);
  });

  it("rounds each percentage", () => {
    expect(getPathChances([weighted(), weighted(), weighted()])).toEqual([33, 33, 33]);
  });

  it("reports weights only when a path has one", () => {
    expect(hasPathWeights([weighted(), weighted()])).toBe(false);
    expect(hasPathWeights([weighted(), weighted(1)])).toBe(true);
  });
});

describe("map entry conditions", () => {
  const entry = (variable: string, key: string | undefined, comparator: COMPARATOR, value: Condition["value"]) =>
    text(pathWith({ ...cond(variable, comparator, value), key }), textNode);

  it.each<[string, string, string | undefined, COMPARATOR, Condition["value"], string]>([
    ["a plain literal key with a dot", "v-trust", "ada", COMPARATOR.GEQ_TO, 3, "trust.ada ≥ 3"],
    ["a key picked as a variable in brackets", "v-trust", "{{v-name}}", COMPARATOR.EQUAL_TO, 0, "trust[name] = 0"],
    ["a composite key quoted, with names", "v-tiles", "{{v-gold}},{{v-name}}", COMPARATOR.EQUAL_TO, "floor", 'tiles["{{gold}},{{name}}"] = "floor"'],
    ["a missing key with ?", "v-trust", "", COMPARATOR.EQUAL_TO, 0, "trust[?] = 0"],
    ["exists without a value", "v-tiles", "x", COMPARATOR.EXISTS, "", "tiles.x exists"],
    ["missing without a value", "v-tiles", "x", COMPARATOR.NOT_EXISTS, "", "tiles.x missing"],
  ])("labels %s", (_case, variable, key, comparator, value, expected) => {
    expect(entry(variable, key, comparator, value)).toBe(expected);
  });

  it("labels a visits key by its node's label, given only the story's variables", () => {
    const condition = { ...cond(VisitsVariable.id, COMPARATOR.GEQ_TO, 2), key: "node-cave" };
    const label = getPathLabel(pathWith(condition), textNode, variables, true, { "node-cave": "Cave" });
    expect(label.parts.map((p) => p.text).join("")).toBe("visits[Cave] ≥ 2");
  });

  describe("node values", () => {
    const nodeLabels = { "node-cave": "Cave" };
    const nodeText = (value: string, readable = [...variables, LastNodeVariable, NextNodeVariable]) =>
      getPathLabel(pathWith(cond(LastNodeVariable.id, COMPARATOR.EQUAL_TO, value)), textNode, readable, true, nodeLabels)
        .parts.map((p) => p.text)
        .join("");

    it("labels a node by its label, unquoted", () => {
      expect(nodeText("node-cave")).toBe("last node = Cave");
    });

    it("labels a node variable by its label for the phase", () => {
      expect(nodeText("{{nextNode}}")).toBe("last node = next node");
      expect(nodeText("{{nextNode}}", [...variables, LastNodeVariable, ThisNodeVariable])).toBe("last node = this node");
    });

    it("shows ? for a deleted node or none picked", () => {
      expect(nodeText("gone")).toBe("last node = ?");
      expect(nodeText("")).toBe("last node = ?");
    });
  });

  it("names turns, given only the story's variables", () => {
    expect(text(pathWith(cond("turns", COMPARATOR.LESS_THAN, 3)), textNode)).toBe("turns < 3");
  });

  it("shows a Number expression as typed", () => {
    expect(text(pathWith(cond("v-gold", COMPARATOR.GEQ_TO, "random(1, 10)")), textNode)).toBe(
      "gold ≥ random(1, 10)",
    );
  });
});

describe("getBranchLabel", () => {
  const text = (parts: { text: string }[]) => parts.map((p) => p.text).join("");
  const hasKey: Condition = { variable: "v-key", comparator: COMPARATOR.EQUAL_TO, value: true };

  it("reads `always` for a first branch without conditions and `otherwise` for a later one", () => {
    expect(text(getBranchLabel([], true, variables))).toBe("always");
    expect(text(getBranchLabel([], false, variables))).toBe("otherwise");
  });

  it("prefixes conditions with `if`, or `otherwise if` after the first branch", () => {
    expect(text(getBranchLabel([hasKey], true, variables))).toBe("if hasKey = true");
    expect(text(getBranchLabel([hasKey], false, variables))).toBe("otherwise if hasKey = true");
  });

  it("reads `random`, or `random if`, for every branch of a random conditional", () => {
    expect(text(getBranchLabel([], true, variables, true))).toBe("random");
    expect(text(getBranchLabel([], false, variables, true))).toBe("random");
    expect(text(getBranchLabel([hasKey], false, variables, true))).toBe("random if hasKey = true");
  });

  it("names a condition on response as the last reply", () => {
    const onEnter = getActionVariables("enter", PATH_TYPE.BUTTON, variables);
    const said = { variable: "response", comparator: COMPARATOR.EQUAL_TO, value: "Ada" } as Condition;
    expect(text(getBranchLabel([said], true, onEnter))).toBe('if last response = "Ada"');
  });
});
