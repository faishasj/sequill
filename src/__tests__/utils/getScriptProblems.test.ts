import { getScriptCompletions, getScriptFunctions, getScriptProblems, getScriptStrings } from "@utils";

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
    expect(getScriptProblems(undefined, [])).toEqual([]);
    expect(getScriptProblems('sequill.define("roll", () => 4);', [])).toEqual([]);
  });

  it("reports a syntax error where the parser stops", () => {
    const [problem] = getScriptProblems("const a = 1;\nconst b = (2;\n", []);
    expect(problem).toMatchObject({ line: 2, severity: "error" });
    expect(problem.message).toBe("Syntax error: unexpected “;”.");
    expect(problem.from).toBeGreaterThanOrEqual("const a = 1;\n".length);
  });

  it.each([
    ['say("a" "b c");', "unexpected “\"b c\"”."],
    ["let été = 1 été;", "unexpected “été”."],
    ["let a; let a;", "Identifier 'a' has already been declared."],
    ['sequill.on("render", () => {\n', "the script ends too soon. Check for a missing bracket."],
  ])("says what is wrong with %j", (script, message) => {
    expect(getScriptProblems(script, []).map((p) => p.message)).toEqual([`Syntax error: ${message}`]);
  });

  it("marks the last character of a script that ends too soon", () => {
    const script = "const a = {\n  b: 1,\n\n";
    const from = script.indexOf(",");
    expect(getScriptProblems(script, [])).toEqual([expect.objectContaining({ from, to: from + 1, line: 2 })]);
  });

  it("warns about functions defined under a built-in's name, covering their line", () => {
    const script = 'let x;\nsequill.define("random", () => 4);';
    expect(getScriptProblems(script, [])).toEqual([
      {
        from: 7,
        to: script.length,
        line: 2,
        message: "“random” is a built-in function: expressions ignore this one. Give it another name.",
        severity: "warning",
      },
    ]);
  });

  it("warns about playing a sound the story doesn't have, where the script names it", () => {
    const script = 'sequill.play("rain");\nsequill.playMusic("rian");';
    const from = script.indexOf('"rian"');
    expect(getScriptProblems(script, ["rain"])).toEqual([
      { from, to: from + 6, line: 2, message: "No sound is named “rian”. Did you mean “rain”?", severity: "warning" },
    ]);
  });

  it("warns about a sound name in every call that takes one", () => {
    const script = 'sequill.play("a"); sequill.playMusic("b"); sequill.stopMusic("c"); sequill.setMusicVolume("d", 5);';
    expect(getScriptProblems(script, []).map((p) => p.message)).toEqual(
      ["a", "b", "c", "d"].map((name) => `No sound is named “${name}”.`),
    );
  });

  it.each([
    ["an escaped name", "sequill.play('dog\\'s bark');"],
    ["a name in a template", "sequill.play(`dog's bark`);"],
    ["a name built at run time", 'sequill.play("bark" + n); sequill.play(`bark ${n}`); sequill.play(name);'],
    ["a comment", '// sequill.play("gone");'],
    ["another object's play", 'video.play("gone"); sequill.set("gone", 1);'],
  ])("accepts %s", (_, script) => {
    expect(getScriptProblems(script, ["dog's bark"])).toEqual([]);
  });

  it("reports only the syntax error while the script can't be read", () => {
    expect(getScriptProblems('sequill.play("gone");\nlet = (;', []).map((p) => p.severity)).toEqual(["error"]);
  });
});

describe("getScriptStrings", () => {
  it("reads each literal string with its escapes resolved, and whether it names a sound", () => {
    expect(getScriptStrings("sequill.play('a\\'b', x); say(`c`);")).toEqual([
      { value: "a'b", from: 13, to: 19, isSoundName: true },
      { value: "c", from: 29, to: 32, isSoundName: false },
    ]);
  });

  it("has none without a script, and can't say while the syntax is wrong", () => {
    expect(getScriptStrings(undefined)).toEqual([]);
    expect(getScriptStrings('play("a"')).toBeNull();
  });
});

describe("getScriptCompletions", () => {
  const labels = (text: string) => getScriptCompletions(text, ["hp", "gold"], ["rain", "door creak"])?.options.map((o) => o.label);

  it("completes sequill's members after the dot", () => {
    expect(labels("sequill.")).toEqual(["define", "on", "get", "set", "reply", "play", "playMusic", "stopMusic", "setMusicVolume", "random"]);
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

  it.each([
    ['"', '\\"end\\" ${it\'s} `\\\\`'],
    ["'", '"end" ${it\\\'s} `\\\\`'],
    ["`", '"end" \\${it\'s} \\`\\\\\\`'],
  ])("escapes a sound name inside %s", (quote, label) => {
    const name = '"end" ${it\'s} `\\`';
    const before = `sequill.play(${quote}`;
    const options = [{ label, displayLabel: name, detail: "sound" }];
    expect(getScriptCompletions(before, [], [name])).toEqual({ from: before.length, options });
    expect(getScriptCompletions(before + label, [], [name])).toEqual({ from: before.length, options });
    expect(getScriptStrings(`${before}${label}${quote})`)).toEqual([expect.objectContaining({ value: name })]);
  });

  it("offers nothing elsewhere", () => {
    expect(getScriptCompletions("const x = ", ["hp"], ["rain"])).toBeNull();
    expect(getScriptCompletions('sequill.define("', ["hp"], ["rain"])).toBeNull();
  });
});
