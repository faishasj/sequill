import { createVariable, Variable, VARIABLE_TYPE, VariableType, VariableTypes } from "@models";
import {
  formatInitialValue,
  fromVariableDraft,
  toVariableDraft,
  VariableDraft,
} from "@utils";

const makeVariable = (overrides: Partial<Variable> = {}): Variable => ({
  id: "v1",
  name: "score",
  type: VARIABLE_TYPE.NUMBER,
  initialValue: 0,
  ...overrides,
});

const makeDraft = (overrides: Partial<VariableDraft> = {}): VariableDraft => ({
  id: "v1",
  name: "score",
  type: VARIABLE_TYPE.NUMBER,
  value: "0",
  min: "",
  max: "",
  ...overrides,
});

describe("toVariableDraft", () => {
  it("writes a list's items comma-separated", () => {
    const draft = toVariableDraft(
      makeVariable({ type: VARIABLE_TYPE.LIST, initialValue: ["key", "lantern"] }),
    );
    expect(draft.value).toBe("key, lantern");
  });

  it("stringifies numbers and booleans", () => {
    expect(toVariableDraft(makeVariable({ initialValue: 3 })).value).toBe("3");
    expect(
      toVariableDraft(makeVariable({ type: VARIABLE_TYPE.BOOLEAN, initialValue: true })).value,
    ).toBe("true");
  });

  it("writes a map's entries as key: value pairs, list values comma-separated", () => {
    const draft = toVariableDraft(
      makeVariable({
        type: VARIABLE_TYPE.MAP,
        valueType: VARIABLE_TYPE.LIST,
        initialValue: { ada: ["key", "map"], bo: [] },
      }),
    );
    expect(draft).toMatchObject({ valueType: VARIABLE_TYPE.LIST, value: "ada: key, map; bo: " });
  });

  it("round-trips a map of every value type", () => {
    const maps: Variable[] = [
      { id: "m", name: "m", type: VARIABLE_TYPE.MAP, valueType: VARIABLE_TYPE.TEXT, initialValue: { "3,4": "wall" } },
      { id: "m", name: "m", type: VARIABLE_TYPE.MAP, valueType: VARIABLE_TYPE.NUMBER, initialValue: { a: -1.5 } },
      { id: "m", name: "m", type: VARIABLE_TYPE.MAP, valueType: VARIABLE_TYPE.BOOLEAN, initialValue: { a: false } },
      { id: "m", name: "m", type: VARIABLE_TYPE.MAP, valueType: VARIABLE_TYPE.LIST, initialValue: { a: ["x", "y"] } },
    ];
    maps.forEach((variable) => expect(fromVariableDraft(toVariableDraft(variable), [])).toEqual({ variable }));
  });

  it("round-trips through fromVariableDraft for every new variable type", () => {
    VariableTypes.forEach((type: VariableType) => {
      const variable = { ...createVariable(type), name: "x" };
      expect(fromVariableDraft(toVariableDraft(variable), [])).toEqual({ variable });
    });
  });
});

