import { getScriptCompletions, getScriptFunctions, getScriptProblems } from "@utils";

describe("getScriptFunctions", () => {
  it("finds each literal name passed to sequill.define, with its line, in order", () => {
    const script = 'sequill.define("roll", f);\n// x\nsequill . define( \'pick\', g);\nsequill.define(`roll`, h);';
    expect(getScriptFunctions(script)).toEqual([
      { name: "roll", line: 1 },
      { name: "pick", line: 3 },
      { name: "roll", line: 4 },
    ]);
  });

  it("skips names built at run time and names expressions couldn't call", () => {
    expect(getScriptFunctions('sequill.define(name, f); sequill.define("2d6", g); sequill.define("a-b", h);')).toEqual([]);
  });

  it("finds nothing without a script", () => {
    expect(getScriptFunctions(undefined)).toEqual([]);
  });
});

describe("getScriptProblems", () => {
  it("has none for a blank or valid script", () => {
    expect(getScriptProblems(undefined)).toEqual([]);
    expect(getScriptProblems('sequill.define("roll", () => 4);')).toEqual([]);
  });

  it("reports a syntax error where the parser stops, with the engine's message", () => {
    const [problem] = getScriptProblems("const a = 1;\nconst b = (2;\n");
    expect(problem).toMatchObject({ line: 2, severity: "error" });
    expect(problem.message).toMatch(/^syntax error: /);
    expect(problem.from).toBeGreaterThanOrEqual("const a = 1;\n".length);
  });

  it("warns about functions defined under a built-in's name, covering their line", () => {
    const script = 'let x;\nsequill.define("random", () => 4);';
    expect(getScriptProblems(script)).toEqual([
      {
        from: 7,
        to: script.length,
        line: 2,
        message: "“random” is a built-in function: expressions use the built-in instead",
        severity: "warning",
      },
    ]);
  });
});

describe("getScriptCompletions", () => {
  const labels = (text: string) => getScriptCompletions(text, ["hp", "gold"], ["rain", "door creak"])?.options.map((o) => o.label);

  it("completes sequill's members after the dot", () => {
    expect(labels("sequill.")).toEqual(["define", "on", "get", "set", "reply", "play", "playMusic", "stopMusic", "random"]);
    expect(getScriptCompletions("x = sequill.ge", [], [])?.from).toBe("x = sequill.".length);
  });

  it("completes event names inside sequill.on", () => {
    expect(labels('sequill.on("')).toEqual(["render", "entry"]);
  });

  it("completes variable names inside sequill.get and sequill.set", () => {
    expect(labels("sequill.get('")).toEqual(["hp", "gold"]);
    expect(getScriptCompletions('sequill.set("go', ["gold"], [])?.from).toBe('sequill.set("'.length);
  });

  it("completes sound names, spaces included, inside sequill.play and sequill.playMusic", () => {
    expect(labels("sequill.playMusic('")).toEqual(["rain", "door creak"]);
    expect(getScriptCompletions('sequill.play("door cr', [], ["door creak"])?.from).toBe('sequill.play("'.length);
    expect(labels('sequill.play("rain"')).toBeUndefined();
  });

  it("offers nothing elsewhere", () => {
    expect(getScriptCompletions("const x = ", ["hp"], ["rain"])).toBeNull();
    expect(getScriptCompletions('sequill.define("', ["hp"], ["rain"])).toBeNull();
  });
});
