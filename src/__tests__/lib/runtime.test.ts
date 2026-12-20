import {
  createRuntimeScope,
  doAction,
  evaluateExpression,
  executeActionGroup,
  formatValue,
  getContent,
  getExpressionError,
  met,
  meets,
  RuntimeCondition,
  RuntimeDisplay,
  RuntimeVariable,
  RuntimeVariableMap,
  trueValue,
} from "../../lib/runtime";

const textVar = (value: string) => ({
  id: "v",
  type: "TEXT",
  value,
});

const numberVar = (value: number) => ({
  id: "v",
  type: "NUMBER",
  value,
});

const boolVar = (value: boolean) => ({
  id: "v",
  type: "BOOLEAN",
  value,
});

const listVar = (value: string[]) => ({
  id: "v",
  type: "LIST",
  value,
});

const vars = (map: Record<string, RuntimeVariable>): RuntimeVariableMap => map;

describe("getContent", () => {
  it("returns content unchanged when there are no placeholders", () => {
    const variables: RuntimeVariableMap = {};
    expect(getContent("Hello world", variables)).toBe("Hello world");
  });

  it("interpolates a variable placeholder", () => {
    const variables = vars({ name: { id: "name", type: "TEXT", value: "Alice" } });
    expect(getContent("Hello {{name}}", variables)).toBe("Hello Alice");
  });

  it("interpolates multiple placeholders", () => {
    const variables = vars({
      first: { id: "first", type: "TEXT", value: "John" },
      last: { id: "last", type: "TEXT", value: "Doe" },
    });
    expect(getContent("{{first}} {{last}}", variables)).toBe("John Doe");
  });

  it("treats {{response}} as the response variable", () => {
    const variables = vars({
      response: { id: "response", type: "TEXT", value: "hello" },
    });
    expect(getContent("You said: {{response}}", variables)).toBe(
      "You said: hello"
    );
  });

  it("leaves a placeholder naming no variable as written", () => {
    const variables: RuntimeVariableMap = {};
    expect(getContent("Hi {{missing}}", variables)).toBe("Hi {{missing}}");
  });
});

describe("trueValue", () => {
  const noVars: RuntimeVariableMap = {};

  it("returns a non-string value unchanged", () => {
    expect(trueValue(42, "NUMBER", noVars)).toBe(42);
    expect(trueValue(true, "BOOLEAN", noVars)).toBe(true);
  });

  it("returns a Text string as-is", () => {
    expect(trueValue("hello", "TEXT", noVars)).toBe("hello");
  });

  it("casts a string to Number", () => {
    expect(trueValue("10", "NUMBER", noVars)).toBe(10);
    expect(trueValue("3.14", "NUMBER", noVars)).toBe(3.14);
  });

  it("casts the string 'true' to boolean true", () => {
    expect(trueValue("true", "BOOLEAN", noVars)).toBe(true);
  });

  it("casts any other string to boolean false", () => {
    expect(trueValue("false", "BOOLEAN", noVars)).toBe(false);
    expect(trueValue("yes", "BOOLEAN", noVars)).toBe(false);
  });

  it("splits a comma-separated string into a List", () => {
    expect(trueValue("a,b,c", "LIST", noVars)).toEqual(["a", "b", "c"]);
  });

  it("interpolates before splitting into a List", () => {
    const variables = vars({ item: { id: "item", type: "TEXT", value: "sword" } });
    expect(trueValue("a,{{item}}", "LIST", variables)).toEqual(["a", "sword"]);
  });
});