describe("fromVariableDraft", () => {
  describe("name validation", () => {
    it("rejects an empty or blank name", () => {
      expect(fromVariableDraft(makeDraft({ name: "  " }), [])).toEqual({
        error: { field: "name", message: "Variable name cannot be empty." },
      });
    });

    it("rejects whitespace inside the name", () => {
      expect(fromVariableDraft(makeDraft({ name: "high score" }), [])).toEqual({
        error: { field: "name", message: "Variable name cannot contain spaces." },
      });
    });

    it("trims surrounding whitespace", () => {
      const result = fromVariableDraft(makeDraft({ name: " score " }), []);
      expect(result).toMatchObject({ variable: { name: "score" } });
    });

    it("rejects a name another variable already uses", () => {
      const other = makeVariable({ id: "v2" });
      expect(fromVariableDraft(makeDraft(), [other])).toEqual({
        error: { field: "name", message: "Another variable already uses this name." },
      });
    });

    it.each([".", "[", "]", "{", "}"])("rejects %s, which prose reads as map syntax", (char) => {
      expect(fromVariableDraft(makeDraft({ name: `a${char}b` }), [])).toEqual({
        error: { field: "name", message: "Variable name cannot contain . [ ] { or }." },
      });
    });

    it("lets a variable keep its own name", () => {
      expect(fromVariableDraft(makeDraft(), [makeVariable()])).toHaveProperty("variable");
    });
  });

  describe("initial value", () => {
    it("parses a number", () => {
      expect(fromVariableDraft(makeDraft({ value: "-2.5" }), [])).toMatchObject({
        variable: { initialValue: -2.5 },
      });
    });

    it("rejects an empty or non-numeric number", () => {
      ["", " ", "abc"].forEach((value) => {
        expect(fromVariableDraft(makeDraft({ value }), [])).toEqual({
          error: { field: "value", message: "Initial value must be a number." },
        });
      });
    });

    it("parses a boolean", () => {
      const draft = makeDraft({ type: VARIABLE_TYPE.BOOLEAN, value: "true" });
      expect(fromVariableDraft(draft, [])).toMatchObject({ variable: { initialValue: true } });
      expect(fromVariableDraft({ ...draft, value: "false" }, [])).toMatchObject({
        variable: { initialValue: false },
      });
    });

    it("splits a list on commas, dropping blank items", () => {
      const draft = makeDraft({ type: VARIABLE_TYPE.LIST, value: " key, ,lantern ," });
      expect(fromVariableDraft(draft, [])).toMatchObject({
        variable: { initialValue: ["key", "lantern"] },
      });
    });

    describe("map", () => {
      const mapDraft = (value: string, valueType = VARIABLE_TYPE.TEXT as VariableDraft["valueType"]) =>
        makeDraft({ type: VARIABLE_TYPE.MAP, valueType, value });

      it("splits entries on semicolons and the key at the first colon, so keys can hold commas", () => {
        expect(fromVariableDraft(mapDraft(" 3,4: wall ; 3,5: a: b ;"), [])).toMatchObject({
          variable: { valueType: VARIABLE_TYPE.TEXT, initialValue: { "3,4": "wall", "3,5": "a: b" } },
        });
      });

      it("starts empty", () => {
        expect(fromVariableDraft(mapDraft("  "), [])).toMatchObject({ variable: { initialValue: {} } });
      });

      it("parses entries as the value type", () => {
        expect(fromVariableDraft(mapDraft("a: 2; b: -1", VARIABLE_TYPE.NUMBER), [])).toMatchObject({
          variable: { initialValue: { a: 2, b: -1 } },
        });
        expect(fromVariableDraft(mapDraft("a: true; b: false", VARIABLE_TYPE.BOOLEAN), [])).toMatchObject({
          variable: { initialValue: { a: true, b: false } },
        });
        expect(fromVariableDraft(mapDraft("a: x, y", VARIABLE_TYPE.LIST), [])).toMatchObject({
          variable: { initialValue: { a: ["x", "y"] } },
        });
      });

      it.each<[string, VariableDraft["valueType"], string]>([
        ["wall", VARIABLE_TYPE.TEXT, "Write “wall” as key: value."],
        [": wall", VARIABLE_TYPE.TEXT, "Write “: wall” as key: value."],
        ["a: 1; a: 2", VARIABLE_TYPE.TEXT, "Key “a” appears twice."],
        ["a: lots", VARIABLE_TYPE.NUMBER, "Entry “a” must be a number."],
        ["a:", VARIABLE_TYPE.NUMBER, "Entry “a” must be a number."],
        ["a: yes", VARIABLE_TYPE.BOOLEAN, "Entry “a” must be true or false."],
      ])("rejects %p as %s values", (value, valueType, message) => {
        expect(fromVariableDraft(mapDraft(value, valueType), [])).toEqual({ error: { field: "value", message } });
      });

      it("keeps __proto__ as an ordinary key", () => {
        const result = fromVariableDraft(mapDraft("__proto__: x"), []);
        const map = "variable" in result ? (result.variable.initialValue as object) : null;
        expect(Object.keys(map ?? {})).toEqual(["__proto__"]);
        expect(Object.getPrototypeOf(map)).toBe(Object.prototype);
      });
    });

    it("keeps text exactly as typed", () => {
      const draft = makeDraft({ type: VARIABLE_TYPE.TEXT, value: "  Ada " });
      expect(fromVariableDraft(draft, [])).toMatchObject({ variable: { initialValue: "  Ada " } });
    });
  });

  it("rejects a built-in variable's name", () => {
    expect(fromVariableDraft(makeDraft({ name: "turns" }), [])).toEqual({
      error: { field: "name", message: "“turns” is a built-in variable." },
    });
  });

  describe("bounds", () => {
    it("reads min and max, and leaves blanks unbounded", () => {
      const result = fromVariableDraft(makeDraft({ value: "5", min: "0", max: " " }), []);
      expect(result).toEqual({ variable: { id: "v1", name: "score", type: VARIABLE_TYPE.NUMBER, initialValue: 5, min: 0 } });
    });

    it("rejects bounds that aren't numbers, or a min above the max", () => {
      expect(fromVariableDraft(makeDraft({ max: "lots" }), [])).toEqual({
        error: { field: "max", message: "Max must be a number." },
      });
      expect(fromVariableDraft(makeDraft({ min: "10", max: "5" }), [])).toEqual({
        error: { field: "min", message: "Min can't be greater than Max." },
      });
    });

    it.each([
      ["0", "10", "Initial value must be between 0 and 10."],
      ["0", "", "Initial value must be at least 0."],
      ["", "-1", "Initial value must be at most -1."],
    ])("rejects an initial value outside min %p and max %p", (min, max, message) => {
      expect(fromVariableDraft(makeDraft({ value: min === "0" ? "-5" : "5", min, max }), [])).toEqual({
        error: { field: "value", message },
      });
    });

    it("checks a Number map's entries", () => {
      const draft = makeDraft({ type: VARIABLE_TYPE.MAP, valueType: VARIABLE_TYPE.NUMBER, value: "ada: 3; bo: 12", max: "10" });
      expect(fromVariableDraft(draft, [])).toEqual({ error: { field: "value", message: "Entry “bo” must be at most 10." } });
    });

    it("drops bounds from variables that don't hold Numbers", () => {
      const draft = makeDraft({ type: VARIABLE_TYPE.TEXT, value: "a", min: "0", max: "lots" });
      expect(fromVariableDraft(draft, [])).toEqual({
        variable: { id: "v1", name: "score", type: VARIABLE_TYPE.TEXT, initialValue: "a" },
      });
    });

    it("round-trips through toVariableDraft", () => {
      const variable = makeVariable({ initialValue: 3, min: 0, max: 10 });
      expect(fromVariableDraft(toVariableDraft(variable), [])).toEqual({ variable });
    });
  });
});

