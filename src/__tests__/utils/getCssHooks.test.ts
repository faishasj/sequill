import { VARIABLE_TYPE } from "@models";
import { dedupeCssTag, getCssHookProblems, getCssHooks, renameClassValues, renameCssHook } from "@utils";
import { mapVariable, node, numberVariable, textVariable } from "../fixtures/storyBuilder";

const names = (css: string) => getCssHooks(css).map((h) => `${h.kind}:${h.name}`);

describe("getCssHooks", () => {
  describe("selectors", () => {
    it("reads classes, compound and nested", () => {
      expect(names(".night p.shout, a.link:not(.current) {}")).toEqual([
        "class:night",
        "class:shout",
        "class:link",
        "class:current",
      ]);
    });

    it("reads anchor, tag and state values, quoted or not", () => {
      expect(names(`[data-anchor="cave"] {} body[data-tags~=night] {} [data-state='choice'] {}`)).toEqual([
        "anchor:cave",
        "tag:night",
        "state:choice",
      ]);
    });

    it("reads every word of an exact data-tags value", () => {
      expect(names('[data-tags="night forest"] {}')).toEqual(["tag:night", "tag:forest"]);
    });

    it("ignores partial attribute matches", () => {
      expect(names('[data-anchor^="ca"], [data-tags*=ni], [data-state|=te] {}')).toEqual([]);
    });

    it("reads data-var names with or without a value", () => {
      expect(names('body[data-var-hp], body[data-var-weather="rain"] {}')).toEqual([
        "variable:hp",
        "variable:weather",
      ]);
    });

    it("reads rules nested in at-rules", () => {
      expect(names("@media (max-width: 600px) { .night { color: red } }")).toEqual(["class:night"]);
    });

    it("reads class attribute words as classes", () => {
      expect(names('.node[class~="cave"], [class="dark night"], [CLASS~=forest], [class*="ca"] {}')).toEqual([
        "class:node",
        "class:cave",
        "class:dark",
        "class:night",
        "class:forest",
      ]);
    });

    it("reads names whole, escapes decoded and non-ASCII included", () => {
      expect(names('.cave\\-dark, .c\\61 ve, .cavé, [data-tags~="cave\\-dark"] {}')).toEqual([
        "class:cave-dark",
        "class:cave",
        "class:cavé",
        "tag:cave-dark",
      ]);
    });

    it("reads an unclosed selector, as while typing", () => {
      expect(names("p { color: red }\n.nig")).toEqual(["class:nig"]);
    });
  });

  describe("declarations", () => {
    it("reads --var- properties in var()", () => {
      expect(names(".bar { width: calc(var(--var-hp) * 10%); }")).toEqual(["class:bar", "property:hp"]);
    });

    it("doesn't read numbers, colours or file names as classes", () => {
      expect(names("p { margin: 1.5em; color: #fff; background: url(img/bg.png) }")).toEqual([]);
    });

    it("reads data-var- attributes in attr()", () => {
      expect(names("body::before { content: attr(data-var-hp) \" / \" attr( data-var-max type(<number>)); }")).toEqual([
        "variable:hp",
        "variable:max",
      ]);
    });

    it("ignores --var- inside strings", () => {
      expect(names('p::after { content: "var(--var-hp)" }')).toEqual([]);
    });
  });

  it("skips comments", () => {
    expect(names("/* .night { } [data-anchor=cave] */ .day {}")).toEqual(["class:day"]);
  });

  it("doesn't split at braces inside strings", () => {
    expect(names('p::before { content: "{"; } .night {}')).toEqual(["class:night"]);
  });

  it("points offsets at the name", () => {
    const css = '.a {}\n[data-anchor = "cave"] { width: var(--var-hp) }';
    getCssHooks(css).forEach((hook) => expect(css.slice(hook.from, hook.to)).toBe(hook.name));
  });
});

