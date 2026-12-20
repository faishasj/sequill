import { CustomElement } from "@models";
import { renameTag } from "@utils";
import { blocksNode, node, story } from "../fixtures/storyBuilder";

const tagged = (text: string, tags: string[]): CustomElement => ({ type: "paragraph", tags, children: [{ text, tags }] });

describe("renameTag", () => {
  it("renames the tag on nodes, prose text and blocks, keeping prose tags sorted", () => {
    const s = story(
      [
        node("a", "", { tags: ["cave", "dark"] }),
        blocksNode("b", [tagged("Drip", ["cave", "loud"])]),
        node("c", "", { tags: ["forest"] }),
      ],
      [],
    );
    const { nodes } = renameTag(s, "cave", "zgrotto");
    expect(nodes[0].data.tags).toEqual(["zgrotto", "dark"]);
    const block = nodes[1].data.content?.children[0] as CustomElement;
    expect(block.tags).toEqual(["loud", "zgrotto"]);
    expect(block.children[0]).toEqual({ text: "Drip", tags: ["loud", "zgrotto"] });
    expect(nodes[2]).toBe(s.nodes[2]);
  });

  it("merges into a tag the node already has, in custom CSS too", () => {
    const s = story([node("a", "", { tags: ["cave", "dark"] })], [], { customCss: '[data-tags="cave dark"] {}' });
    const result = renameTag(s, "cave", "dark");
    expect(result.nodes[0].data.tags).toEqual(["dark"]);
    expect(result.customCss).toBe('[data-tags="dark"] {}');
  });

  it("renames classes and [data-tags] selectors in custom CSS, and nothing else", () => {
    const customCss = [
      '.cave p, [data-tags~="cave"], body:has(.node.cave) {}',
      '.cavern, [data-anchor="cave"], [data-var-cave] {}',
      '/* .cave */ .x { content: ".cave"; }',
    ].join("\n");
    const s = story([node("a", "", { tags: ["cave"] })], [], { customCss });
    expect(renameTag(s, "cave", "grotto").customCss).toBe(
      [
        '.grotto p, [data-tags~="grotto"], body:has(.node.grotto) {}',
        '.cavern, [data-anchor="cave"], [data-var-cave] {}',
        '/* .cave */ .x { content: ".cave"; }',
      ].join("\n"),
    );
  });

  it("renames class attribute selectors, and leaves longer names that only start with the tag", () => {
    const customCss = '.node[class~="cave"], [class="cave dark"], .cave\\-dark, [class~="cave\\-dark"] {}';
    const s = story([node("a", "", { tags: ["cave"] })], [], { customCss });
    expect(renameTag(s, "cave", "grotto").customCss).toBe(
      '.node[class~="grotto"], [class="dark grotto"], .cave\\-dark, [class~="cave\\-dark"] {}',
    );
    expect(renameTag(s, "cave", "dark").customCss).toBe(
      '.node[class~="dark"], [class="dark"], .cave\\-dark, [class~="cave\\-dark"] {}',
    );
  });

  it("keeps a [class] value written for prose in the prose's sorted order", () => {
    const customCss = '[class="cave loud"], [class="loud cave"], .node[class="node cave loud"] {}';
    const s = story([blocksNode("b", [tagged("Drip", ["cave", "loud"])])], [], { customCss });
    const { nodes, customCss: renamed } = renameTag(s, "cave", "zgrotto");
    expect((nodes[0].data.content?.children[0] as CustomElement).tags).toEqual(["loud", "zgrotto"]);
    // Sorted like the span's classes; an unsorted or node entry value can't be a span's, so it renames in place.
    expect(renamed).toBe('[class="loud zgrotto"], [class="loud zgrotto"], .node[class="node zgrotto loud"] {}');
    expect(renameTag(s, "loud", "a").customCss).toBe(
      '[class="a cave"], [class="a cave"], .node[class="node cave a"] {}',
    );
  });

  it("keeps case-flagged selectors matching the story's tags as they are after the rename", () => {
    const customCss = '[data-tags="cave DARK" i], [class="cave loud" i] {}';
    const s = story(
      [node("a", "", { tags: ["cave", "DARK"] }), blocksNode("b", [tagged("Drip", ["cave", "loud"])])],
      [],
      { customCss },
    );
    // Both dark and DARK stay tags, so both words stay; the prose's classes read "ZGrotto loud".
    expect(renameTag(s, "cave", "dark").customCss).toBe('[data-tags="dark DARK" i], [class="dark loud" i] {}');
    expect(renameTag(s, "cave", "ZGrotto").customCss).toBe('[data-tags="ZGrotto DARK" i], [class="ZGrotto loud" i] {}');
  });

  it("changes nothing for a tag the story doesn't have or the same name", () => {
    const s = story([node("a", "", { tags: ["cave"] })], []);
    expect(renameTag(s, "forest", "woods").nodes).toBe(s.nodes);
    expect(renameTag(s, "cave", "cave")).toBe(s);
    expect("customCss" in renameTag(s, "cave", "grotto")).toBe(false);
  });
});