describe("met", () => {
  describe("EQUAL_TO", () => {
    it("returns true when text values match exactly (TEST 1A)", () => {
      const variables = vars({ response: textVar("hello") });
      expect(
        met({ variable: "response", comparator: "EQUAL_TO", value: "hello" }, variables)
      ).toBe(true);
    });

    it("returns false when text values do not match exactly", () => {
      const variables = vars({ response: textVar("Hello") });
      expect(
        met({ variable: "response", comparator: "EQUAL_TO", value: "hello" }, variables)
      ).toBe(false);
    });

    it("matches a response against a value over lines as if each line break were a space", () => {
      const variables = vars({ response: textVar("open sesame") });
      expect(met({ variable: "response", comparator: "EQUAL_TO", value: "open\nsesame" }, variables)).toBe(true);
    });

    it("compares other text variables' line breaks exactly", () => {
      const variables = vars({ note: textVar("open sesame") });
      expect(met({ variable: "note", comparator: "EQUAL_TO", value: "open\nsesame" }, variables)).toBe(false);
    });

    it("matches a typed number against the number as entered (TEST 5A)", () => {
      const variables = vars({ response: textVar("10") });
      expect(
        met({ variable: "response", comparator: "EQUAL_TO", value: "10" }, variables)
      ).toBe(true);
    });

    it("doesn't match a number spelled out (TEST 5A)", () => {
      const variables = vars({ response: textVar("ten") });
      expect(
        met({ variable: "response", comparator: "EQUAL_TO", value: "10" }, variables)
      ).toBe(false);
    });

    it("compares numbers", () => {
      const variables = vars({ count: numberVar(10) });
      expect(
        met({ variable: "count", comparator: "EQUAL_TO", value: 10 }, variables)
      ).toBe(true);
    });

    it("casts a Number variable's value as entered to a number", () => {
      const variables = vars({ count: numberVar(10) });
      expect(
        met({ variable: "count", comparator: "EQUAL_TO", value: "10" }, variables)
      ).toBe(true);
    });

    it("compares booleans", () => {
      const variables = vars({ flag: boolVar(true) });
      expect(
        met({ variable: "flag", comparator: "EQUAL_TO", value: true }, variables)
      ).toBe(true);
    });
  });

  describe("NOT_EQUAL_TO", () => {
    it("returns true when text values differ (TEST 1D)", () => {
      const variables = vars({ response: textVar("not hello") });
      expect(
        met({ variable: "response", comparator: "NOT_EQUAL_TO", value: "hello" }, variables)
      ).toBe(true);
    });

    it("returns false when values are equal", () => {
      const variables = vars({ response: textVar("hello") });
      expect(
        met({ variable: "response", comparator: "NOT_EQUAL_TO", value: "hello" }, variables)
      ).toBe(false);
    });

    it("passes a typed number other than the one entered (TEST 5B)", () => {
      const variables = vars({ response: textVar("9") });
      expect(
        met({ variable: "response", comparator: "NOT_EQUAL_TO", value: "10" }, variables)
      ).toBe(true);
    });

    it("compares numbers", () => {
      const variables = vars({ count: numberVar(9) });
      expect(
        met({ variable: "count", comparator: "NOT_EQUAL_TO", value: 10 }, variables)
      ).toBe(true);
    });
  });

  describe("numeric comparators", () => {
    it("GREATER_THAN: true when v1 > v2", () => {
      const variables = vars({ n: numberVar(5) });
      expect(met({ variable: "n", comparator: "GREATER_THAN", value: 3 }, variables)).toBe(true);
      expect(met({ variable: "n", comparator: "GREATER_THAN", value: 5 }, variables)).toBe(false);
    });

    it("LESS_THAN: true when v1 < v2", () => {
      const variables = vars({ n: numberVar(2) });
      expect(met({ variable: "n", comparator: "LESS_THAN", value: 5 }, variables)).toBe(true);
      expect(met({ variable: "n", comparator: "LESS_THAN", value: 2 }, variables)).toBe(false);
    });

    it("GEQ_TO", () => {
      const variables = vars({ n: numberVar(5) });
      expect(met({ variable: "n", comparator: "GEQ_TO", value: 5 }, variables)).toBe(true);
      expect(met({ variable: "n", comparator: "GEQ_TO", value: 6 }, variables)).toBe(false);
    });

    it("LEQ_TO", () => {
      const variables = vars({ n: numberVar(5) });
      expect(met({ variable: "n", comparator: "LEQ_TO", value: 5 }, variables)).toBe(true);
      expect(met({ variable: "n", comparator: "LEQ_TO", value: 4 }, variables)).toBe(false);
    });
  });

  describe("CONTAINS", () => {
    it("returns true when text contains substring (TEST 1E)", () => {
      const variables = vars({ response: textVar("hello world") });
      expect(
        met({ variable: "response", comparator: "CONTAINS", value: "hello" }, variables)
      ).toBe(true);
    });

    it("returns false when text does not contain substring", () => {
      const variables = vars({ response: textVar("world") });
      expect(
        met({ variable: "response", comparator: "CONTAINS", value: "hello" }, variables)
      ).toBe(false);
    });

    it("returns true when list contains element", () => {
      const variables = vars({ inv: listVar(["torch", "dirt"]) });
      expect(
        met({ variable: "inv", comparator: "CONTAINS", value: "torch" }, variables)
      ).toBe(true);
    });
  });

  describe("NOT_CONTAINS", () => {
    it("returns true when text does not contain substring (TEST 1F)", () => {
      const variables = vars({ response: textVar("bye world") });
      expect(
        met({ variable: "response", comparator: "NOT_CONTAINS", value: "hello" }, variables)
      ).toBe(true);
    });

    it("returns false when text contains the substring", () => {
      const variables = vars({ response: textVar("hello world") });
      expect(
        met({ variable: "response", comparator: "NOT_CONTAINS", value: "hello" }, variables)
      ).toBe(false);
    });
  });

  describe("CONTAINS_WORD", () => {
    it("returns true when word is present", () => {
      const variables = vars({ t: textVar("the quick brown fox") });
      expect(
        met({ variable: "t", comparator: "CONTAINS_WORD", value: "quick" }, variables)
      ).toBe(true);
    });

    it("returns false when only substring (not whole word) is present", () => {
      const variables = vars({ t: textVar("quickly") });
      expect(
        met({ variable: "t", comparator: "CONTAINS_WORD", value: "quick" }, variables)
      ).toBe(false);
    });
  });

  describe("NOT_CONTAINS_WORD", () => {
    it("returns true when word is absent", () => {
      const variables = vars({ t: textVar("the quick brown fox") });
      expect(
        met({ variable: "t", comparator: "NOT_CONTAINS_WORD", value: "slow" }, variables)
      ).toBe(true);
    });

    it("returns false when word is present", () => {
      const variables = vars({ t: textVar("the quick brown fox") });
      expect(
        met({ variable: "t", comparator: "NOT_CONTAINS_WORD", value: "quick" }, variables)
      ).toBe(false);
    });
  });

  describe("STARTS_WITH", () => {
    it("returns true when string starts with prefix", () => {
      const variables = vars({ t: textVar("hello world") });
      expect(
        met({ variable: "t", comparator: "STARTS_WITH", value: "hello" }, variables)
      ).toBe(true);
    });

    it("returns false when string does not start with prefix", () => {
      const variables = vars({ t: textVar("world hello") });
      expect(
        met({ variable: "t", comparator: "STARTS_WITH", value: "hello" }, variables)
      ).toBe(false);
    });
  });

  // Regression: v2.endsWith(v2) always returned true.
  describe("ENDS_WITH", () => {
    it("returns true when string ends with suffix", () => {
      const variables = vars({ t: textVar("hello world") });
      expect(
        met({ variable: "t", comparator: "ENDS_WITH", value: "world" }, variables)
      ).toBe(true);
    });

    it("returns false when string does not end with suffix (regression: v2.endsWith(v2))", () => {
      const variables = vars({ t: textVar("hello world") });
      expect(
        met({ variable: "t", comparator: "ENDS_WITH", value: "hello" }, variables)
      ).toBe(false);
    });
  });

  it("returns false for an unknown variable", () => {
    const variables: RuntimeVariableMap = {};
    expect(
      met({ variable: "missing", comparator: "EQUAL_TO", value: "x" }, variables)
    ).toBe(false);
  });
});

describe("meets", () => {
  it("returns true for empty conditions", () => {
    expect(meets([], {})).toBe(true);
  });

  it("returns true for null/undefined conditions", () => {
    expect(meets(null as any, {})).toBe(true);
    expect(meets(undefined as any, {})).toBe(true);
  });

  it("single condition: passes when met", () => {
    const variables = vars({ response: textVar("hello") });
    expect(
      meets(
        [{ variable: "response", comparator: "EQUAL_TO", value: "hello" }],
        variables
      )
    ).toBe(true);
  });

  it("single condition: fails when not met", () => {
    const variables = vars({ response: textVar("world") });
    expect(
      meets(
        [{ variable: "response", comparator: "EQUAL_TO", value: "hello" }],
        variables
      )
    ).toBe(false);
  });

  it("multiple AND conditions: all must pass (TEST 3B)", () => {
    const variables = vars({ response: textVar("apple orange") });
    expect(
      meets(
        [
          { variable: "response", comparator: "CONTAINS", value: "apple" },
          { connective: "AND", variable: "response", comparator: "CONTAINS", value: "orange" },
        ],
        variables
      )
    ).toBe(true);
  });

  it("multiple AND conditions: fails if any fails (TEST 3B)", () => {
    const variables = vars({ response: textVar("apple") });
    expect(
      meets(
        [
          { variable: "response", comparator: "CONTAINS", value: "apple" },
          { connective: "AND", variable: "response", comparator: "CONTAINS", value: "orange" },
        ],
        variables
      )
    ).toBe(false);
  });

  it("OR conditions: passes if first group satisfied (TEST 3A)", () => {
    const variables = vars({ response: textVar("apple") });
    expect(
      meets(
        [
          { variable: "response", comparator: "CONTAINS", value: "apple" },
          { connective: "OR", variable: "response", comparator: "CONTAINS", value: "orange" },
        ],
        variables
      )
    ).toBe(true);
  });

  it("OR conditions: passes if second group satisfied (TEST 3A)", () => {
    const variables = vars({ response: textVar("orange") });
    expect(
      meets(
        [
          { variable: "response", comparator: "CONTAINS", value: "apple" },
          { connective: "OR", variable: "response", comparator: "CONTAINS", value: "orange" },
        ],
        variables
      )
    ).toBe(true);
  });

  it("OR conditions: fails when neither group satisfied (TEST 3A)", () => {
    const variables = vars({ response: textVar("banana") });
    expect(
      meets(
        [
          { variable: "response", comparator: "CONTAINS", value: "apple" },
          { connective: "OR", variable: "response", comparator: "CONTAINS", value: "orange" },
        ],
        variables
      )
    ).toBe(false);
  });

  it("AND + OR: (apple AND orange) OR (pear AND banana) — satisfies second group (TEST 3C)", () => {
    const variables = vars({ response: textVar("pear banana") });
    expect(
      meets(
        [
          { variable: "response", comparator: "CONTAINS", value: "apple" },
          { connective: "AND", variable: "response", comparator: "CONTAINS", value: "orange" },
          { connective: "OR", variable: "response", comparator: "CONTAINS", value: "pear" },
          { connective: "AND", variable: "response", comparator: "CONTAINS", value: "banana" },
        ],
        variables
      )
    ).toBe(true);
  });

  it("AND + OR: fails when only one from each group (TEST 3C)", () => {
    const variables = vars({ response: textVar("apple banana") });
    expect(
      meets(
        [
          { variable: "response", comparator: "CONTAINS", value: "apple" },
          { connective: "AND", variable: "response", comparator: "CONTAINS", value: "orange" },
          { connective: "OR", variable: "response", comparator: "CONTAINS", value: "pear" },
          { connective: "AND", variable: "response", comparator: "CONTAINS", value: "banana" },
        ],
        variables
      )
    ).toBe(false);
  });
});