describe("getCssHookProblems", () => {
  const story = {
    nodes: [node("a", "Cave", { anchor: "cave", tags: ["night"] })],
    variables: [numberVariable("hp"), textVariable("weather"), mapVariable("trust", VARIABLE_TYPE.NUMBER)],
  };
  const messages = (css: string) => getCssHookProblems(css, story).map((p) => p.message);

  it("finds nothing in CSS that names only existing hooks", () => {
    const css = `
      .node.current, .night, [data-anchor="cave"], body[data-tags~="night"],
      body[data-state="choice"], body[data-var-weather="rain"] { width: calc(var(--var-hp) * 1%) }`;
    expect(messages(css)).toEqual([]);
  });

  it("finds nothing in empty CSS", () => {
    expect(getCssHookProblems(undefined, story)).toEqual([]);
    expect(getCssHookProblems("  ", story)).toEqual([]);
  });

  it("reports a class no node or text has", () => {
    expect(messages(".nigth {}")).toEqual(["no node or text has tag “nigth”"]);
  });

  it("reports an unknown anchor", () => {
    expect(messages('[data-anchor="cliff"] {}')).toEqual(["no node has anchor “cliff”"]);
  });

  it("reports a data-tags value only prose carries", () => {
    const withProse = {
      ...story,
      nodes: [
        ...story.nodes,
        {
          ...node("b", ""),
          data: { ...node("b", "").data, content: { children: [{ type: "paragraph" as const, children: [{ text: "Hey", tags: ["shout"] }] }] } },
        },
      ],
    };
    expect(getCssHookProblems('body[data-tags~="shout"] {}', withProse).map((p) => p.message)).toEqual([
      "only text has tag “shout”: data-tags only matches node tags",
    ]);
  });

  it("reports a state the page never has", () => {
    expect(messages('body[data-state="button"] {}')).toEqual([
      "“button” isn't a valid page state: use text, choice, auto, delay or ended",
    ]);
  });

  it("reports unknown variables and maps", () => {
    expect(messages("body[data-var-mana], body[data-var-trust] {}")).toEqual([
      "no CSS hook for variable “mana”",
      "“trust” is a Map: CSS hooks don't support Maps",
    ]);
  });

  it("reports --var- on a variable that isn't a Number", () => {
    expect(messages("p { opacity: var(--var-weather) }")).toEqual([
      "“weather” isn't a Number: only Numbers set --var-weather",
    ]);
  });

  it("gives each problem its line and range", () => {
    const css = "p {}\n\n.nigth {}";
    expect(getCssHookProblems(css, story)).toEqual([
      { from: css.indexOf("nigth"), to: css.indexOf("nigth") + 5, line: 3, message: "no node or text has tag “nigth”" },
    ]);
  });
});

describe("renameCssHook", () => {
  it("renames anchors in exact and word matches, quoted or bare", () => {
    const css = '[data-anchor="cave"] p, body[data-anchor=cave], [data-anchor~=\'cave\'] {}';
    expect(renameCssHook(css, ["anchor"], "cave", "grotto")).toBe(
      '[data-anchor="grotto"] p, body[data-anchor=grotto], [data-anchor~=\'grotto\'] {}',
    );
  });

  it("leaves partial matches, other names, other kinds, comments and strings", () => {
    const css = [
      '[data-anchor^="cave"], [data-anchor="cavern"], [data-tags="cave"], .cave {}',
      '/* [data-anchor="cave"] */ .x { content: "[data-anchor=cave]"; }',
    ].join("\n");
    expect(renameCssHook(css, ["anchor"], "cave", "grotto")).toBe(css);
  });

  it("renames each hook of the kinds given", () => {
    expect(renameCssHook("[data-var-hp] { width: var(--var-hp); }", ["variable", "property"], "hp", "health")).toBe(
      "[data-var-health] { width: var(--var-health); }",
    );
  });
});

describe("renameCssHook reading whole names", () => {
  it("leaves a longer name that starts with an escape or non-ASCII after the old one", () => {
    const css = ".cave\\-dark, .cavé, [data-tags~=\"cave\\-dark\"] {}";
    expect(renameCssHook(css, ["class", "tag"], "cave", "grotto")).toBe(css);
  });

  it("renames an escaped spelling of the old name", () => {
    expect(renameCssHook(".c\\61 ve p {}", ["class"], "cave", "grotto")).toBe(".grotto p {}");
  });

  it("renames variables in attr()", () => {
    expect(renameCssHook("p::after { content: attr(data-var-hp); }", ["variable", "property"], "hp", "health")).toBe(
      "p::after { content: attr(data-var-health); }",
    );
  });
});

describe("@scope", () => {
  it("reads the selectors in @scope's prelude, not other at-rules'", () => {
    expect(names("@scope (.cave) to ([data-anchor=\"door\"]) { p {} }")).toEqual(["class:cave", "anchor:door"]);
    expect(names("@layer base.components { p {} } @import url(a.css);")).toEqual([]);
  });

  it("renames inside @scope", () => {
    expect(renameCssHook("@scope (.cave) { p {} }", ["class"], "cave", "grotto")).toBe("@scope (.grotto) { p {} }");
  });
});

describe("renameCssHook ignoring case", () => {
  it("matches the kinds given in any case, and the rest exactly", () => {
    const css = "[data-var-hpMax], [data-var-hpmax] { width: var(--var-hpmax); height: var(--var-hpMax); }";
    expect(renameCssHook(css, ["variable", "property"], "hpMax", "cap", ["variable"])).toBe(
      "[data-var-cap], [data-var-cap] { width: var(--var-hpmax); height: var(--var-cap); }",
    );
  });
});