describe("formatInitialValue", () => {
  it("follows a value with its bounds", () => {
    expect(formatInitialValue(makeVariable({ initialValue: 5, min: 0, max: 10 }))).toBe("5 (0–10)");
    expect(formatInitialValue(makeVariable({ initialValue: 5, min: 0 }))).toBe("5 (≥ 0)");
    expect(formatInitialValue(makeVariable({ initialValue: 5, max: 9 }))).toBe("5 (≤ 9)");
  });

  it("quotes text", () => {
    expect(formatInitialValue(makeVariable({ type: VARIABLE_TYPE.TEXT, initialValue: "" }))).toBe(
      '""',
    );
  });

  it("shows ↵ for each line break in text", () => {
    expect(formatInitialValue(makeVariable({ type: VARIABLE_TYPE.TEXT, initialValue: "one\ntwo" }))).toBe('"one↵two"');
  });

  it("brackets lists", () => {
    expect(
      formatInitialValue(makeVariable({ type: VARIABLE_TYPE.LIST, initialValue: ["a", "b"] })),
    ).toBe("[a, b]");
  });

  it("shows numbers and booleans bare", () => {
    expect(formatInitialValue(makeVariable({ initialValue: 0 }))).toBe("0");
    expect(
      formatInitialValue(makeVariable({ type: VARIABLE_TYPE.BOOLEAN, initialValue: false })),
    ).toBe("false");
  });

  it("lists a map's entries in braces, formatted as its value type", () => {
    expect(
      formatInitialValue(
        makeVariable({ type: VARIABLE_TYPE.MAP, valueType: VARIABLE_TYPE.TEXT, initialValue: { a: "x", b: "" } }),
      ),
    ).toBe('{a: "x", b: ""}');
    expect(
      formatInitialValue(
        makeVariable({ type: VARIABLE_TYPE.MAP, valueType: VARIABLE_TYPE.LIST, initialValue: { a: ["x", "y"] } }),
      ),
    ).toBe("{a: [x, y]}");
  });
});
