import { ACTION, COMPARATOR, Condition, CustomElement, Story, Variable, VARIABLE_TYPE } from "@models";
import { renameVariableReferences } from "@utils";
import {
  blocksNode,
  branch,
  conditional,
  link,
  linkedProse,
  mapVariable,
  node,
  numberVariable,
  paragraph,
  path,
  story,
  textVariable,
} from "../fixtures/storyBuilder";

const hp: Variable = { ...numberVariable("hp"), id: "v-hp" };
const hpMax: Variable = { ...numberVariable("hpMax"), id: "v-hpMax" };
const npc: Variable = { ...textVariable("npc"), id: "v-npc" };
const trust: Variable = mapVariable("trust", VARIABLE_TYPE.NUMBER, {}, "v-trust");

const variables = [hp, hpMax, npc, trust];

const renamed = (s: Story, id: string, name: string) => renameVariableReferences(s, id, name);

const textOf = (content?: CustomElement): string =>
  JSON.stringify(content, (key, value) => (key === "id" ? undefined : value));

const condition = (variable: string, value: unknown, key?: string): Condition =>
  ({ variable, comparator: COMPARATOR.EQUAL_TO, value, ...(key !== undefined && { key }) }) as Condition;

describe("renameVariableReferences", () => {
  it("renames {{name}} in prose and leaves other names alone", () => {
    const s = story([node("a", "HP {{hp}} of {{hpMax}}, {{ hp }}, {{hp2}}, {{v-hp}}")], [], { variables });
    const { nodes } = renamed(s, hp.id, "health");
    expect(textOf(nodes[0].data.content)).toContain("HP {{health}} of {{hpMax}}, {{ hp }}, {{hp2}}, {{v-hp}}");
  });

  it("renames a map and a map's key variable in prose", () => {
    const s = story([node("a", "{{trust.ada}} {{trust[npc]}} {{trust}}")], [], { variables });
    const byMap = renamed(s, trust.id, "bond");
    expect(textOf(byMap.nodes[0].data.content)).toContain("{{bond.ada}} {{bond[npc]}} {{bond}}");
    const byKey = renamed(s, npc.id, "who");
    expect(textOf(byKey.nodes[0].data.content)).toContain("{{trust.ada}} {{trust[who]}} {{trust}}");
  });

  it("leaves a literal key that matches the old name", () => {
    const s = story([node("a", "{{trust.npc}}")], [], { variables });
    expect(textOf(renamed(s, npc.id, "who").nodes[0].data.content)).toContain("{{trust.npc}}");
  });

  it("renames link labels, conditional text and branch conditions", () => {
    const s = story(
      [
        blocksNode("a", [
          linkedProse("Pay ", link("l1", "{{hp}} coins")).children[0] as CustomElement,
          conditional(branch([condition(npc.id, "{{hp}}")], paragraph("Low {{hp}}"))),
        ]),
      ],
      [],
      { variables },
    );
    const content = textOf(renamed(s, hp.id, "health").nodes[0].data.content);
    expect(content).toContain("{{health}} coins");
    expect(content).toContain("Low {{health}}");
    expect(content).toContain('"value":"{{health}}"');
    expect(content).not.toContain("{{hp}}");
  });

  it("renames condition and action values, keys and upper ends", () => {
    const a = node("a", "", {
      onEnter: [
        {
          conditions: [condition(hp.id, "{{hpMax}} - 1")],
          actions: [
            { variable: hp.id, action: ACTION.SET, value: "{{hpMax}} * 2" },
            { variable: hp.id, action: ACTION.RANDOM, value: "1", to: "{{hpMax}}" },
            { variable: trust.id, action: ACTION.ADD, value: 1, key: "{{npc}}" },
          ],
        },
      ],
      onExit: [{ actions: [{ variable: hp.id, action: ACTION.SET, value: 3 }] }],
    });
    const s = story([a, node("b", "")], [path("a", "b", [condition(hp.id, "{{hpMax}}")])], { variables });

    const byMax = renamed(s, hpMax.id, "cap");
    const [group] = byMax.nodes[0].data.onEnter ?? [];
    expect(group.conditions?.[0].value).toBe("{{cap}} - 1");
    expect(group.actions.map((x) => [x.value, x.to])).toEqual([
      ["{{cap}} * 2", undefined],
      ["1", "{{cap}}"],
      [1, undefined],
    ]);
    expect(byMax.paths[0].data?.conditions[0].value).toBe("{{cap}}");
    expect(byMax.nodes[0].data.onExit).toBe(a.data.onExit);

    const byNpc = renamed(s, npc.id, "who");
    expect(byNpc.nodes[0].data.onEnter?.[0].actions[2].key).toBe("{{who}}");
  });

  it("keeps the identity of parts that don't change", () => {
    const s = story([node("a", "{{hp}}"), node("b", "{{npc}}")], [path("a", "b")], { variables });
    const result = renamed(s, hp.id, "health");
    expect(result.nodes[0]).not.toBe(s.nodes[0]);
    expect(result.nodes[1]).toBe(s.nodes[1]);
    expect(result.paths).toBe(s.paths);
    expect(renamed(s, hpMax.id, "cap").nodes).toBe(s.nodes);
  });

  it("doesn't add keys a node didn't have", () => {
    const s = story([node("a", "{{hp}}")], [], { variables });
    expect(Object.keys(renamed(s, hp.id, "health").nodes[0].data).sort()).toEqual(
      Object.keys(s.nodes[0].data).sort(),
    );
    expect("customCss" in renamed(s, hp.id, "health")).toBe(false);
  });

  it("renames the variable's page hooks in custom CSS", () => {
    const customCss = [
      'body[data-var-hp="0"] .node { opacity: var(--var-hp); }',
      "body::before { content: attr(data-var-hp); }",
      "body[data-var-hpMax] { --x: var(--var-hpMax); }",
      '/* [data-var-hp] */ .x { content: "data-var-hp"; }',
    ].join("\n");
    const s = story([node("a", "")], [], { variables, customCss });
    expect(renamed(s, hp.id, "health").customCss).toBe(
      [
        'body[data-var-health="0"] .node { opacity: var(--var-health); }',
        "body::before { content: attr(data-var-health); }",
        "body[data-var-hpMax] { --x: var(--var-hpMax); }",
        '/* [data-var-hp] */ .x { content: "data-var-hp"; }',
      ].join("\n"),
    );
  });

  it("renames data-var- selectors in any case, since attribute names ignore it", () => {
    const s = story([node("a", "")], [], { variables, customCss: "[data-var-hpmax] { width: var(--var-hpmax); }" });
    expect(renamed(s, hpMax.id, "cap").customCss).toBe("[data-var-cap] { width: var(--var-hpmax); }");
    const twin: Variable = { ...numberVariable("hpmax"), id: "v-twin" };
    const withTwin = { ...s, variables: [...variables, twin] };
    expect(renamed(withTwin, hpMax.id, "cap").customCss).toBe(s.customCss);
  });

  it("renames placeholders in image URLs", () => {
    const image = { type: "image", url: "https://example.com/{{npc}}.png", children: [{ text: "" }] } as CustomElement;
    const s = story([blocksNode("a", [image])], [], { variables });
    const [block] = renamed(s, npc.id, "who").nodes[0].data.content?.children ?? [];
    expect((block as CustomElement).url).toBe("https://example.com/{{who}}.png");
  });

  it("leaves custom CSS when the new name isn't a CSS identifier", () => {
    const customCss = "body[data-var-hp] {}";
    const s = story([node("a", "")], [], { variables, customCss });
    expect(renamed(s, hp.id, "1hp").customCss).toBe(customCss);
  });

  it("changes nothing for an unknown id, a magic variable or the same name", () => {
    const s = story([node("a", "{{hp}} {{response}}")], [], { variables, customCss: "[data-var-hp] {}" });
    for (const [id, name] of [["nope", "x"], ["response", "reply"], [hp.id, "hp"]]) {
      const result = renamed(s, id, name);
      expect(result.nodes).toBe(s.nodes);
      expect(result.customCss).toBe(s.customCss);
    }
  });
});
