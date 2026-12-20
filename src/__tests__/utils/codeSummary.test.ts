import { getCssSummary, getScriptSummary } from "@utils";

describe("getCssSummary", () => {
  it.each([
    [undefined, ""],
    ["", ""],
    ["  \n\n ", ""],
    ["body { color: red; }", "1 line"],
    ["body {\n  color: red;\n}\n\n", "3 lines"],
  ])("%j → %s", (css, expected) => {
    expect(getCssSummary(css)).toBe(expected);
  });
});

describe("getScriptSummary", () => {
  it("is empty for a missing or blank script", () => {
    expect(getScriptSummary(undefined)).toBe("");
    expect(getScriptSummary(" \n")).toBe("");
  });

  it("counts the functions it defines, once per name", () => {
    const script = [
      'sequill.define("heal", (hp) => hp + 1);',
      'sequill.define("pick", () => "a");',
      'sequill.define("heal", (hp) => hp + 2);',
    ].join("\n");
    expect(getScriptSummary(script)).toBe("2 functions");
    expect(getScriptSummary('sequill.define("heal", (hp) => hp);')).toBe("1 function");
  });

  it("counts lines when it defines no functions", () => {
    expect(getScriptSummary('sequill.on("render", () => {\n  console.log("hi");\n});\n')).toBe("3 lines");
  });
});
