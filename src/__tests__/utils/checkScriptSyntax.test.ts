import vm from "vm";
import { parse } from "acorn";
import { checkScriptSyntax, getScriptProblems, getScriptStrings } from "@utils";

jest.mock("acorn", () => ({ ...jest.requireActual("acorn"), parse: jest.fn(jest.requireActual("acorn").parse) }));

/** Parse as a classic script, starting on the line after its tag. */
const engineParses = (script: string) => {
  try {
    new vm.Script(`\n${script}`);
    return true;
  } catch {
    return false;
  }
};

const SCRIPTS = [
  "",
  'sequill.define("heal", (hp) => Math.min(hp + 5, 20));',
  "const a = { b: { c: 1 } }; a?.b?.c ?? 0;",
  "class Bag { #items = []; static size = 0; get count() { return this.#items.length; } }",
  "const re = /a(?<name>b)c/u; `x ${re.source}`;",
  'import("./x.js");',
  "async function f() { await 1; for await (const x of []) {} }",
  "function* g() { yield 1; }",
  "label: for (;;) { break label; }",
  "var await = 1;",
  "let x = 1_000n;",
  "<!-- an HTML comment",
  "function f() { return new.target; }",
  // Errors
  "return 1;",
  "#!/usr/bin/env node\nlet a;",
  "new.target;",
  "const = 1;",
  "if (true {",
  "await 1;",
  'import x from "y";',
  "export const a = 1;",
  "let a; let a;",
  "function f() { yield 1; } function* g() { yield = 1; }",
  "class A { constructor() { super(); } }",
  "({ a: 1 } = 1);",
  '"use strict"; with (a) {}',
  "const x = 1; x++ ++;",
  "`unterminated",
];

describe("checkScriptSyntax", () => {
  it.each(SCRIPTS)("agrees with the JavaScript engine on %j", (script) => {
    expect(checkScriptSyntax(script) === null).toBe(engineParses(script));
  });

  it("refuses a top-level return and a #! line, which stop the page's script", () => {
    expect(checkScriptSyntax("return 1;")).not.toBeNull();
    expect(checkScriptSyntax("#!/usr/bin/env node")).not.toBeNull();
  });

  it("parses a script once for its syntax, strings and problems", () => {
    jest.mocked(parse).mockClear();
    const script = 'sequill.play("gone");';
    expect(checkScriptSyntax(script)).toBeNull();
    expect(getScriptProblems(script, [])).toHaveLength(1);
    expect(getScriptStrings(script)?.map((s) => s.value)).toEqual(["gone"]);
    expect(parse).toHaveBeenCalledTimes(1);
  });

  it("gives the error's offset in the script, without acorn's position in the message", () => {
    const error = checkScriptSyntax("let a;\nlet a;");
    expect(error?.message).not.toMatch(/\(\d+:\d+\)$/);
    expect(error?.at).toBe("let a;\nlet ".length);
  });
});