describe("doAction", () => {
  describe("Text variable", () => {
    it("SET: replaces value (TEST 4A)", () => {
      const variables: RuntimeVariableMap = { v1: textVar("old") };
      doAction({ variable: "v1", action: "SET", value: "new" }, variables);
      expect(variables["v1"].value).toBe("new");
    });

    it("APPEND: concatenates value (TEST 4B)", () => {
      const variables: RuntimeVariableMap = { v1: textVar("hello") };
      doAction({ variable: "v1", action: "APPEND", value: " world" }, variables);
      expect(variables["v1"].value).toBe("hello world");
    });
  });

  describe("Number variable", () => {
    it("SET", () => {
      const variables: RuntimeVariableMap = { n: numberVar(0) };
      doAction({ variable: "n", action: "SET", value: 42 }, variables);
      expect(variables["n"].value).toBe(42);
    });

    it("ADD", () => {
      const variables: RuntimeVariableMap = { n: numberVar(5) };
      doAction({ variable: "n", action: "ADD", value: 3 }, variables);
      expect(variables["n"].value).toBe(8);
    });

    it("SUBTRACT", () => {
      const variables: RuntimeVariableMap = { n: numberVar(10) };
      doAction({ variable: "n", action: "SUBTRACT", value: 4 }, variables);
      expect(variables["n"].value).toBe(6);
    });

    it("MULTIPLY (regression: was missing *= assignment)", () => {
      const variables: RuntimeVariableMap = { n: numberVar(5) };
      doAction({ variable: "n", action: "MULTIPLY", value: 3 }, variables);
      expect(variables["n"].value).toBe(15);
    });

    it("DIVIDE", () => {
      const variables: RuntimeVariableMap = { n: numberVar(10) };
      doAction({ variable: "n", action: "DIVIDE", value: 2 }, variables);
      expect(variables["n"].value).toBe(5);
    });
  });

  describe("Boolean variable", () => {
    it("SET", () => {
      const variables: RuntimeVariableMap = { b: boolVar(false) };
      doAction({ variable: "b", action: "SET", value: true }, variables);
      expect(variables["b"].value).toBe(true);
    });

    it("NOT", () => {
      const variables: RuntimeVariableMap = { b: boolVar(true) };
      doAction({ variable: "b", action: "NOT", value: true }, variables);
      expect(variables["b"].value).toBe(false);
    });

    it("AND", () => {
      const variables: RuntimeVariableMap = { b: boolVar(true) };
      doAction({ variable: "b", action: "AND", value: false }, variables);
      expect(variables["b"].value).toBe(false);
    });

    it("OR", () => {
      const variables: RuntimeVariableMap = { b: boolVar(false) };
      doAction({ variable: "b", action: "OR", value: true }, variables);
      expect(variables["b"].value).toBe(true);
    });
  });

  describe("List variable", () => {
    it("SET: replaces the list", () => {
      const variables: RuntimeVariableMap = { l: listVar(["a", "b"]) };
      doAction({ variable: "l", action: "SET", value: ["x"] }, variables);
      expect(variables["l"].value).toEqual(["x"]);
    });

    it("SET: copies another list variable", () => {
      const variables: RuntimeVariableMap = {
        l: listVar(["a"]),
        other: { id: "other", type: "LIST", value: ["x", "y"] },
      };
      doAction({ variable: "l", action: "SET", value: "{{other}}" }, variables);
      expect(variables["l"].value).toEqual(["x", "y"]);
    });

    it("APPEND: adds item to list", () => {
      const variables: RuntimeVariableMap = { l: listVar(["a"]) };
      doAction({ variable: "l", action: "APPEND", value: "b" }, variables);
      expect(variables["l"].value).toEqual(["a", "b"]);
    });

    it("APPEND: adds a variable's value", () => {
      const variables: RuntimeVariableMap = {
        l: listVar(["a"]),
        item: { id: "item", type: "TEXT", value: "sword" },
      };
      doAction({ variable: "l", action: "APPEND", value: "{{item}}" }, variables);
      expect(variables["l"].value).toEqual(["a", "sword"]);
    });

    it("REMOVE: removes matching items", () => {
      const variables: RuntimeVariableMap = { l: listVar(["torch", "dirt", "sword"]) };
      doAction({ variable: "l", action: "REMOVE", value: ["dirt"] }, variables);
      expect(variables["l"].value).toEqual(["torch", "sword"]);
    });
  });

  it("does nothing for unknown variable", () => {
    const variables: RuntimeVariableMap = {};
    expect(() =>
      doAction({ variable: "missing", action: "SET", value: "x" }, variables)
    ).not.toThrow();
  });
});

describe("executeActionGroup", () => {
  it("executes actions when conditions are met", () => {
    const variables: RuntimeVariableMap = {
      flag: boolVar(true),
      n: numberVar(0),
    };
    executeActionGroup(
      {
        actions: [{ variable: "n", action: "SET", value: 99 }],
        conditions: [{ variable: "flag", comparator: "EQUAL_TO", value: true }],
      },
      variables
    );
    expect(variables["n"].value).toBe(99);
  });

  it("skips actions when conditions are not met", () => {
    const variables: RuntimeVariableMap = {
      flag: boolVar(false),
      n: numberVar(0),
    };
    executeActionGroup(
      {
        actions: [{ variable: "n", action: "SET", value: 99 }],
        conditions: [{ variable: "flag", comparator: "EQUAL_TO", value: true }],
      },
      variables
    );
    expect(variables["n"].value).toBe(0);
  });

  it("executes actions when there are no conditions", () => {
    const variables: RuntimeVariableMap = { n: numberVar(0) };
    executeActionGroup(
      { actions: [{ variable: "n", action: "SET", value: 7 }] },
      variables
    );
    expect(variables["n"].value).toBe(7);
  });
});