describe("the i flag", () => {
  it("renames values under it in any case, and the rest only exactly", () => {
    const css = '[data-tags~="CAVE" i], [data-anchor=Cave i], [class~=\'cave\'i], [data-tags~="CAVE"], [data-tags~="CAVE" s] {}';
    expect(renameCssHook(css, ["tag", "anchor", "class"], "cave", "grotto")).toBe(
      '[data-tags~="grotto" i], [data-anchor=grotto i], [class~=\'grotto\'i], [data-tags~="CAVE"], [data-tags~="CAVE" s] {}',
    );
  });

  it("doesn't read a bare value's last letter as the flag", () => {
    expect(getCssHooks("[data-anchor=cavei] {}")[0]).toMatchObject({ name: "cavei" });
    expect(getCssHooks("[data-anchor=cave i] {}")[0]).toMatchObject({ name: "cave", ignoreCase: true });
  });

  it("orders a prose [class] value under it by the story's tags, in their case", () => {
    const tags = ["cave", "loud"];
    expect(renameClassValues('[class="CAVE loud" i] {}', "cave", "zgrotto", tags)).toBe('[class="loud zgrotto" i] {}');
    // normalizeTags sorts uppercase first: ZGrotto before loud, and Z before a.
    expect(renameClassValues('[class="cave LOUD" i] {}', "cave", "ZGrotto", tags)).toBe('[class="ZGrotto LOUD" i] {}');
    expect(renameClassValues('[class="z A" i] {}', "A", "b", ["Z", "A"])).toBe('[class="z A" i] {}');
    expect(renameClassValues('[class="Z cave" i] {}', "cave", "a", ["Z", "cave"])).toBe('[class="Z a" i] {}');
  });

  it("keeps words for tags that stay distinct, and drops them once the tags merge", () => {
    expect(renameClassValues('[class="DARK cave" i] {}', "cave", "dark", ["DARK", "cave"])).toBe('[class="DARK dark" i] {}');
    expect(dedupeCssTag('[data-tags="dark DARK" i] {}', "dark", ["dark", "DARK"])).toBe('[data-tags="dark DARK" i] {}');
    expect(dedupeCssTag('[data-tags="dark DARK" i] {}', "dark", ["dark"])).toBe('[data-tags="dark" i] {}');
    expect(dedupeCssTag('[data-tags="dark DARK"] {}', "dark", ["dark"])).toBe('[data-tags="dark DARK"] {}');
  });

  it("finds no problem with a hook the story has in another case", () => {
    const nodes = [node("a", "", { anchor: "cave", tags: ["dark"] })];
    expect(getCssHookProblems('[data-anchor="CAVE" i], [data-tags~=DARK i], [data-state=TEXT i] {}', { nodes, variables: [] })).toEqual([]);
    expect(getCssHookProblems('[data-anchor="CAVE"] {}', { nodes, variables: [] })).toHaveLength(1);
  });
});

describe("renameClassValues", () => {
  it("renames and sorts exact [class] values in prose order, merging repeats", () => {
    expect(renameClassValues('p[class="cave loud"], [class=\'cave\'], [CLASS="cave"] {}', "cave", "zgrotto", [])).toBe(
      'p[class="loud zgrotto"], [class=\'zgrotto\'], [CLASS="zgrotto"] {}',
    );
    expect(renameClassValues('[class="cave loud"] {}', "cave", "loud", [])).toBe('[class="loud"] {}');
  });

  it("leaves unsorted values, the page's own classes, word matches and other attributes", () => {
    const css = '[class="loud cave"], [class="node cave"], [class~="cave"], [data-tags="cave loud"], .cave {}';
    expect(renameClassValues(css, "cave", "zgrotto", [])).toBe(css);
  });
});

describe("dedupeCssTag", () => {
  it("drops repeats within one [data-tags] value", () => {
    expect(dedupeCssTag('[data-tags="dark dark"], [data-tags="x dark y dark"] {}', "dark")).toBe(
      '[data-tags="dark"], [data-tags="x dark y"] {}',
    );
  });

  it("drops repeats within one [class] value", () => {
    expect(dedupeCssTag('[class="dark dark"] {}', "dark")).toBe('[class="dark"] {}');
  });

  it("leaves the tag in separate selectors and classes", () => {
    const css = '[data-tags="dark"] [data-tags~="dark"], .dark.dark, .dark .dark, [class~="dark"].dark {}';
    expect(dedupeCssTag(css, "dark")).toBe(css);
  });
});
