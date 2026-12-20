import { createVariable, Variable, VARIABLE_TYPE, VariableType } from "@models";
import {
  getProseResolver,
  highlightVariablesInHTML,
  variableDecorator,
  VARIABLE_CLASS,
} from "../../utils/highlightVariables";

const variable = (name: string, type: VariableType = VARIABLE_TYPE.TEXT): Variable => ({ ...createVariable(type), name });

const name = variable("name");
const trust = { ...variable("trust", VARIABLE_TYPE.MAP), valueType: VARIABLE_TYPE.NUMBER } as Variable;
const npc = variable("npc");
const names = getProseResolver([name, trust, npc]);
const chip = (ref: string) => `<span class="${VARIABLE_CLASS}">${ref}</span>`;

describe("getProseResolver", () => {
  it("resolves the magic variables the runtime fills in prose", () => {
    const resolve = getProseResolver([]);
    expect(["lastNode", "nextNode", "response"].every((ref) => resolve(ref))).toBe(true);
  });

  it("doesn't resolve lastResponse, which prose does not fill", () => {
    expect(getProseResolver([])("lastResponse")).toBeNull();
  });

  it("resolves named story variables and skips unnamed ones", () => {
    const unnamed = variable("");
    const resolve = getProseResolver([name, unnamed]);
    expect(resolve("name")).toEqual({ variable: name });
    expect(resolve("")).toBeNull();
  });

  it("reads a map entry with a literal key after the first dot", () => {
    expect(names("trust.alice")).toEqual({ variable: trust, key: "alice" });
    expect(names("trust.3,4.x")).toEqual({ variable: trust, key: "3,4.x" });
  });

  it("reads a map entry keyed by a variable in brackets, magic variables included", () => {
    expect(names("trust[npc]")).toEqual({ variable: trust, keyVariable: npc });
    expect(names("trust[nextNode]")?.keyVariable?.name).toBe("nextNode");
  });

  it("rejects an unknown map, an unknown key variable and entry syntax on a non-map", () => {
    expect(names("nope.alice")).toBeNull();
    expect(names("trust[nobody]")).toBeNull();
    expect(names("name.first")).toBeNull();
  });

  it("rejects a map as another map's key", () => {
    expect(names("trust[trust]")).toBeNull();
  });

  it("prefers a variable whose whole name matches over entry syntax", () => {
    const dotted = variable("a.b");
    const a = { ...variable("a", VARIABLE_TYPE.MAP), valueType: VARIABLE_TYPE.TEXT } as Variable;
    expect(getProseResolver([a, dotted])("a.b")).toEqual({ variable: dotted });
  });
});

describe("highlightVariablesInHTML", () => {
  it("returns content unchanged when there are no placeholders", () => {
    expect(highlightVariablesInHTML("Hello world", names)).toBe("Hello world");
  });

  it("replaces a valid placeholder with a chip and drops the braces", () => {
    expect(highlightVariablesInHTML("Hello {{name}}!", names)).toBe(
      `Hello ${chip("name")}!`,
    );
  });

  it("leaves an unknown placeholder as plain text", () => {
    expect(highlightVariablesInHTML("Hello {{nobody}}", names)).toBe(
      "Hello {{nobody}}",
    );
  });

  it("treats padded names as unknown, matching the runtime", () => {
    expect(highlightVariablesInHTML("{{ name }}", names)).toBe("{{ name }}");
  });

  it("chips a map entry reference", () => {
    expect(highlightVariablesInHTML("{{trust[npc]}} {{trust.bob}}", names)).toBe(
      `${chip("trust[npc]")} ${chip("trust.bob")}`,
    );
  });

  it("handles valid and unknown placeholders side by side", () => {
    expect(highlightVariablesInHTML("{{name}} {{x}} {{response}}", names)).toBe(
      `${chip("name")} {{x}} ${chip("response")}`,
    );
  });
});

describe("variableDecorator", () => {
  const path = [0, 0];
  const decorate = (text: string) => variableDecorator(names)([{ text }, path]);
  const spans = (text: string) =>
    decorate(text).map((r) => ({
      text: text.slice(r.anchor.offset, r.focus.offset),
      variable: !!r.variable,
      variableBrace: !!r.variableBrace,
    }));

  it("returns nothing for empty text", () => {
    expect(decorate("")).toEqual([]);
  });

  it("splits a valid placeholder into brace, name and brace ranges", () => {
    expect(spans("Hi {{name}}.")).toEqual([
      { text: "{{", variable: false, variableBrace: true },
      { text: "name", variable: true, variableBrace: false },
      { text: "}}", variable: false, variableBrace: true },
    ]);
  });

  it("leaves unknown placeholders undecorated", () => {
    expect(decorate("Hi {{nobody}}")).toEqual([]);
  });

  it("decorates each occurrence of a repeated placeholder at its own offset", () => {
    const ranges = decorate("{{name}} and {{name}}").filter((r) => r.variable);
    expect(ranges.map((r) => r.anchor.offset)).toEqual([2, 15]);
  });

  it("anchors ranges to the given path", () => {
    expect(decorate("{{name}}").every((r) => r.anchor.path === path)).toBe(true);
  });
});