describe("map variables", () => {
  const mapVar = (valueType: string, value: Record<string, unknown> = {}): RuntimeVariable => ({
    id: "m",
    type: "MAP",
    valueType,
    value,
  });

  describe("getContent", () => {
    it("shows a literal-key entry, keeping dots after the first in the key", () => {
      const variables = vars({ m: mapVar("NUMBER", { alice: 3, "a.b": 4 }) });
      expect(getContent("{{m.alice}} {{m.a.b}}", variables)).toBe("3 4");
    });

    it("shows an entry keyed by another variable's value", () => {
      const variables = vars({ m: mapVar("TEXT", { cave: "dark" }), k: { id: "k", type: "TEXT", value: "cave" } });
      expect(getContent("It is {{m[k]}}.", variables)).toBe("It is dark.");
    });

    it("shows a missing entry as the value type's default", () => {
      expect(getContent("{{m.nobody}}", vars({ m: mapVar("NUMBER") }))).toBe("0");
      expect(getContent("[{{m.nobody}}]", vars({ m: mapVar("TEXT") }))).toBe("[]");
    });

    it("shows a whole map as its entries", () => {
      const variables = vars({ m: mapVar("NUMBER", { alice: 3, bob: 1 }) });
      expect(getContent("{{m}}", variables)).toBe("alice: 3, bob: 1");
    });

    it("leaves entry syntax as typed on an unknown map, an unknown key variable or a non-map", () => {
      const variables = vars({ m: mapVar("TEXT"), t: { id: "t", type: "TEXT", value: "x" } });
      expect(getContent("{{nope.a}} {{m[nope]}} {{t.a}}", variables)).toBe("{{nope.a}} {{m[nope]}} {{t.a}}");
    });

    it("never reads inherited properties as entries", () => {
      expect(getContent("[{{m.constructor}}]", vars({ m: mapVar("TEXT") }))).toBe("[]");
    });
  });

  describe("met", () => {
    it("compares an entry with its value type's comparators", () => {
      const variables = vars({ m: mapVar("NUMBER", { alice: 5 }) });
      expect(met({ variable: "m", key: "alice", comparator: "GEQ_TO", value: 3 }, variables)).toBe(true);
      expect(met({ variable: "m", key: "alice", comparator: "LESS_THAN", value: 3 }, variables)).toBe(false);
    });

    it("fills {{…}} in the key, so keys can combine variables", () => {
      const variables = vars({
        m: mapVar("TEXT", { "3,4": "floor" }),
        x: { id: "x", type: "NUMBER", value: 3 },
        y: { id: "y", type: "NUMBER", value: 4 },
      });
      expect(met({ variable: "m", key: "{{x}},{{y}}", comparator: "EQUAL_TO", value: "floor" }, variables)).toBe(true);
    });

    it("compares a missing entry as the default, so it falls through", () => {
      const variables = vars({ m: mapVar("TEXT") });
      expect(met({ variable: "m", key: "9,9", comparator: "EQUAL_TO", value: "floor" }, variables)).toBe(false);
      expect(met({ variable: "m", key: "9,9", comparator: "EQUAL_TO", value: "" }, variables)).toBe(true);
    });

    it("checks whether an entry exists", () => {
      const variables = vars({ m: mapVar("BOOLEAN", { seen: false }) });
      expect(met({ variable: "m", key: "seen", comparator: "EXISTS", value: "" }, variables)).toBe(true);
      expect(met({ variable: "m", key: "other", comparator: "EXISTS", value: "" }, variables)).toBe(false);
      expect(met({ variable: "m", key: "other", comparator: "NOT_EXISTS", value: "" }, variables)).toBe(true);
    });

    it("checks list entries for an item", () => {
      const variables = vars({ m: mapVar("LIST", { alice: ["sword"] }) });
      expect(met({ variable: "m", key: "alice", comparator: "CONTAINS", value: "sword" }, variables)).toBe(true);
      expect(met({ variable: "m", key: "bob", comparator: "CONTAINS", value: "sword" }, variables)).toBe(false);
    });

    it("is false without a key", () => {
      expect(met({ variable: "m", comparator: "EQUAL_TO", value: "" }, vars({ m: mapVar("TEXT") }))).toBe(false);
    });
  });

  describe("doAction", () => {
    it("counts up from a missing entry's default", () => {
      const variables = vars({ m: mapVar("NUMBER"), n: { id: "n", type: "NODE", value: "node-1" } });
      doAction({ variable: "m", key: "{{n}}", action: "ADD", value: 1 }, variables);
      doAction({ variable: "m", key: "{{n}}", action: "ADD", value: 1 }, variables);
      expect(variables["m"].value).toEqual({ "node-1": 2 });
    });

    it("sets one entry and keeps the others in order", () => {
      const variables = vars({ m: mapVar("TEXT", { a: "1", b: "2", c: "3" }) });
      doAction({ variable: "m", key: "b", action: "SET", value: "two" }, variables);
      expect(Object.entries(variables["m"].value)).toEqual([["a", "1"], ["b", "two"], ["c", "3"]]);
    });

    it("appends to and removes from list entries", () => {
      const variables = vars({ m: mapVar("LIST", { alice: ["sword"] }) });
      doAction({ variable: "m", key: "alice", action: "APPEND", value: "key" }, variables);
      doAction({ variable: "m", key: "alice", action: "REMOVE", value: "sword" }, variables);
      expect(variables["m"].value).toEqual({ alice: ["key"] });
    });

    it("unsets an entry", () => {
      const variables = vars({ m: mapVar("NUMBER", { a: 1, b: 2 }) });
      doAction({ variable: "m", key: "a", action: "UNSET", value: "" }, variables);
      expect(variables["m"].value).toEqual({ b: 2 });
    });

    it("replaces the map rather than changing it, so earlier states keep their entries", () => {
      const before = { a: 1 };
      const variables = vars({ m: mapVar("NUMBER", before) });
      doAction({ variable: "m", key: "a", action: "ADD", value: 1 }, variables);
      expect(before).toEqual({ a: 1 });
      expect(variables["m"].value).toEqual({ a: 2 });
    });

    it("stores __proto__ as an ordinary key", () => {
      const variables = vars({ m: mapVar("TEXT") });
      doAction({ variable: "m", key: "__proto__", action: "SET", value: "x" }, variables);
      expect(Object.keys(variables["m"].value)).toEqual(["__proto__"]);
      expect(Object.getPrototypeOf(variables["m"].value)).toBe(Object.prototype);
    });

    it("does nothing without a key", () => {
      const variables = vars({ m: mapVar("NUMBER") });
      doAction({ variable: "m", action: "SET", value: 1 }, variables);
      expect(variables["m"].value).toEqual({});
    });

    it("creates no entry when the action has no operator, or one the value type lacks", () => {
      const variables = vars({ m: mapVar("NUMBER") });
      doAction({ variable: "m", key: "a", action: "", value: "" }, variables);
      doAction({ variable: "m", key: "a", action: "APPEND", value: "x" }, variables);
      expect(variables["m"].value).toEqual({});
      expect(met({ variable: "m", key: "a", comparator: "EXISTS", value: "" }, variables)).toBe(false);
    });
  });
});

/** A runtime scope whose random source returns `rolls` in order, failing the test when they run out. */
const seeded = (...rolls: number[]) =>
  createRuntimeScope({
    random: () => {
      if (!rolls.length) throw new Error("ran out of rolls");
      return rolls.shift();
    },
  });

describe("Number expressions", () => {
  const variables = vars({
    str: { id: "str", type: "NUMBER", value: 4 },
    name: { id: "name", type: "TEXT", value: "Ada" },
    digits: { id: "digits", type: "TEXT", value: "7" },
    ok: { id: "ok", type: "BOOLEAN", value: true },
    trust: { id: "trust", type: "MAP", valueType: "NUMBER", value: { ada: 3 } },
  });

  describe("arithmetic", () => {
    it("applies * / % before + -", () => {
      expect(evaluateExpression("2 + 3 * 4 - 10 / 5 % 3", variables)).toBe(12);
    });

    it("groups with parentheses", () => {
      expect(evaluateExpression("(2 + 3) * 4", variables)).toBe(20);
    });

    it("negates with unary minus", () => {
      expect(evaluateExpression("-2 * -(1 + 2)", variables)).toBe(6);
      expect(evaluateExpression("5 - -1", variables)).toBe(6);
    });

    it("reads decimals", () => {
      expect(evaluateExpression(".5 + 1.25", variables)).toBe(1.75);
    });

    it("is 0 when blank, as a blank value always was", () => {
      expect(evaluateExpression("  ", variables)).toBe(0);
    });
  });

  describe("placeholders", () => {
    it("reads Number variables and map entries", () => {
      expect(evaluateExpression("{{str}} * 2 - {{trust.ada}}", variables)).toBe(5);
    });

    it("reads Text that holds a number", () => {
      expect(evaluateExpression("{{digits}} + 1", variables)).toBe(8);
    });

    it("is NaN for Text that isn't a number, a Boolean or an unknown name", () => {
      expect(evaluateExpression("{{name}} + 1", variables)).toBeNaN();
      expect(evaluateExpression("{{ok}} + 1", variables)).toBeNaN();
      expect(evaluateExpression("{{nobody}}", variables)).toBeNaN();
    });
  });

  describe("functions", () => {
    it("computes min, max, round, floor, ceil and abs", () => {
      expect(evaluateExpression("min(3, {{str}}, 9)", variables)).toBe(3);
      expect(evaluateExpression("max(3, {{str}}, 9)", variables)).toBe(9);
      expect(evaluateExpression("round(2.5) + floor(2.9) + ceil(2.1) + abs(-4)", variables)).toBe(12);
    });

    it("rolls random(a, b) as an integer from a to b inclusive", () => {
      const rt = seeded(0, 0.9999);
      expect(rt.evaluateExpression("random(1, 6)", variables)).toBe(1);
      expect(rt.evaluateExpression("random(1, 6)", variables)).toBe(6);
    });

    it("rolls random(a, b) either way round, inside non-integer ends", () => {
      const rt = seeded(0, 0.9999);
      expect(rt.evaluateExpression("random(6, 1)", variables)).toBe(1);
      expect(rt.evaluateExpression("random(0.5, 2.5)", variables)).toBe(2);
    });

    it("is NaN when no integer lies between random's ends", () => {
      expect(seeded().evaluateExpression("random(1.2, 1.8)", variables)).toBeNaN();
    });
  });

  describe("getExpressionError", () => {
    it("accepts what evaluates", () => {
      expect(getExpressionError("{{str}} * 2 + random(1, 6)")).toBeNull();
      expect(getExpressionError("")).toBeNull();
    });

    it("names the first problem", () => {
      expect(getExpressionError("{{str}} *")).toBe("Ends too soon");
      expect(getExpressionError("(1 + 2")).toBe("Missing “)”");
      expect(getExpressionError("1 2")).toBe("Unexpected “2”");
      expect(getExpressionError("{{str")).toBe("Missing “}}”");
      expect(getExpressionError("dice(6)")).toBe("Unknown function “dice”");
      expect(getExpressionError("random(6)")).toBe("random() takes 2 numbers");
      expect(getExpressionError("abs(1, 2)")).toBe("abs() takes 1 number");
      expect(getExpressionError("max()")).toBe("max() takes at least 1 number");
    });

    it("doesn't treat object properties as functions", () => {
      expect(getExpressionError("constructor(1)")).toBe("Unknown function “constructor”");
    });
  });

  it("is what Number values and conditions use", () => {
    expect(trueValue("{{str}} + 1", "NUMBER", variables)).toBe(5);
    expect(met({ variable: "str", comparator: "EQUAL_TO", value: "2 * 2" }, variables)).toBe(true);
  });

  it("leaves Text values that look like arithmetic alone", () => {
    expect(trueValue("a - b", "TEXT", variables)).toBe("a - b");
  });
});

describe("Number results that aren't finite", () => {
  it("leave the variable unchanged, dividing by zero included", () => {
    const variables: RuntimeVariableMap = { n: numberVar(10) };
    doAction({ variable: "n", action: "DIVIDE", value: 0 }, variables);
    doAction({ variable: "n", action: "SET", value: "1 +" }, variables);
    doAction({ variable: "n", action: "ADD", value: "{{missing}}" }, variables);
    expect(variables["n"].value).toBe(10);
  });

  it("leave a map entry unset", () => {
    const variables = vars({ m: { id: "m", type: "MAP", valueType: "NUMBER", value: {} } });
    doAction({ variable: "m", key: "a", action: "SET", value: "1 / 0" }, variables);
    expect(variables["m"].value).toEqual({});
  });

  it("make conditions false, not equal to nothing", () => {
    const variables: RuntimeVariableMap = { n: numberVar(10) };
    expect(met({ variable: "n", comparator: "NOT_EQUAL_TO", value: "1 / 0" }, variables)).toBe(false);
    expect(met({ variable: "n", comparator: "LESS_THAN", value: "{{missing}}" }, variables)).toBe(false);
  });
});

describe("random actions", () => {
  it("sets a Number to an integer from value to to", () => {
    const rt = seeded(0.5);
    const variables: RuntimeVariableMap = { n: numberVar(0), str: { id: "str", type: "NUMBER", value: 2 } };
    rt.doAction({ variable: "n", action: "RANDOM", value: "{{str}}", to: "{{str}} + 4" }, variables);
    expect(variables["n"].value).toBe(4);
  });

  it("sets a Number map entry", () => {
    const rt = seeded(0);
    const variables = vars({ m: { id: "m", type: "MAP", valueType: "NUMBER", value: {} } });
    rt.doAction({ variable: "m", key: "roll", action: "RANDOM", value: 1, to: 6 }, variables);
    expect(variables["m"].value).toEqual({ roll: 1 });
  });

  it("sets a Text to an item of a list, literal or from a variable", () => {
    const rt = seeded(0.5, 0.99);
    const variables: RuntimeVariableMap = {
      t: textVar(""),
      names: { id: "names", type: "LIST", value: ["Ada", "Bo"] },
    };
    rt.doAction({ variable: "t", action: "RANDOM", value: ["red", "green", "blue"] }, variables);
    expect(variables["t"].value).toBe("green");
    rt.doAction({ variable: "t", action: "RANDOM", value: "{{names}}" }, variables);
    expect(variables["t"].value).toBe("Bo");
  });

  it("leaves a Text unchanged when the list is empty", () => {
    const variables: RuntimeVariableMap = { t: textVar("kept"), empty: { id: "empty", type: "LIST", value: [] } };
    seeded().doAction({ variable: "t", action: "RANDOM", value: "{{empty}}" }, variables);
    expect(variables["t"].value).toBe("kept");
  });

  it("shuffles a List into a new array", () => {
    const rt = seeded(0, 0);
    const before = ["a", "b", "c"];
    const variables: RuntimeVariableMap = { l: listVar(before) };
    rt.doAction({ variable: "l", action: "SHUFFLE", value: "" }, variables);
    expect(variables["l"].value).toEqual(["b", "c", "a"]);
    expect(before).toEqual(["a", "b", "c"]);
  });
});

describe("random conditionals", () => {
  const branch = (text: string, requires: RuntimeCondition[] = []) => ({ requires, content: [text] });

  it("show a random branch among those whose conditions hold", () => {
    const variables: RuntimeVariableMap = { n: numberVar(1) };
    const never = [{ variable: "n", comparator: "EQUAL_TO", value: 2 }];
    const content = [{ random: true, branches: [branch("A"), branch("B", never), branch("C")] }];
    expect(seeded(0.99).renderContent(content, variables)).toBe("C");
    expect(seeded(0).renderContent(content, variables)).toBe("A");
  });

  it("show the first matching branch when not random, without rolling", () => {
    expect(seeded().renderContent([{ branches: [branch("A"), branch("B")] }], {})).toBe("A");
  });
});

describe("renderContent", () => {
  it("escapes values it fills in, since prose is HTML", () => {
    const variables = vars({ name: textVar('<b>Ada</b> & "Bo"') });
    expect(createRuntimeScope().renderContent(["<p>{{name}}</p>"], variables)).toBe(
      "<p>&lt;b&gt;Ada&lt;/b&gt; &amp; &quot;Bo&quot;</p>",
    );
  });

  it("shows a newline in a value as a line break", () => {
    const variables = vars({ note: textVar("one\ntwo\r\nthree") });
    expect(createRuntimeScope().renderContent(["{{note}}"], variables)).toBe("one<br>two<br>three");
  });

  it("leaves getContent's values as they are, for keys and values that aren't HTML", () => {
    expect(getContent("{{note}}", vars({ note: textVar("a<b\nc") }))).toBe("a<b\nc");
  });
});

const DEFAULT_DISPLAY: RuntimeDisplay = {
  list: { separator: ", ", lastSeparator: ", ", empty: "" },
  number: { thousands: "", decimalMark: "." },
  map: { keySeparator: ": ", separator: ", ", empty: "" },
};

const display = (formats: Partial<RuntimeDisplay>): RuntimeDisplay => ({ ...DEFAULT_DISPLAY, ...formats });

describe("list format", () => {
  const list = (value: string[]): RuntimeVariable => ({ id: "l", type: "LIST", value });
  const commas = DEFAULT_DISPLAY;
  const sentence = display({ list: { separator: ", ", lastSeparator: " and ", empty: "nothing" } });
  const render = (variable: RuntimeVariable, format: RuntimeDisplay) =>
    createRuntimeScope().renderContent(["{{l}}"], { l: variable }, format);

  it("joins items by the separator, and the last two by the last separator", () => {
    expect(render(list(["rope", "bread", "water"]), commas)).toBe("rope, bread, water");
    expect(render(list(["rope", "bread", "water"]), sentence)).toBe("rope, bread and water");
    expect(render(list(["rope", "bread"]), sentence)).toBe("rope and bread");
  });

  it("shows one item alone, and an empty list as the empty text", () => {
    expect(render(list(["rope"]), sentence)).toBe("rope");
    expect(render(list([]), sentence)).toBe("nothing");
    expect(render(list([]), commas)).toBe("");
  });

  it("escapes the separators and the empty text with the items, since prose is HTML", () => {
    const format = display({ list: { separator: " & ", lastSeparator: " <or> ", empty: "<none>" } });
    expect(render(list(["a", "b", "c"]), format)).toBe("a &amp; b &lt;or&gt; c");
    expect(render(list([]), format)).toBe("&lt;none&gt;");
  });

  it("formats lists in a map and a map's list entry", () => {
    const m: RuntimeVariable = { id: "m", type: "MAP", valueType: "LIST", value: { ada: ["rope", "bread"], bo: [] } };
    const rt = createRuntimeScope();
    expect(rt.renderContent(["{{m}}"], { m }, sentence)).toBe("ada: rope and bread, bo: nothing");
    expect(rt.renderContent(["{{m.ada}}"], { m }, sentence)).toBe("rope and bread");
  });

  it("formats lists in getContent only when given a format, as for link labels", () => {
    const variables = { l: list(["rope", "bread"]) };
    expect(getContent("[{{l}}]", variables, sentence)).toBe("[rope and bread]");
    expect(getContent("[{{l}}]", variables)).toBe("[rope,bread]");
  });

  it("keeps bare commas in values, so a List filled into a List value reads back item for item", () => {
    const variables = { l: list(["rope", "bread"]) };
    expect(trueValue("{{l}},water", "LIST", variables)).toEqual(["rope", "bread", "water"]);
  });
});

describe("number format", () => {
  const number = (format: Partial<RuntimeDisplay["number"]>) =>
    display({ number: { ...DEFAULT_DISPLAY.number, ...format } });
  const read = (n: number, format: RuntimeDisplay) => formatValue(n, "NUMBER", format);

  it("shows numbers as they are by default", () => {
    expect(read(12345.678, DEFAULT_DISPLAY)).toBe("12345.678");
    expect(read(-7, DEFAULT_DISPLAY)).toBe("-7");
  });

  it("rounds to at most the decimal places, dropping trailing zeros", () => {
    const two = number({ decimals: 2 });
    expect(read(3.14159, two)).toBe("3.14");
    expect(read(2.5, two)).toBe("2.5");
    expect(read(7, two)).toBe("7");
    expect(read(0.1 + 0.2, two)).toBe("0.3");
    expect(read(1.005, two)).toBe("1.01");
    expect(read(2.5, number({ decimals: 0 }))).toBe("3");
  });

  it("rounds negative numbers away from zero, like positive ones, and never shows -0", () => {
    expect(read(-2.5, number({ decimals: 0 }))).toBe("-3");
    expect(read(-0.001, number({ decimals: 2 }))).toBe("0");
  });

  it("groups the whole part in threes and writes the decimal mark", () => {
    const european = number({ thousands: ".", decimalMark: "," });
    expect(read(12345.5, european)).toBe("12.345,5");
    expect(read(-1234567, number({ thousands: " " }))).toBe("-1 234 567");
    expect(read(999, number({ thousands: "," }))).toBe("999");
    expect(read(0.12345, number({ thousands: ",", decimals: 3 }))).toBe("0.123");
  });

  it("leaves numbers JavaScript writes with an exponent, or that aren't finite, as they are", () => {
    expect(read(1e21, number({ thousands: "," }))).toBe("1e+21");
    expect(read(NaN, number({ decimals: 2 }))).toBe("NaN");
  });

  it("leaves whole numbers as they are when rounding, however large", () => {
    const two = number({ decimals: 2 });
    expect(read(1e21, two)).toBe("1e+21");
    expect(read(1e308, two)).toBe("1e+308");
    expect(read(-1e21, two)).toBe("-1e+21");
    expect(read(123456789012345680000, two)).toBe("123456789012345680000");
  });

  it("leaves numbers already written within the decimal places as they are", () => {
    expect(read(100000000000000.02, number({ decimals: 10 }))).toBe("100000000000000.02");
    expect(read(0.1 + 0.2, number({ decimals: 10 }))).toBe("0.3");
    expect(read(1.5e-8, number({ decimals: 9 }))).toBe("1.5e-8");
  });

  it("rounds numbers JavaScript writes with a negative exponent", () => {
    expect(read(1e-7, number({ decimals: 2 }))).toBe("0");
    expect(read(1.5e-7, number({ decimals: 7 }))).toBe("2e-7");
    expect(read(1.5e-8, number({ decimals: 8 }))).toBe("2e-8");
    expect(read(-2.5e-9, number({ decimals: 9 }))).toBe("-3e-9");
    expect(read(1.25e-7, number({ decimals: 8 }))).toBe("1.3e-7");
  });

  it("writes the thousands separator as typed, dollar signs included", () => {
    expect(read(1234567, number({ thousands: "$&" }))).toBe("1$&234$&567");
    expect(read(1234, number({ thousands: "$$" }))).toBe("1$$234");
  });

  it("formats numbers in prose, a map's number entries and link labels, but not in values", () => {
    const format = number({ decimals: 1, thousands: "," });
    const variables = vars({
      gold: { id: "gold", type: "NUMBER", value: 1234.56 },
      m: { id: "m", type: "MAP", valueType: "NUMBER", value: { ada: 1000.25 } },
    });
    const rt = createRuntimeScope();
    expect(rt.renderContent(["{{gold}} {{m.ada}} {{m}}"], variables, format)).toBe("1,234.6 1,000.3 ada: 1,000.3");
    expect(getContent("{{gold}}", variables, format)).toBe("1,234.6");
    expect(getContent("{{gold}}", variables)).toBe("1234.56");
    expect(evaluateExpression("{{gold}} * 2", variables)).toBe(2469.12);
  });

  it("formats only Numbers", () => {
    const format = number({ decimals: 0, thousands: "," });
    expect(formatValue("12345.6", "TEXT", format)).toBe("12345.6");
    expect(formatValue(true, "BOOLEAN", format)).toBe("true");
  });
});

describe("map format", () => {
  const m = (value: Record<string, unknown>, valueType = "TEXT"): RuntimeVariable => ({
    id: "m",
    type: "MAP",
    valueType,
    value,
  });
  const lines = display({ map: { keySeparator: " = ", separator: "; ", empty: "(none)" } });
  const render = (variable: RuntimeVariable, format: RuntimeDisplay) =>
    createRuntimeScope().renderContent(["{{m}}"], { m: variable }, format);

  it("writes each key, the key separator and its value, joined by the separator", () => {
    expect(render(m({ ada: "kind", bo: "wary" }), DEFAULT_DISPLAY)).toBe("ada: kind, bo: wary");
    expect(render(m({ ada: "kind", bo: "wary" }), lines)).toBe("ada = kind; bo = wary");
  });

  it("shows a map with no entries as the empty text", () => {
    expect(render(m({}), lines)).toBe("(none)");
    expect(render(m({}), DEFAULT_DISPLAY)).toBe("");
  });

  it("escapes the separators, since prose is HTML", () => {
    const format = display({ map: { keySeparator: " -> ", separator: " & ", empty: "" } });
    expect(render(m({ a: "1", b: "2" }), format)).toBe("a -&gt; 1 &amp; b -&gt; 2");
  });

  it("keeps key: value, … in values whatever the story's format", () => {
    expect(getContent("{{m}}", { m: m({ ada: "kind", bo: "wary" }) })).toBe("ada: kind, bo: wary");
  });
});

describe("bounds", () => {
  const bounds = { n: { min: 0, max: 10 }, m: { max: 3 } };

  it("clamp a Number after every kind of action", () => {
    const variables: RuntimeVariableMap = { n: { ...numberVar(5), id: "n" } };
    doAction({ variable: "n", action: "ADD", value: 20 }, variables, bounds);
    expect(variables["n"].value).toBe(10);
    doAction({ variable: "n", action: "SUBTRACT", value: 30 }, variables, bounds);
    expect(variables["n"].value).toBe(0);
    doAction({ variable: "n", action: "SET", value: 99 }, variables, bounds);
    expect(variables["n"].value).toBe(10);
    seeded(0.99).doAction({ variable: "n", action: "RANDOM", value: 0, to: 100 }, variables, bounds);
    expect(variables["n"].value).toBe(10);
  });

  it("clamp each entry of a Number map", () => {
    const variables = vars({ m: { id: "m", type: "MAP", valueType: "NUMBER", value: { a: 1 } } });
    doAction({ variable: "m", key: "a", action: "ADD", value: 5 }, variables, bounds);
    expect(variables["m"].value).toEqual({ a: 3 });
  });

  it("apply through action groups", () => {
    const variables: RuntimeVariableMap = { n: { ...numberVar(5), id: "n" } };
    executeActionGroup({ actions: [{ variable: "n", action: "ADD", value: 20 }] }, variables, bounds);
    expect(variables["n"].value).toBe(10);
  });

  it("leave unbounded variables alone", () => {
    const variables: RuntimeVariableMap = { x: { ...numberVar(5), id: "x" } };
    doAction({ variable: "x", action: "ADD", value: 20 }, variables, bounds);
    expect(variables["x"].value).toBe(25);
  });
});

const scripted = (functions: Record<string, (...args: any[]) => unknown>) => {
  const errors: string[] = [];
  const calls: { name: string; args: unknown[]; variables: RuntimeVariableMap }[] = [];
  const rt = createRuntimeScope({
    call: (name, args, variables) => {
      calls.push({ name, args, variables });
      if (!Object.prototype.hasOwnProperty.call(functions, name)) throw new Error(`No function named “${name}”`);
      return functions[name](...args);
    },
    onError: (message) => errors.push(message),
  });
  return { rt, errors, calls };
};

describe("script functions in Number expressions", () => {
  const variables = vars({ str: { id: "str", type: "NUMBER", value: 4 } });

  it("are called with the evaluated arguments", () => {
    const { rt } = scripted({ damage: (str: number, bonus: number) => str * 2 + bonus });
    expect(rt.evaluateExpression("{{str}} - damage({{str}}, 1) + 10", variables)).toBe(5);
  });

  it("read the variables of the step in progress", () => {
    const { rt, calls } = scripted({ roll: () => 3 });
    rt.evaluateExpression("roll()", variables);
    expect(calls[0].variables).toBe(variables);
  });

  it("give NaN and report a result that isn't a number", () => {
    const { rt, errors } = scripted({ name: () => "Ada" });
    expect(rt.evaluateExpression("name() + 1", variables)).toBeNaN();
    expect(errors).toEqual(["name() must return a number"]);
  });

  it("give NaN and report a function that throws or is missing", () => {
    const { rt, errors } = scripted({
      broken: () => {
        throw new Error("broken: oops");
      },
    });
    expect(rt.evaluateExpression("broken()", variables)).toBeNaN();
    expect(rt.evaluateExpression("missing()", variables)).toBeNaN();
    expect(errors).toEqual(["broken: oops", "No function named “missing”"]);
  });

  it("report a call when the run has no script", () => {
    const errors: string[] = [];
    const rt = createRuntimeScope({ onError: (m) => errors.push(m) });
    expect(rt.evaluateExpression("damage(2)", variables)).toBeNaN();
    expect(errors).toEqual(["No function named “damage”"]);
  });

  it("never shadow built-ins", () => {
    const { rt, calls } = scripted({ max: () => 100 });
    expect(rt.evaluateExpression("max(1, 2)", variables)).toBe(2);
    expect(calls).toEqual([]);
  });

  it("leave the variable unchanged when an action's expression fails", () => {
    const { rt } = scripted({ name: () => "Ada" });
    const v: RuntimeVariableMap = { n: { ...numberVar(5), id: "n" } };
    rt.doAction({ variable: "n", action: "ADD", value: "name()" }, v);
    expect(v["n"].value).toBe(5);
  });
});

describe("getExpressionError with script functions", () => {
  it("accepts the script's functions with any number of arguments", () => {
    expect(getExpressionError("damage() + damage(1, 2, 3)", ["damage"])).toBeNull();
  });

  it("rejects names the script doesn't define", () => {
    expect(getExpressionError("damag(1)", ["damage"])).toBe("Unknown function “damag”");
    expect(getExpressionError("damage(1)")).toBe("Unknown function “damage”");
  });

  it("still checks a script function's syntax", () => {
    expect(getExpressionError("damage(1", ["damage"])).toBe("Missing “)”");
  });
});

describe("set by function", () => {
  it("sets each type to what the function returns, given the current value", () => {
    const { rt, calls } = scripted({
      text: () => "Ada",
      number: (n: number) => n + 1,
      bool: (b: boolean) => !b,
      list: (items: string[]) => [...items, "rope"],
    });
    const v = vars({
      t: { ...textVar(""), id: "t" },
      n: { ...numberVar(5), id: "n" },
      b: { ...boolVar(true), id: "b" },
      l: { ...listVar(["torch"]), id: "l" },
    });
    rt.doAction({ variable: "t", action: "CALL", value: "text" }, v);
    rt.doAction({ variable: "n", action: "CALL", value: "number" }, v);
    rt.doAction({ variable: "b", action: "CALL", value: "bool" }, v);
    rt.doAction({ variable: "l", action: "CALL", value: "list" }, v);
    expect([v["t"].value, v["n"].value, v["b"].value, v["l"].value]).toEqual(["Ada", 6, false, ["torch", "rope"]]);
    expect(calls.map((c) => c.args)).toEqual([[""], [5], [true], [["torch"]]]);
  });

  it("sets a map entry", () => {
    const { rt } = scripted({ bump: (n: number) => n + 2 });
    const v = vars({ m: { id: "m", type: "MAP", valueType: "NUMBER", value: { a: 1 } } });
    rt.doAction({ variable: "m", key: "a", action: "CALL", value: "bump" }, v);
    expect(v["m"].value).toEqual({ a: 3 });
  });

  it("clamps to bounds", () => {
    const { rt } = scripted({ big: () => 99 });
    const v: RuntimeVariableMap = { n: { ...numberVar(5), id: "n" } };
    rt.doAction({ variable: "n", action: "CALL", value: "big" }, v, { n: { max: 10 } });
    expect(v["n"].value).toBe(10);
  });

  it("leaves the variable unchanged and reports a result of the wrong type", () => {
    const { rt, errors } = scripted({ text: () => "Ada", items: () => ["a", 1], inf: () => Infinity });
    const v = vars({ n: { ...numberVar(5), id: "n" }, l: { ...listVar([]), id: "l" } });
    rt.doAction({ variable: "n", action: "CALL", value: "text" }, v);
    rt.doAction({ variable: "n", action: "CALL", value: "inf" }, v);
    rt.doAction({ variable: "l", action: "CALL", value: "items" }, v);
    expect(v["n"].value).toBe(5);
    expect(v["l"].value).toEqual([]);
    expect(errors).toEqual([
      "text() must return a number",
      "inf() must return a number",
      "items() must return a list of text",
    ]);
  });

  it("reports a function that returns nothing", () => {
    const { rt, errors } = scripted({ nothing: () => undefined });
    const v = vars({ t: { ...textVar("Ada"), id: "t" } });
    rt.doAction({ variable: "t", action: "CALL", value: "nothing" }, v);
    expect(v["t"].value).toBe("Ada");
    expect(errors).toEqual(["nothing() must return text"]);
  });

  it("does nothing without a function name", () => {
    const { rt, calls } = scripted({});
    const v: RuntimeVariableMap = { n: { ...numberVar(5), id: "n" } };
    rt.doAction({ variable: "n", action: "CALL", value: "" }, v);
    expect(v["n"].value).toBe(5);
    expect(calls).toEqual([]);
  });
});

describe("function conditions", () => {
  const v = vars({ n: { ...numberVar(5), id: "n" } });

  it("hold only when the function returns true", () => {
    const { rt, errors } = scripted({ yes: () => true, no: () => false, one: () => 1 });
    expect(rt.met({ function: "yes" }, v)).toBe(true);
    expect(rt.met({ function: "no" }, v)).toBe(false);
    expect(rt.met({ function: "one" }, v)).toBe(false);
    expect(errors).toEqual(["one() must return true or false"]);
  });

  it("are false without a function name, or when the function is missing", () => {
    const { rt, calls } = scripted({});
    expect(rt.met({ function: "" }, v)).toBe(false);
    expect(calls).toEqual([]);
    expect(rt.met({ function: "missing" }, v)).toBe(false);
  });

  it("take part in and/or chains", () => {
    const { rt } = scripted({ yes: () => true, no: () => false });
    const n5: RuntimeCondition = { variable: "n", comparator: "EQUAL_TO", value: 5 };
    expect(rt.meets([{ function: "yes" }, { ...n5, connective: "AND" }], v)).toBe(true);
    expect(rt.meets([{ function: "no" }, { ...n5, connective: "AND" }], v)).toBe(false);
    expect(rt.meets([{ function: "no" }, { ...n5, connective: "OR" }], v)).toBe(true);
  });
});
